/*
 * The sounds of the island, worked out from numbers: no recordings. Each is a stereo loop whose
 * end runs into its own start, so it can play for hours without a seam.
 */

export const LOOPS = ['waves', 'rain', 'birds', 'night', 'fire', 'music', 'song'] as const;
export type Loop = (typeof LOOPS)[number];
export type Stereo = [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>];

export const RATE = 24_000;
/** Seconds before each loop repeats, and how loud it is on average. */
export const SHAPE: Record<Loop, readonly [seconds: number, level: number]> = {
  waves: [36, 0.1], rain: [20, 0.075], birds: [40, 0.03], night: [32, 0.035], fire: [24, 0.06], music: [64, 0.075], song: [96, 0.07],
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

/** Keep one note and add it wherever it is played, so a long piece takes a moment and not a minute. */
function player(out: Stereo, seconds: number, wave: (hz: number, t: number) => number): (at: number, note: number, loud: number, pan: number) => void {
  const kept = new Map<number, Float32Array>(), many = Math.floor(seconds * RATE), [l, r] = out, n = l.length;
  return (at, note, loud, pan) => {
    let one = kept.get(note);
    if (!one) { one = new Float32Array(many); const hz = 440 * 2 ** ((note - 69) / 12); for (let i = 0; i < many; i++) one[i] = wave(hz, i / RATE) * Math.min(1, (many - i) / 1200); kept.set(note, one); }
    const from = Math.floor(at * RATE) + n, a = loud * Math.cos(((pan + 1) * Math.PI) / 4), b = loud * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < many; i++) { const k = (from + i) % n; l[k]! += one[i]! * a; r[k]! += one[i]! * b; }
  };
}
/** A small wooden room. It is walked through twice, so the end of the loop rings on into its start. */
function room(dry: Stereo, much: number): Stereo {
  const n = dry[0].length, COMBS = [[887, 1013, 1129, 1277], [907, 1031, 1151, 1259]] as const, PASS = [[241, 83], [263, 89]] as const;
  return dry.map((side, ear) => {
    const wet = new Float32Array(n), combs = COMBS[ear]!.map((d) => ({ line: new Float32Array(d), i: 0, dull: 0 })), pass = PASS[ear]!.map((d) => ({ line: new Float32Array(d), i: 0 })), other = dry[1 - ear]!;
    for (let k = -n; k < n; k++) {
      const x = side[(k + n) % n]! * 0.8 + other[(k + n) % n]! * 0.2;
      let sum = 0;
      for (const c of combs) { const y = c.line[c.i]!; c.dull += 0.42 * (y - c.dull); c.line[c.i] = x + c.dull * 0.83; c.i = (c.i + 1) % c.line.length; sum += y; }
      for (const p of pass) { const y = p.line[p.i]!, v = sum + y * 0.5; p.line[p.i] = v; p.i = (p.i + 1) % p.line.length; sum = y - v * 0.5; }
      if (k >= 0) wet[k] = side[k]! + sum * much;
    }
    return wet;
  }) as Stereo;
}

