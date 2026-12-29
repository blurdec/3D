import { describe, expect, it } from 'vitest';
import { INSTRUMENTS, isNote } from '../src/studio';
import { PADS, padOf, render } from '../src/studio-sound';

const RATE = 32_000;
/** How long it can be heard, and how bright it is, from how often the wave crosses zero. */
function heard(data: Float32Array): { seconds: number; bright: number } {
  let last = 0, crossings = 0;
  for (let i = 0; i < data.length; i++) if (Math.abs(data[i]!) > .03) last = i;
  for (let i = 1; i <= last; i++) if ((data[i - 1]! < 0) !== (data[i]! < 0)) crossings++;
  return { seconds: last / RATE, bright: crossings / (last / RATE) };
}
/** Two sounds differ when one lasts or is bright half as much again as the other. */
const differ = (a: Float32Array, b: Float32Array): boolean => {
  const x = heard(a), y = heard(b), far = (p: number, q: number) => Math.max(p, q) / Math.min(p, q) > 1.4;
  return far(x.seconds, y.seconds) || far(x.bright, y.bright);
};

describe('the sound of the studio', () => {
  it('gives every instrument a voice of its own', () => {
    const all = INSTRUMENTS.filter((i) => i !== 'drums').map((i) => [i, render(i, 60, RATE)] as const);
    for (const [i, [a, x]] of all.entries()) for (const [b, y] of all.slice(i + 1)) expect(differ(x, y), `${a} and ${b}`).toBe(true);
  });
  it('gives every drum pad a sound of its own, saved as a note the studio accepts', () => {
    const all = PADS.map(([pad, note]) => { expect(isNote(note)).toBe(true); expect(padOf(note)).toBe(pad); return [pad, render('drums', note, RATE)] as const; });
    for (const [i, [a, x]] of all.entries()) for (const [b, y] of all.slice(i + 1)) expect(differ(x, y), `${a} and ${b}`).toBe(true);
  });
  it('keeps what a drum note in an older take meant', () => {
    expect([48, 49, 50, 51, 60].map(padOf)).toEqual(['kick', 'snare', 'hat', 'tom', 'kick']);
  });
  it('is never silent, never too loud, and ends at nothing', () => {
    for (const i of INSTRUMENTS) for (const note of [36, 60, 84, 96]) {
      const data = render(i, note, RATE);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v));
      expect(Number.isFinite(peak) && peak > .5 && peak <= .91, `${i} ${note}`).toBe(true);
      expect(data[0] === 0 && data.at(-1) === 0).toBe(true);
    }
  });
});
