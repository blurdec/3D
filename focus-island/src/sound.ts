/*
 * What plays: the island's own song from the moment someone comes in, and while a round runs any mix of recordings
 * from outdoors and indoors, steady noise, and a tone made of two close pitches, one for each ear.
 */
import { ctx, mixOutput } from './chime';
import { RATE, type Loop, type Stereo } from './noise';

/** The recordings in src/sounds, and how many seconds each goes round. They are cut by art/sounds.py, and where they come from is in docs/AUDIO-LICENSES.md. */
export const TAPES = { waves: 90, rain: 75, window: 26, garden: 36, far: 60, river: 60, aqua: 38, forest: 50, birds: 75, night: 42, wind: 60, snow: 30, fire: 75, cafe: 75, library: 75 } as const;
export type Tape = keyof typeof TAPES;
export const LAYERS = ['beat', ...(Object.keys(TAPES) as Tape[]), 'white', 'pink', 'brown', 'music'] as const;
export type Layer = 'beat' | 'white' | 'pink' | 'brown' | 'music' | Tape;
/** How many times a second the two ears drift apart and together. */
export const BEATS = { alpha: 10, beta: 15, gamma: 40 } as const;
export type Beat = keyof typeof BEATS;
/** The sliders of the mixer: everything, then each kind of sound. */
export const SLIDES = ['all', 'music', 'nature', 'game', 'pet', 'bell'] as const;
export type Slide = (typeof SLIDES)[number];
export interface Blend { name: string; on: Layer[]; loud: Partial<Record<Layer, number>> }
export interface Sound {
  on: Layer[]; /** 0–1 for each. */ loud: Record<Layer, number>; beat: Beat; /** The song of the island. */ song: { on: boolean; loud: number };
  slides: Record<Slide, number>; /** Nothing at all is heard. */ hush: boolean;
  /** The sounds someone marked, the ones played last with the newest first, and the mixes they kept. */ fond: Layer[]; last: Layer[]; kept: Blend[];
}
export const KEPT = 8, LAST = 6;

/** Mixes to begin with. */
export const BLENDS = {
  rainy: { on: ['rain', 'window', 'fire'], loud: { rain: 0.6, window: 0.3, fire: 0.35 } },
  seaside: { on: ['waves', 'wind'], loud: { waves: 0.65, wind: 0.25 } },
  cafe: { on: ['cafe', 'far'], loud: { cafe: 0.5, far: 0.35 } },
  morning: { on: ['forest', 'birds', 'river'], loud: { forest: 0.55, birds: 0.3, river: 0.35 } },
  midnight: { on: ['night', 'library'], loud: { night: 0.45, library: 0.4 } },
  silent: { on: [], loud: {} },
} as const satisfies Record<string, { on: readonly Layer[]; loud: Partial<Record<Layer, number>> }>;
export type BlendId = keyof typeof BLENDS;
const same = (s: Sound, b: { on: readonly Layer[] }): boolean => s.on.length === b.on.length && b.on.every((l) => s.on.includes(l));
/** Is this mix the one that is chosen now? How loud each is may have been changed since. */
export const isOn = same;
/** Take a whole mix. The quiet one stops the song too, and any other leaves the song as it was. */
export const blend = (s: Sound, b: { on: readonly Layer[]; loud: Partial<Record<Layer, number>> }, silent = false): Sound =>
  recent({ ...s, hush: false, on: LAYERS.filter((l) => b.on.includes(l)), loud: { ...s.loud, ...b.loud }, ...(silent && { song: { ...s.song, on: false } }) }, [...b.on]);
const recent = (s: Sound, added: readonly Layer[]): Sound => ({ ...s, last: [...added, ...s.last.filter((l) => !added.includes(l))].slice(0, LAST) });
/** Put one sound into the mix, or take it out. */
export const flip = (s: Sound, l: Layer): Sound => (s.on.includes(l) ? { ...s, on: s.on.filter((x) => x !== l) } : recent({ ...s, on: LAYERS.filter((x) => x === l || s.on.includes(x)) }, [l]));
export const keepBlend = (s: Sound, name: string): Sound => ({ ...s, kept: [...s.kept.filter((k) => k.name !== name), { name, on: s.on, loud: Object.fromEntries(s.on.map((l) => [l, s.loud[l]])) }].slice(-KEPT) });
/** How loud one kind is, with the slider for everything counted in. */
export const slide = (s: Sound, kind: Exclude<Slide, 'all'>): number => (s.hush ? 0 : s.slides.all * s.slides[kind]);

