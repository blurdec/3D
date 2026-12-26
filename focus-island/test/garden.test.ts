import { describe, expect, test } from 'vitest';
import { placed, spare } from '../src/build';
import { fair, FOR_SALE, priceOf } from '../src/economy';
import { fresh, go, layOut, lines, step, writeAway, writePut } from '../src/edit';
import { bedsOf, clear, cross, crossed, greenhouse, inBag, inSeason, minutesOf, pick, seedsOf, sow, stageAt, stageOf, use } from '../src/garden';
import { since } from '../src/since';
import { good$, GOODS, isGood, plantIn, stands } from '../src/goods';
import { plant$, PLANT_IDS } from '../src/plants';
import { cropsOf, owned } from '../src/purse';
import { put, type Things } from '../src/things';

const MIN = 60_000, T = Date.parse('2026-12-24T09:00:00Z'), round = (end: number, min = 25) => ({ at: T + end * MIN, min, sub: '' });
const have = (g: string, n: number, all: Things = {}): Things => Array.from({ length: n }).reduce<Things>((t, _, i) => put(t, `buy:${g}${i}`, { g, p: 1 }, 1), all);
const crop = (p: string, n: number, u = 0, all: Things = {}): Things => put(all, `crop:${p}`, { n, u, at: 1 }, 1);
const bed = (all: Things, log = [] as ReturnType<typeof round>[], live?: { minutes: number; now: number }) => bedsOf({ things: all, log }, live)[0]!;

describe('growing', () => {
  test('counts only focus time after the sowing', () => {
    expect(since([round(-5), round(10), round(60)], T)).toBe(10 + 25);
    expect(since([{ ...round(30), vague: true as const }], T)).toBe(0);
    expect(since([round(0.1)], T, true)).toBe(25);
  });
  test('one round is enough for a daisy, and only a finished one makes it ready', () => {
    const all = sow({}, 1, 'daisy', T);
    expect(bed(all)).toMatchObject({ plant: 'daisy', togo: 25, v: 0, ripe: false });
    expect(bed(all, [], { minutes: 12.5, now: T + 12.5 * MIN })).toMatchObject({ v: 0.5, togo: 25, ripe: false });
    expect(bed(all, [], { minutes: 40, now: T + 40 * MIN }).v).toBeLessThan(1);
    expect(bed(all, [round(25)])).toMatchObject({ v: 1, togo: 0, ripe: true });
  });
  test('sowing in the middle of a round counts from there', () => {
    const all = sow({}, 1, 'daisy', T);
    expect(bed(all, [], { minutes: 20, now: T + 5 * MIN }).v).toBeCloseTo(0.2);
    expect(bed(all, [round(5)]).togo).toBe(20);
  });
  test('nothing wilts, however long someone is away', () => {
    const all = sow({}, 1, 'rose', T), log = [round(25), round(55)], soon = bed(all, log);
    expect(bedsOf({ things: all, log }, { minutes: 0, now: T + 900 * 24 * 60 * MIN })[0]).toEqual(soon);
  });
  test('it only ever grows larger, through every stage', () => {
    const seen = Array.from({ length: 101 }, (_, i) => stageAt(i / 100));
    expect(new Set(seen).size).toBe(5);
    expect([...seen].sort()).toEqual(seen);
    for (const v of [0, 0.1, 0.24, 0.3, 0.59, 0.7, 0.99, 1]) { const { size } = stageOf(v); expect(size).toBeGreaterThan(0.5); expect(size).toBeLessThanOrEqual(1); }
  });
});

describe('planters', () => {
  test('everyone has one, and eight at most', () => {
    expect(bedsOf({ things: {}, log: [] }).length).toBe(1);
    expect(bedsOf({ things: have('planter', 2), log: [] }).length).toBe(3);
    expect(bedsOf({ things: have('planter', 20), log: [] }).length).toBe(8);
  });
  const stand = (all: Things, id = fresh(all, false, 'planter'), x = 3): Things => go(all, step(all, [writePut({ id, g: 'planter', x, z: 3, r: 0 }, false)])!, 2);
  test('go by their number', () => {
    const one = stand({});
    expect(placed(one).map((p) => p.id)).toEqual(['bed1']);
    expect(spare(one).get('planter')).toBe(0);
    expect(placed(put({}, 'put:abc', { g: 'planter', x: 1, z: 1, r: 0 }, 1))).toEqual([]);
    expect(placed(put(have('tub', 1), 'put:bed1', { g: 'tub', x: 1, z: 1, r: 0 }, 1))).toEqual([]);
    expect(placed(put({}, 'put:bed2', { g: 'planter', x: 1, z: 1, r: 0 }, 1))).toEqual([]);
  });
  test('one that was put away keeps growing, and comes out first', () => {
    let all = stand(stand(have('planter', 1)), undefined, 6);
    all = sow(all, 2, 'daisy', T);
    all = go(all, step(all, [writeAway('bed1', false), writeAway('bed2', false)])!, 3);
    expect(bedsOf({ things: all, log: [round(25)] })[1]).toMatchObject({ out: false, ripe: true });
    expect(fresh(all, false, 'planter')).toBe('bed2');
    expect(fresh(have('tub', 1, all), false, 'tub')).not.toMatch(/^bed/);
  });
  test('a saved arrangement brings each back with its number', () => {
    let all = stand(stand(have('planter', 2)), undefined, 6);
    all = go(all, step(all, [writeAway('bed1', false)])!, 3);
    const plan = lines(all, false);
    expect(plan).toEqual(['b 2 12 6 0']);
    const bare = go(all, step(all, [writeAway('bed2', false)])!, 4), again = go(bare, layOut(bare, plan, false)!, 5);
    expect(placed(again)).toEqual(placed(all));
    const dream = go(all, layOut(all, plan, true)!, 5);
    expect(placed(dream, true).map((p) => [p.g, p.x])).toEqual([['planter', 6]]);
    const home = go(bare, layOut(bare, lines(dream, true), false)!, 6);
    expect(placed(home).map((p) => p.id)).toEqual(['bed1']);
  });
});

