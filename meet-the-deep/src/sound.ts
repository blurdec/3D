/*
 * The sound of the water, made here from filtered noise: waves in the air, a muffled wash and
 * bubbles below, and less of everything the deeper you go. No audio files.
 */

import { cues } from './cues';

type Key = readonly [number, number];
/** How loud the sea is at a depth in metres. */
const LOUD: Key[] = [[0, 0.58], [30, 0.44], [100, 0.33], [220, 0.25], [480, 0.165], [1000, 0.1], [1900, 0.058], [4100, 0.026], [6000, 0.012]];
/** Where the high notes end, in hertz. Deep water keeps only the low ones. */
const DULL: Key[] = [[0, 900], [30, 620], [100, 480], [480, 330], [1000, 260], [6000, 150]];
const at = (keys: readonly Key[], x: number): number => {
  for (let i = 1; i < keys.length; i++) if (x <= keys[i]![0]) {
    const [a, u] = keys[i - 1]!, [b, v] = keys[i]!, t = Math.max(0, (x - a) / (b - a));
    return u * Math.pow(v / u, t);
  }
  return keys[keys.length - 1]![1];
};

/** A few seconds of stereo noise whose end runs smoothly into its start. */
function noise(ctx: BaseAudioContext, seconds: number, brown: boolean): AudioBuffer {
  const rate = ctx.sampleRate, n = Math.floor(seconds * rate), lap = Math.floor(rate * 0.5), buf = ctx.createBuffer(2, n, rate);
  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(n + lap), out = buf.getChannelData(ch);
    let a = 0, b = 0, c = 0, low = 0, sum = 0;
    for (let i = 0; i < raw.length; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { low = low * 0.996 + w * 0.06; raw[i] = low; }
      else { a = a * 0.99765 + w * 0.099046; b = b * 0.963 + w * 0.2965164; c = c * 0.57 + w * 1.0526913; raw[i] = a + b + c + w * 0.1848; }
      sum += raw[i]! * raw[i]!;
    }
    const k = 0.25 / Math.sqrt(sum / raw.length);
    for (let i = 0; i < n; i++) out[i] = raw[i]! * k;
    for (let i = 0; i < lap; i++) { const t = (i / lap) * Math.PI / 2; out[i] = (raw[i]! * Math.sin(t) + raw[n + i]! * Math.cos(t)) * k; }
  }
  return buf;
}

export interface Water { out: GainNode; set(metres: number, under: boolean, ease?: number): void; bubble(when: number): void; plunge(): void; click(when: number, loud: number, side: number): void; strike(when: number, near: number): void }

