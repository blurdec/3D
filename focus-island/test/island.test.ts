import { describe, expect, it } from 'vitest';
import { apart, builtBy, clear, earn, KINDS, nextUnlock, onGrass, UNLOCKS, type Island } from '../src/island';
import { empty, parse } from '../src/save';
import { BLOCKS, FULL_TOWN, fromTown, height, inland, LOTS, outsideTown, stageAt, toTown, townAt } from '../src/world/layout';
import { PLACES } from '../src/world/places';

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
  const lots = play(130);
  it('never puts one thing on top of another', () => {
    for (let i = 0; i < lots.items.length; i++) for (let k = 0; k < i; k++) expect(apart(lots.items[i]!, lots.items[k]!)).toBe(true);
  });
  it('keeps to dry grass, off the house, the path and the town to come', () => {
    for (const it of lots.items) { expect(clear(it)).toBe(true); expect(onGrass(stageAt(lots.rounds), it)).toBe(true); }
  });
  it('puts the reward of round 40 on land that is already there', () => expect(onGrass(0, play(40).items.at(-1)!)).toBe(true));
  it('makes something grow taller when there is no room left', () => {
    // An island with a thing on every spot: the next round finds nowhere to put another.
    const items: Island['items'] = [];
    for (let x = -14; x < 14; x += 0.5) for (let z = -14; z < 14; z += 0.5) items.push({ kind: 'daisy', x, z, turn: 0, size: 1, tone: 0, grown: 0 });
    const r = earn({ seed: 1, rounds: 12, items });
    expect(r.grew).toBe(true);
    expect(r.island.items).toHaveLength(items.length);
    expect(r.island.items[r.index]!.grown).toBe(1);
  });
});

describe('the town', () => {
  it('starts after the land grows, and every round builds something until it is full', () => {
    expect(townAt(40)).toEqual([]);
    for (let r = 41; r <= FULL_TOWN; r++) expect(builtBy(r), `round ${r}`).toBeDefined();
    expect(builtBy(FULL_TOWN + 1)).toBeUndefined();
    expect(FULL_TOWN).toBeGreaterThan(300);
  });
  it('builds only on land that is there', () => {
    for (const r of [60, 100, 101, 140, 180, 181, 300]) for (const b of townAt(r)) expect(LOTS[b.lot]!.stage).toBeLessThanOrEqual(stageAt(r));
  });
  it('grows a lot one size at a time', () => {
    const last = new Map<number, number>();
    for (let r = 41; r <= FULL_TOWN; r++) { const b = builtBy(r)!; expect(b.tier).toBe((last.get(b.lot) ?? 0) + 1); last.set(b.lot, b.tier); }
    expect(last.size).toBe(LOTS.length);
  });
  it('has its first tall buildings well before the end', () => {
    const first = (tier: number): number => { for (let r = 41; ; r++) if (townAt(r).some((b) => b.tier === tier)) return r; };
    expect(first(2)).toBeLessThan(75);
    expect(first(4)).toBeLessThan(170);
  });
  it('stands on flat, dry ground', () => {
    for (const b of BLOCKS) for (const [du, dv] of [[0, 0], [-5, -4], [5, 4], [-5, 4], [5, -4]] as const) {
      const [x, z] = fromTown(b.u + du, b.v + dv);
      expect(height(b.stage, x, z)).toBeCloseTo(1.4, 1);
      expect(inland(b.stage, x, z)).toBeGreaterThan(3);
      expect(outsideTown(b.stage, x, z)).toBeLessThan(0);
      expect(toTown(x, z)[0]).toBeCloseTo(b.u + du);
    }
  });
});

describe('unlocks', () => {
  it('come at 5, 10, 20 and 40 rounds, then keep coming', () => {
    expect(UNLOCKS.slice(0, 4).map((u) => u.at)).toEqual([5, 10, 20, 40]);
    expect(UNLOCKS.at(-1)!.at).toBeGreaterThanOrEqual(250);
  });
  it('says what is next', () => {
    expect(nextUnlock(0)).toMatchObject({ id: 'house', togo: 5 });
    expect(nextUnlock(5)).toMatchObject({ id: 'bridge', togo: 5 });
    expect(nextUnlock(39)).toMatchObject({ id: 'land1', togo: 1 });
    expect(nextUnlock(999)).toBeUndefined();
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

describe('the map', () => {
  it('opens every place in the round that earns it', () => {
    // The park has no name of its own in the list: it comes with the larger town.
    for (const p of PLACES) if (p.at) expect(UNLOCKS.find((u) => u.id === (p.id === 'park' ? 'land2' : p.id))?.at, p.id).toBe(p.at);
  });
  it('lists every landmark, so nothing earned is missing', () => {
    expect(UNLOCKS.filter((u) => !u.id.startsWith('land') && !PLACES.some((p) => p.id === u.id))).toEqual([]);
  });
  it('puts them all on the finished island or in the water around it', () => {
    for (const p of PLACES) { expect(Number.isFinite(p.x + p.y + p.z), p.id).toBe(true); expect(Math.hypot(p.x, p.z), p.id).toBeLessThan(90); }
  });
});
