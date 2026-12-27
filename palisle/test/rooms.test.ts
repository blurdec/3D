import { readdirSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { bake, eat, enough, FAVOURITE, inBox, needs, readable, RECIPES, SWEETS } from '../src/bakery';
import { nearest, placed, spare, whyNot } from '../src/build';
import { SPECIES, type Species } from '../src/card';
import { decorator } from '../src/decor';
import { FOR_SALE, priceOf } from '../src/economy';
import { good$, GOODS, stands, type GoodId } from '../src/goods';
import { PLANT_IDS, type PlantId } from '../src/plants';
import { owned } from '../src/purse';
import { cozyOf, furnish, homeOf, keeperOf, nameOfRoom, paintHome, piecesFor, ROOM_IDS, room$, settleIn, settlers, shut, SPOT_IDS, spotOf } from '../src/rooms';
import { empty, type Save } from '../src/save';
import { get, put, type Things } from '../src/things';
import { FULL_TOWN } from '../src/world/layout';

const T = Date.UTC(2026, 11, 20), WHO = Object.keys(SPECIES) as Species[];
const picked = (crops: Partial<Record<PlantId, number>>): Things => Object.entries(crops).reduce((t, [p, n]) => put(t, `crop:${p}`, { n, u: 0, at: T }, T), {} as Things);
const bought = (...ids: string[]): Things => ids.reduce((t, g, i) => put(t, `buy:c${i}`, { g, p: 1 }, T + i), {} as Things);
const at = (rounds: number, things: Things = {}): Save => ({ ...empty(), rounds, things });

describe('the bakery', () => {
  test('every sweet has a recipe of things that grow, and none is for sale', () => {
    expect(SWEETS.toSorted()).toEqual((Object.keys(GOODS) as GoodId[]).filter((g) => good$(g).shelf === 'sweet').toSorted());
    for (const s of SWEETS) { for (const p of Object.keys(RECIPES[s])) expect(PLANT_IDS).toContain(p); expect(priceOf(s)).toBeUndefined(); expect(stands(s)).toBe(true); }
    for (const who of WHO) expect(SWEETS).toContain(FAVOURITE[who]);
  });
  test('a recipe can be read once all of it was picked, and stays readable', () => {
    expect(readable({}, 'mochi')).toBe(false);
    expect(readable(picked({ sakura: 1 }), 'mochi')).toBe(false);
    expect(readable(picked({ sakura: 1, strawberry: 1 }), 'mochi')).toBe(true);
    expect(needs(picked({ sakura: 1 }), 'mochi')).toEqual([{ plant: 'sakura', need: 1, have: 1, known: true }, { plant: 'strawberry', need: 1, have: 0, known: false }]);
  });
  test('baking uses up what goes in, once', () => {
    const start = picked({ strawberry: 3 }), one = bake(start, 'shortcake', T + 1)!;
    expect([one.first, inBox(one.things, 'shortcake'), spare(one.things).get('pot_strawberry')]).toEqual([true, 1, 1]);
    expect(enough(one.things, 'shortcake')).toBe(false);
    expect(bake(one.things, 'shortcake', T + 2)).toBeUndefined();
    expect(inBox(start, 'shortcake')).toBe(0);
  });
  test('nothing is lost when one of several things is missing', () => {
    const all = picked({ strawberry: 1, orange: 1 });
    expect(bake(all, 'parfait', T)).toBeUndefined();
    expect(owned(all).get('pot_strawberry')).toBe(1);
  });
  test('a pot that stands on the island is not baked', () => {
    const all = put(picked({ orange: 1 }), 'put:a', { g: 'pot_orange', x: 0, z: 4, r: 0 }, T);
    expect(enough(all, 'jelly')).toBe(false); expect(bake(all, 'jelly', T)).toBeUndefined();
  });
  test('a sweet can stand on the island or be eaten, but not both', () => {
    const { things } = bake(picked({ orange: 1 }), 'jelly', T + 1)!, out = put(things, 'put:a', { g: 'jelly', x: 0, z: 4, r: 0 }, T + 2);
    expect(placed(out).map((p) => p.g)).toEqual(['jelly']); expect(eat(out, 'jelly', T + 3)).toBeUndefined();
    const gone = eat(things, 'jelly', T + 3)!;
    expect([inBox(gone, 'jelly'), eat(gone, 'jelly', T + 4), readable(gone, 'jelly')]).toEqual([0, undefined, true]);
  });
  test('the island is drawn again when something was baked', () => {
    const decor = decorator(), s = at(3, put(picked({ orange: 1 }), 'put:a', { g: 'jelly', x: 0, z: 4, r: 0 }, T));
    expect(decor(s).placed).toEqual([]);
    expect(decor({ ...s, things: bake(s.things, 'jelly', T + 1)!.things }).placed).toHaveLength(1);
  });
});

describe('doors', () => {
  test('every room has a model, and one that is bought has a price and a house', () => {
    const files = new Set(readdirSync(new URL('../src/assets/3d/rooms', import.meta.url)));
    for (const id of ROOM_IDS) { expect(files).toContain(`room_${id}.glb`); const { by } = room$(id); if ('good' in by) expect([good$(by.good).shelf, FOR_SALE.includes(by.good)]).toEqual(['house', true]); }
    expect(files.size).toBe(ROOM_IDS.length);
  });
  test('open with the rounds, the village or the purchase', () => {
    expect(shut(at(4), { room: 'home' })).toEqual({ togo: 1 }); expect(shut(at(5), { room: 'home' })).toBeUndefined();
    expect(shut(at(0), { room: 'lighthouse' })).toEqual({ togo: 20 });
    expect(shut(at(400), { room: 'hall' })).toEqual({ good: 'townhall' }); expect(shut(at(0, bought('townhall')), { room: 'hall' })).toBeUndefined();
    for (const room of ['cafe', 'bakery', 'florist'] as const) { const s = shut(at(39), { room }) as { togo: number }; expect(s.togo).toBeGreaterThan(0); expect(shut(at(39 + s.togo), { room })).toBeUndefined(); expect(shut(at(38 + s.togo), { room })).toEqual({ togo: 1 }); }
  });
  test('neighbours have homes of their own once they have moved in', () => {
    const [first] = settlers(at(FULL_TOWN)); expect(settlers(at(FULL_TOWN))).toHaveLength(5);
    const s = shut(at(39), { room: 'home', who: first! }) as { togo: number };
    expect(settlers(at(39 + s.togo))).toEqual([first]); expect(shut(at(39 + s.togo), { room: 'home', who: first! })).toBeUndefined();
    expect(nameOfRoom(at(5), { room: 'home' })).toBe('บ้านของมะลิ'); expect(nameOfRoom(at(5), { room: 'home', who: 'dog' })).toBe('บ้านของข้าวตัง');
  });
  test('only somebody who lives here minds a shop, and never the companion', () => {
    expect(keeperOf(at(20), 'lighthouse')).toBeUndefined();
    for (const id of ROOM_IDS) { const k = keeperOf(at(FULL_TOWN), id); expect(k).not.toBe('cat'); if (id !== 'home') expect(k).toBeDefined(); }
  });
  test('the timer can move into a room that is open and quiet', () => {
    const s = at(20); expect(cozyOf(s)).toBeUndefined();
    const inside = { ...s, things: settleIn(s.things, { room: 'lighthouse' }, T) };
    expect(cozyOf(inside)).toEqual({ room: 'lighthouse' }); expect(cozyOf({ ...inside, rounds: 3 })).toBeUndefined();
    expect(cozyOf({ ...inside, things: settleIn(inside.things, undefined, T + 1) })).toBeUndefined();
    const town = at(FULL_TOWN), door = { room: 'home', who: 'dog' } as const; expect(cozyOf({ ...town, things: settleIn({}, door, T) })).toEqual(door); expect(cozyOf({ ...s, things: settleIn({}, door, T) })).toBeUndefined();
    expect(cozyOf({ ...s, things: put({}, 'cozy', { r: 'bakery' }, T) })).toBeUndefined(); expect(cozyOf({ ...s, things: put({}, 'cozy', { r: '__proto__' }, T) })).toBeUndefined();
  });
});

describe('a home', () => {
  test('every piece has a shape and a colour, and every spot has one to start with', () => {
    const files = new Set(readdirSync(new URL('../src/assets/3d/indoor', import.meta.url)).map((f) => f.slice(3, -4))), all = (Object.keys(GOODS) as GoodId[]).filter((g) => good$(g).shelf === 'indoor');
    expect([...files].toSorted()).toEqual(all.toSorted());
    for (const g of all) { expect(spotOf(g)).toBeDefined(); expect(good$(g).dye).toBeDefined(); expect(stands(g)).toBe(false); }
    // What is not for sale comes with the house.
    for (const spot of SPOT_IDS) { const free = all.filter((g) => spotOf(g) === spot && priceOf(g) === undefined); expect(free).toHaveLength(1); expect(piecesFor({}, 'cat', spot)[0]).toBe(free[0]); }
  });
  test('each animal has brought something of its own', () => {
    const looks = WHO.map((who) => homeOf({}, who));
    expect(new Set(looks.map((h) => h.wall)).size).toBe(WHO.length);
    expect(looks[0]!.pieces.corner?.g).toBe('corner_climb'); expect(looks[1]!.pieces.corner?.g).toBe('corner_plant');
    for (const h of looks) expect(Object.keys(h.pieces)).toHaveLength(SPOT_IDS.length);
  });
  test('only what is owned can stand there', () => {
    const wish = furnish({}, 'cat', 'bed', { g: 'bed_cloud', c: 'pink' }, T);
    expect(homeOf(wish, 'cat').pieces.bed).toEqual({ g: 'bed_wood', c: 'blue' });
    expect(homeOf({ ...wish, ...bought('bed_cloud') }, 'cat').pieces.bed).toEqual({ g: 'bed_cloud', c: 'pink' });
    expect(homeOf(furnish({}, 'panda', 'bed', { g: 'bed_cloud' }, T), 'panda').pieces.bed?.g).toBe('bed_cloud');
    expect(homeOf(put({}, 'room:cat:bed', { g: 'rug_paw' }, T), 'cat').pieces.bed?.g).toBe('bed_wood');
  });
  test('a spot can be empty, and one home does not change another', () => {
    const all = furnish({}, 'cat', 'lamp', undefined, T);
    expect(homeOf(all, 'cat').pieces.lamp).toBeUndefined(); expect(homeOf(all, 'dog').pieces.lamp).toBeDefined();
  });
  test('paint goes on the wall and the floor one by one', () => {
    let all = paintHome({}, 'cat', 'floor', 'mint', T); expect(homeOf(all, 'cat')).toMatchObject({ wall: 'pink', floor: 'mint' });
    all = paintHome(all, 'cat', 'wall', undefined, T + 1); expect(homeOf(all, 'cat').wall).toBeUndefined(); expect(homeOf(all, 'cat').floor).toBe('mint');
    expect(get(all, 'room:cat:paint')).toEqual({ f: 'mint' });
  });
});

describe('houses to buy', () => {
  test('there is room for each of them on the island, even the smallest', () => {
    for (const g of (Object.keys(GOODS) as GoodId[]).filter((x) => good$(x).shelf === 'house')) for (const stage of [0, 1, 2, 3]) {
      const spot = nearest({ x: 0, z: 3, r: 0 }, (p) => !whyNot(g, p, { land: stage, items: [], placed: [] }));
      expect(spot, `${g} at stage ${stage}`).toBeDefined();
    }
  });
});
