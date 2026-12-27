/*
 * Where someone moved a piece of clothing on one animal: kept for each animal and each piece by itself, under
 * wear:fit:<who>:<piece>, so it travels with the rest of what the animals wear. Also the check that keeps a moved
 * piece from sinking into the body. No page and no Three.js here.
 */
import type { Slot } from './clothes';
import { get, put, type Things } from './things';

/** x to the side, y up, z to the front, in the animal's own measure. r turns it (degrees), s is its size. */
export interface Fit { x: number; y: number; z: number; r: number; s: number }
export type Axis = keyof Fit;
export const PLAIN: Readonly<Fit> = { x: 0, y: 0, z: 0, r: 0, s: 1 };
export const AXES: Readonly<Record<Axis, string>> = { x: 'ซ้ายขวา', y: 'สูงต่ำ', z: 'หน้าหลัง', r: 'หมุน', s: 'ขนาด' };
export const STEP: Readonly<Record<Axis, number>> = { x: 0.005, y: 0.005, z: 0.005, r: 5, s: 0.025 };

type Range = readonly [least: number, most: number];
/** Hats and glasses have room to move. What wraps the body may hardly shrink or turn, or the body would show through. */
export const RANGES: Readonly<Record<Slot, Readonly<Record<Axis, Range>>>> = {
  head: { x: [-0.12, 0.12], y: [-0.06, 0.14], z: [-0.12, 0.12], r: [-180, 180], s: [0.75, 1.3] },
  face: { x: [-0.06, 0.06], y: [-0.08, 0.08], z: [-0.03, 0.08], r: [-25, 25], s: [0.85, 1.2] },
  neck: { x: [-0.04, 0.04], y: [-0.05, 0.05], z: [-0.03, 0.06], r: [-45, 45], s: [0.95, 1.2] },
  body: { x: [-0.02, 0.02], y: [-0.03, 0.03], z: [-0.02, 0.03], r: [-10, 10], s: [1, 1.12] },
  back: { x: [-0.08, 0.08], y: [-0.08, 0.1], z: [-0.1, 0.03], r: [-25, 25], s: [0.8, 1.25] },
};
/** Inside the limits, on a step, and pulled to the usual place when close to it. */
export function settle(slot: Slot, axis: Axis, value: number): number {
  const [least, most] = RANGES[slot][axis], home = PLAIN[axis], step = STEP[axis];
  if (!Number.isFinite(value) || Math.abs(value - home) < step * 1.5) return home;
  return Math.round(Math.min(most, Math.max(least, Math.round(value / step) * step)) * 1000) / 1000;
}
export const isPlain = (f: Fit): boolean => (Object.keys(PLAIN) as Axis[]).every((a) => f[a] === PLAIN[a]);
const nameOf = (who: string, piece: string): string => `wear:fit:${who}:${piece}`;
export function fitOf(things: Things, who: string, slot: Slot, piece: string): Fit {
  const v = get(things, nameOf(who, piece)), o = (v && typeof v === 'object' ? v : {}) as Partial<Record<Axis, unknown>>;
  return Object.fromEntries((Object.keys(PLAIN) as Axis[]).map((a) => [a, typeof o[a] === 'number' ? settle(slot, a, o[a]) : PLAIN[a]])) as unknown as Fit;
}
export const keepFit = (things: Things, who: string, piece: string, f: Fit, now: number): Things => put(things, nameOf(who, piece), isPlain(f) ? null : { ...f }, now);

/* ---- not into the body ---- */
type V = [number, number, number];
/** Looks up the closest point of a body, by little cubes of space. */
export function surface(points: Float32Array, normals: Float32Array, cell = 0.06): (p: V) => { depth: number; out: V } | undefined {
  const cubes = new Map<string, number[]>(), key = (a: number, b: number, c: number): string => `${a},${b},${c}`, at = (v: number): number => Math.floor(v / cell);
  for (let i = 0; i < points.length; i += 3) { const k = key(at(points[i]!), at(points[i + 1]!), at(points[i + 2]!)); let list = cubes.get(k); if (!list) cubes.set(k, (list = [])); list.push(i); }
  return (p) => {
    let best = -1, far = Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const i of cubes.get(key(at(p[0]) + a, at(p[1]) + b, at(p[2]) + c)) ?? []) {
      const d = (points[i]! - p[0]) ** 2 + (points[i + 1]! - p[1]) ** 2 + (points[i + 2]! - p[2]) ** 2;
      if (d < far) { far = d; best = i; }
    }
    if (best < 0) return undefined;
    const out: V = [normals[best]!, normals[best + 1]!, normals[best + 2]!];
    return { depth: (points[best]! - p[0]) * out[0] + (points[best + 1]! - p[1]) * out[1] + (points[best + 2]! - p[2]) * out[2], out };
  };
}
/**
 * How far a moved piece has to come back out. `was` are its points where the maker put them, `now` the same points
 * after moving. A piece may always be as deep as it was made; only what is deeper than that is pushed out again.
 */
export function pushOut(body: ReturnType<typeof surface>, was: Float32Array, now: Float32Array): V {
  const spare = 0.008, moved: V = [0, 0, 0], allow = new Float32Array(was.length / 3);
  for (let i = 0; i < was.length; i += 3) allow[i / 3] = Math.max(0, body([was[i]!, was[i + 1]!, was[i + 2]!])?.depth ?? 0) + spare;
  for (let round = 0; round < 6; round++) {
    const sum: V = [0, 0, 0]; let most = 0, n = 0;
    for (let i = 0; i < now.length; i += 3) {
      const hit = body([now[i]! + moved[0], now[i + 1]! + moved[1], now[i + 2]! + moved[2]]), over = hit ? hit.depth - allow[i / 3]! : 0;
      if (!hit || over <= 0) continue;
      sum[0] += hit.out[0] * over; sum[1] += hit.out[1] * over; sum[2] += hit.out[2] * over; most = Math.max(most, over); n++;
    }
    // A few stray points are nothing anyone sees.
    if (n < Math.max(2, now.length / 3 * 0.02)) break;
    const long = Math.hypot(...sum);
    if (long < 1e-6) break;
    for (let k = 0; k < 3; k++) moved[k as 0] += sum[k]! / long * most;
  }
  return moved;
}