/** The rain that falls on the island comes with the song, and is not one of the sounds someone chose. */
export type Source = Loop | Tape | Beat | 'drizzle';
const kindOf = (l: Layer): 'music' | 'nature' => (l === 'music' ? 'music' : 'nature');
/** What should be heard right now, and how loud. The tone is for focus only. */
export function sources(s: Sound, focus: boolean): Partial<Record<Source, number>> {
  const out: Partial<Record<Source, number>> = {};
  for (const l of s.on) if (l !== 'beat') out[l] = s.loud[l] * slide(s, kindOf(l)); else if (focus) out[s.beat] = s.loud.beat * slide(s, 'nature');
  return out;
}

/** Everything that should be heard, given what goes on. */
export function playing(s: Sound, now: { running: boolean; focus: boolean; /** The sound window is open, to try them. */ trying: boolean; /** The page is out of sight. */ away: boolean; /** Preset started by a direct Radio action. */ ambient?: boolean; /** How hard it rains out there, 0 to 1. */ rain?: number; alone?: Layer | undefined; personal?: boolean; islandRadio?: 'song' | 'music'; islandLevel?: number }): Partial<Record<Source, number>> {
  if (s.hush) return {};
  if (now.alone) return sources({ ...s, on: [now.alone] }, true);
  const mix = now.running || now.trying || now.personal || now.ambient ? sources(s, now.focus || now.trying) : {}, music = slide(s, 'music');
  const islandLevel = now.islandLevel ?? 1;
  if (now.personal || islandLevel === 0) delete mix.music;
  else if (now.islandRadio === 'music' && s.on.includes('music')) mix.music = s.loud.music * music * islandLevel;
  else if (mix.music !== undefined) mix.music *= islandLevel;
  // It steps back a little during focus, and altogether for the other music. Nobody wants a song from a page they left.
  if (islandLevel > 0 && !now.personal && s.song.on && !('music' in mix) && (now.running || !now.away)) mix.song = s.song.loud * music * islandLevel * (now.running && now.focus && !now.trying ? 0.8 : 1);
  if (s.song.on && now.rain && !RAINS.some((r) => r in mix) && !now.trying && (now.running || !now.away)) mix.drizzle = 0.3 * now.rain * slide(s, 'nature');
  return mix;
}
const RAINS = ['rain', 'window', 'garden', 'far'] as const;

const CARRIER = 200, EDGE = 1, /** Recordings are kept at this rate, a third less to remember than the sound card's own. */ TAPE_RATE = 32_000, /** This many recordings stay ready after they stop. */ READY = 3;
const FILES = import.meta.glob<string>('./sounds/*.mp3', { query: '?url', import: 'default', eager: true });
export const fileOf = (tape: Tape): string => FILES[`./sounds/${tape}.mp3`]!;
const isTape = (name: string): name is Tape => Object.hasOwn(TAPES, name);

let worker: Worker | undefined;
/** Where the song was when it stopped. It goes on from there. */
type IslandTrack = 'song' | 'music';
const spots: Record<IslandTrack, number> = { song: 0, music: 0 };
const anchors = new Map<IslandTrack, { from: number; at: number; long: number }>();
export const islandDuration: Record<IslandTrack, number> = { song: 96, music: 64 };
export function islandPosition(track: IslandTrack): number {
  const point = anchors.get(track);
  return point && ctx ? (point.from + ctx.currentTime - point.at) % point.long : spots[track];
}
export function seekIsland(track: IslandTrack, at: number): void {
  if (!Number.isFinite(at)) return;
  live.get(track)?.stop();
  spots[track] = Math.max(0, Math.min(islandDuration[track] - 0.05, at));
  hear(want);
}
let want: Partial<Record<Source, number>> = {};
const ready = new Map<Loop | Tape, AudioBuffer>(), asked = new Set<Loop | Tape>(), failed = new Map<Tape, number>();
const live = new Map<Source, { gain: GainNode; stop: () => void; ending: number }>();
let told: () => void = () => {};
/** Hear about it whenever a recording begins to load, is there, or could not be fetched. */
export const onLoad = (tell: () => void): void => { told = tell; };
export const stateOf = (l: Layer): 'loading' | 'failed' | '' => (isTape(l) ? (asked.has(l) && !ready.has(l) ? 'loading' : failed.has(l) ? 'failed' : '') : '');
/** What sounds this moment, for tests and for the page where the sounds can be heard one by one. */
export const heard = (): Source[] => [...live].filter(([, l]) => !l.ending).map(([name]) => name);

