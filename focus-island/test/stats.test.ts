import { describe, expect, it } from 'vitest';
import type { Day } from '../src/save';
import { dayKey, log, scale, streak, week } from '../src/stats';

const at = (d: number, h = 12): number => new Date(2026, 11, d, h).getTime();
const days = (...list: number[]): Record<string, Day> => list.reduce<Record<string, Day>>((all, d) => log(all, at(d), 25), {});

describe('statistics', () => {
  it('counts a round on the local day it ended', () => {
    const d = log(log({}, at(23, 0), 25), at(23, 23), 50);
    expect(d).toEqual({ '2026-12-23': { minutes: 75, rounds: 2 } });
    expect(dayKey(new Date(2027, 0, 1, 0, 0, 1).getTime())).toBe('2027-01-01');
  });
  it('counts days in a row', () => {
    expect(streak({}, at(23))).toBe(0);
    expect(streak(days(23), at(23))).toBe(1);
    expect(streak(days(20, 21, 22, 23), at(23))).toBe(4);
    expect(streak(days(19, 21, 22, 23), at(23))).toBe(3);
  });
  it('does not break the streak before today is over', () => {
    expect(streak(days(21, 22), at(23))).toBe(2);
    expect(streak(days(20, 21), at(23))).toBe(0);
  });
  it('counts across the end of a year', () => {
    const d = log(log({}, new Date(2026, 11, 31, 9).getTime(), 25), new Date(2027, 0, 1, 9).getTime(), 25);
    expect(streak(d, new Date(2027, 0, 1, 20).getTime())).toBe(2);
  });
  it('gives seven days ending today, empty ones too', () => {
    const w = week(days(17, 20, 23, 16), at(23));
    expect(w.map((d) => d.minutes)).toEqual([25, 0, 0, 25, 0, 0, 25]);
    expect(w.map((d) => d.date.getDate())).toEqual([17, 18, 19, 20, 21, 22, 23]);
  });
  it('picks a round top for the chart', () => {
    expect([0, 25, 60, 61, 130, 500, 900].map(scale)).toEqual([60, 60, 60, 120, 180, 600, 960]);
  });
});
