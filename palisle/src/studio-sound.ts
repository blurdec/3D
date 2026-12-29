/*
 * What one note of each instrument sounds like, worked out sample by sample. No audio here, so it can be tested.
 * Strings are plucked (Karplus-Strong), the others are built from the tones a struck string, tine or bar gives.
 */
import type { Instrument } from './studio';

/** The drum pads, and the note each one is saved and sent as. The first four keep what older takes mean. */
export const PADS = [['kick', 36], ['snare', 37], ['hat', 38], ['tom', 39], ['clap', 88], ['cymbal', 89]] as const;
export type Pad = typeof PADS[number][0];
export const padOf = (note: number): Pad => (note === 88 ? 'clap' : note === 89 ? 'cymbal' : PADS[((note - 36) % 4 + 4) % 4]![0]);

type Partial = readonly [ratio: number, level: number, decay: number];
/** ratio to the note, loudness, and the seconds it takes to fade. */
const STRUCK: Record<'piano' | 'kalimba' | 'xylophone', readonly Partial[]> = {
  piano: [[1, .6, 2.2], [1.003, .3, 1.8], [2.004, .28, 1.0], [3.014, .16, .7], [4.04, .09, .42], [5.08, .06, .25], [6.15, .035, .16]],
  kalimba: [[1, .9, .95], [5.9, .34, .2], [12.4, .16, .08]],
  xylophone: [[1, .8, .3], [3, .5, .09], [6.3, .22, .04]],
};
const TAU = Math.PI * 2;

export function render(instrument: Instrument, note: number, rate: number): Float32Array<ArrayBuffer> {
  let seed = 2785113 + note * 317 + instrument.length * 7919;
  const noise = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 31 - 1; };
  const data = instrument === 'drums' ? drum(padOf(note), rate, noise) : instrument === 'guitar' || instrument === 'ukulele' ? pluck(instrument, note, rate, noise) : struck(instrument, note, rate, noise);
  // As loud as each other, with no click at either end.
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const gain = .9 / (peak || 1);
  for (let i = 0; i < data.length; i++) data[i] = data[i]! * gain * Math.min(1, i / 24, (data.length - 1 - i) / 240);
  return data;
}

const pitch = (note: number): number => 440 * 2 ** ((note - 69) / 12);
const blank = (seconds: number, rate: number): Float32Array<ArrayBuffer> => new Float32Array(Math.ceil(seconds * rate));

/** A plucked string: a burst of noise going round a delay line that loses its brightness. */
function pluck(kind: 'guitar' | 'ukulele', note: number, rate: number, noise: () => number): Float32Array<ArrayBuffer> {
  const guitar = kind === 'guitar';
  // A guitar is written an octave above where it sounds.
  const f = pitch(note) / (guitar ? 2 : 1), out = blank(guitar ? 2.4 : .9, rate), period = rate / f - .5, whole = Math.floor(period), part = period - whole;
  // Steel is sharp and bright, nylon is soft. Where the string is plucked takes some tones out.
  const soft = guitar ? .18 : .62, where = Math.round(period * (guitar ? .13 : .42));
  const burst = blank(period / rate + 2 / rate, rate);
  let smooth = 0;
  for (let i = 0; i < burst.length; i++) { smooth = smooth * soft + noise() * (1 - soft); burst[i] = smooth; }
  const keep = Math.exp(-6.9 / (f * (guitar ? 3.2 : .85)));
  for (let i = 0; i < out.length; i++) {
    const fed = i < burst.length ? burst[i]! - (i >= where ? burst[i - where]! : 0) : 0;
    const a = i - whole >= 0 ? out[i - whole]! : 0, b = i - whole - 1 >= 0 ? out[i - whole - 1]! : 0, c = i - whole - 2 >= 0 ? out[i - whole - 2]! : 0;
    const back = a * (1 - part) + b * part, before = b * (1 - part) + c * part;
    out[i] = fed + keep * .5 * (back + before);
  }
  return out;
}

function struck(kind: 'piano' | 'kalimba' | 'xylophone', note: number, rate: number, noise: () => number): Float32Array<ArrayBuffer> {
  // A xylophone sounds an octave above where it is written.
  const f = pitch(note) * (kind === 'xylophone' ? 2 : 1), tones = STRUCK[kind].filter((t) => t[0] * f < rate / 2);
  const out = blank(Math.max(...tones.map((t) => t[2])) * 1.3, rate);
  // The felt hammer thumps, the wooden mallet knocks, the thumb nail ticks.
  const [hit, fast, dull] = kind === 'piano' ? [.22, 55, .9] : kind === 'xylophone' ? [.6, 320, .1] : [.16, 500, 0];
  let smooth = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    smooth = smooth * dull + noise() * (1 - dull);
    let v = smooth * hit * Math.exp(-fast * t);
    for (const [ratio, level, decay] of tones) v += Math.sin(TAU * f * ratio * t) * level * Math.exp(-5 * t / decay);
    out[i] = v;
  }
  return out;
}

function drum(pad: Pad, rate: number, noise: () => number): Float32Array<ArrayBuffer> {
  const out = blank({ kick: .45, snare: .28, hat: .09, tom: .42, clap: .26, cymbal: 1.3 }[pad], rate);
  let low = 0, lower = 0, phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, n = noise();
    low = low * .7 + n * .3; lower = lower * .93 + n * .07;
    const high = n - low;
    if (pad === 'kick' || pad === 'tom') {
      const [from, to, fall] = pad === 'kick' ? [150, 46, 28] : [230, 118, 12];
      phase += TAU * (to + (from - to) * Math.exp(-fall * t)) / rate;
      out[i] = Math.sin(phase) * Math.exp(-t * (pad === 'kick' ? 9 : 10)) + low * .2 * Math.exp(-90 * t);
    } else if (pad === 'snare') out[i] = high * .9 * Math.exp(-17 * t) + Math.sin(TAU * 188 * t) * .45 * Math.exp(-28 * t);
    else if (pad === 'hat') out[i] = high * Math.exp(-52 * t);
    else if (pad === 'clap') out[i] = (low - lower) * (t < .033 ? Math.exp(-300 * (t % .011)) : Math.exp(-22 * (t - .033)));
    else out[i] = (high * .7 + [3140, 4270, 5410, 6730, 8190].reduce((v, f) => v + Math.sin(TAU * f * t), 0) * .09) * Math.exp(-3.6 * t);
  }
  return out;
}
