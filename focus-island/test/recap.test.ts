import { describe, expect, test } from 'vitest';
import { empty, type Entry, type Save } from '../src/save';
import { favourite, growth, recap, records, year } from '../src/recap';
import { put } from '../src/things';
import { table } from '../src/backup';
import { keepNote } from '../src/diary';
import { blank, keep } from '../src/jobs';
import { earn } from '../src/island';
import { daysOf } from '../src/stats';

const at = (m: number, d: number, h = 10): number => new Date(2026, m - 1, d, h).getTime(), now = at(12, 25);
const e = (m: number, d: number, min = 60, sub = '', h = 10): Entry => ({ at: at(m, d, h), min, sub });
function save(log: Entry[], more = 0, things = {}): Save { let i = { ...empty(), log, things }; const n = log.length + more; while (i.rounds < n) i = { ...i, ...earn(i).island }; return i; }

describe('a month or a year in short', () => {
  const s = save([e(10, 1), e(11, 3, 50, 'a'), e(11, 3, 25, 'b', 19), e(11, 4, 25, 'a'), e(12, 1, 90, 'a'), e(12, 2, 30, 'b')]);
  test('counts only what is inside', () => {
    const r = recap(s, 'month', 1, now);
    expect([r.minutes, r.rounds, r.read, r.best!.date.getDate(), r.best!.minutes]).toEqual([100, 3, 2, 3, 75]);
    expect(r.subjects).toEqual([{ sub: 'a', minutes: 75 }, { sub: 'b', minutes: 25 }]);
    expect(r.days).toHaveLength(30);
    expect(r.plants.reduce((n, p) => n + p[1], 0)).toBe(3);
  });
  test('more than before is said, less is not', () => {
    expect(recap(s, 'month', 0, now).more).toBe(20);
    expect(recap(s, 'month', 1, now).more).toBe(40);
    expect(recap(save([e(11, 1, 100), e(12, 1, 10)]), 'month', 0, now).more).toBe(0);
    expect(recap(s, 'month', 2, now).more).toBe(0);
  });
  test('a year is twelve whole months', () => {
    const r = recap(s, 'year', 0, now);
    expect([r.minutes, r.days.length, r.from.getMonth(), r.to.getDate()]).toEqual([280, 365, 0, 31]);
    expect(year(daysOf(s.log), now)).toHaveLength(12);
    expect(recap(s, 'year', 1, now)).toMatchObject({ minutes: 0, rounds: 0, usual: 0, read: 0, pals: [], plants: [] });
  });
  test('a custom term spans the year boundary and excludes the gap', () => {
    const r = recap(save([e(10, 31, 20), e(11, 1, 35)]), 'semester', 0, now, { start: 10, months: 4 });
    expect([r.from.getMonth(), r.to.getFullYear(), r.to.getMonth(), r.minutes]).toEqual([10, 2027, 1, 35]);
  });
  test('weekly and half-year stories use their own boundaries', () => {
    const study = save([e(6, 30, 20), e(7, 1, 30), e(12, 18, 25), e(12, 19, 45), e(12, 25, 50)]);
    const week = recap(study, 'week', 0, now), term = recap(study, 'semester', 0, now);
    expect([week.from.getDate(), week.to.getDate(), week.minutes, week.more]).toEqual([19, 25, 95, 70]);
    expect([term.from.getMonth(), term.to.getMonth(), term.days.length, term.minutes, term.more]).toEqual([6, 11, 184, 150, 130]);
  });
  test('a month with nothing in it breaks nothing', () => expect(recap(empty(), 'month', 0, now)).toMatchObject({ minutes: 0, unlocks: [], subjects: [], jobs: 0 }));
  test('who was there, also when chosen long before', () => {
    const p = { ...s, pals: { ...s.pals, since: [[at(1, 1), 'fox'], [at(12, 2, 1), 'bear']] as const } };
    expect(recap(p, 'month', 0, now).pals).toEqual([['fox', 90], ['bear', 30]]);
  });
});

describe('the whole time', () => {
  test('bests', () => {
    const r = records(save([e(11, 30), e(12, 1, 20), e(12, 2, 20), e(12, 3, 180), e(12, 9, 25)]))!;
    expect(r).toMatchObject({ minutes: 305, rounds: 5, days: 5, usual: 61, run: { days: 4 }, jobs: 0, books: 0 });
    expect([r.day.date.getDate(), r.week.minutes, r.week.from.getDate(), r.round.min]).toEqual([3, 280, 30, 180]);
    expect(records(empty())).toBeUndefined();
  });
  test('the part of the day, by the middle of each round', () => {
    expect(favourite([e(12, 1, 60, '', 10)])).toBe('เช้า');
    expect(favourite([e(12, 1, 60, '', 1)])).toBe('ดึก');
    expect(favourite([e(12, 1, 60, '', 17), e(12, 1, 90, '', 21)])).toBe('เย็น');
    expect(favourite([{ ...e(12, 1), vague: true }])).toBeUndefined();
  });
  test('the island opens at the round that opened it', () => {
    const log = Array.from({ length: 12 }, (_, i) => e(12, i + 1));
    expect(growth(save(log)).map((u) => [u.id, u.on])).toEqual([['house', log[4]!.at], ['bridge', log[9]!.at]]);
    expect(growth(save(log, 6)).map((u) => [u.id, u.on])).toEqual([['house', undefined], ['bridge', log[3]!.at]]);
  });
});

test('the spreadsheet names the job and has the note', () => {
  const x = e(12, 1, 25), things = keepNote(keep(put({}, 'goal:day', 60, now), blank('j1', 'ทำโจทย์, บทที่ 4', now), now), x.at, '=เข้าใจแล้ว', now);
  const rows = table(save([{ ...x, job: 'j1' }], 0, things)).split('\r\n');
  expect(rows[0]).toContain('งานหรือหนังสือ,บันทึก');
  expect(rows[1]).toContain(`"ทำโจทย์, บทที่ 4",'=เข้าใจแล้ว`);
});
