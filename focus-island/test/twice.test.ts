import { expect, test } from 'vitest';
import { NEAR, QUICK, slipped, type Tap } from '../src/ui/twice';

const tap = (is: string, at = 0, x = 100, y = 100): Tap => ({ is, at, x, y });
test('a quick second tap does not reach the button that took the place of the first', () => {
  expect(slipped(tap('buy'), tap('pay', 150))).toBe(true);
  // Nothing was drawn yet since the first.
  expect(slipped(tap('buy', Infinity), tap('pay', 9000))).toBe(true);
  expect(slipped(tap('leave'), tap('sure, leave', QUICK - 1, 105, 98))).toBe(true);
});
test('everything else goes through', () => {
  expect(slipped(undefined, tap('buy'))).toBe(false);
  expect(slipped(tap('+'), tap('+', 90))).toBe(false);
  expect(slipped(tap('buy'), tap('pay', QUICK))).toBe(false);
  expect(slipped(tap('1'), tap('2', 120, 100 + NEAR))).toBe(false);
});
