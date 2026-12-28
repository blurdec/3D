import { describe, expect, test } from 'vitest';
import { fair, FOR_SALE, HELLO, income, priceOf, RATES, sum, type Round, type Won } from '../src/economy';
import { owned } from '../src/purse';
import { GOODS, good$ } from '../src/goods';
import { buy, purse } from '../src/purse';
import { put, type Things } from '../src/things';

const T = Date.UTC(2026, 10, 2, 3), MIN = 60_000, now = T + 400 * 86_400_000;
const round = (after: number, min = 25, day = '2026-11-02', vague = false): Round => ({ at: T + after * MIN, day, min, vague });
const plain = (rounds: Round[], won: Won = [], at = now): number => sum(income(rounds, won, at).filter((l) => !['milestone', 'hours', 'days'].includes(l.what)));

describe('what a round pays', () => {
  test('a shell a minute, and a bonus at some numbers of rounds', () => {
    const lines = income([round(25), round(55), round(85, 50)], [], now);
    // The last of these says 50 minutes but began 30 minutes after the one before it ended.
    expect(lines.filter((l) => l.what === 'round').map((l) => l.shells)).toEqual([25, 25, 30]);
    expect(lines.filter((l) => l.what === 'milestone').map((l) => [l.n, l.shells])).toEqual([[1, RATES.milestones['1']]]);
  });
  test('the same minute never pays twice', () => {
    expect(plain([round(60, 60), round(61, 60), round(62, 60)])).toBe(62);
    expect(plain(Array.from({ length: 500 }, (_, i) => ({ ...round(60, 60), at: T + i })))).toBe(60);
  });
  test('a day has only so many minutes, and one round only so many', () => {
    expect(plain(Array.from({ length: 24 }, (_, i) => round((i + 1) * 60, 60)))).toBe(RATES.day);
    expect(plain([round(1000, 900)])).toBe(RATES.longest);
  });
  test('nothing in the future pays until it is there', () => {
    expect(plain([round(60)], [], T)).toBe(0);
    expect(plain([round(60)], [], T + 60 * MIN)).toBe(25);
  });
  test('rounds from before the hour was kept pay for their minutes', () => expect(plain([round(0, 25, '2026-11-02', true), round(0.02, 25, '2026-11-02', true)])).toBe(50));
  test('the order they arrive in makes no difference', () => {
    const list = Array.from({ length: 40 }, (_, i) => round(i * 17, 25));
    expect(plain([...list].reverse())).toBe(plain(list));
  });
});

describe('what a goal pays', () => {
  const day = [round(30, 30), round(70, 30)];
  test('once the minutes are there', () => {
    expect(plain(day, [['day:2026-11-02', 60]])).toBe(60 + RATES.goal.day);
    expect(plain(day, [['day:2026-11-02', 61]])).toBe(60);
    expect(plain(day, [['week:2026-11-02', 60]])).toBe(60 + RATES.goal.week);
  });
  test('not for a goal that is too small, another day, or nonsense', () => {
    for (const won of [['day:2026-11-02', 5], ['day:2026-11-03', 30], ['week:2026-11-03', 60], ['day:2026-99-99', 30], ['day:x', 30], ['year:2026-11-02', 30], ['day:2026-11-02', 'a'], ['day:2026-11-02', NaN]] as const) expect([won, plain(day, [won])]).toEqual([won, 60]);
  });
});

describe('the shop', () => {
  test('everything in it has a whole price, a name and a place on a shelf', () => {
    expect(Object.keys(GOODS)).toEqual(expect.arrayContaining(FOR_SALE));
    expect(FOR_SALE.length).toBe(Object.keys(GOODS).filter((g) => !/^(pot_|seed_(daisy|skydaisy|hearttulip|duskrose|starbell|pinkberry)$|(bed_wood|table_round|rug_round|lamp_floor|shelf_low|wall_picture|corner_plant|ukulele)$)/.test(g) && good$(g as keyof typeof GOODS).shelf !== 'sweet').length);
    for (const g of FOR_SALE) { expect(Number.isInteger(priceOf(g)) && priceOf(g)! > 0).toBe(true); expect(good$(g).name && good$(g).say).toBeTruthy(); }
  });
  test('takes only today\'s price for something it has', () => {
    expect(fair({ g: 'tub', p: priceOf('tub') })).toEqual({ g: 'tub', p: priceOf('tub') });
    for (const v of [{ g: 'tub', p: 0 }, { g: 'tub', p: -60 }, { g: 'castle', p: 1 }, { g: 'tub' }, null, 5, { g: 'tub', p: priceOf('tub'), n: 99 }, { g: '__proto__', p: 1 }]) expect([v, fair(v)]).toEqual([v, undefined]);
  });
  test('spends shells once, and stops when they are gone', () => {
    const log = Array.from({ length: 4 }, (_, i) => ({ at: T + i * 30 * MIN, min: 25, sub: '' }));
    let things: Things = {};
    const start = purse({ log, things }, now).left;
    expect(start).toBe(140);
    things = buy({ log, things }, 'tub', now)!;
    things = buy({ log, things }, 'tilestone', now)!;
    expect(purse({ log, things }, now).left).toBe(start - 100);
    expect([...owned(things)]).toEqual([['planter', 1], ['ukulele', 1], ['tub', 1], ['tilestone', 4]]);
    expect(buy({ log, things }, 'tub', now)).toBeUndefined();
    expect(buy({ log, things }, 'picket', now, false, 2)).toBeUndefined();
  });
  test('a broken receipt is worth nothing and costs nothing', () => {
    const things = put(put({}, 'buy:a', { g: 'nothing', p: 5 }, 1), 'buy:b', { g: 'tub', p: 1.5 }, 1);
    expect([...owned(things)]).toEqual([...owned({})]);
  });
});

test('the welcome present is in the purse once, and in the history', () => {
  const things = put({}, HELLO, 1, 5), p = purse({ log: [], things }, 10);
  expect(p.left).toBe(100); expect(p.lines).toEqual([{ at: 5, what: 'hello', shells: 100 }]);
  expect(purse({ log: [], things: put(things, HELLO, 1e6, 9) }, 10).left).toBe(100); expect(purse({ log: [], things: {} }, 10).left).toBe(0);
});