describe('picking', () => {
  test('gives one, empties the planter, and cannot be done twice', () => {
    const save = { things: sow({}, 1, 'daisy', T), log: [round(25)] }, got = pick(save, 1, T + 30 * MIN)!;
    expect(got).toMatchObject({ plant: 'daisy', first: true });
    expect(cropsOf(got.things).get('daisy')).toMatchObject({ n: 1, u: 0 });
    expect(owned(got.things).get('pot_daisy')).toBe(1);
    expect(pick({ ...save, things: got.things }, 1, T + 31 * MIN)).toBeUndefined();
    const more = pick({ things: sow(got.things, 1, 'daisy', T), log: save.log }, 1, T + 40 * MIN)!;
    expect(more.first).toBe(false);
    expect(cropsOf(more.things).get('daisy')).toMatchObject({ n: 2, at: T + 30 * MIN });
  });
  test('not before it is ready', () => {
    expect(pick({ things: sow({}, 1, 'rose', T), log: [round(25)] }, 1, T + 30 * MIN)).toBeUndefined();
    expect(pick({ things: {}, log: [] }, 1, T)).toBeUndefined();
    expect(bed(clear(sow({}, 1, 'rose', T), 1, T + 1)).plant).toBeUndefined();
  });
  test('one that stands on the island is not in the bag', () => {
    const all = put(crop('tulip', 2), 'put:a', { g: 'pot_tulip', x: 3, z: 3, r: 0 }, 1);
    expect(inBag(all, 'tulip')).toBe(1);
    const left = use(all, 'tulip', 5)!;
    expect(inBag(left, 'tulip')).toBe(0);
    expect(use(left, 'tulip', 6)).toBeUndefined();
    expect(placed(left).length).toBe(1);
  });
});

describe('crossing', () => {
  test('every pair is its own, and works both ways round', () => {
    const pairs = PLANT_IDS.flatMap((p) => { const { from } = plant$(p); return from ? [[...from].sort().join()] : []; });
    expect(new Set(pairs).size).toBe(pairs.length);
    for (const p of PLANT_IDS) for (const f of plant$(p).from ?? []) { expect(PLANT_IDS).toContain(f); expect(plant$(f as 'rose').from).toBeUndefined(); }
    expect(crossed('rose', 'tulip')).toBe('hearttulip');
    expect(crossed('tulip', 'rose')).toBe('hearttulip');
    expect(crossed('rose', 'rose')).toBeUndefined();
  });
  test('takes one of each and gives seeds for ever', () => {
    const all = crop('rose', 1, 0, crop('tulip', 2)), did = cross(all, 'tulip', 'rose', 9)!;
    expect(did.got).toBe('hearttulip');
    expect(seedsOf(did.things)).toContain('hearttulip');
    expect([inBag(did.things, 'tulip'), inBag(did.things, 'rose')]).toEqual([1, 0]);
    expect(cross(crop('rose', 5, 0, did.things), 'tulip', 'rose', 10)).toBeUndefined();
  });
  test('needs both, and a pair that gives nothing costs nothing', () => {
    expect(cross(crop('tulip', 2), 'tulip', 'rose', 9)).toBeUndefined();
    expect(cross(crop('orange', 1, 0, crop('tulip', 2)), 'tulip', 'orange', 9)).toBeUndefined();
  });
});

describe('seeds', () => {
  test('daisies are free and the rest are bought once', () => {
    expect(seedsOf({})).toEqual(['daisy']);
    expect(seedsOf(have('seed_rose', 1))).toEqual(['daisy', 'rose']);
  });
  test('only what is neither free nor crossed is for sale', () => {
    for (const p of PLANT_IDS) {
      expect(priceOf(`seed_${p}`) !== undefined).toBe(p !== 'daisy' && !plant$(p).from);
      expect(priceOf(`pot_${p}`)).toBeUndefined();
      expect(minutesOf(p)).toBeGreaterThanOrEqual(25);
      expect([isGood(`seed_${p}`), isGood(`pot_${p}`), stands(`seed_${p}`), stands(`pot_${p}`)]).toEqual([true, true, false, true]);
      expect(plantIn(`pot_${p}`)).toBe(p);
    }
    expect(fair({ g: 'pot_rose', p: 0 })).toBeUndefined();
    expect(fair({ g: 'seed_skydaisy', p: 0 })).toBeUndefined();
    expect(fair({ g: 'seed_rose', p: 120 })).toBeTruthy();
    expect(FOR_SALE.every((g) => g in GOODS && good$(g).name)).toBe(true);
  });
  test('some wait for their months, until there is a greenhouse', () => {
    const on = (m: number): number => new Date(2026, m - 1, 15).getTime(), months = (p: 'sakura' | 'poinsettia' | 'daisy', rounds = 0) => Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => inSeason(p, on(m), rounds));
    expect(months('sakura')).toEqual([3, 4, 5]);
    expect(months('poinsettia')).toEqual([1, 2, 12]);
    expect(months('daisy').length).toBe(12);
    expect([greenhouse(0), greenhouse(500)]).toEqual([false, true]);
    expect(months('sakura', 500).length).toBe(12);
  });
});
