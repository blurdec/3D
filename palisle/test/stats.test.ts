import { describe, expect, it } from 'vitest';
import type { Entry } from '../src/save';
import { bySubject, dayKey, daysOf, depth, long, month, note, scale, slots, streak, total, week, within } from '../src/stats';

const at = (d: number, h = 12, m = 0): number => new Date(2026, 11, d, h, m).getTime();
const log = (...list: number[]): Entry[] => list.reduce<Entry[]>((all, d) => note(all, at(d), 25, ''), []);
const days = (...list: number[]) => daysOf(log(...list));

describe('writing rounds down', () => {
  it('keeps them in order, each with its own moment', () => {
    const l = note(note(note([], at(23), 25, 'a'), at(22), 50, 'b'), at(23), 10, 'c');
    expect(l).toEqual([{ at: at(22), min: 50, sub: 'b' }, { at: at(23), min: 25, sub: 'a' }, { at: at(23) + 1, min: 10, sub: 'c' }]);
  });
  it('counts a round on the local day it ended', () => {
    expect(daysOf(note(note([], at(23, 0), 25, ''), at(23, 23), 50, ''))).toEqual({ '2026-12-23': { minutes: 75, rounds: 2 } });
    expect(dayKey(new Date(2027, 0, 1, 0, 0, 1).getTime())).toBe('2027-01-01');
  });
});

describe('days in a row', () => {
  it('counts them', () => {
    expect(streak({}, at(23))).toBe(0);
    expect(streak(days(23), at(23))).toBe(1);
    expect(streak(days(20, 21, 22, 23), at(23))).toBe(4);
    expect(streak(days(19, 21, 22, 23), at(23))).toBe(3);
  });
  it('does not end before today is over', () => {
    expect(streak(days(21, 22), at(23))).toBe(2);
    expect(streak(days(20, 21), at(23))).toBe(0);
  });
  it('carries on over the end of a year', () => {
    const d = daysOf(note(note([], new Date(2026, 11, 31, 9).getTime(), 25, ''), new Date(2027, 0, 1, 9).getTime(), 25, ''));
    expect(streak(d, new Date(2027, 0, 1, 20).getTime())).toBe(2);
  });
});

describe('weeks and months', () => {
  it('gives seven days ending today, or a week or more before', () => {
    const w = week(days(17, 20, 23, 16), at(23));
    expect(w.map((d) => d.minutes)).toEqual([25, 0, 0, 25, 0, 0, 25]);
    expect(w.map((d) => d.date.getDate())).toEqual([17, 18, 19, 20, 21, 22, 23]);
    expect(week(days(16), at(23), 1).map((d) => d.minutes)).toEqual([0, 0, 0, 0, 0, 0, 25]);
  });
  it('gives every day of a month, also across a new year and in February', () => {
    const m = month(days(1, 31), at(31));
    expect([m.length, m[0]!.minutes, m[30]!.minutes, total(m).rounds]).toEqual([31, 25, 25, 2]);
    expect(month({}, new Date(2027, 1, 28).getTime()).length).toBe(28);
    expect(dayKey(month({}, new Date(2027, 0, 31).getTime(), 2)[0]!.date.getTime())).toBe('2026-11-01');
    expect(month({}, new Date(2027, 2, 31).getTime(), 1).length).toBe(28);
  });
  it('darkens with the hours', () => {
    expect([0, 1, 59, 60, 119, 120, 239, 240, 900].map(depth)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('subjects', () => {
  const l: Entry[] = [{ at: at(22, 23, 59), min: 5, sub: 'a' }, { at: at(23, 9), min: 25, sub: 'a' }, { at: at(23, 10), min: 50, sub: 'b' }, { at: at(23, 11), min: 30, sub: 'a' }];
  it('adds up the rounds of the days asked for, most first', () => {
    expect(bySubject(within(l, new Date(at(23)), new Date(at(23))))).toEqual([{ sub: 'a', minutes: 55 }, { sub: 'b', minutes: 50 }]);
    expect(within(l, new Date(at(22)), new Date(at(23))).length).toBe(4);
  });
});

describe('the day in ten-minute steps', () => {
  const day = new Date(at(23));
  const drawn = (l: Entry[]) => slots(l, day).flatMap((s, i) => (s ? [[i, s.sub, Math.round(s.full * 100)]] : []));
  it('fills the minutes before a round ended', () => {
    expect(drawn([{ at: at(23, 9, 25), min: 25, sub: 'a' }])).toEqual([[54, 'a', 100], [55, 'a', 100], [56, 'a', 50]]);
  });
  it('gives a shared step to whoever has more of it', () => {
    expect(drawn([{ at: at(23, 9, 3), min: 3, sub: 'a' }, { at: at(23, 9, 10), min: 5, sub: 'b' }])).toEqual([[54, 'b', 80]]);
  });
  it('cuts a round at midnight, on both sides', () => {
    expect(drawn([{ at: at(23, 0, 10), min: 30, sub: 'a' }])).toEqual([[0, 'a', 100]]);
    expect(drawn([{ at: at(24, 0, 10), min: 30, sub: 'a' }])).toEqual([[142, 'a', 100], [143, 'a', 100]]);
  });
  it('leaves out rounds whose hour is not known', () => { expect(drawn([{ at: at(23), min: 25, sub: '', vague: true }])).toEqual([]); });
});

it('picks a round top for the chart', () => {
  expect([0, 25, 60, 61, 130, 500, 900].map(scale)).toEqual([60, 60, 60, 120, 180, 600, 960]);
});
it('says minutes as hours', () => {
  expect([0, 45, 60, 135].map(long)).toEqual(['0 นาที', '45 นาที', '1 ชม.', '2 ชม. 15 นาที']);
});
