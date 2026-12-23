/*
 * The shape of the land and the plan of the town. Plain numbers with no Three.js, so it can all be
 * tested on its own. The sea is at height 0 and one unit is about three metres.
 */

/** The same numbers every time for the same seed. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const { hypot, sin, cos, min, max, abs, floor, exp } = Math;
export const step = (a: number, b: number, x: number): number => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const hash = (x: number, z: number): number => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth random hills, 0 to 1. */
export function noise(x: number, z: number): number {
  const i = floor(x), k = floor(z), u = step(0, 1, x - i), v = step(0, 1, z - k);
  return mix(mix(hash(i, k), hash(i + 1, k), u), mix(hash(i, k + 1), hash(i + 1, k + 1), u), v);
}
export const fbm = (x: number, z: number): number => noise(x, z) * 0.55 + noise(x * 2.1 + 9, z * 2.1) * 0.29 + noise(x * 4.3, z * 4.3 + 5) * 0.16;

/* ---- the first island and the rock with the lighthouse ---- */
interface Blob { x: number; z: number; r: number; seed: number }
export const MAIN: Blob = { x: 0, z: 0, r: 12.6, seed: 1.3 };
export const ISLET: Blob = { x: 19.2, z: -8.6, r: 3.7, seed: 4.1 };
const outline = (l: Blob, a: number): number => l.r * (1 + 0.075 * sin(3 * a + l.seed) + 0.045 * sin(5 * a + l.seed * 2.3) + 0.02 * sin(8 * a - l.seed));
const blob = (l: Blob, x: number, z: number): number => outline(l, Math.atan2(z - l.z, x - l.x)) - hypot(x - l.x, z - l.z);

/* ---- the town: five by five blocks, set at a slight angle behind the first island ---- */
export const TOWN = { x: -13, z: -39, turn: 0.17, w: 9.4, d: 7.2, road: 1.7, y: 1.4 };
export const PITCH = { u: TOWN.w + TOWN.road, v: TOWN.d + TOWN.road };
export const fromTown = (u: number, v: number): [x: number, z: number] => [TOWN.x + u * cos(TOWN.turn) + v * sin(TOWN.turn), TOWN.z - u * sin(TOWN.turn) + v * cos(TOWN.turn)];
export const toTown = (x: number, z: number): [u: number, v: number] => { const a = x - TOWN.x, b = z - TOWN.z; return [a * cos(TOWN.turn) - b * sin(TOWN.turn), a * sin(TOWN.turn) + b * cos(TOWN.turn)]; };
/** The land grows three times. Each time these columns and rows of blocks are there. */
export const STAGES = [
  { at: 40, i: [-1, 1], j: [1, 2] },
  { at: 100, i: [-2, 2], j: [0, 2] },
  { at: 180, i: [-2, 2], j: [-2, 2] },
] as const;
export const stageAt = (rounds: number): number => STAGES.filter((s) => rounds >= s.at).length;
const inStage = (stage: number, i: number, j: number): boolean => { const s = STAGES[stage - 1]; return !!s && i >= s.i[0] && i <= s.i[1] && j >= s.j[0] && j <= s.j[1]; };

/** Steps outside the paved part of the town. Below 0 is inside. */
export function outsideTown(stage: number, x: number, z: number): number {
  const s = STAGES[stage - 1];
  if (!s) return Infinity;
  const [u, v] = toTown(x, z), half = TOWN.road + 0.35;
  const a = abs(u - ((s.i[0] + s.i[1]) / 2) * PITCH.u) - ((s.i[1] - s.i[0]) * PITCH.u + TOWN.w) / 2 - half, b = abs(v - ((s.j[0] + s.j[1]) / 2) * PITCH.v) - ((s.j[1] - s.j[0]) * PITCH.v + TOWN.d) / 2 - half;
  return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0);
}

const smax = (a: number, b: number, k: number): number => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };
/** Steps from the waterline: above 0 on land, below 0 out at sea. */
export function inland(stage: number, x: number, z: number): number {
  const wild = (noise(x * 0.16 + 3, z * 0.16) - 0.5) * 3.4 + (noise(x * 0.5, z * 0.5 + 7) - 0.5) * 0.9;
  let d = blob(MAIN, x, z) + wild * 0.35;
  if (stage) d = smax(d, 6.4 - outsideTown(stage, x, z) + wild, 7);
  return max(d, blob(ISLET, x, z) + wild * 0.25);
}

export const HOUSE = { x: -5.2, z: -3.4, r: 2.5, turn: 0.55 };
/** Stepping stones from the front door, past the tree, to the bridge. */
export const PATH: readonly { x: number; z: number; r: number }[] = Array.from({ length: 17 }, (_, i) => {
  const t = i / 16, u = 1 - t, bend = (a: number, b: number, c: number, d: number): number => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return { x: bend(-3.7, -1.2, 3.4, 9.7), z: bend(-1, 3.4, 2.2, -4.7), r: 0.42 };
});
/** Where the bridge meets each shore. */
export const BRIDGE = { from: { x: 10.2, z: -4.9 }, to: { x: 16.9, z: -7.75 } };
export const PIER = { x: -6.9, z: 8.7, turn: 2.24, long: 8.4 };

