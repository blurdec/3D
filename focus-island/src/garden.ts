/*
 * The garden. A planter remembers only what was sown in it and when; how far that has grown follows from the
 * rounds finished since. So nothing wilts while someone is away, and no two devices can disagree about it.
 *   bed:<n>       what grows in planter n                 { s, at }
 *   crop:<plant>  how many were picked, and how many of those were used up, and when the first was { n, u, at }
 *   cross:<plant> its seeds were found by crossing two others { at }
 * No page and no Three.js here.
 */
import { BEDS, spare } from './build';
import config from './economy.json';
import { cropsOf, owned, readCrop } from './purse';
import { isPlant, plant$, PLANT_IDS, type PlantId } from './plants';
import type { Entry, Save } from './save';
import { get, put, type Things } from './things';
import { OWN, townAt } from './world/layout';

const GROW: Readonly<Record<PlantId, number>> = config.grow;
/** Focus minutes from seed to picking. */
export const minutesOf = (p: PlantId): number => GROW[p];

/** Focus minutes since then. Only the part of a round after the sowing counts; `loose` counts all of it, for five-second test rounds. */
export function since(log: readonly Entry[], at: number, loose = false): number {
  let sum = 0;
  for (const e of log) if (e.at > at && !e.vague) sum += loose ? e.min : Math.min(e.min, (e.at - at) / 60_000);
  return sum;
}
/** The round that is running: how many minutes it has been, and now. */
export interface Live { minutes: number; now: number }
export interface Bed {
  /** 1 to 8, and the name of its place on the island. */
  n: number; id: string;
  /** Does it stand on the island, or is it in the bag? */
  out: boolean;
  plant?: PlantId;
  /** Focus minutes it still needs, without the round that is running. */
  togo: number;
  /** 0 to 1, with the round that is running. */
  v: number;
  ripe: boolean;
}
type Mine = Pick<Save, 'things' | 'log'>;
/** Every planter someone has, in order. */
export function bedsOf({ things, log }: Mine, live?: Live, loose = false): Bed[] {
  return Array.from({ length: Math.min(BEDS, owned(things).get('planter') ?? 0) }, (_, i): Bed => {
    const n = i + 1, id = `bed${n}`, b = (get(things, `bed:${n}`) ?? {}) as { s?: unknown; at?: unknown }, out = !!get(things, `put:${id}`);
    if (!isPlant(b.s) || typeof b.at !== 'number') return { n, id, out, togo: 0, v: 0, ripe: false };
    const need = minutesOf(b.s), done = since(log, b.at, loose), more = live ? (loose ? live.minutes : Math.min(live.minutes, Math.max(0, live.now - b.at) / 60_000)) : 0, togo = Math.max(0, Math.ceil(need - done - 1e-6));
    return { n, id, out, plant: b.s, togo, v: togo ? Math.min(0.999, (done + more) / need) : 1, ripe: !togo };
  });
}

/** What it looks like after this much of its time, and how large. */
export type Look = 'seeded' | 'sprout' | 0 | 1 | 2;
export function stageOf(v: number): { look: Look; size: number } {
  const from = (a: number, b: number, small: number): number => small + (1 - small) * ((v - a) / (b - a));
  return v >= 1 ? { look: 2, size: 1 } : v < 0.08 ? { look: 'seeded', size: 1 } : v < 0.25 ? { look: 'sprout', size: from(0.08, 0.25, 0.7) } : v < 0.6 ? { look: 0, size: from(0.25, 0.6, 0.6) } : { look: 1, size: from(0.6, 1, 0.86) };
}
export const STAGES = ['เมล็ด', 'ต้นอ่อน', 'แตกใบ', 'ออกตูม', 'พร้อมเก็บ'] as const;
export const stageAt = (v: number): number => { const { look } = stageOf(v); return look === 'seeded' ? 0 : look === 'sprout' ? 1 : look + 2; };

/* ---- seeds ---- */
/** The seeds someone has. One packet lasts for ever, and daisies are free. */
export function seedsOf(all: Things): PlantId[] {
  const have = owned(all);
  return PLANT_IDS.filter((p) => p === 'daisy' || have.has(`seed_${p}`) || !!get(all, `cross:${p}`));
}
export const greenhouse = (rounds: number): boolean => townAt(rounds).some((b) => OWN.get(b.lot) === 'greenhouse');
export function inSeason(p: PlantId, now: number, rounds: number): boolean {
  const { season } = plant$(p), m = new Date(now).getMonth() + 1;
  return !season || (season[0] <= season[1] ? m >= season[0] && m <= season[1] : m >= season[0] || m <= season[1]) || greenhouse(rounds);
}

/* ---- by hand ---- */
export const sow = (all: Things, n: number, p: PlantId, now: number): Things => put(all, `bed:${n}`, { s: p, at: now }, now);
/** Clear a planter without picking anything. */
export const clear = (all: Things, n: number, now: number): Things => put(all, `bed:${n}`, null, now);
const count = (all: Things, p: PlantId, n: number, u: number, now: number): Things => { const c = readCrop(get(all, `crop:${p}`)); return put(all, `crop:${p}`, { n: (c?.n ?? 0) + n, u: (c?.u ?? 0) + u, at: c?.at ?? now }, now); };
/** Pick what is ready. Nothing when it is not. */
export function pick(save: Mine, n: number, now: number, loose = false): { things: Things; plant: PlantId; first: boolean } | undefined {
  const b = bedsOf(save, undefined, loose).find((x) => x.n === n);
  if (!b?.plant || !b.ripe) return undefined;
  return { things: count(clear(save.things, n, now), b.plant, 1, 0, now), plant: b.plant, first: !cropsOf(save.things).has(b.plant) };
}
/** How many are left that do not stand on the island. */
export const inBag = (all: Things, p: PlantId): number => Math.max(0, spare(all).get(`pot_${p}`) ?? 0);
/** Give one away. */
export const use = (all: Things, p: PlantId, now: number): Things | undefined => (inBag(all, p) > 0 ? count(all, p, 0, 1, now) : undefined);
export const crossed = (a: PlantId, b: PlantId): PlantId | undefined => PLANT_IDS.find((p) => { const { from } = plant$(p); return from && a !== b && from.includes(a) && from.includes(b); });
/** Cross two. A pair that gives nothing new costs nothing. */
export function cross(all: Things, a: PlantId, b: PlantId, now: number): { things: Things; got: PlantId } | undefined {
  const got = crossed(a, b);
  if (!got || get(all, `cross:${got}`)) return undefined;
  const one = use(all, a, now), two = one && use(one, b, now);
  return two && { things: put(two, `cross:${got}`, { at: now }, now), got };
}
