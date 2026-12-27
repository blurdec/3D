import { describe, expect, it } from 'vitest';
import { letters, unread } from '../src/letters';
import { choose } from '../src/pal';
import { empty, type Save } from '../src/save';
import { bornOf, isBirthday, lastTime, lines, real, temperOf } from '../src/temper';
import { fresh } from '../src/timer';
import { put } from '../src/things';

const at = (day: number, h = 10): number => new Date(2026, 0, day, h).getTime();
const with_ = (log: [number, number][], more: Partial<Save> = {}): Save => ({ ...empty(), rounds: log.length, log: log.map(([t, min]) => ({ at: t, min, sub: '' })), ...more });
const ids = (s: Save, now = at(400)): string[] => letters(s, now).map((l) => l.id).sort();

describe('letters', () => {
  it('nothing has happened yet, so nobody writes', () => { expect(letters(empty(), at(1))).toEqual([]); });
  it('come from what was done, each once', () => {
    const s = with_([[at(1), 25], [at(1, 12), 25], [at(1, 13), 25], [at(2), 25], [at(3), 25]]);
    expect(ids(s)).toEqual(['bond-cat-1', 'first', 'round-5']);
    expect(letters(s, at(400))[0]).toMatchObject({ id: 'round-5', who: 'cat', at: at(3) });
    expect(unread(s, at(400))).toBe(3);
    expect(unread({ ...s, things: put({}, 'read:first', 1, 5) }, at(400))).toBe(2);
  });
  it('are written by whoever was there', () => {
    const s = with_([[at(1), 25], [at(5), 60]]);
    s.pals = choose(s.pals, 'fox', at(2), at(1));
    expect(ids(s)).toEqual(['bond-fox-1', 'first']);
  });
  it('seven days in a row bring one, and a gap brings a kind one', () => {
    const week = Array.from({ length: 7 }, (_, i): [number, number] => [at(1 + i), 1]);
    expect(ids(with_(week))).toEqual(['first', 'round-5', 'run-7']);
    expect(ids(with_([...week, ...week.map(([t]): [number, number] => [t + 20 * 86_400_000, 1])]))).toEqual(['again-2026-01-21', 'first', 'round-5', 'run-7']);
  });
  it('rounds from before the times were kept do not shift the count', () => {
    expect(ids(with_([[at(1), 1]], { rounds: 40 }))).toEqual(['round-40']);
  });
  it('a birthday is written about every year, once the day is known', () => {
    const s = with_([[at(1), 25]], { things: put({}, 'pal:cat:born', '03-10', at(2)) });
    expect(ids(s, at(20))).toEqual(['first']);
    expect(ids(s, new Date(2026, 2, 10, 9).getTime())).toEqual(['born-cat-2026', 'first']);
    expect(ids(s, new Date(2027, 2, 11).getTime())).toEqual(['born-cat-2027', 'first']);
  });
  it('a day that does not exist is no birthday', () => {
    expect(['02-29', '12-31', '01-01'].every(real)).toBe(true); expect(['02-30', '13-01', '00-10', 'x', '1-1'].some(real)).toBe(false);
    expect(bornOf(put({}, 'pal:cat:born', '02-31', 1), 'cat')).toBeUndefined();
    expect(new Date(lastTime('02-29', new Date(2027, 5, 1).getTime())).getDate()).toBe(28);
    expect(isBirthday('03-10', new Date(2026, 2, 10, 1).getTime())).toBe(true); expect(isBirthday('03-10', new Date(2026, 2, 11, 1).getTime())).toBe(false);
  });
});
describe('temper', () => {
  it('is its own until someone picks another', () => {
    expect(temperOf({}, 'cat')).toBe('cuddly'); expect(temperOf(put({}, 'pal:cat:temper', 'calm', 1), 'cat')).toBe('calm'); expect(temperOf(put({}, 'pal:cat:temper', 'evil', 1), 'cat')).toBe('cuddly');
  });
  it('always has something to say', () => {
    const s = empty(), now = at(5);
    for (const phase of ['focus', 'short'] as const) for (const status of ['idle', 'running', 'paused'] as const) for (const hour of [1, 9, 13, 18]) for (const up of [true, undefined]) {
      const l = lines({ timer: { ...fresh(), phase, status, ...(up && { up }) }, phase, minutes: 3, today: 0, together: 0, hour, things: s.things, pals: s.pals, who: 'cat', now });
      expect(l.length).toBeGreaterThan(1); expect(l.join()).not.toMatch(/undefined|NaN/);
    }
  });
});
