import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { milestones, scenery } from '../src/scenery';

test('offline island photos never preview a later milestone', () => {
  for (const n of milestones) {
    expect(scenery(n)).toBe(`/i/grow-${n}-640.webp`);
    expect(existsSync('public' + scenery(n))).toBe(true);
    if (n) expect(scenery(n - 1)).not.toBe(scenery(n));
  }
  expect(scenery(5000)).toBe(scenery(320));
});
