import { describe, expect, test } from 'vitest';
import { bake, eat, inBox, RECIPES } from '../src/bakery';
import { arranged, placed, sites } from '../src/build';
import { themeOf } from '../src/decor';
import { priceOf } from '../src/economy';
import economy from '../src/economy.json';
import { GAVE, GIFT, GIVEN, payment, type Isle } from '../src/friends';
import { inBag, use } from '../src/garden';
import { good$, isGood, stands } from '../src/goods';
import { guest } from '../src/guest';
import { bondOf, companion, nameOfPal, together } from '../src/pal';
import { owned, presents, purse } from '../src/purse';
import { empty, type Save } from '../src/save';
import type { Things } from '../src/things';
import { outfit } from '../src/wardrobe';

const T = Date.UTC(2026, 10, 2, 3), t = (all: Record<string, unknown>): Things => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, { v, t: T }]));

describe('what can be a gift', () => {
  test('everything in the list stands on the island and has a price', () => {
    for (const g of GIVEN) expect([g, isGood(g) && stands(g), good$(g).shelf !== 'house', (priceOf(g) ?? 0) > 0, payment(g)]).toEqual([g, true, true, true, { with: 'shells' }]);
    expect(new Set(GIVEN).size).toBe(GIVEN.length);
  });
  test('sweets and flowers come out of the bag', () => {
    expect([...economy.gifts.sweets].sort()).toEqual(Object.keys(RECIPES).sort());
    expect([payment('mochi'), payment('pot_rose'), payment('pot_nothing'), payment('house_cafe'), payment('constructor')]).toEqual([{ with: 'bag', name: 'bake:mochi' }, { with: 'bag', name: 'crop:rose' }, undefined, undefined, undefined]);
  });
});

describe('gifts in the bag and in the purse', () => {
  const g = GIVEN[0]!;
  test('what was sent costs shells, and what came is there', () => {
    const save = { log: [{ at: T, min: 100, sub: '' }], things: t({ [`${GAVE}a`]: { g, p: 30 }, [`${GIFT}b`]: { g } }) }, p = purse(save, T + 1), before = purse({ ...save, things: {} }, T + 1);
    expect(before.left - p.left).toBe(30); expect(p.lines.filter((l) => l.what === 'gift')).toEqual([{ at: T, what: 'gift', shells: -30, good: g }]);
    expect(owned(save.things).get(g)).toBe(good$(g).pack ?? 1); expect(presents(save.things)).toEqual([{ g, at: T }]);
    expect(presents(t({ [`${GIFT}x`]: { g: 'nonsense' }, [`${GIFT}y`]: null, [`${GIFT}z`]: 7 }))).toEqual([]);
  });
  test('a sweet that came can be eaten once, and so can one from the oven', () => {
    const one = t({ [`${GIFT}b`]: { g: 'mochi' } }); expect(inBox(one, 'mochi')).toBe(1);
    const gone = eat(one, 'mochi', T)!; expect(inBox(gone, 'mochi')).toBe(0); expect(eat(gone, 'mochi', T)).toBeUndefined();
    const more = bake({ ...gone, ...t({ 'crop:sakura': { n: 1, u: 0, at: T }, 'crop:strawberry': { n: 1, u: 0, at: T } }) }, 'mochi', T)!;
    expect([more.first, inBox(more.things, 'mochi')]).toEqual([true, 1]);
  });
  test('a flower that came works like one that was picked', () => {
    const one = t({ [`${GIFT}b`]: { g: 'pot_rose' } }); expect(inBag(one, 'rose')).toBe(1);
    const gone = use(one, 'rose', T)!; expect(inBag(gone, 'rose')).toBe(0); expect(use(gone, 'rose', T)).toBeUndefined();
  });
});

describe("a friend's island", () => {
  const plain: Isle = { who: { id: 'a', name: 'ฟ้า', species: 'cat' }, town: '', island: { seed: 1, rounds: 0, items: [] }, names: {}, bonds: {}, looks: [], bought: {}, got: {}, beds: [], friend: true, likes: 0, liked: false, notes: [] };
  const bench = GIVEN.find((g) => !good$(g).pack)!, item = { kind: 'raintree', x: 1, z: 2, turn: 0, size: 1, tone: 0, grown: 0 };
  test('stands as its owner arranged it', () => {
    const things = { 'put:a': { g: bench, x: 2, z: 3, r: 1 }, 'put:b': { g: 'mochi', x: 4, z: 3, r: 0 }, 'move:0': { x: 5, z: 6, r: 2 }, 'site:3': 5, 'town:theme': 'sea', 'wear:bear:head': { g: 'hat' } };
    const mine: Save = { ...empty(), rounds: 60, items: [item as Save['items'][number]], things: t({ ...things, 'buy:1': { g: bench, p: 5 }, 'buy:2': { g: 'theme_sea', p: 5 }, 'bake:mochi': { n: 1, u: 0, at: T } }) };
    const { save } = guest({ ...plain, who: { ...plain.who, species: 'bear' }, island: { seed: 9, rounds: 60, items: mine.items }, looks: Object.entries(things), bought: { [bench]: 1, theme_sea: 1 }, got: { mochi: 1 }, bonds: { bear: 1500, cat: 60 }, names: { bear: 'หมีใหญ่' }, town: 'เกาะฟ้า' });
    expect(placed(save.things)).toEqual(placed(mine.things)); expect(placed(save.things)).toHaveLength(2);
    expect(arranged(save.items, save.things)).toEqual(arranged(mine.items, mine.things));
    expect([3, 5, 7].map(sites(save.things))).toEqual([3, 5, 7].map(sites(mine.things)));
    expect([themeOf(save.things), save.seed, save.rounds, companion(save.pals), nameOfPal(save.pals)]).toEqual(['sea', 9, 60, 'bear', 'หมีใหญ่']);
    const spent = together(save.pals, save.log); expect([spent.bear, spent.cat, spent.dog]).toEqual([1500, 60, 0]); expect(bondOf(spent.bear).level).toBe(4);
    expect(outfit(save, 'bear').head).toEqual({ id: 'hat' });
  });
  test('what does not belong there is left out', () => {
    const { save, beds } = guest({ ...plain, island: { seed: 1, rounds: 3, items: [{ kind: 'dragon', x: 1, z: 1 }, 'x', item] }, looks: [['put:a', { g: bench, x: 1, z: 1, r: 0 }], ['put:b', { g: 'nonsense', x: 1, z: 1, r: 0 }]], beds: [[1, 'rose', 0.4], [2, 'nonsense', 1], [3, 'rose', 7]] });
    expect(placed(save.things)).toEqual([]); expect(save.items).toHaveLength(1); expect(beds).toEqual([{ id: 'bed1', plant: 'rose', v: 0.4 }, { id: 'bed3', plant: 'rose', v: 1 }]);
  });
  test('an island with nothing on it is fine too', () => { const { save } = guest(plain); expect([save.rounds, save.log.length, companion(save.pals)]).toEqual([0, 0, 'cat']); });
});
