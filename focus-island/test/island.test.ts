import { describe, expect, it } from 'vitest';
import { apart, clear, earn, KINDS, landsAt, nextUnlock, UNLOCKS, type Island, type Item } from '../src/island';
import { empty, parse } from '../src/save';
import { reach } from '../src/world/layout';

const play = (rounds: number, seed = 7): Island => {
  let it: Island = { seed, rounds: 0, items: [] };
  for (let i = 0; i < rounds; i++) it = earn(it).island;
  return it;
};

describe('earning things', () => {
  it('gives one new thing for each round', () => {
    let island: Island = { seed: 3, rounds: 0, items: [] };
    for (let i = 1; i <= 60; i++) {
      const r = earn(island);
      expect(r.island.items).toHaveLength(i);
      expect(r.island.rounds).toBe(i);
      // What was already there has not moved.
      expect(r.island.items.slice(0, -1)).toEqual(island.items);
      island = r.island;
    }
  });
  it('gives trees, flowers and rocks', () => {
    const groups = new Set(play(40).items.map((i) => KINDS[i.kind].group));
    expect([...groups].sort()).toEqual(['flower', 'rock', 'tree']);
  });
  it('is the same for two tabs finishing the same round', () => {
    const base = play(9);
    expect(earn(base)).toEqual(earn(base));
  });
  it('differs between islands', () => {
    expect(play(10, 1).items).not.toEqual(play(10, 2).items);
  });
});

describe('placing', () => {
  const full = play(325);
  it('never puts one thing on top of another', () => {
    for (let i = 0; i < full.items.length; i++) for (let k = 0; k < i; k++) expect(apart(full.items[i]!, full.items[k]!)).toBe(true);
  });
  it('keeps to the grass and off the plots for the house, path and bridge', () => {
    for (const it of full.items) {
      expect(Math.min(...landsAt(full.rounds).map((l) => reach(l, it.x, it.z)))).toBeLessThan(0.95);
      expect(clear(it)).toBe(true);
    }
  });
  it('uses the new land only once the island has grown', () => {
    const on = (i: Item): boolean => reach(landsAt(0)[0]!, i.x, i.z) < 0.95;
    expect(play(39).items.every(on)).toBe(true);
    expect(play(90).items.every(on)).toBe(false);
  });
  it('puts the reward of round 40 on land that is already there', () => {
    const last = play(40).items.at(-1)!;
    expect(reach(landsAt(0)[0]!, last.x, last.z)).toBeLessThan(0.95);
  });
  it('makes something grow taller when there is no room left', () => {
    expect(full.items.length, 'room on the island').toBeGreaterThan(220);
    expect(full.items.length).toBeLessThan(325);
    const r = earn(full);
    expect(r.grew).toBe(true);
    expect(r.island.items).toHaveLength(full.items.length);
    expect(r.island.items[r.index]!.grown).toBe(full.items[r.index]!.grown + 1);
  });
});

describe('unlocks', () => {
  it('come at 5, 10, 20 and 40 rounds', () => expect(UNLOCKS.map((u) => u.at)).toEqual([5, 10, 20, 40]));
  it('says what is next', () => {
    expect(nextUnlock(0)).toMatchObject({ id: 'house', togo: 5 });
    expect(nextUnlock(5)).toMatchObject({ id: 'bridge', togo: 5 });
    expect(nextUnlock(39)).toMatchObject({ id: 'wing', togo: 1 });
    expect(nextUnlock(40)).toBeUndefined();
  });
});

describe('saving the island', () => {
  it('comes back exactly as it was', () => {
    const s = { ...empty(), ...play(30) };
    expect(parse(JSON.stringify(s))).toEqual(s);
  });
  it('drops things it does not know but keeps the rest', () => {
    const good = play(3).items;
    const s = parse(JSON.stringify({ rounds: 3, seed: 7, items: [...good, { kind: 'dragon', x: 1, z: 1 }, null, { kind: 'pine', x: 'a', z: 0 }] }));
    expect(s.items).toEqual(good);
  });
});
