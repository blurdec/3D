/*
 * The sounds of the island, worked out from numbers: no recordings. Each is a stereo loop whose
 * end runs into its own start, so it can play for hours without a seam.
 */

export const LOOPS = ['waves', 'rain', 'birds', 'night', 'fire', 'music'] as const;
export type Loop = (typeof LOOPS)[number];
export type Stereo = [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>];

export const RATE = 24_000;
/** Seconds before each loop repeats, and how loud it is on average. */
export const SHAPE: Record<Loop, readonly [seconds: number, level: number]> = {
  waves: [36, 0.1], rain: [20, 0.075], birds: [40, 0.03], night: [32, 0.035], fire: [24, 0.06], music: [64, 0.075],
};
const FADE = RATE;
const TAU = Math.PI * 2;

/** The same numbers every time, so a loop sounds the same on every visit. */
function dice(seed: number): () => number {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
type Dice = () => number;

/** Noise between two pitches, folded so its end meets its start. */
function hiss(n: number, low: number, high: number, roll: Dice): Float32Array {
  const x = new Float32Array(n + FADE), a = 1 - Math.exp((-TAU * high) / RATE), b = 1 - Math.exp((-TAU * low) / RATE);
  let p = 0, q = 0, r = 0;
  // The first tenth of a second lets the filters settle.
  for (let i = -2400; i < x.length; i++) { p += a * (roll() * 2 - 1 - p); q += a * (p - q); r += b * (q - r); if (i >= 0) x[i] = q - r; }
  for (let i = 0; i < FADE; i++) { const t = (i / FADE) * (Math.PI / 2); x[i] = x[i]! * Math.sin(t) + x[n + i]! * Math.cos(t); }
  return x.subarray(0, n);
}

/** Add one sound at a moment, wrapped around the end of the loop. `pan` runs from −1, left, to 1, right. */
function drop([l, r]: Stereo, at: number, seconds: number, pan: number, wave: (t: number) => number): void {
  const n = l.length, from = Math.floor(at * RATE), many = Math.floor(seconds * RATE), a = Math.cos(((pan + 1) * Math.PI) / 4), b = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < many; i++) { const k = (from + i) % n, v = wave(i / RATE); l[k]! += v * a; r[k]! += v * b; }
}
/** A sound and two fainter copies from the other side, as if it came back off the trees. */
function far(out: Stereo, at: number, seconds: number, pan: number, wave: (t: number) => number): void {
  drop(out, at, seconds, pan, wave);
  drop(out, at + 0.13, seconds, -pan * 0.8, (t) => wave(t) * 0.24);
  drop(out, at + 0.29, seconds, pan * 0.5, (t) => wave(t) * 0.1);
}

