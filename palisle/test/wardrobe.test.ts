import { readdirSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { SPECIES } from '../src/card';
import { cloth$, CLOTH_IDS, isCloth, SLOTS, type Slot } from '../src/clothes';
import { fair, priceOf } from '../src/economy';
import { good$, isGood, stands } from '../src/goods';
import { LEVELS } from '../src/pal';
import { owned } from '../src/purse';
import { empty, type Save } from '../src/save';
import { put, type Things } from '../src/things';
import { GIFTS, goodOf, nameOfWear, outfit, slotOf, waitFor, wear } from '../src/wardrobe';

const T = Date.UTC(2026, 11, 20);
const bought = (...ids: string[]): Things => ids.reduce((t, id, i) => put(t, `buy:c${i}`, { g: `wear_${id}`, p: 1 }, T + i), {} as Things);
/** Someone who has spent this many minutes with the cat. */
const after = (min: number, things: Things = {}, wears = {}): Save => { const s = empty(); return { ...s, things, pals: { ...s.pals, wears }, log: [{ at: T, min, sub: '' }] as Save['log'] }; };
const everything = LEVELS.at(-1)!.min;

describe('clothes', () => {
  test('every piece has a place, a name, a price and a shape for every animal', () => {
    const files = new Set(readdirSync(new URL('../src/assets/3d/clothes', import.meta.url)));
    for (const id of CLOTH_IDS) {
      const g = goodOf(id), c = cloth$(id);
      expect(Object.keys(SLOTS)).toContain(c.slot); expect(c.name && c.say).toBeTruthy();
      expect([isGood(g), good$(g).shelf, stands(g)]).toEqual([true, 'wear', false]);
      expect(fair({ g, p: priceOf(g) })).toEqual({ g, p: priceOf(g) });
      for (const who of Object.keys(SPECIES)) expect(files).toContain(`${who}_${c.feast ? 'party' : c.slot}.glb`);
    }
    expect(files.size).toBe(Object.keys(SPECIES).length * (Object.keys(SLOTS).length + 1));
  });
  test('there is something for every place', () => {
    for (const slot of Object.keys(SLOTS) as Slot[]) expect(CLOTH_IDS.filter((id) => slotOf(id) === slot).length).toBeGreaterThan(0);
    expect(isCloth('scarf') || isCloth('__proto__') || isCloth(5)).toBe(false);
    expect([nameOfWear('scarf'), slotOf('scarf')]).toEqual(['ผ้าพันคอ', 'neck']);
  });
});

describe('what an animal wears', () => {
  test('nothing at first, and only what is owned', () => {
    expect(outfit(after(0), 'cat')).toEqual({});
    const things = wear(bought('crown'), 'cat', 'head', { id: 'wizard' }, T);
    expect(outfit(after(0, things), 'cat')).toEqual({});
    expect(outfit(after(0, wear(things, 'cat', 'head', { id: 'crown', c: 'mint' }, T + 9)), 'cat')).toEqual({ head: { id: 'crown', c: 'mint' } });
  });
  test('what was worn before there was a wardrobe stays on', () => {
    for (const id of Object.keys(GIFTS) as (keyof typeof GIFTS)[]) expect(outfit(after(everything, {}, { cat: id }), 'cat')).toEqual({ [GIFTS[id]]: { id } });
    expect(outfit(after(everything, {}, { cat: '' }), 'cat')).toEqual({});
  });
  test('one thing in each place, and all places at once', () => {
    let t = bought('crown', 'sweater', 'wings', 'hearts', 'bell', 'frog');
    for (const id of ['crown', 'sweater', 'wings', 'hearts', 'bell', 'frog'] as const) t = wear(t, 'cat', slotOf(id), { id }, T + 50 + CLOTH_IDS.indexOf(id));
    expect(outfit(after(0, t), 'cat')).toEqual({ head: { id: 'frog' }, body: { id: 'sweater' }, back: { id: 'wings' }, face: { id: 'hearts' }, neck: { id: 'bell' } });
    expect(outfit(after(0, t), 'dog')).toEqual({});
  });
  test('taking something off keeps it off, also a gift', () => {
    const s = after(everything, wear({}, 'cat', 'neck', undefined, T), { cat: 'scarf' });
    expect(outfit(s, 'cat')).toEqual({});
    expect(outfit({ ...s, things: wear(s.things, 'cat', 'neck', { id: 'scarf' }, T + 1) }, 'cat')).toEqual({ neck: { id: 'scarf' } });
  });
  test('gifts wait for the friendship that brings them', () => {
    expect(outfit(after(0, wear({}, 'cat', 'face', { id: 'glasses' }, T)), 'cat')).toEqual({});
    const at = LEVELS.find((l) => l.gift === 'hat')!.min;
    expect([after(0), after(at - 30), after(at), after(everything)].map((s) => waitFor(s, 'cat', 'hat'))).toEqual([at, 30, 0, 0]);
    expect(waitFor(after(everything), 'dog', 'hat')).toBe(at);
  });
  test('nonsense from elsewhere is left out', () => {
    const own = bought('crown');
    for (const v of [5, 'crown', { g: 5 }, { g: 'castle' }, { g: '__proto__' }, { g: 'sweater' }, []]) expect(outfit(after(0, put(own, 'wear:cat:head', v as never, T + 5)), 'cat')).toEqual({});
    expect(outfit(after(0, put(own, 'wear:cat:head', { g: 'crown', c: 'neon' }, T + 5)), 'cat')).toEqual({ head: { id: 'crown' } });
    expect(owned(own).has('wear_crown')).toBe(true);
  });
});
