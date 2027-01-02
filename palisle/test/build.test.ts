import { describe, expect, it, test } from 'vitest';
import { arranged, boxesMeet, GRID, keptAt, lookOf, nearest, placed, roundMeets, settledOn, sites, spare, standing, whyNot, whyNotItem, type Scene } from '../src/build';
import { earn, KINDS, type Island } from '../src/island';
import { put, type Things } from '../src/things';
import { CAT, fromTown, HOUSE, ISLET, LANES, LOTS, townAt } from '../src/world/layout';

const none: Scene = { land: 0, items: [], placed: [] };
const have = (g: string, n: number, all: Things = {}): Things => Array.from({ length: n }).reduce<Things>((t, _, i) => put(t, `buy:${g}${i}`, { g, p: 1 }, 1), all);
const grow = (rounds: number, seed = 7): Island => { let i: Island = { seed, rounds: 0, items: [] }; while (i.rounds < rounds) i = earn(i).island; return i; };

describe('shapes on the ground', () => {
  test('boxes side by side do not meet, whatever way they face', () => {
    const a = { x: 0, z: 0, w: 0.5, d: 0.5, turn: 0 };
    expect(boxesMeet(a, { ...a, x: 1 })).toBe(false);
    expect(boxesMeet(a, { ...a, x: 0.98 })).toBe(true);
    expect(boxesMeet(a, { ...a, x: 1.1, turn: Math.PI / 4 })).toBe(true);
    expect(boxesMeet(a, { ...a, x: 1.25, turn: Math.PI / 4 })).toBe(false);
    expect(boxesMeet({ ...a, w: 2, d: 0.1, turn: Math.PI / 2 }, { ...a, z: 2.3 })).toBe(true);
    expect(boxesMeet({ ...a, w: 2, d: 0.1 }, { ...a, z: 2.3 })).toBe(false);
  });
  test('a round thing meets a box only when it reaches it', () => {
    const b = { x: 0, z: 0, w: 1, d: 0.2, turn: Math.PI / 2 };
    expect(roundMeets(b, { x: 0, z: 1.2, r: 0.3 })).toBe(true);
    expect(roundMeets(b, { x: 1.2, z: 0, r: 0.3 })).toBe(false);
    expect(roundMeets(b, { x: 0, z: 0, r: 0.01 })).toBe(true);
  });
});