/** Wire the whole sea into one node. Works in an offline context too, which is how it is measured. */
export function buildWater(ctx: BaseAudioContext): Water {
  const pink = noise(ctx, 11, false), brown = noise(ctx, 13, true);
  const gain = (v: number, to: AudioNode | AudioParam) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to as AudioNode); return g; };
  const filter = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
  const play = (buffer: AudioBuffer, rate: number, to: AudioNode) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * buffer.duration); };
  /** A slow, uneven swell on a gain: periods that never line up. */
  const swell = (g: GainNode, ...waves: [hertz: number, amount: number][]) => { for (const [f, a] of waves) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(gain(a, g.gain)); o.start(); } };

  const out = ctx.createGain(); out.gain.value = 1;
  const air = gain(1, out), sea = gain(0, out);

  // Above: rollers, the hiss of their crests, and small water lapping close by.
  const roll = gain(0.50, air); swell(roll, [0.105, 0.24], [0.067, 0.14]);
  play(pink, 0.9, filter('highpass', 110, 0.5, filter('lowpass', 1300, 0.4, roll)));
  const hiss = gain(0.16, air); swell(hiss, [0.105, 0.09], [0.043, 0.05]);
  play(pink, 1.13, filter('bandpass', 3400, 0.5, hiss));
  const lap = gain(0.34, air); swell(lap, [0.39, 0.14], [0.23, 0.12]);
  play(brown, 1.2, filter('bandpass', 420, 0.8, lap));

  // Below: the same sea heard through the water.
  const dull = filter('lowpass', 900, 0.5, sea);
  const deep = gain(0.62, dull); swell(deep, [0.071, 0.14], [0.031, 0.10]);
  play(brown, 0.8, deep);
  const wash = gain(0.55, dull); swell(wash, [0.105, 0.2], [0.059, 0.12]);
  play(pink, 0.6, filter('bandpass', 300, 0.6, wash));

  // Large, dark and empty: the space that single sounds ring out into.
  const hall = ctx.createConvolver(), tail = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 4), ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = tail.getChannelData(ch); let low = 0;
    for (let i = 0; i < d.length; i++) { const t = i / ctx.sampleRate; low += (Math.random() * 2 - 1 - low) * (0.05 + 0.4 * Math.exp(-t * 3)); d[i] = low * Math.exp(-t * 1.5) * Math.min(1, t * 60); }
  }
  hall.buffer = tail; hall.connect(gain(3.4, out));
  /** A short piece of noise through a filter, for clacks and rushes of water. */
  const puff = (buffer: AudioBuffer, when: number, len: number, type: BiquadFilterType, f: number, q: number, to: AudioNode) => {
    const s = ctx.createBufferSource(), g = gain(0, to), n = filter(type, f, q, g);
    s.buffer = buffer; s.connect(n); s.start(when, Math.random() * 8); s.stop(when + len + 0.02); s.onended = () => g.disconnect();
    return { level: g.gain, tone: n.frequency };
  };
  const thump = (when: number, from: number, down: number, len: number, v: number, to: AudioNode) => {
    const o = ctx.createOscillator(), g = gain(0, to);
    o.frequency.setValueAtTime(from, when); o.frequency.exponentialRampToValueAtTime(down, when + len);
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(v, when + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, when + len);
    o.connect(g); o.start(when); o.stop(when + len + 0.02); o.onended = () => g.disconnect();
  };

  return {
    out,
    /** A sperm whale's click: a sharp knock that repeats faintly inside its head, then echoes. */
    click(when, loud, side) {
      const pan = ctx.createStereoPanner(); pan.pan.value = side; pan.connect(gain(1.2, out)); pan.connect(gain(0.8, hall));
      for (let i = 0; i < 4; i++) {
        const t = when + i * 0.0062, v = loud * Math.pow(0.45, i), p = puff(pink, t, 0.012, 'bandpass', 2100, 1.1, pan);
        p.level.setValueAtTime(v * 7.5, t); p.level.exponentialRampToValueAtTime(0.0001, t + 0.011);
      }
      thump(when, 420, 150, 0.05, loud * 0.8, pan);
      setTimeout(() => pan.disconnect(), Math.max(0, when - ctx.currentTime) * 1000 + 6000);
    },
    /** The viperfish: a rush of water, then the jaws. */
    strike(when, near) {
      const bus = gain(near, out); bus.connect(gain(0.22, hall));
      const rush = puff(brown, when, 0.62, 'bandpass', 160, 0.7, bus), bite = when + 0.31;
      rush.level.setValueAtTime(0.0001, when); rush.level.exponentialRampToValueAtTime(1.5, bite - 0.02); rush.level.exponentialRampToValueAtTime(0.0001, when + 0.62);
      rush.tone.setValueAtTime(130, when); rush.tone.exponentialRampToValueAtTime(720, bite); rush.tone.exponentialRampToValueAtTime(110, when + 0.62);
      for (const [dt, f, v] of [[0, 1500, 1.5], [0.009, 2600, 0.9], [0.021, 1100, 1.0], [0.034, 1900, 0.5]] as const) {
        const c = puff(pink, bite + dt, 0.04, 'bandpass', f, 3.5, bus);
        c.level.setValueAtTime(v, bite + dt); c.level.exponentialRampToValueAtTime(0.0001, bite + dt + 0.038);
      }
      thump(bite, 170, 48, 0.24, 0.5, bus);
      setTimeout(() => bus.disconnect(), Math.max(0, when - ctx.currentTime) * 1000 + 6000);
    },
    set(metres, under, ease = 0.12) {
      const now = ctx.currentTime, loud = at(LOUD, metres);
      const to = (p: AudioParam, v: number) => { if (ease) p.setTargetAtTime(v, now, ease); else p.setValueAtTime(v, now); };
      to(air.gain, under ? 0 : 1); to(sea.gain, under ? loud : 0); to(dull.frequency, at(DULL, metres));
    },
    bubble(when) {
      const o = ctx.createOscillator(), f = 380 + Math.random() * 760, len = 0.06 + Math.random() * 0.1, v = 0.02 + Math.random() * 0.045;
      const pan = ctx.createStereoPanner(); pan.pan.value = Math.random() * 1.4 - 0.7; pan.connect(sea);
      const g = gain(0, pan);
      o.frequency.setValueAtTime(f, when); o.frequency.exponentialRampToValueAtTime(f * (1.5 + Math.random() * 0.5), when + len);
      g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(v, when + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, when + len);
      o.connect(g); o.start(when); o.stop(when + len + 0.02);
      o.onended = () => { g.disconnect(); pan.disconnect(); };
    },
    plunge() {
      const now = ctx.currentTime, s = ctx.createBufferSource(), g = gain(0, out), f = filter('lowpass', 2200, 0.6, g);
      s.buffer = pink; s.connect(f); f.frequency.setValueAtTime(2200, now); f.frequency.exponentialRampToValueAtTime(240, now + 0.9);
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.55, now + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
      s.start(now, Math.random() * 8); s.stop(now + 1.35); s.onended = () => g.disconnect();
      for (let i = 0; i < 16; i++) this.bubble(now + 0.12 + Math.random() * Math.random() * 1.7);
    },
  };
}