async function fetchTape(name: Tape): Promise<void> {
  try {
    const res = await fetch(fileOf(name)); if (!res.ok) throw new Error(`${name}: ${res.status}`);
    ready.set(name, await new OfflineAudioContext(2, 1, TAPE_RATE).decodeAudioData(await res.arrayBuffer()));
    failed.delete(name);
  } catch (e) { console.warn('sound', e); failed.set(name, performance.now()); }
  asked.delete(name); told();
  if (ready.has(name)) hear(want);
}
function ask(name: Loop | Tape): void {
  if (asked.has(name)) return;
  // Without a connection a file that is not kept yet cannot come. It is asked for again after a while.
  if (isTape(name)) { if (performance.now() - (failed.get(name) ?? -1e9) < 5000) return; asked.add(name); told(); void fetchTape(name); return; }
  asked.add(name);
  worker ??= Object.assign(new Worker(new URL('./noise.worker.ts', import.meta.url), { type: 'module' }), {
    onmessage: ({ data: [loop, sides] }: MessageEvent<[Loop, Stereo]>) => {
      const buffer = ctx!.createBuffer(2, sides[0].length, RATE);
      sides.forEach((side, i) => buffer.copyToChannel(side, i));
      ready.set(loop, buffer); asked.delete(loop);
      hear(want);
    },
  });
  worker.postMessage(name);
}
/** Recordings take a lot of memory once they are unpacked, so the ones not heard for the longest are let go. */
function forget(): void {
  const idle = [...ready.keys()].filter((n) => isTape(n) && !live.has(n) && !(n === 'rain' && live.has('drizzle')) && !(n in want));
  for (const n of idle.slice(0, Math.max(0, idle.length - READY))) ready.delete(n);
}

function start(c: AudioContext, name: Source): void {
  let players: AudioScheduledSourceNode[], ended = (): void => {};
  const gain = c.createGain();
  gain.gain.value = 0;
  if (name in BEATS) {
    const join = c.createChannelMerger(2), apart = BEATS[name as Beat] / 2;
    players = [-apart, apart].map((d, ear) => { const o = c.createOscillator(); o.frequency.value = CARRIER + d; o.connect(join, 0, ear); o.start(); return o; });
    join.connect(gain);
    ended = () => join.disconnect();
  } else {
    const loop = name === 'drizzle' ? 'rain' : (name as Loop | Tape), buffer = ready.get(loop);
    if (!buffer) { ask(loop); return; }
    // Used again, so it is the last to be let go.
    ready.delete(loop); ready.set(loop, buffer);
    const p = c.createBufferSource(); p.buffer = buffer; p.loop = true; p.connect(gain);
    const long = isTape(loop) ? TAPES[loop] : buffer.duration, first = isTape(loop) ? EDGE : 0;
    // The file has a second of the loop to spare on both sides, so the turn is never at the edge, where MP3 leaves a gap.
    p.loopStart = first; p.loopEnd = first + long;
    const isMusic = name === 'song' || name === 'music';
    const from = isMusic ? spots[name] : Math.random() * long, at = c.currentTime;
    p.start(0, first + from);
    if (isMusic) {
      anchors.set(name, { from, at, long });
      ended = () => { spots[name] = islandPosition(name); anchors.delete(name); };
    }
    players = [p];
  }
  gain.connect(mixOutput(c));
  live.set(name, { gain, ending: 0, stop: () => { ended(); for (const p of players) { p.stop(); p.disconnect(); } gain.disconnect(); live.delete(name); forget(); } });
}

/** Fade to this mix. Safe to call at any time with the same mix. */
// Source trims precede the shared compressor. Keep the user's mixer values intact.
export function layerGain(name: Source, level: number): number {
  const trim = name === 'waves' ? 0.71 : name === 'rain' || name === 'drizzle' ? 0.84 : name === 'fire' ? 0.5 : 1;
  return level ** 2 * (name in BEATS ? 0.16 : 2.2) * trim;
}

let personalSession = false;
export function hear(mix: Partial<Record<Source, number>>, personal = personalSession): void {
  want = mix; personalSession = personal;
  if (!ctx) return; // nothing may play before the first tap; that tap calls again
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  // On an iPhone the sounds someone chose play even with the ring switch off. The song alone respects the switch, and other music goes on.
  if (session) session.type = personal || Object.keys(mix).some((k) => k !== 'song' && k !== 'drizzle') ? 'playback' : 'song' in mix ? 'ambient' : 'auto';
  for (const name of Object.keys(mix) as Source[]) if (!live.has(name)) start(ctx, name);
  for (const [name, l] of live) {
    const loud = mix[name];
    // Ears hear in steps of double, so the slider is squared. The bare tone is far louder than anything else at the same number.
    l.gain.gain.setTargetAtTime(loud === undefined ? 0 : layerGain(name, loud), ctx.currentTime, loud === undefined ? 0.4 : l.gain.gain.value < 0.01 && !l.ending ? (name === 'song' ? 1.6 : 0.7) : 0.35);
    if (loud !== undefined) { clearTimeout(l.ending); l.ending = 0; } else l.ending ||= window.setTimeout(l.stop, 3500);
  }
}
