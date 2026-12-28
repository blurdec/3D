import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import goodsFile from '../assets/3d/goods.glb?url';
import instrumentsFile from '../assets/3d/instruments.glb?url';
import housesFile from '../assets/3d/houses.glb?url';
import findsFile from '../assets/3d/finds.glb?url';
import sweetsFile from '../assets/3d/sweets.glb?url';
import { isShape, type FindShape } from '../finds';
import { good$, OWN_TONE, plantIn, type GoodId, type Shelf } from '../goods';
import type { PlantId } from '../plants';
import { fetchShapes, type Shapes } from './toy';

/* Where the shape of each thing comes from. Files are fetched when something first needs them, one for each plant. */
const PLANTS = import.meta.glob<string>('../assets/3d/plant_*.glb', { query: '?url', import: 'default', eager: true });
const PIECES = import.meta.glob<string>('../assets/3d/indoor/in_*.glb', { query: '?url', import: 'default', eager: true });
const FEAST = import.meta.glob<string>('../assets/3d/festive/*.glb', { query: '?url', import: 'default', eager: true });
const SHELL = import.meta.glob<string>('../assets/3d/rooms/room_*.glb', { query: '?url', import: 'default', eager: true });
const kept = new Map<string, Promise<Shapes>>();
/* What a festival brings is large and only for looks, so on the way in it lets the island and the companion go first. */
let turn: Promise<unknown> = Promise.resolve();
export function feastsWait(): () => void { let go = (): void => { /* set below */ }; turn = new Promise<void>((f) => { go = f; }); return go; }
/**
 * Blender gave a few things no part that takes another colour. The part with their own tone is turned into one: its points
 * keep only how they differ from that tone, so in its own colour it looks as it always did.
 */
function paintable(all: Shapes): Shapes {
  for (const [id, hex] of Object.entries(OWN_TONE)) for (const name of [id, `${id}_far`]) {
    const g = all.get(name);
    if (!g) continue;
    const color = g.getAttribute('color'), uv = g.getAttribute('uv'), own = new THREE.Color(hex), top = Math.max(own.r, own.g, own.b);
    for (let i = 0; i < color.count; i++) {
      const c = [color.getX(i), color.getY(i), color.getZ(i)] as const, most = Math.max(...c) || 1;
      if (uv.getX(i) >= 0.5 || Math.hypot(c[0] / most - own.r / top, c[1] / most - own.g / top, c[2] / most - own.b / top) > 0.125) continue;
      color.setXYZ(i, c[0] / own.r, c[1] / own.g, c[2] / own.b); uv.setX(i, uv.getX(i) + 0.502);
    }
  }
  return all;
}
/** A failed fetch may be tried again. */
function pack(url: string): Promise<Shapes> {
  let p = kept.get(url);
  if (!p) { p = fetchShapes(url).then(paintable); kept.set(url, p); p.catch(() => kept.delete(url)); }
  return p;
}
/** What was just sown, a sprout, a pot and the planter. */
export const bedShapes = (): Promise<Shapes> => pack(PLANTS['../assets/3d/plant_bed.glb']!);
/** Its leaves, its buds and the whole plant: `rose_0`, `rose_1`, `rose_2`. */
export const plantShapes = (p: PlantId): Promise<Shapes> => pack(PLANTS[`../assets/3d/plant_${p}.glb`]!);

const pots = new Map<PlantId, Promise<Shapes>>();
/** A plant in its pot, put together as art/blender/plants.py does it for the pictures. */
function potted(p: PlantId): Promise<Shapes> {
  let made = pots.get(p);
  if (!made) {
    made = Promise.all([bedShapes(), plantShapes(p)]).then(([bed, plant]) => new Map(['', '_far'].map((far): [string, THREE.BufferGeometry] => {
      const g = mergeGeometries([bed.get(`pot${far}`)!, plant.get(`${p}_2${far}`)!.clone().scale(0.85, 0.85, 0.85).translate(0, 0.2, 0)]);
      g.computeBoundingBox(); g.computeBoundingSphere();
      return [far, g];
    })));
    pots.set(p, made); made.catch(() => pots.delete(p));
  }
  return made;
}
/** A room, not kept: it is large, and only one is ever open. */
export const roomShapes = (id: string): Promise<Shapes> => fetchShapes(SHELL[`../assets/3d/rooms/room_${id}.glb`]!);
const FILES: Partial<Record<Shelf, (g: GoodId) => Promise<Shapes>>> = { studio: (g) => pack(g === 'piano' ? goodsFile : instrumentsFile), house: () => pack(housesFile), sweet: () => pack(sweetsFile), indoor: (g) => pack(PIECES[`../assets/3d/indoor/in_${g}.glb`]!), feast: (g) => turn.then(() => pack(FEAST[`../assets/3d/festive/fe_${g}.glb`]!)) };
/** Umbrellas, bats, sky lanterns and what falls from the sky. */
export const airShapes = (): Promise<Shapes> => turn.then(() => pack(FEAST['../assets/3d/festive/air.glb']!));
/** Butterflies, whole and in parts, and what the sea brings. */
export const findShapes = (): Promise<Shapes> => pack(findsFile);
/** The shape of one thing under its own name, and under `<name>_far`. Others from the same file come along. */
export async function shapesOf(g: GoodId | FindShape): Promise<Shapes> {
  if (isShape(g)) return findShapes();
  const plant = plantIn(g);
  if (plant) return new Map([...(await potted(plant))].map(([far, s]) => [g + far, s]));
  return g === 'planter' ? new Map([...(await bedShapes())].filter(([k]) => k.startsWith('planter'))) : FILES[good$(g).shelf]?.(g) ?? pack(goodsFile);
}