const VOLUME = 0.75;
let ctx: AudioContext | null = null, water: Water | null = null, master: GainNode | null = null;
let metres = 0, under = false, sentM = -1, sentU = false, nextBubble = 0, nextClick = 0, plunged = 0, sleep = 0;

/** Rests between a sperm whale's clicks, in seconds: a slow search, then a short call. */
const CLICKS = [0.62, 0.6, 0.63, 0.61, 0.6, 0.62, 2.6, 0.34, 0.34, 0.17, 0.17, 4.2];
let beat = 0;
function whale(now: number, m: number): void {
  const near = Math.min(1, Math.max(0, (m - 300) / 130)) * Math.min(1, Math.max(0, (760 - m) / 170));
  if (!near) { beat = 0; nextClick = now + 0.7; return; }
  if (now < nextClick - 0.06) return;
  const when = Math.max(now, nextClick);
  water!.click(when, near * (beat > 6 ? 0.2 : 0.3) * (0.85 + Math.random() * 0.3), cues.whaleAt);
  nextClick = when + CLICKS[beat]! * (0.97 + Math.random() * 0.06); beat = (beat + 1) % CLICKS.length;
}
cues.strike = (near) => {
  if (!water || !ctx || ctx.state !== 'running' || near <= 0) return;
  // Speakers lag a little behind the picture, so ask for it that much sooner.
  water.strike(ctx.currentTime + Math.max(0, 0.03 - (ctx.outputLatency || 0)), near * 0.8);
};

/** Every visit starts with sound; turning it off lasts until the page is opened again. */
let want = true;
const Ctx = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
const listeners: (() => void)[] = [];
const tell = () => { for (const f of listeners) f(); };

export const sound = {
  supported: !!Ctx,
  /** Audible right now. */
  get on(): boolean { return want && ctx?.state === 'running'; },
  /** Wanted, but the browser is holding it back until the visitor clicks, taps or presses a key. */
  get waiting(): boolean { return want && ctx?.state !== 'running'; },
  onChange(f: () => void): void { listeners.push(f); },
  set(on: boolean): void {
    want = on;
    if (on) wake(); else hush();
    tell();
  },
  /** Follow the camera: depth, and whether it is under the waves. */
  follow(m: number, u: boolean): void {
    metres = m; under = u;
    if (!water || !ctx || ctx.state !== 'running') { sentM = -1; sentU = u; return; }
    const now = ctx.currentTime;
    if (u !== sentU && now - plunged > 1.5) { plunged = now; if (u) water.plunge(); }
    if (u !== sentU || Math.abs(m - sentM) > 0.4 + sentM * 0.004) { water.set(m, u); sentM = m; sentU = u; }
    if (u && m < 90 && now > nextBubble) { nextBubble = now + 0.25 + Math.random() * (0.8 + m * 0.03); if (nextBubble - now < 0.5) water.bubble(now + 0.05); water.bubble(now + 0.02); }
    whale(now, m);
  },
};

function wake(): void {
  if (!Ctx) return;
  clearTimeout(sleep);
  if (!ctx) {
    ctx = new Ctx({ latencyHint: 'balanced' });
    ctx.onstatechange = () => { if (ctx!.state === 'running') raise(); tell(); };
  }
  if (ctx.state === 'running') raise(); else void ctx.resume().catch(() => {});
}
function raise(): void {
  if (!ctx || !want || document.hidden) return;
  if (!water) {
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    water = buildWater(ctx); water.out.connect(master); water.set(metres, under, 0);
  }
  master!.gain.cancelScheduledValues(ctx.currentTime); master!.gain.setTargetAtTime(VOLUME, ctx.currentTime, 0.5);
}
function hush(): void {
  if (!ctx) return;
  if (master) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.08); }
  clearTimeout(sleep); sleep = window.setTimeout(() => { void ctx?.suspend(); }, 450);
}

/** Start with the page when the browser allows it, otherwise at the first click, tap or key. */
export function startSound(button: HTMLElement): void {
  if (!Ctx) return;
  if (want) wake();
  const first = (e: Event) => {
    if (button.contains(e.target as Node)) return; // the button decides for itself
    if (want && ctx?.state !== 'running') wake();
  };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) addEventListener(e, first, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); else if (want) wake(); });
}
