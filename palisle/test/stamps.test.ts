import { describe, expect, test } from 'vitest';
import { close as finish, keepBook, newBook } from '../src/books';
import { income, RATES, sum, type Round } from '../src/economy';
import { blank, keep, tick } from '../src/jobs';
import { keepLeaf, EMPTY } from '../src/diary';
import { nobody } from '../src/pal';
import type { Entry } from '../src/save';
import { marks, paysFor, press, seen, STAMP_IDS, stamp$, unseen, type StampId } from '../src/stamps';
import { put, type Things } from '../src/things';

const day = (n: number, h = 10): number => new Date(2026, 9, 1 + n, h).getTime(), now = day(500);
const e = (n: number, min = 60, sub = '', h = 10): Entry => ({ at: day(n, h), min, sub });
const of = (log: Entry[], things: Things = {}, more = 0, pals = nobody()) => ({ log, things, rounds: log.length + more, pals });
const mark = (s: ReturnType<typeof of>, id: StampId, at = now) => marks(s, at).find((k) => k.id === id)!;

describe('stamps', () => {
  test('six on every page, each with a name and a reason', () => {
    const pages = new Map<string, number>();
    for (const id of STAMP_IDS) { const x = stamp$(id); pages.set(x.page, (pages.get(x.page) ?? 0) + 1); expect(x.name && x.say && x.unit).toBeTruthy(); expect(x.need).toBeGreaterThan(0); }
    expect([...pages.values()]).toEqual([6, 6, 6, 6, 6]);
    expect(new Set(STAMP_IDS.map((id) => stamp$(id).name)).size).toBe(30);
  });
  test('are earned at the moment that makes the number whole', () => {
    const log = Array.from({ length: 12 }, (_, i) => e(i * 3));
    expect(mark(of(log), 'h10').at).toBe(log[9]!.at);
    expect(mark(of(log), 'd7').at).toBe(log[6]!.at);
    expect(mark(of(log.slice(0, 9)), 'h10')).toMatchObject({ have: 9 });
    expect(mark(of(log.slice(0, 9)), 'h10').at).toBeUndefined();
  });
  test('days need not be in a row, and two rounds on one day are one day', () => {
    expect(mark(of([e(0), e(0, 25, '', 14), e(40), e(80)]), 'd7').have).toBe(3);
  });
  test('rounds from before they were written down count', () => {
    expect(mark(of([e(3)], {}, 39), 'village').at).toBe(day(3));
    expect(mark(of([e(3)], {}, 38), 'village')).toMatchObject({ have: 39 });
  });
  test('habits: an early round, three subjects in one day, all six friends', () => {
    expect(mark(of([e(0, 25, '', 7)]), 'dawn').at).toBe(day(0, 7));
    for (const h of [3, 8, 20]) expect(mark(of([e(0, 25, '', h)]), 'dawn').at).toBeUndefined();
    expect(mark(of([e(0, 25, 'a', 9), e(0, 25, 'b', 10), e(1, 25, 'c')]), 'trio').at).toBeUndefined();
    expect(mark(of([e(0, 25, 'a', 9), e(0, 25, 'b', 10), e(0, 25, 'c', 11)]), 'trio').at).toBe(day(0, 11));
    const who = ['cat', 'dog', 'rabbit', 'bear', 'fox', 'panda'] as const, pals = { ...nobody(), since: who.map((w, i) => [day(i, 1), w] as const) };
    expect(mark(of(who.map((_, i) => e(i)), {}, 0, pals), 'six').at).toBe(day(5));
    expect(mark(of(Array.from({ length: 26 }, (_, i) => e(i))), 'family').at).toBe(day(24));
  });
  test('jobs, books and diary pages', () => {
    let things = keep({}, tick(blank('a', 'การบ้าน', day(0)), '2026-10-02', day(1)), day(1));
    things = keepBook(things, finish(newBook('b', 'เล่มหนึ่ง', 0, day(0)), day(2)), day(2));
    for (let i = 0; i < 7; i++) things = keepLeaf(things, `2026-10-0${i + 1}`, { ...EMPTY, text: 'x' }, day(i));
    const s = of([e(0)], things);
    expect([mark(s, 'job').at, mark(s, 'book').at, mark(s, 'diary').have]).toEqual([day(1), day(2), 7]);
  });
  test('are written down once, stay when the reason is gone, and are new until they are looked at', () => {
    const s = of([e(0)]), first = press(s, now)!;
    expect(first.got).toEqual(['first']);
    expect(press({ ...s, things: first.things }, now)).toBeUndefined();
    expect(unseen(first.things)).toBe(1);
    const read = seen(first.things, now);
    expect(unseen(read)).toBe(0);
    expect(mark(of([], read), 'first')).toMatchObject({ at: day(0), fresh: false });
    expect(seen(read, now)).toBe(read);
  });
  test('nonsense that arrives from elsewhere is not a stamp', () => {
    for (const v of ['x', 5, {}, { at: 'y' }]) expect(mark(of([], put({}, 'stamp:h10', v, now)), 'h10').at).toBeUndefined();
  });
});

describe('what stamps pay', () => {
  const rounds = (n: number, min = 60): Round[] => Array.from({ length: n }, (_, i) => ({ at: Date.UTC(2026, 9, 1 + i, 3), day: new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10), min })), far = Date.UTC(2030, 0, 1);
  const paid = (r: Round[], what: 'hours' | 'days') => income(r, [], far).filter((l) => l.what === what).map((l) => [l.n, l.shells]);
  test('follows the rounds, each once', () => {
    expect(paid(rounds(9), 'hours')).toEqual([]);
    expect(paid(rounds(10), 'hours')).toEqual([[10, RATES.hours['10']]]);
    expect(paid([...rounds(10), ...rounds(10)], 'hours')).toEqual([[10, RATES.hours['10']]]);
    expect(paid(rounds(30, 25), 'days')).toEqual([[7, RATES.days['7']], [30, RATES.days['30']]]);
  });
  test('the order they arrive in makes no difference, and one more round never costs anything', () => {
    const r = rounds(60);
    expect(sum(income([...r].reverse(), [], far))).toBe(sum(income(r, [], far)));
    let was = 0; for (let i = 1; i <= 60; i++) { const v = sum(income(r.slice(0, i), [], far)); expect(v).toBeGreaterThan(was); was = v; }
  });
  test('every paying stamp says the same as the rates', () => {
    for (const k of ['hours', 'days'] as const) for (const [n, pay] of Object.entries(RATES[k])) expect(STAMP_IDS.some((id) => stamp$(id).of === k && stamp$(id).need === +n && paysFor(id) === pay)).toBe(true);
    expect(paysFor('trio')).toBe(0);
  });
});
