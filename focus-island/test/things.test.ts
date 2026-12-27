import { describe, expect, it } from 'vitest';
import { backup, restore, table, unpack } from '../src/backup';
import { daysIn, doneIn, goalOf, reached } from '../src/goals';
import { earn } from '../src/island';
import { empty, parse, type Save } from '../src/save';
import { daysOf, note } from '../src/stats';
import { get, merge, put, readThings, under } from '../src/things';

const read = (s: Save, at: number, min = 25, sub = ''): Save => ({ ...s, ...earn(s).island, log: note(s.log, at, min, sub) });

describe('small things', () => {
  it('a change is newer than what it replaces, whatever the clock says', () => {
    const a = put({}, 'goal:day', 60, 1000), b = put(a, 'goal:day', 90, 500);
    expect(b['goal:day']).toEqual({ v: 90, t: 1001 });
    expect(merge(a, b)).toEqual(b); expect(merge(b, a)).toEqual(b);
  });
  it('joining gives the same answer from both sides', () => {
    const a = put(put({}, 'x:1', 'a', 5), 'x:2', 'a', 9), b = put(put({}, 'x:1', 'b', 7), 'x:3', 'b', 1);
    expect(merge(a, b)).toEqual(merge(b, a));
    expect(under(merge(a, b), 'x:').sort()).toEqual([['1', 'b'], ['2', 'a'], ['3', 'b']]);
  });
  it('what was taken away stays away', () => {
    const a = put({}, 'x:1', 'a', 5), b = put(a, 'x:1', null, 6);
    expect(get(merge(a, b), 'x:1')).toBeUndefined(); expect(under(merge(a, b), 'x:')).toEqual([]);
  });
  it('refuses names and values that do not fit, and drops them when reading', () => {
    expect(() => put({}, '1 2', 1, 1)).toThrow(); expect(() => put({}, 'a', 'x'.repeat(4001), 1)).toThrow(); expect(() => put({}, 'a', undefined, 1)).toThrow();
    expect(readThings({ ok: { v: 1, t: 5, up: true }, 'b b': { v: 1, t: 5 }, c: { v: 1 }, d: 7, e: { v: 'x'.repeat(5000), t: 1 } })).toEqual({ ok: { v: 1, t: 5, up: true } });
    for (const v of [null, 'x', [], 7]) expect(readThings(v)).toEqual({});
  });
  it('lives in the save', () => {
    const s = { ...empty(), things: put({}, 'goal:day', 60, 5) };
    expect(parse(JSON.stringify(s)).things).toEqual(s.things);
    expect(parse('{"rounds":3}').things).toEqual({});
  });
});

describe('goals', () => {
  // 24 December 2026 is a Thursday.
  const now = new Date(2026, 11, 24, 20).getTime(), at = (day: number, h = 10): number => new Date(2026, 11, day, h).getTime();
  const log = [...note([], at(1), 100, ''), { at: at(20), min: 70, sub: '' }, { at: at(21), min: 50, sub: '' }, { at: at(24), min: 25, sub: '' }, { at: at(24, 12), min: 25, sub: '' }];
  it('a week starts on Monday and a month on the first', () => {
    expect(daysIn('week', now)).toEqual(['2026-12-24', '2026-12-23', '2026-12-22', '2026-12-21']);
    expect(daysIn('month', now).at(-1)).toBe('2026-12-01');
    expect(['day', 'week', 'month'].map((s) => doneIn(daysOf(log), s as 'day', now))).toEqual([50, 100, 270]);
  });
  it('is reached once, by the round that got there', () => {
    const things = put(put({}, 'goal:day', 45, 1), 'goal:week', 200, 1), days = daysOf(log);
    expect(reached(things, days, 25, now)).toEqual(['day']);
    expect(reached(things, daysOf([...log, { at: at(24, 13), min: 25, sub: '' }]), 25, now)).toEqual([]);
    expect(reached({}, days, 25, now)).toEqual([]);
  });
  it('ignores values that make no sense', () => {
    expect(goalOf(put({}, 'goal:day', 'x', 1), 'day')).toBe(0); expect(goalOf(put({}, 'goal:day', 1e9, 1), 'day')).toBe(720);
  });
});

describe('a copy in a file', () => {
  it('comes back as it was', () => {
    let s = empty(); for (let i = 1; i <= 6; i++) s = read(s, 1.7e12 + i * 1e6);
    s = { ...s, things: put({}, 'goal:day', 60, 5), task: 'อ่าน' };
    const back = unpack(backup(s, 1))!;
    expect(back).toMatchObject({ rounds: 6, items: s.items, things: s.things, task: 'อ่าน' });
    expect(restore(empty(), back)).toMatchObject({ rounds: 6, items: s.items, seed: s.seed, things: s.things });
  });
  it('joins what is here: no round is lost, and none counts twice', () => {
    let a = empty(); for (let i = 1; i <= 8; i++) a = read(a, 1.7e12 + i * 1e6);
    const file = unpack(backup(a, 1))!;
    const b = read(read(a, 1.71e12), 1.72e12), c = restore(b, file);
    expect([c.rounds, c.log.length]).toEqual([10, 10]); expect(c.items).toEqual(b.items);
    const other = read(empty(), 1.73e12), d = restore(other, file);
    expect([d.rounds, d.log.length]).toEqual([9, 9]); expect(d.seed).toBe(a.seed);
  });
  it('rejects truncated saves and unsupported backup versions before merging', () => {
    const current = empty(), known = JSON.parse(backup(current, 1));
    expect(unpack(JSON.stringify({ ...known, version: 2 }))).toBeUndefined();
    expect(unpack(JSON.stringify({ ...known, save: { ...known.save, log: undefined } }))).toBeUndefined();
    expect(unpack(JSON.stringify({ ...known, save: { ...known.save, rounds: '12' } }))).toBeUndefined();
    expect(unpack(backup(current, 1))).toMatchObject({ seed: current.seed, rounds: 0 });
  });
  it('refuses a file that is not ours', () => { for (const t of ['', '{', '[]', '{"app":"other","save":{}}', '{"app":"focus-island"}', 'null']) expect(unpack(t)).toBeUndefined(); });
});

describe('a table of every round', () => {
  it('has one row for each, and nothing a spreadsheet would run', () => {
    let s = empty(); s = { ...s, subjects: [{ id: 'm', name: '=1+1', tone: 0 }, { id: 'e', name: 'ไทย, "สังคม"', tone: 1 }] };
    s = read(read(s, new Date(2026, 0, 5, 9, 30).getTime(), 25, 'm'), new Date(2026, 0, 5, 11).getTime(), 50, 'e');
    expect(table(s)).toBe('\ufeffวันที่,เริ่ม,จบ,นาที,วิชา,คู่หู,งานหรือหนังสือ,บันทึก\r\n2026-01-05,09:05,09:30,25,\'=1+1,มะลิ,,\r\n2026-01-05,10:10,11:00,50,"ไทย, ""สังคม""",มะลิ,,\r\n');
  });
});