/* The song of the island, written for it: four parts of eight bars, 80 beats a minute. Notes are in C and sound a little higher. */
const KEY = 3;
/** The lowest note, then the chord above it. */
const CHORD = {
  C: [36, 60, 64, 67, 71], Em: [40, 59, 62, 67, 71], F: [41, 57, 60, 64, 69], G: [43, 59, 62, 67, 69], Am: [45, 57, 60, 64, 67], Dm: [38, 57, 60, 65, 69], Gs: [43, 57, 60, 65, 67], Fm: [41, 56, 60, 62, 68], CE: [40, 60, 64, 67, 72], C6: [36, 57, 60, 64, 67],
} as const satisfies Record<string, readonly number[]>;
type Chord = keyof typeof CHORD;
/** One bar: its chord, a second one for its other half if it has one, and the tune as [beat, note] pairs. */
type Bar = readonly [chord: Chord, half: Chord | undefined, tune: readonly (readonly [beat: number, note: number])[]];
const A1: readonly Bar[] = [['C', , [[0, 79], [1, 76], [1.5, 74], [2, 72], [3, 74]]], ['Em', , [[0, 76], [1.5, 79], [2, 71]]], ['F', , [[0, 69], [1, 72], [1.5, 74], [2, 76], [3, 72]]]];
const SONG: readonly Bar[] = [
  ...A1, ['G', , [[0, 74], [2, 67]]],
  ['C', , [[0, 79], [1, 76], [1.5, 74], [2, 72], [3, 76]]], ['Am', , [[0, 81], [1.5, 79], [2, 76]]], ['Dm', 'G', [[0, 77], [1, 76], [1.5, 74], [2, 71], [3, 74]]], ['C6', , [[0, 72], [2.5, 79], [3, 84]]],
  ...A1, ['G', , [[0, 74], [1.5, 71], [2, 74]]],
  ['C', , [[0, 76], [0.5, 79], [1, 81], [2, 79], [3, 76]]], ['Am', , [[0, 84], [1, 83], [1.5, 81], [2, 79]]], ['Dm', 'G', [[0, 77], [0.5, 81], [1, 79], [2, 74], [3, 71]]], ['C6', , [[0, 72], [1, 76], [2, 79]]],
  ['F', , [[0, 81], [1.5, 84], [2, 81], [3, 79]]], ['G', , [[0, 79], [1.5, 83], [2, 79], [3, 74]]], ['Em', , [[0, 79], [1, 76], [1.5, 79], [2, 83]]], ['Am', , [[0, 81], [2, 76]]],
  ['F', , [[0, 77], [1, 81], [1.5, 79], [2, 77], [3, 76]]], ['Em', , [[0, 76], [1, 79], [2, 74], [3, 71]]], ['Dm', , [[0, 74], [0.5, 77], [1, 81], [2, 77], [3, 74]]], ['Gs', 'G', [[0, 79], [2, 74], [3, 71]]],
  ...A1, ['Fm', , [[0, 74], [1, 72], [2, 80]]],
  ['CE', , [[0, 79], [1, 76], [1.5, 72], [2, 76], [3, 79]]], ['Am', , [[0, 81], [1.5, 79], [2, 76]]], ['Dm', 'G', [[0, 77], [1, 76], [1.5, 74], [2, 74], [3, 71]]], ['C6', , [[0, 72], [1.5, 79], [2, 76], [3, 84]]],
];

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
  song(out, seconds, roll) {
    const beat = seconds / (SONG.length * 4), dry: Stereo = [new Float32Array(out[0].length), new Float32Array(out[1].length)];
    // A comb of steel teeth: the note, and high partials that are gone at once.
    const box = player(dry, 3.4, (f, t) => Math.min(1, t / 0.003) * (Math.exp(-t / 0.85) * Math.sin(TAU * f * t) + 0.3 * Math.exp(-t / 0.4) * Math.sin(TAU * 2.001 * f * t) + 0.13 * Math.exp(-t / 0.13) * Math.sin(TAU * 4.02 * f * t) + 0.05 * Math.exp(-t / 0.05) * Math.sin(TAU * 6.3 * f * t)));
    // Keys with felt on their hammers.
    const felt = player(dry, 2.4, (f, t) => Math.min(1, t / 0.014) * (Math.exp(-t / 0.6) * Math.sin(TAU * f * t) + 0.28 * Math.exp(-t / 0.3) * Math.sin(TAU * 2 * f * t) + 0.08 * Math.exp(-t / 0.15) * Math.sin(TAU * 3 * f * t)));
    const bass = player(dry, 2.2, (f, t) => Math.min(1, t / 0.02) * Math.exp(-t / 0.8) * (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * 2 * f * t) + 0.12 * Math.sin(TAU * 3 * f * t)));
    const long = beat * 4 + 2, air = player(dry, long, (f, t) => Math.min(1, t / 1.4) ** 1.5 * Math.min(1, (long - t) / 2) ** 1.5 * (Math.sin(TAU * f * t) + 0.7 * Math.sin(TAU * f * 1.0025 * t) + 0.1 * Math.sin(TAU * 2 * f * t)));
    const loose = (): number => (roll() - 0.5) * 0.02, by = (at: number): number => 0.9 + 0.2 * roll() + (at === 0 ? 0.1 : 0);
    SONG.forEach(([name, half, tune], n) => {
      const start = n * 4 * beat, one = CHORD[name], two = half ? CHORD[half] : one;
      for (const note of one.slice(1, 4)) air(start, note + KEY - (note > 64 ? 12 : 0), half ? 0.02 : 0.03, (note % 5) / 5 - 0.4);
      bass(start + loose(), one[0] + KEY, 0.2, 0); bass(start + 2 * beat + loose(), (half ? two[0] : one[0] + 7) + KEY, 0.13, 0);
      [1, 3, 4, 3, 2, 3, 4, 3].forEach((k, i) => {
        // Every other step a little late, and now and then one is left out.
        if (i && roll() < 0.14) return;
        felt(start + (i / 2 + (i % 2 ? 0.05 : 0)) * beat + loose(), (i < 4 ? one : two)[k as 1 | 2 | 3 | 4] + KEY, (i % 4 ? 0.055 : 0.075) * by(i), -0.3 + 0.1 * k);
      });
      for (const [at, note] of tune) box(start + at * beat + loose() + (at % 1 ? 0.04 * beat : 0), note + KEY, 0.17 * by(at), 0.12 + (note - 76) * 0.035);
    });
    room(dry, 0.075).forEach((side, i) => out[i]!.set(side));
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
