/*
 * Someone else's island as a save, so everything that draws mine can draw theirs. It is made up from what the
 * server lets a visitor see (friends.ts Isle), it goes through the same checks as a stored save, and it is never
 * stored itself. No page here.
 */
import type { Isle } from './friends';
import { FOLK } from './pal';
import { isPlant, type PlantId } from './plants';
import { parse, type Save } from './save';

export interface Grown { id: string; plant: PlantId; v: number }
export interface Guest { isle: Isle; save: Save; /** What grows in the planters. The rounds that made it grow are not told. */ beds: Grown[] }

const DAY = 1440;
export function guest(isle: Isle): Guest {
  const { who, island, names, bonds, looks, bought, got } = isle, things: Record<string, { v: unknown; t: number }> = {};
  for (const [name, v] of looks) things[name] = { v, t: 1 };
  let n = 0;
  for (const [g, many] of Object.entries(bought)) for (let i = 0; i < Math.min(many, 500); i++) things[`buy:v${n++}`] = { v: { g, p: 0 }, t: 1 };
  for (const [g, many] of Object.entries(got)) for (let i = 0; i < Math.min(many, 500); i++) things[`gift:v${n++}`] = { v: { g }, t: 1 };
  if (isle.town) things['town:name'] = { v: isle.town, t: 1 };
  // The time spent with each animal, as if it had been one after the other, with the companion of now at the end.
  const since: [number, string][] = [], log: { at: number; min: number; sub: string }[] = [];
  for (const k of [...FOLK.filter((x) => x !== who.species), who.species]) {
    since.push([log.length + since.length + 1, k]);
    for (let left = Math.min(bonds[k] ?? 0, 1e5); left > 0; left -= DAY) log.push({ at: log.length + since.length + 1, min: Math.min(DAY, left), sub: '' });
  }
  const save = parse(JSON.stringify({ seed: island.seed, rounds: island.rounds, items: island.items, things, log, pals: { since, names, wears: {} }, near: false }));
  return { isle, save, beds: isle.beds.flatMap(([bed, plant, v]) => (isPlant(plant) ? [{ id: `bed${bed}`, plant, v: Math.min(1, Math.max(0, v)) }] : [])) };
}