/** Ground level. `stage` is how many times the land has grown. */
export function height(stage: number, x: number, z: number): number {
  const d = inland(stage, x, z);
  if (d < 0) return -5 * (1 - exp(d * 0.1)) + (fbm(x * 0.4, z * 0.4) - 0.5) * 0.35 * step(0, -2, d);
  // Some shores are beaches, others are rock.
  const isle = step(5, 3, hypot(x - ISLET.x, z - ISLET.z) - 1), rock = max(isle, step(0.52, 0.68, noise(x * 0.11 + 31, z * 0.11 + 4)) * step(3, 6, hypot(x + 2, z - 16)));
  const sand = mix(2.5, 0.35, rock), rise = step(sand, sand + mix(1.9, 1.05, rock), d);
  const hills = (fbm(x * 0.13 + 2, z * 0.13) - 0.35) * 1.9 * step(3, 8, d), crags = rock * (fbm(x * 0.9, z * 0.9) - 0.5) * 0.9 * step(0.1, 1, d) * step(4.5, 2.2, d);
  const wild = d * mix(0.24, 0.32, rock) * (1 - rise) + rise * (TOWN.y - 0.05 + isle * 0.35) + hills + crags;
  const flat = max(step(1.8, 0.2, outsideTown(stage, x, z)), step(4, 2.1, hypot(x - HOUSE.x, z - HOUSE.z)));
  return mix(wild, TOWN.y, flat);
}

/* ---- blocks and lots ---- */
export type Special = 'clock' | 'library' | 'park' | 'wheel' | 'tower';
/** Blocks kept for one large thing instead of ordinary buildings. */
export const SPECIAL: Record<Special, readonly [i: number, j: number]> = { clock: [0, 1], library: [-1, 2], park: [1, 0], wheel: [2, 2], tower: [0, 0] };
export interface Block { i: number; j: number; u: number; v: number; /** The first stage it is part of. */ stage: number; special?: Special }
export const BLOCKS: readonly Block[] = [2, 1, 0, -1, -2].flatMap((j) => [-2, -1, 0, 1, 2].map((i) => ({
  i, j, u: i * PITCH.u, v: j * PITCH.v, stage: [1, 2, 3].find((s) => inStage(s, i, j))!, special: (Object.keys(SPECIAL) as Special[]).find((k) => SPECIAL[k][0] === i && SPECIAL[k][1] === j),
})));

export type Tier = 1 | 2 | 3 | 4;
export interface Lot { u: number; v: number; /** 1 when the front looks towards the first island, -1 when away. */ face: 1 | -1; stage: number; /** The tallest building it may ever have. */ cap: Tier; ring: number }
export const LOTS: readonly Lot[] = BLOCKS.filter((b) => !b.special).flatMap((b) => ([1, -1] as const).flatMap((face) => [-1, 0, 1].map((c) => {
  const u = b.u + c * 3.02, v = b.v + face * 1.72, ring = hypot(u / PITCH.u, v / PITCH.v - 0.3);
  return { u, v, face, stage: b.stage, ring, cap: (ring < 1.35 ? 4 : ring < 2 ? 3 : 2) as Tier };
})));

export interface Built { lot: number; tier: Tier; style: number; tone: number }
/**
 * One step for each round after the land first grows: a new building, or a larger one where a small
 * one stood. The middle of town fills first and grows tallest.
 */
const STEPS: readonly Built[] = (() => {
  const roll = dice(2026);
  const all = LOTS.flatMap((l, lot) => { const own = roll() * 9; return Array.from({ length: l.cap }, (_, t) => ({ lot, tier: (t + 1) as Tier, style: floor(roll() * 97), tone: floor(roll() * 97), stage: l.stage, key: l.ring * 27 + t * 13 + own + roll() * 5 })); }).sort((a, b) => a.key - b.key);
  const out: Built[] = [], left = [...all];
  for (let round = STAGES[0].at + 1; left.length; round++) {
    const stage = stageAt(round - 1), n = left.findIndex((s) => s.stage <= stage);
    if (n < 0) { round = STAGES.find((s) => s.at >= round)!.at; continue; }
    const { lot, tier, style, tone } = left.splice(n, 1)[0]!;
    out.push({ lot, tier, style, tone });
  }
  return out;
})();
export const FULL_TOWN = STAGES[0].at + STEPS.length;
/** Every building that stands after this many rounds, at most one for each lot. */
export function townAt(rounds: number): Built[] {
  const now = new Map<number, Built>();
  for (const s of STEPS.slice(0, max(0, rounds - STAGES[0].at))) now.set(s.lot, s);
  return [...now.values()];
}
