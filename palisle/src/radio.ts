import { ctx, mixOutput, unlock } from './chime';
import { ID } from './ident';
import { audioFile, type Track } from './radio-library';
import { slide, type Sound } from './sound';

export const repeats = ['off', 'one', 'all'] as const;
type Repeat = (typeof repeats)[number];
const KEY = `${ID}-radio:player`;
type Position = { id: string; at: number };
interface PlayerSettings {
  volume: number; muted: boolean; repeat: Repeat; shuffle: boolean; remember: boolean;
  recent: string[]; position?: Position; queue: string[];
}
const defaults: PlayerSettings = { volume: 0.65, muted: false, repeat: 'off', shuffle: false, remember: true, recent: [], queue: [] };
const amount = (n: number): number => Math.max(0, Math.min(1, n));
function stored(): PlayerSettings {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<PlayerSettings> }; }
  catch { return { ...defaults }; }
}

export function shuffled<T>(items: readonly T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

export class Radio {
  readonly settings = stored();
  readonly events = new EventTarget();
  track?: Track;
  queue = [...this.settings.queue];
  sleepAt = 0;
  error: 'play' | 'missing' | '' = '';
  private media?: HTMLAudioElement;
  private source?: MediaElementAudioSourceNode;
  private gain?: GainNode;
  private url?: string;
  private coverUrl?: string;
  private revision = 0;
  private sleepTimer = 0;
  private pauseTimer = 0;
  private pausedByFocus = false;
  private mixer?: Sound;
  private solo = false;
  private ducked = false;
  private target = -1;

  get active(): boolean { return !!this.media && !this.media.paused && !this.media.ended; }
  get position(): number { return this.media?.currentTime ?? this.settings.position?.at ?? 0; }
  get duration(): number { return Number.isFinite(this.media?.duration) ? this.media!.duration : this.track?.duration ?? 0; }

  constructor(private readonly find: (id: string) => Track | undefined, private readonly recording?: (id: string) => string | undefined) {
    addEventListener('pagehide', () => this.persist());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.persist();
      else if (this.sleepAt && Date.now() >= this.sleepAt) this.sleep(0, true);
    });
  }

  private changed(): void { this.events.dispatchEvent(new Event('change')); }
  persist(): void {
    this.settings.queue = [...this.queue];
    if (this.settings.remember && this.track && this.url) this.settings.position = { id: this.track.id, at: this.position };
    if (!this.settings.remember) delete this.settings.position;
    try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* playback can continue */ }
  }
  configure(patch: Partial<PlayerSettings>): void { Object.assign(this.settings, patch); this.persist(); this.mix(); this.changed(); }
  private prepare(): HTMLAudioElement {
    unlock();
    if (this.media) return this.media;
    const media = this.media = new Audio();
    media.preload = 'metadata';
    for (const name of ['timeupdate', 'durationchange', 'waiting', 'playing', 'pause', 'seeked']) {
      media.addEventListener(name, () => {
        this.sessionPosition();
        if (name === 'pause' || name === 'playing' || name === 'seeked') this.persist();
        this.changed();
      });
    }
    media.addEventListener('ended', () => { void this.step(1, true); });
    media.addEventListener('error', () => { if (this.url) { this.error = 'play'; this.changed(); } });
    return media;
  }
  mix(sound = this.mixer, solo = this.solo): void {
    this.mixer = sound; this.solo = solo;
    if (ctx && this.media && !this.source) {
      this.source = ctx.createMediaElementSource(this.media);
      this.target = -1;
      this.gain = ctx.createGain(); this.gain.gain.value = 0;
      this.source.connect(this.gain).connect(mixOutput(ctx));
    }
    const loud = this.solo || this.settings.muted ? 0 : amount(this.settings.volume) ** 2 * (sound ? slide(sound, 'music') : 1);
    const level = loud * (this.ducked ? 0.22 : 1);
    const target = this.pauseTimer ? 0 : level;
    if (this.gain && ctx && target !== this.target) {
      this.gain.gain.cancelScheduledValues(ctx.currentTime);
      this.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.09);
      this.target = target;
    }
    else if (!this.gain && this.media) { this.media.volume = level; this.media.muted = level === 0; }
  }

  restore(): void {
    const saved = this.settings.remember ? this.settings.position : undefined;
    if (!this.track && saved) {
      this.track = this.find(saved.id);
      if (!this.track) delete this.settings.position;
    }
    if (this.track) this.changed();
  }
  updateTrack(track: Track): void {
    if (this.track?.id !== track.id) return;
    this.track = track; this.session(); this.changed();
  }
  remove(id: string): void {
    this.queue = this.queue.filter((x) => x !== id);
    this.settings.recent = this.settings.recent.filter((x) => x !== id);
    if (this.track?.id === id) {
      this.release(); this.track = undefined; delete this.settings.position; this.session();
    }
    this.persist(); this.changed();
  }
  private release(): void {
    this.revision++;
    clearTimeout(this.pauseTimer); this.pauseTimer = 0;
    this.media?.pause(); this.media?.removeAttribute('src'); this.media?.load();
    if (this.url?.startsWith('blob:')) URL.revokeObjectURL(this.url);
    this.url = undefined;
  }
  async play(id = this.track?.id ?? this.queue.find((x) => this.find(x)), order?: readonly string[]): Promise<void> {
    if (!id) return;
    const track = this.find(id);
    if (!track) { this.error = 'missing'; this.changed(); return; }
    const media = this.prepare();
    clearTimeout(this.pauseTimer); this.pauseTimer = 0; this.ducked = false; this.pausedByFocus = false; this.error = '';
    if (order) {
      const rest = order.filter((x) => x !== id);
      this.queue = this.settings.shuffle ? [id, ...shuffled(rest)] : [...order];
    } else if (!this.queue.includes(id)) this.queue.push(id);
    if (this.track?.id !== id || !this.url) {
      const resumeAt = this.settings.position?.id === id ? this.settings.position.at : 0;
      this.release();
      this.track = track;
      const ticket = this.revision;
      this.changed();
      try {
        const recording = this.recording?.(id), audio = recording ? undefined : await audioFile(id);
        if (ticket !== this.revision) return;
        const url = recording ?? (audio && URL.createObjectURL(audio));
        if (!url) { this.error = 'missing'; this.changed(); return; }
        media.src = this.url = url;
        if (resumeAt > 0 && resumeAt < track.duration - 0.5) media.currentTime = resumeAt;
      } catch { if (ticket === this.revision) { this.error = 'missing'; this.changed(); } return; }
    }
    const ticket = ++this.revision;
    this.mix();
    try {
      await media.play();
      if (ticket !== this.revision) return;
      this.settings.recent = [id, ...this.settings.recent.filter((x) => x !== id)].slice(0, 50);
      this.session(); this.persist();
    } catch { if (ticket === this.revision) this.error = 'play'; }
    this.changed();
  }
  pause(fade = false, forFocus = false): void {
    this.pausedByFocus = forFocus && (this.active || this.pausedByFocus);
    clearTimeout(this.pauseTimer);
    this.revision++;
    if (fade && this.active && this.gain && ctx?.state === 'running') {
      this.pauseTimer = window.setTimeout(() => { this.pauseTimer = 0; this.media?.pause(); this.persist(); }, 360);
      this.mix();
    } else { this.pauseTimer = 0; this.media?.pause(); this.persist(); }
    this.changed();
  }
  toggle(): void { if (this.active && !this.pauseTimer) this.pause(true); else void this.play(); }
  seek(at: number): void { if (this.media && this.url && Number.isFinite(at)) this.media.currentTime = Math.min(this.duration, Math.max(0, at)); }
  enqueue(id: string): void { if (!this.queue.includes(id)) this.queue.push(id); this.persist(); this.changed(); }
  dequeue(id: string): void { this.queue = this.queue.filter((x) => x !== id); this.persist(); this.changed(); }
  async step(delta: number, ended = false): Promise<void> {
    if (delta < 0 && this.position > 3) { this.seek(0); return; }
    if (ended && this.settings.repeat === 'one' && this.track) { this.seek(0); await this.play(); return; }
    const all = this.queue.filter((x) => this.find(x)), index = all.indexOf(this.track?.id ?? '');
    const next = all[index + delta] ?? ((!ended || this.settings.repeat === 'all') ? (delta > 0 ? all[0] : all.at(-1)) : undefined);
    if (!next) { this.pause(); return; }
    if (next === this.track?.id) this.seek(0);
    await this.play(next);
  }
  shuffle(): void {
    const on = !this.settings.shuffle, id = this.track?.id;
    if (on) this.queue = [...(id ? [id] : []), ...shuffled(this.queue.filter((x) => x !== id))];
    this.configure({ shuffle: on });
  }
  sleep(minutes: number, expired = false): void {
    clearTimeout(this.sleepTimer);
    this.sleepAt = minutes > 0 ? Date.now() + minutes * 60_000 : 0;
    if (this.sleepAt) this.sleepTimer = window.setTimeout(() => this.sleep(0, true), minutes * 60_000);
    if (expired) this.pause(true);
    this.changed();
  }
  focus(prefs: FocusMusic, playlist: string[] | undefined, returning: boolean): void {
    this.ducked = false; this.mix();
    if (returning && prefs.resume && this.pausedByFocus) void this.play();
    else if (prefs.start && (!returning || !this.track)) {
      if (playlist?.length) void this.play(playlist[0], playlist);
      else if (!this.active) void this.play();
    }
  }
  boundary(prefs: FocusMusic, ended: boolean): void {
    if (ended && prefs.end) this.pause(true);
    else if (prefs.break) this.pause(true, true);
    else if (ended && prefs.duck) { this.ducked = true; this.mix(); }
  }

  private sessionPosition(): void {
    const session = navigator.mediaSession;
    if (!session || !this.track) return;
    session.playbackState = this.active ? 'playing' : 'paused';
    if (this.duration > 0) {
      try { session.setPositionState({ duration: this.duration, position: Math.min(this.position, this.duration), playbackRate: 1 }); }
      catch { /* older implementations may omit position state */ }
    }
  }
  private session(): void {
    const session = navigator.mediaSession;
    if (!session || typeof MediaMetadata === 'undefined') return;
    if (this.coverUrl) URL.revokeObjectURL(this.coverUrl);
    this.coverUrl = this.track?.cover && URL.createObjectURL(this.track.cover);
    session.metadata = this.track ? new MediaMetadata({ title: this.track.title, artist: this.track.artist, ...(this.coverUrl && { artwork: [{ src: this.coverUrl }] }) }) : null;
    const actions: Partial<Record<MediaSessionAction, MediaSessionActionHandler>> = {
      play: () => { void this.play(); }, pause: () => this.pause(true), stop: () => this.pause(true),
      nexttrack: () => { void this.step(1); }, previoustrack: () => { void this.step(-1); },
      seekto: ({ seekTime }) => { if (seekTime !== undefined) this.seek(seekTime); },
      seekbackward: ({ seekOffset }) => this.seek(this.position - (seekOffset ?? 10)),
      seekforward: ({ seekOffset }) => this.seek(this.position + (seekOffset ?? 10)),
    };
    for (const [action, handler] of Object.entries(actions)) {
      try { session.setActionHandler(action as MediaSessionAction, this.track ? handler : null); }
      catch { /* some actions are unavailable on some platforms */ }
    }
    if (this.track) this.sessionPosition();
    else { session.playbackState = 'none'; session.setPositionState?.(); }
  }
}

export interface FocusMusic { start: boolean; break: boolean; resume: boolean; duck: boolean; end: boolean }