describe('where something may stand', () => {
  test('on free ground, not in the sea or on what is always there', () => {
    expect(whyNot('tub', { x: 5, z: 6, r: 0 }, none)).toBeUndefined();
    expect(whyNot('tub', { x: 15, z: 8, r: 0 }, none)).toBe('ตรงนี้เป็นทะเล');
    expect(whyNot('tub', { x: CAT.x, z: CAT.z, r: 0 }, none)).toMatch('เพื่อนคู่หู');
    expect(whyNot('tub', { x: HOUSE.x, z: HOUSE.z, r: 0 }, none)).toMatch('บ้าน');
    expect(whyNot('tub', { x: ISLET.x, z: ISLET.z, r: 0 }, none)).toMatch('ประภาคาร');
  });
  test('in the village beside the lanes and houses, also those still to come', () => {
    const lot = LOTS[0]!, [x, z] = fromTown(lot.u, lot.v), p = LANES[0]!.points[30]!, [lx, lz] = fromTown(p.u, p.v);
    expect(whyNot('tub', { x, z, r: 0 }, { ...none, land: 3 })).toMatch('หมู่บ้าน');
    expect(whyNot('tub', { x: lx, z: lz, r: 0 }, { ...none, land: 3 })).toMatch('ถนน');
    expect(nearest({ x, z, r: 0 }, (p) => !whyNot('tub', p, { ...none, land: 3 }))).toBeDefined();
  });
  test('not on something else, but on a path', () => {
    const scene: Scene = { ...none, placed: [{ id: 'a', g: 'tub', x: 5, z: 6, r: 0 }, { id: 'b', g: 'tilebrick', x: 5, z: 7.5, r: 0 }] };
    expect(whyNot('tub', { x: 5, z: 6, r: 1 }, scene)).toBe('ตรงนี้มีของอยู่แล้ว');
    expect(whyNot('tub', { x: 5, z: 6, r: 1 }, scene, 'a')).toBeUndefined();
    expect(whyNot('tub', { x: 5, z: 7.5, r: 0 }, scene)).toBeUndefined();
    expect(whyNot('tilewood', { x: 5, z: 7.5, r: 0 }, scene)).toBe('ตรงนี้มีของอยู่แล้ว');
    expect(whyNot('tilewood', { x: 6, z: 7.5, r: 0 }, scene)).toBeUndefined();
  });
  test('fences join end to end', () => {
    const scene: Scene = { ...none, placed: [{ id: 'a', g: 'picket', x: 5, z: 6, r: 0 }] };
    expect(whyNot('picket', { x: 6, z: 6, r: 0 }, scene)).toBeUndefined();
    expect(whyNot('picket', { x: 5.5, z: 6.5, r: 2 }, scene)).toBeUndefined();
    expect(whyNot('picket', { x: 5.5, z: 6, r: 0 }, scene)).toBe('ตรงนี้มีของอยู่แล้ว');
  });
  test('the closest free place is on the grid', () => {
    const p = nearest({ x: 0.2, z: 0.1, r: 0 }, (q) => !whyNot('tub', q, none))!;
    expect([p.x % GRID, p.z % GRID].map(Math.abs)).toEqual([0, 0]);
    expect(whyNot('tub', p, none)).toBeUndefined();
    expect(nearest({ x: 300, z: 300, r: 0 }, () => false, 3)).toBeUndefined();
  });
  test('a tree that was earned can move to free ground only', () => {
    const { items } = grow(12), scene: Scene = { ...none, items };
    const p = nearest({ x: 4, z: 6, r: 0 }, (q) => !whyNotItem(0, q, scene))!;
    expect(whyNotItem(0, p, scene)).toBeUndefined();
    expect(whyNotItem(0, { x: items[1]!.x, z: items[1]!.z, r: 0 }, scene)).toBe('ตรงนี้มีของอยู่แล้ว');
    expect(whyNotItem(0, { x: 40, z: 40, r: 0 }, scene)).toBe('ตรงนี้เป็นทะเล');
  });
});

describe('what stands', () => {
  test('nobody can put more than they have, and the dream island needs nothing', () => {
    const puts = ['a', 'b', 'c'].reduce<Things>((t, id, i) => put(put(t, `put:${id}`, { g: 'tub', x: i, z: 0, r: 0 }, 1), `dream:put:${id}`, { g: 'tub', x: i, z: 0, r: 0 }, 1), have('tub', 2));
    expect(placed(puts).map((p) => p.id)).toEqual(['a', 'b']);
    expect(placed(puts, true).length).toBe(3);
    expect(spare(puts).get('tub')).toBe(0);
    expect(spare(put(puts, 'put:a', null, 2)).get('tub')).toBe(0);
    expect(spare(have('tilestone', 2)).get('tilestone')).toBe(8);
  });
  test('broken ones are left out', () => {
    let t = have('tub', 9);
    [{ g: 'x', x: 0, z: 0, r: 0 }, { g: 'tub', x: 'a', z: 0, r: 0 }, { g: 'tub', x: 1e9, z: 0, r: 0 }, { g: 'theme_sea', x: 0, z: 0, r: 0 }, 5, [], { g: 'tub' }].forEach((v, i) => { t = put(t, `put:${i}`, v, 1); });
    expect(placed(t)).toEqual([]);
    expect(placed(put(t, 'put:z', { g: 'tub', x: 1, z: 1, r: 3, c: 'neon' }, 1))).toEqual([{ id: 'z', g: 'tub', x: 1, z: 1, r: 3 }]);
  });
  test('what was earned keeps its number wherever it goes', () => {
    const { items } = grow(6), t = put(put({}, 'move:2', { x: 3, z: 4, r: 2 }, 1), 'move:4', { off: 1 }, 1), now = arranged(items, t);
    expect(now.length).toBe(6);
    expect(now[2]).toMatchObject({ kind: items[2]!.kind, x: 3, z: 4, turn: Math.PI / 2 });
    expect(now[4]!.size).toBe(0);
    expect(now[0]).toBe(items[0]);
    expect(arranged(items, {})).toBe(items);
  });
  test('new rewards keep clear of what someone put there', () => {
    const start = grow(3), t = [[4, 6], [5, 6], [6, 5], [-4, 6], [-6, 4]].reduce<Things>((a, [x, z], i) => put(a, `put:${i}`, { g: 'cake', x, z, r: 0 }, 1), have('cake', 5));
    let i = start;
    while (i.rounds < 40) i = earn(i, settledOn(t, i.items)).island;
    for (const it of i.items.slice(3)) for (const p of placed(t)) expect(Math.hypot(it.x - p.x, it.z - p.z)).toBeGreaterThan(KINDS[it.kind].room + 0.6);
  });
});

