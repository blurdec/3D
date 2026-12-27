import { describe, expect, test } from 'vitest';
import { codeOf, dawn, dayOf, drawDay, drawWeek, GIVABLE, isGivable, monday, needOf, paid, plus, rangeOf, rate, RATE_IDS, readClub, WEEK_GOODS, FOUND, STICKERS, waiting, type State } from '../src/club';
import { owned, purse } from '../src/purse';
import { isGood, stands } from '../src/goods';
import { put, type Things } from '../src/things';
import { boxOf, roundMeets, type Placed } from '../src/build';
import { height, inland } from '../src/world/layout';
import { places } from '../src/world/treasure';
import { BLANK, changes, readSite } from '../src/site';

describe('days in Bangkok', () => {
  test('a day begins at seven in the evening of UTC', () => {
    expect(dayOf(Date.UTC(2026, 11, 27, 16, 59, 59))).toBe('2026-12-27'); expect(dayOf(Date.UTC(2026, 11, 27, 17))).toBe('2026-12-28');
    expect(dawn('2026-12-28')).toBe(Date.UTC(2026, 11, 27, 17)); expect(plus('2026-12-31', 1)).toBe('2027-01-01');
  });
  test('a week begins on Monday', () => { expect(['2026-12-28', '2027-01-03', '2026-12-27'].map(monday)).toEqual(['2026-12-28', '2026-12-28', '2026-12-21']); });
});
describe('the rules of the club', () => {
  test('everything is closed until the owner opens it', () => { expect(readClub(undefined)).toEqual({ on: [], rates: {}, events: [] }); expect(BLANK.club.on).toEqual([]); expect(readSite({}).club.on).toEqual([]); });
  test('numbers outside their range fall back, and a changed one counts', () => {
    const c = readClub({ on: ['day', 'nothing', 'day'], rates: { f25: 20, f50: 1e9, cap: 70, hoursNeed: -1, nope: 4 } });
    expect(c.on).toEqual(['day']); expect(c.rates).toEqual({ f25: 20 }); expect(rate(c, 'f25')).toBe(20); expect(rate(c, 'f50')).toBe(15); expect(needOf(c, 'hours')).toBe(300);
    for (const r of RATE_IDS) { const [is, least, most] = rangeOf(r); expect([r, is >= least && is <= most]).toEqual([r, true]); }
  });
  test('takes an event only when it is whole', () => {
    const e = { id: 'eabc12', on: true, from: '2027-04-10', to: '2027-04-16', title: 'สงกรานต์', body: 'สาดน้ำ', aims: [{ what: 'min', need: 60, pay: 20 }, { what: 'min', need: 5, pay: 5 }, { what: 'x', need: 1, pay: 1 }], pay: 30, good: 'starlamp', badge: 'fest' };
    const [x] = readClub({ events: [e, e, { ...e, id: 'eabc13', to: '2027-04-01' }, { ...e, id: 'eabc14', aims: [] }, { ...e, id: 'eabc15', to: '2027-09-01' }] }).events, all = readClub({ events: [e, e] }).events;
    expect(all).toHaveLength(1); expect(x!.aims).toEqual([{ what: 'min', need: 60, pay: 20 }]); expect(x!.good).toBe('starlamp');
    expect(readClub({ events: [{ ...e, id: 'eabc13', to: '2027-04-01' }, { ...e, id: 'eabc14', aims: [] }, { ...e, id: 'eabc15', to: '2027-09-01' }] }).events).toEqual([]);
  });
  test('the book of the office hears of every change', () => {
    const a = readSite({}), b = readSite({ club: { on: ['sea'], rates: { cap: 90 } } });
    expect(changes(a, b)).toEqual([['club', 'sea', 'off', 'on'], ['rate', 'cap', '70', '90']]); expect(changes(b, b)).toEqual([]);
  });
  test('the three of a day never need what someone does not have', () => {
    for (let i = 0; i < 400; i++) {
      const roll = Math.random, d = drawDay({ cards: false, friend: false, long: false }, roll), w = drawWeek({ cards: false, friend: false, long: false }, roll);
      expect(d).toHaveLength(3); expect(new Set(d).size).toBe(3); expect(d).not.toContain('cards'); expect(d).not.toContain('friend'); expect(d[0]).toBe('f25'); expect(w).not.toContain('lessons'); expect(new Set(w).size).toBe(w.length);
    }
    expect(drawDay({ cards: true, friend: true, long: true }, () => 0.999)).toEqual(['f25', 'friend', 'sub']);
  });
  test('gives only things that exist, and never land', () => {
    expect(GIVABLE.every(isGood)).toBe(true); expect([...WEEK_GOODS, ...FOUND, ...STICKERS, 'cake'].every(isGivable)).toBe(true); expect(GIVABLE.some((g) => g.startsWith('land_'))).toBe(false); expect(isGivable('townhall')).toBe(false); expect([...WEEK_GOODS, ...FOUND].every((g) => stands(g))).toBe(true);
  });
  test('a code is read however it is typed', () => { expect(codeOf(' summer-2027 ')).toBe('SUMMER2027'); expect(codeOf('ａｂ１２')).toBe('AB12'); expect(codeOf(5)).toBe(''); });
});
describe('what the club paid', () => {
  const things: Things = put(put({}, 'pay:day:2026-12-27', { p: { f25: 10, all: 15 } }, 1000), 'pay:mail:abc', { p: { 1: 50 }, g: { 1: ['starlamp', 'starlamp', 'nothing'] }, b: { 1: 'thanks' } }, 2000);
  test('counts in the purse once, with where it came from', () => { const p = purse({ log: [], things }, 3000); expect(p.left).toBe(75); expect(p.lines.map((l) => [l.what, l.of, l.shells])).toEqual([['club', 'day', 10], ['club', 'day', 15], ['club', 'mail', 50]]); });
  test('and what came with it is owned', () => { expect(owned(things).get('starlamp')).toBe(2); expect(paid(things).at(-1)!.badge).toBe('thanks'); });
  test('nonsense pays nothing', () => { expect(purse({ log: [], things: put(put({}, 'pay:gold:x', { p: { a: 999 } }, 1), 'pay:day:x', { p: { a: -5, b: 1.5, c: '9' } }, 1) }, 3000).left).toBe(0); });
  test('only what is done and not taken waits', () => {
    const t = { source: 'day', ref: 'x', pay: 5, need: 1 } as const, s = { day3: [{ ...t, key: 'a', have: 1 }, { ...t, key: 'b', have: 0 }, { ...t, key: 'c', have: 1, got: true }], pal: { ready: 2, left: 2, born: true } } as unknown as State;
    expect(waiting(s)).toBe(4);
  });
});

describe('the shells on the beach', () => {
  const finds = [0.02, 0.31, 0.5, 0.77, 0.99].map((at, id) => ({ id, at }));
  test('lie on dry sand, apart from each other, on every size of the island', () => {
    for (const land of [0, 1, 2, 3]) {
      const out = places(finds, land, [], []); expect(out.length).toBe(5);
      for (const p of out) { const y = height(land, p.x, p.z); expect([land, p.id, y > 0.05, inland(land, p.x, p.z) > 0.5]).toEqual([land, p.id, true, true]); }
      out.forEach((p, i) => out.slice(i + 1).forEach((o) => expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeGreaterThan(1)));
    }
  });
  test('the same day gives the same places, and none lies under a building that was put there', () => {
    const was = places(finds, 1, [], []); expect(places(finds, 1, [], [])).toEqual(was);
    const house = { g: 'tub', x: was[2]!.x, z: was[2]!.z, r: 0 } as unknown as Placed, now = places(finds, 1, [], [house]);
    expect(now.length).toBe(5); for (const p of now) expect(roundMeets(boxOf(house.g, house), { ...p, r: 0.3 } as never)).toBe(false);
  });
});
