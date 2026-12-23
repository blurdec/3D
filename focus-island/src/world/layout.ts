/*
 * Where things are. Plain numbers with no Three.js, so placing things can be tested on its own.
 * The sea is at height 0. One unit is about one step.
 */

export interface Land { x: number; z: number; /** To the edge of the grass. */ r: number; seed: number; top: number }

export const MAIN: Land = { x: 0, z: 0, r: 8.6, seed: 1.3, top: 1 };
/** The rock across the water that the bridge leads to and the lighthouse stands on. */
export const ISLET: Land = { x: 14.2, z: -8.2, r: 2.5, seed: 4.1, top: 0.95 };

/** Rises from the sea at 40 rounds and joins the main island. */
export const WING: Land = { x: -9.6, z: 6.9, r: 6.9, seed: 2.6, top: 1 };

export const HOUSE = { x: -3.7, z: -3, r: 2.15, turn: 0.5 };
/** Stepping stones from the front door, past the tree, to the bridge. */
export const PATH: readonly { x: number; z: number; r: number }[] = Array.from({ length: 12 }, (_, i) => {
  const t = i / 11, u = 1 - t, bend = (a: number, b: number, c: number, d: number): number => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return { x: bend(-2.55, -0.9, 2.6, 7.1), z: bend(-0.95, 2.6, 1.4, -4.1), r: 0.36 };
});
/** Where the bridge meets each shore. */
export const BRIDGE = { from: { x: 7.35, z: -4.24 }, to: { x: 12.35, z: -7.13 } };

/** Outline of the grass: a circle pushed in and out by a few slow waves. */
export const outline = (l: Land, a: number): number =>
  l.r * (1 + 0.075 * Math.sin(3 * a + l.seed) + 0.045 * Math.sin(5 * a + l.seed * 2.3) + 0.02 * Math.sin(8 * a - l.seed));

/** 0 in the middle of the land, 1 at the edge of the grass, more on the beach. */
export function reach(l: Land, x: number, z: number): number {
  const dx = x - l.x, dz = z - l.z;
  return Math.hypot(dx, dz) / outline(l, Math.atan2(dz, dx));
}

/** Side view of the land from its middle to under the sea: [reach, height above the sea]. */
export const PROFILE: readonly (readonly [number, number])[] = [
  [0, 0.34], [0.24, 0.31], [0.46, 0.25], [0.66, 0.15], [0.83, 0.04], [0.94, -0.04], [1, -0.17], [1.035, -0.55], [1.13, -0.72], [1.24, -1.03], [1.5, -1.9], [1.9, -3],
];
export const WATERLINE = 1.225;

export function height(l: Land, x: number, z: number): number {
  const k = reach(l, x, z);
  for (let i = 1; i < PROFILE.length; i++) {
    const [b, v] = PROFILE[i]!;
    if (k <= b) { const [a, u] = PROFILE[i - 1]!; return l.top + u + ((v - u) * (k - a)) / (b - a); }
  }
  return -Infinity;
}
export const ground = (lands: readonly Land[], x: number, z: number): number => Math.max(...lands.map((l) => height(l, x, z)));

/** Steps from the waterline: below 0 on land, above 0 out at sea. */
export function offshore(l: Land, x: number, z: number): number {
  const a = Math.atan2(z - l.z, x - l.x), r = outline(l, a);
  return Math.hypot(x - l.x, z - l.z) - r * WATERLINE;
}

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