describe('the village', () => {
  const houses = LOTS.flatMap((l, i) => (l.nook ? [] : [i])), [a, b, c] = houses as [number, number, number];
  test('two houses change places', () => {
    const to = sites(put(put({}, `site:${a}`, b, 1), `site:${b}`, a, 1));
    expect([to(a), to(b), to(c)]).toEqual([b, a, c]);
  });
  test('no two ever share a lot, whatever two devices wrote', () => {
    const t = put(put(put({}, `site:${a}`, c, 1), `site:${b}`, c, 1), `site:${c}`, a, 1), to = sites(t), all = LOTS.map((_, i) => to(i));
    expect(new Set(all).size).toBe(LOTS.length);
    LOTS.forEach((l, i) => expect(LOTS[to(i)]!.nook).toBe(l.nook));
  });
  test('a garden never lands on the lot of a house', () => {
    const nook = LOTS.findIndex((l) => l.nook);
    expect(sites(put({}, `site:${a}`, nook, 1))(a)).toBe(a);
  });
  test('colours and turns are kept, and nonsense is not', () => {
    const town = townAt(120), lot = town[0]!.lot, s = standing(town, put({}, `look:${lot}`, { c: 'mint', r: 3 }, 1));
    expect(s.find((x) => x.lot === lot)).toMatchObject({ at: lot, look: { c: 'mint', r: 3 } });
    expect(lookOf(put({}, 'look:1', { c: 'x', r: 'y' }, 1), 1)).toEqual({});
  });
});

describe('size and height of what stands', () => {
  it('is kept inside its limits, takes more room when larger, and travels with a whole arrangement', async () => {
    const { boxOf, readPut, sizing } = await import('../src/build');
    const { layOut, lines, writePut } = await import('../src/edit');
    const { put } = await import('../src/things');
    expect(sizing('tub', 9, -3)).toEqual({ s: 1.35 });
    expect(sizing('tub', 1, 0.32)).toEqual({ y: 0.3 });
    expect(sizing('tub', 'big', Number.NaN)).toEqual({});
    const p = readPut('a', { g: 'tub', x: 1, z: 1, r: 0, s: 1.2, y: 0.2 })!;
    expect([p.s, p.y]).toEqual([1.2, 0.2]);
    expect(boxOf('tub', p).w).toBeGreaterThan(boxOf('tub', { x: 1, z: 1, r: 0 }).w);
    const [name, v] = writePut(p, true), all = put({}, name, v, 1), plan = lines(all, true);
    const again = layOut({}, plan, true)!;
    expect(again[0]![2]).toEqual({ g: 'tub', x: 1, z: 1, r: 0, s: 1.2, y: 0.2 });
  });
});

test('a refused spot can say what it is kept for, with a picture for what is not there yet', () => {
  const pose = { ...fromTownPose(), r: 0 };
  expect(whyNot('swing', pose, { ...none, land: 3 })).toMatch('ตรงนี้เว้นไว้ให้');
  expect(keptAt('swing', pose, []).map((k) => [k.for, k.art])).toContainEqual(['บ้าน', 'house']);
  expect(keptAt('swing', { x: CAT.x, z: CAT.z, r: 0 }, [])[0]!.for).toBe('เพื่อนคู่หู');
});
function fromTownPose(): { x: number; z: number } {
  const lot = LOTS.find((l) => l.nook)!, [x, z] = fromTown(lot.u, lot.v);
  return { x, z };
}
