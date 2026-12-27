/*
 * What is worked out from numbers: the two pieces of music, and white, pink and brown noise, which are noise by
 * nature. Water, wind, animals and rooms are recordings (src/sounds). Each is a stereo loop whose end runs into
 * its own start, so it can play for hours without a seam.
 */

export const LOOPS = ['white', 'pink', 'brown', 'music', 'song'] as const;
export type Loop = (typeof LOOPS)[number];
export type Stereo = [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>];

export const RATE = 24_000;
/** Seconds before each loop repeats, and how loud it is on average. */
export const SHAPE: Record<Loop, readonly [seconds: number, level: number]> = {
  white: [20, 0.035], pink: [20, 0.05], brown: [24, 0.075], music: [64, 0.075], song: [96, 0.07],
};
const FADE = RATE;
const TAU = Math.PI * 2;

/** The same numbers every time, so a loop sounds the same on every visit. */
function dice(seed: number): () => number {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
type Dice = () => number;

/** An endless noise, cut so its end meets its start. */
function fold(n: number, next: () => number): Float32Array {
  const x = new Float32Array(n + FADE);
  // The first moments let a filter settle.
  for (let i = 0; i < 4800; i++) next();
  for (let i = 0; i < x.length; i++) x[i] = next();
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
  white(out, _, roll) { for (const side of out) side.set(fold(side.length, () => roll() * 2 - 1)); },
  pink(out, _, roll) {
    for (const side of out) {
      // Paul Kellet's filter: as much in every octave.
      let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0;
      side.set(fold(side.length, () => {
        const w = roll() * 2 - 1;
        a = 0.99886 * a + w * 0.0555179; b = 0.99332 * b + w * 0.0750759; c = 0.969 * c + w * 0.153852; d = 0.8665 * d + w * 0.3104856; e = 0.55 * e + w * 0.5329522; f = -0.7616 * f - w * 0.016898;
        const y = a + b + c + d + e + f + g + w * 0.5362; g = w * 0.115926;
        return y;
      }));
    }
  },
  brown(out, _, roll) { for (const side of out) { let y = 0; side.set(fold(side.length, () => (y = (y + 0.02 * (roll() * 2 - 1)) / 1.02))); } },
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
  MAKE[loop](out, seconds, dice((LOOPS.indexOf(loop) + 2) * 977 + 11));
  let sum = 0, peak = 0;
  for (const side of out) for (const v of side) { sum += v * v; peak = Math.max(peak, Math.abs(v)); }
  const gain = Math.min(level / Math.sqrt(sum / n / 2), 0.95 / peak);
  for (const side of out) for (let i = 0; i < n; i++) side[i]! *= gain;
  return out;
}