const MAKE: Record<Loop, (out: Stereo, seconds: number, roll: Dice) => void> = {
  waves(out, seconds, roll) {
    const starts = [0.5, 9.3, 17.6, 27.2], heights = [1, 0.72, 0.9, 0.62];
    out.forEach((side, ear) => {
      const n = side.length, deep = hiss(n, 40, 420, roll), wash = hiss(n, 500, 3200, roll), foam = hiss(n, 2600, 9000, roll);
      for (let i = 0; i < n; i++) {
        let swell = 0, after = 0;
        starts.forEach((s, w) => {
          const t = (i / RATE - s - ear * 0.35 + seconds) % seconds, h = heights[w]!;
          swell += h * (t < 3.4 ? (t / 3.4) ** 2.2 : Math.exp(-(t - 3.4) / 1.7));
          after += h * (t < 3.6 ? 0 : (1 - Math.exp(-(t - 3.6) * 2.5)) * Math.exp(-(t - 3.6) / 2.6));
        });
        side[i] = deep[i]! * (0.8 + 1.5 * swell) + wash[i]! * (0.07 + 0.8 * swell ** 1.6) + foam[i]! * (0.03 + 0.42 * after + 0.2 * swell ** 3);
      }
    });
  },
  rain(out, seconds, roll) {
    for (const side of out) { const n = side.length, fall = hiss(n, 700, 7000, roll), roof = hiss(n, 90, 480, roll); for (let i = 0; i < n; i++) side[i] = (fall[i]! * 0.62 + roof[i]! * 0.5) * (1 + 0.12 * Math.sin((TAU * 3 * i) / n)); }
    for (let i = 0; i < seconds * 48; i++) {
      const hz = 800 + roll() ** 2 * 4200, die = 0.003 + roll() * 0.011, loud = 0.02 + 0.3 * roll() ** 5;
      drop(out, roll() * seconds, die * 6, roll() * 1.8 - 0.9, (t) => loud * Math.sin(TAU * hz * t * (1 + t * 4)) * Math.exp(-t / die));
    }
  },
  birds(out, seconds, roll) {
    for (const side of out) { const n = side.length, leaves = hiss(n, 350, 2600, roll); for (let i = 0; i < n; i++) { const t = (TAU * i) / n; side[i] = leaves[i]! * (0.075 + 0.035 * Math.sin(2 * t + 1) + 0.02 * Math.sin(5 * t)); } }
    /** One note that slides from one pitch to another. */
    const note = (from: number, to: number, long: number, loud: number, shake = 0) => (t: number): number => {
      const k = t / long, turn = TAU * (from * t + ((to - from) * t * k) / 2) + (shake ? (shake / 24) * Math.sin(TAU * 24 * t) : 0);
      return loud * Math.sin(Math.PI * k) ** 1.4 * (Math.sin(turn) + 0.12 * Math.sin(2 * turn));
    };
    const songs = [
      (at: number, pan: number, loud: number) => { const many = 3 + Math.floor(roll() * 3), hz = 3600 + roll() * 700; for (let i = 0; i < many; i++) far(out, at + i * 0.17, 0.1, pan, note(hz - i * 110 + 500, hz - i * 110 - 300, 0.1, loud)); },
      (at: number, pan: number, loud: number) => { const hz = 4600 + roll() * 500; for (let i = 0; i < 11; i++) far(out, at + i * 0.062, 0.045, pan, note(hz, hz + (i % 2 ? 420 : -260), 0.045, loud * 0.6 * Math.sin((Math.PI * (i + 1)) / 12))); },
      (at: number, pan: number, loud: number) => { far(out, at, 0.34, pan, note(2700, 3050, 0.34, loud * 0.8, 260)); far(out, at + 0.42, 0.22, pan, note(3300, 2500, 0.22, loud * 0.8)); },
      (at: number, pan: number, loud: number) => { for (const [i, hz] of [640, 640, 540].entries()) far(out, at + i * 0.42, 0.3, pan, note(hz + 30, hz - 25, 0.3, loud * 0.7)); },
    ];
    for (let at = 1; at < seconds - 1; at += 1.6 + roll() * 2.6) songs[Math.floor(roll() * songs.length)]!(at, roll() * 1.7 - 0.85, 0.05 + 0.1 * roll() ** 1.5);
  },
  night(out, seconds, roll) {
    for (const side of out) { const n = side.length, air = hiss(n, 120, 900, roll); for (let i = 0; i < n; i++) side[i] = air[i]! * (0.12 + 0.04 * Math.sin((TAU * 2 * i) / n)); }
    for (const [hz, every, pan, loud, beats] of [[4250, 0.64, -0.75, 0.075, 3], [4680, 0.8, 0.6, 0.055, 4], [3900, 1.28, 0.1, 0.04, 2]] as const) {
      for (let i = 0; i < Math.round(seconds / every); i++) {
        // Each cricket goes quiet now and then.
        const level = loud * Math.min(1, Math.max(0, 0.75 + Math.sin((TAU * 3 * i * every) / seconds + hz)));
        if (level) for (let b = 0; b < beats; b++) drop(out, i * every + b * 0.038 + roll() * 0.004, 0.026, pan, (t) => level * Math.sin((Math.PI * t) / 0.026) ** 1.5 * Math.sin(TAU * hz * t));
      }
    }
  },
  fire(out, seconds, roll) {
    const flame = hiss(out[0].length, 0.4, 3, roll);
    for (const side of out) { const n = side.length, deep = hiss(n, 45, 260, roll), air = hiss(n, 500, 2600, roll); for (let i = 0; i < n; i++) { const f = 1 + Math.max(-0.7, Math.min(1.4, flame[i]! * 45)); side[i] = deep[i]! * 0.8 * f + air[i]! * 0.055 * f; } }
    for (let at = 0; at < seconds; at += 0.02 - Math.log(1 - roll()) * 0.13) {
      const loud = 0.05 + 0.95 * roll() ** 5, die = 0.0006 + roll() * 0.0032, hz = 900 + roll() * 3600, pan = roll() * 1.2 - 0.6;
      drop(out, at, die * 7, pan, (t) => loud * Math.exp(-t / die) * (0.6 * Math.sin(TAU * hz * t) + 0.7 * (roll() * 2 - 1)));
    }
  },
  music(out, seconds, roll) {
    const hz = (note: number): number => 440 * 2 ** ((note - 69) / 12), bar = seconds / 8;
    const chords = [[48, 55, 64, 71], [45, 55, 60, 67], [41, 57, 60, 64], [43, 55, 62, 69], [48, 55, 62, 64], [40, 55, 59, 67], [41, 53, 60, 69], [43, 53, 59, 62]];
    chords.forEach((chord, i) => chord.forEach((note, k) => {
      const f = hz(note), long = bar + 3.4, loud = k ? 0.05 : 0.075;
      drop(out, i * bar, long, (k - 1.5) * 0.4, (t) => loud * Math.min(1, t / 2.6) ** 1.5 * Math.min(1, (long - t) / 3.4) ** 1.5 * (Math.sin(TAU * f * t) + 0.6 * Math.sin(TAU * f * 1.0022 * t + k) + 0.14 * Math.sin(TAU * 2 * f * t)));
    }));
    // A few soft keys over the chords, never the same bar twice.
    const keys = [72, 74, 76, 79, 81, 84];
    let last = 2;
    for (let b = 0; b < seconds; b++) if (roll() < (b % 8 === 0 ? 0.9 : 0.4)) {
      last = Math.min(5, Math.max(0, last + Math.floor(roll() * 5) - 2));
      const f = hz(keys[last]!), loud = 0.05 + roll() * 0.05;
      far(out, b + (roll() < 0.25 ? 0.5 : 0), 2.6, roll() * 0.9 - 0.45, (t) => loud * Math.min(1, t / 0.006) * (Math.exp(-t / 0.65) * Math.sin(TAU * f * t) + 0.22 * Math.exp(-t / 0.22) * Math.sin(TAU * 2 * f * t) + 0.08 * Math.exp(-t / 0.07) * Math.sin(TAU * 4 * f * t)));
    }
  },
};

export function render(loop: Loop): Stereo {
  const [seconds, level] = SHAPE[loop], n = seconds * RATE, out: Stereo = [new Float32Array(n), new Float32Array(n)];
  MAKE[loop](out, seconds, dice(LOOPS.indexOf(loop) * 977 + 11));
  let sum = 0, peak = 0;
  for (const side of out) for (const v of side) { sum += v * v; peak = Math.max(peak, Math.abs(v)); }
  const gain = Math.min(level / Math.sqrt(sum / n / 2), 0.95 / peak);
  for (const side of out) for (let i = 0; i < n; i++) side[i]! *= gain;
  return out;
}
