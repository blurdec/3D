import { expect, test } from 'vitest';
import { layerGain } from '../src/sound';

test('source trims preserve silence, slider curve and shared rain balance', () => {
  for (const name of ['waves', 'rain', 'fire'] as const) {
    expect(layerGain(name, 0)).toBe(0);
    expect(layerGain(name, 1)).toBeLessThan(layerGain('forest', 1));
    expect(layerGain(name, 0.5)).toBeCloseTo(layerGain(name, 1) / 4);
  }
  expect(layerGain('rain', .8)).toBe(layerGain('drizzle', .8));
});
