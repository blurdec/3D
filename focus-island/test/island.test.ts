import { describe, expect, it } from 'vitest';
import { apart, builtBy, clear, earn, KINDS, nextUnlock, onGrass, UNLOCKS, type Island } from '../src/island';
import { empty, parse } from '../src/save';
import { CASTLE, castleAt, FULL_TOWN, fromTown, inland, LANES, LOTS, meadow, nameOf, offLane, outsideTown, SPECIAL, stageAt, toTown, townAt } from '../src/world/layout';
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
  it('keeps to dry grass, off the house, the path and the village to come', () => {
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

describe('the village', () => {
  it('starts after the land grows, and every round builds something until it is full', () => {
    expect(townAt(40)).toEqual([]);
    for (let r = 41; r <= FULL_TOWN; r++) expect(builtBy(r), `round ${r}`).toBeDefined();
    expect(builtBy(FULL_TOWN + 1)).toBeUndefined();
    expect(FULL_TOWN).toBeGreaterThan(270);
  });
  it('builds only on land that is there', () => {
    for (const r of [60, 100, 101, 140, 180, 181, 300]) for (const b of townAt(r)) expect(LOTS[b.lot]!.stage).toBeLessThanOrEqual(stageAt(r));
  });
  it('grows a lot one size at a time', () => {
    const last = new Map<number, number>();
    for (let r = 41; r <= FULL_TOWN; r++) { const b = builtBy(r)!; expect(b.tier).toBe((last.get(b.lot) ?? 0) + 1); last.set(b.lot, b.tier); }
    expect(last.size).toBe(LOTS.length);
  });
  it('has its first large houses well before the end', () => {
    const first = (tier: number): number => { for (let r = 41; ; r++) if (townAt(r).some((b) => b.tier === tier)) return r; };
    expect(first(2)).toBeLessThan(75);
    expect(first(4)).toBeLessThan(170);
  });
  it('stands on dry ground, with a level place under every house', () => {
    for (const l of LOTS) {
      const [x, z] = fromTown(l.u, l.v);
      expect(outsideTown(l.stage, x, z)).toBeLessThan(-1);
      expect(inland(l.stage, x, z)).toBeGreaterThan(3);
      if (!l.nook) for (const a of [0, 1.6, 3.1, 4.7]) expect(Math.abs(meadow(l.u + Math.cos(a), l.v + Math.sin(a)) - meadow(l.u, l.v))).toBeLessThan(0.12);
      expect(toTown(x, z)[0]).toBeCloseTo(l.u);
    }
  });
  it('keeps houses off the lanes, off each other and off the large things', () => {
    LOTS.forEach((l, i) => {
      expect(offLane(3, l.u, l.v)).toBeGreaterThan(1);
      for (const m of LOTS.slice(i + 1)) expect(Math.hypot(l.u - m.u, l.v - m.v)).toBeGreaterThan(l.nook || m.nook ? 2.7 : 3.4);
      for (const s of Object.values(SPECIAL)) expect(Math.hypot(l.u - s.u, l.v - s.v)).toBeGreaterThan(s.r + 1.3);
    });
  });
  it('joins every lane to another, on land that is there', () => {
    for (const l of LANES) {
      expect([l.points[0]!, l.points.at(-1)!].some((p) => LANES.some((m) => m !== l && m.stage <= l.stage && m.points.some((q) => Math.hypot(p.u - q.u, p.v - q.v) < 0.5)))).toBe(true);
      for (const p of l.points) expect(inland(l.stage, ...fromTown(p.u, p.v))).toBeGreaterThan(1);
    }
  });
  it('has a name for everything it builds', () => {
    for (let r = 41; r <= FULL_TOWN; r++) expect(nameOf(builtBy(r)!)).toMatch(/^[ก-๙]+$/);
  });
  it('raises the castle part by part until round 250', () => {
    expect([castleAt(99), castleAt(100), castleAt(249), castleAt(250)]).toEqual([0, 1, CASTLE.length - 1, CASTLE.length]);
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
    // The square and the pond come with the land they are on.
    for (const p of PLACES) if (p.at) expect(UNLOCKS.find((u) => u.id === ({ pond: 'land2', square: 'land1' }[p.id] ?? p.id))?.at, p.id).toBe(p.at);
  });
  it('lists every landmark, so nothing earned is missing', () => {
    expect(UNLOCKS.filter((u) => !u.id.startsWith('land') && !PLACES.some((p) => p.id === u.id))).toEqual([]);
  });
  it('puts them all on the finished island or in the water around it', () => {
    for (const p of PLACES) { expect(Number.isFinite(p.x + p.y + p.z), p.id).toBe(true); expect(Math.hypot(p.x, p.z), p.id).toBeLessThan(90); }
  });
});
