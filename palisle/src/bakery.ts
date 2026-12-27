/*
 * The bakery: what the garden gave becomes something sweet. A recipe can be read once everything in it has been
 * picked at least once. Counted like the harvest (garden.ts): bake:<sweet> { n, u, at }. No page and no Three.js here.
 */
import { spare } from './build';
import type { Species } from './card';
import { inBag, use } from './garden';
import type { GoodId } from './goods';
import type { PlantId } from './plants';
import { bakedOf, cropsOf, readCrop } from './purse';
import { get, put, type Things } from './things';

export const RECIPES = {
  shortcake: { strawberry: 2 }, tart: { blueberry: 2 }, carrotcake: { carrot: 2 }, jelly: { orange: 1 }, pumpkinpie: { pumpkin: 1 },
  cookies: { lavender: 2 }, macaron: { rose: 2 }, mochi: { sakura: 1, strawberry: 1 }, parfait: { strawberry: 1, orange: 1, pinkberry: 1 },
} as const satisfies Partial<Record<GoodId, Partial<Record<PlantId, number>>>>;
export type Sweet = keyof typeof RECIPES;
export const SWEETS = Object.keys(RECIPES) as Sweet[];
export const isSweet = (v: unknown): v is Sweet => typeof v === 'string' && Object.hasOwn(RECIPES, v);
/** What each of them would ask for first. */
export const FAVOURITE: Readonly<Record<Species, Sweet>> = { cat: 'shortcake', dog: 'cookies', rabbit: 'carrotcake', bear: 'pumpkinpie', fox: 'tart', panda: 'mochi' };

export interface Need { plant: PlantId; need: number; have: number; /** Has it ever been picked? */ known: boolean }
export function needs(all: Things, s: Sweet): Need[] {
  const ever = cropsOf(all);
  return (Object.entries(RECIPES[s]) as [PlantId, number][]).map(([plant, need]) => ({ plant, need, have: inBag(all, plant), known: ever.has(plant) }));
}
export const readable = (all: Things, s: Sweet): boolean => bakedOf(all).has(s) || needs(all, s).every((n) => n.known);
export const enough = (all: Things, s: Sweet): boolean => needs(all, s).every((n) => n.have >= n.need);

const count = (all: Things, s: Sweet, n: number, u: number, now: number): Things => { const c = readCrop(get(all, `bake:${s}`)); return put(all, `bake:${s}`, { n: (c?.n ?? 0) + n, u: (c?.u ?? 0) + u, at: c?.at ?? now }, now); };
/** Nothing when something is missing. */
export function bake(all: Things, s: Sweet, now: number): { things: Things; first: boolean } | undefined {
  let things: Things | undefined = all;
  for (const { plant, need } of needs(all, s)) for (let i = 0; i < need && things; i++) things = use(things, plant, now);
  return things && { things: count(things, s, 1, 0, now), first: !bakedOf(all).has(s) };
}
/** How many are left that do not stand on the island. */
export const inBox = (all: Things, s: Sweet): number => Math.max(0, spare(all).get(s) ?? 0);
export const eat = (all: Things, s: Sweet, now: number): Things | undefined => (inBox(all, s) > 0 ? count(all, s, 0, 1, now) : undefined);
