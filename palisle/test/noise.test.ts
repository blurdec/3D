import { describe, expect, it } from 'vitest';
import { LOOPS, RATE, render, SHAPE } from '../src/noise';

describe.each(LOOPS)('the %s loop', (loop) => {
  const [left, right] = render(loop), [seconds, level] = SHAPE[loop];
  const loud = (x: Float32Array): number => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
  it('is as long and as loud as it should be, and never clips', () => {
    for (const side of [left, right]) {
      expect(side.length).toBe(seconds * RATE);
      let peak = 0; for (const v of side) peak = Math.max(peak, Math.abs(v)); // NaN would stay out of the peak, so it is caught below
      expect(peak).toBeLessThanOrEqual(0.951);
      expect(loud(side) / level).toBeGreaterThan(0.5);
      expect(loud(side) / level).toBeLessThan(1.3);
    }
  });
  it('runs from its end into its start without a click', () => {
    for (const side of [left, right]) {
      const step = (i: number): number => Math.abs(side[(i + 1) % side.length]! - side[i % side.length]!);
      let near = 0; for (let i = 1; i <= 2000; i++) near = Math.max(near, step(side.length - 1 - i), step(i));
      expect(step(side.length - 1)).toBeLessThanOrEqual(near * 1.2);
      const part = 2400;
      expect(loud(side.subarray(0, part)) / loud(side.subarray(-part))).toBeGreaterThan(0.2);
      expect(loud(side.subarray(0, part)) / loud(side.subarray(-part))).toBeLessThan(5);
    }
  });
  it('is not the same in both ears', () => {
    let apart = 0; for (let i = 0; i < left.length; i += 7) apart = Math.max(apart, Math.abs(left[i]! - right[i]!));
    expect(apart).toBeGreaterThan(0.01);
  });
});
