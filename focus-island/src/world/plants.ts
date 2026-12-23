import * as THREE from 'three';
import { dice } from './layout';
import { CELL, Grower } from './leaf';

const v = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const { PI, sin, cos, sqrt } = Math;
type Roll = () => number;
/** A picture turned any way that shows itself well from `out`. */
function facing(out: THREE.Vector3, size: number, roll: Roll): [THREE.Vector3, THREE.Vector3] {
  const n = out.clone().add(v(roll() - 0.5, roll() - 0.3, roll() - 0.5).multiplyScalar(1.5)).normalize(), right = v(roll() - 0.5, roll() - 0.5, roll() - 0.5).cross(n).normalize();
  return [right.multiplyScalar(size / 2), n.cross(right).normalize().multiplyScalar(size / 2)];
}
const bend = (a: THREE.Vector3, b: THREE.Vector3, lift: number, n: number, wander: number, roll: Roll): THREE.Vector3[] => {
  const c = a.clone().lerp(b, 0.5).add(v((roll() - 0.5) * wander, lift, (roll() - 0.5) * wander));
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return v().addScaledVector(a, u * u).addScaledVector(c, 2 * u * t).addScaledVector(b, t * t); });
};
const taper = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (i / n));

interface Broad { seed: number; tall: number; trunk: number; fork: number; wide: number; deep: number; lobes: number; each: number; lobe: number; card: number; cell: number; hero?: boolean }
/** A tree with a round or spreading crown: limbs from a fork, each ending in a cloud of leaves. */
function broad(o: Broad): THREE.BufferGeometry {
  const g = new Grower(), roll = dice(o.seed), top = o.tall - o.deep, fork = v((roll() - 0.5) * 0.12, o.fork, (roll() - 0.5) * 0.12), core = v(0, top - o.deep * 0.4, 0);
  const n = o.hero ? 6 : 4;
  g.tube([v(0, -0.25, 0), v(0, 0, 0), ...bend(v(0, 0.06, 0), fork, 0, n, 0.12, roll).slice(1)], [o.trunk * 1.9, o.trunk * 1.35, ...taper(o.trunk, o.trunk * 0.78, n).slice(1)], o.hero ? 12 : 7, 0);
  if (o.hero) for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + roll() * 0.5; g.tube([v(0, 0.3, 0), v(cos(a) * o.trunk * 1.2, 0.08, sin(a) * o.trunk * 1.2), v(cos(a) * o.trunk * 2.7, -0.08, sin(a) * o.trunk * 2.7)], [o.trunk * 0.5, o.trunk * 0.42, o.trunk * 0.12], 6, 0); }
  for (let i = 0; i < o.lobes; i++) {
    // Spread the clouds of leaves evenly over the top of the crown.
    const t = (i + 0.5) / o.lobes, y = 1 - t * 1.12, a = i * 2.39996 + roll() * 0.4, r = sqrt(Math.max(0, 1 - Math.min(1, y * y))) , mid = v(cos(a) * r * o.wide * (0.86 + roll() * 0.2), top + y * o.deep * (0.8 + roll() * 0.25), sin(a) * r * o.wide * (0.86 + roll() * 0.2));
    // The crown fills from the top down as the tree grows.
    const when = o.hero ? (i < 2 ? -0.3 : 0.02 + t * 0.62) : 0, end = mid.clone().lerp(core, 0.2), from = o.hero ? fork.clone().lerp(v(0, o.fork * 0.55, 0), roll() * 0.6) : fork;
    g.tube(bend(from, end, 0.14 * o.tall * (0.4 + roll()) * 0.4, 4, 0.3 * o.wide, roll), taper(o.trunk * (0.5 + 0.1 * roll()), o.trunk * 0.1, 4), o.hero ? 7 : 5, 0.7, o.hero ? when + (i < 2 ? 0 : 0.14) : 2, 0.7);
    for (let k = 0; k < o.each; k++) {
      const d = v(roll() - 0.5, roll() - 0.42, roll() - 0.5).normalize(), at = mid.clone().addScaledVector(d, o.lobe * (0.55 + roll() * 0.45)).setY(mid.y + d.y * o.lobe * 0.72), size = o.card * (0.8 + roll() * 0.45), [right, up] = facing(d, size, roll);
      const light = mid.clone().lerp(core, 0.42), inner = Math.min(1, Math.max(0, (at.y - (top - o.deep * 0.5)) / (o.deep * 1.6)));
      g.card(at, right, up, o.cell, light, 1, 0.5 + 0.28 * inner + 0.22 * Math.max(0, d.y), o.hero ? at.clone().lerp(mid, 0.6) : at, o.hero ? when - 0.02 + (i < 2 ? (k < 9 ? 0 : (k / o.each) * 0.3) : (k / o.each) * 0.12) : 0);
    }
  }
  return g.build(o.hero);
}

function pine(): THREE.BufferGeometry {
  const g = new Grower(), roll = dice(31), tall = 3.1;
  g.tube([v(0, -0.2, 0), v(0.02, 1.2, 0.01), v(0, tall, 0)], [0.12, 0.075, 0.01], 6, 0);
  for (let k = 0; k < 17; k++) {
    const t = k / 16, y = 0.42 + t * (tall - 0.5), n = Math.round(8 - t * 4), long = (1 - t) ** 0.85 * 0.98 + 0.13;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + k * 1.1 + roll() * 0.4, droop = 0.32 - t * 0.55 + roll() * 0.15, l = (long * (0.85 + roll() * 0.3)) / 2, dir = v(cos(a) * cos(droop), -sin(droop), sin(a) * cos(droop)), side = v(-sin(a), 0, cos(a));
      const mid = v(0, y, 0).addScaledVector(dir, l), up = dir.clone().cross(side).negate(), core = v(0, y - 0.35, 0), wide = 0.16 + l * 0.42;
      g.card(mid, dir.clone().multiplyScalar(l), side.clone().multiplyScalar(wide).addScaledVector(up, 0.05), CELL.needles, core, 0.35 + t * 0.5, 0.62 + t * 0.35, mid, 0, 0.5);
      g.card(mid.clone().addScaledVector(up, -0.03), dir.clone().multiplyScalar(l), side.clone().multiplyScalar(wide * 0.5).addScaledVector(up, wide * 0.75), CELL.needles, core, 0.35 + t * 0.5, 0.55 + t * 0.35, mid, 0, 0.5);
    }
  }
  return g.build();
}

function palm(): THREE.BufferGeometry {
  const g = new Grower(), roll = dice(55), top = v(0.42, 2.7, 0.1), trunk = bend(v(0, -0.2, 0), top, -0.25, 12, 0, roll).map((p, i) => { p.x -= sin((i / 12) * PI) * 0.16; return p; });
  g.tube(trunk, trunk.map((_, i) => 0.115 - i * 0.0045 + (i % 2 ? 0.008 : 0) + (i < 2 ? 0.05 - i * 0.02 : 0)), 7, 0.25);
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * PI * 2 * 2.6 + roll() * 0.3, rise = 0.95 - (i / 17) * 1.15, long = 1.25 + roll() * 0.25, n = 5, side = v(-sin(a), 0, cos(a)), at = top.clone().add(v(0, 0.02, 0));
    let lean = rise;
    let last: THREE.Vector3[] | undefined;
    for (let k = 0; k <= n; k++) {
      const t = k / n, wide = 0.3, fold = v(0, -0.12, 0), here = [at.clone().addScaledVector(side, -wide).add(fold), at.clone(), at.clone().addScaledVector(side, wide).add(fold)];
      if (last) for (const h of [0, 1] as const) {
        const first = g.pos.length / 3, quad = [last[h]!, here[h]!, here[h + 1]!, last[h + 1]!], uv = [[t - 1 / n, h / 2], [t, h / 2], [t, (h + 1) / 2], [t - 1 / n, (h + 1) / 2]];
        quad.forEach((p, q) => { const nor = v(cos(a) * sin(lean) * -0.3, 1, sin(a) * sin(lean) * -0.3).addScaledVector(side, h ? 0.35 : -0.35).normalize(), [u, w] = Grower.at(CELL.frond, uv[q]![0]!, uv[q]![1]!), swing = q === 1 || q === 2 ? t : t - 1 / n; g.pos.push(p.x, p.y, p.z); g.nor.push(nor.x, nor.y, nor.z); g.uv.push(u, w); g.leaf.push(0.4 + swing * 2, 0.72 + 0.28 * (rise + 0.2)); g.birth.push(0, 0, 0, 0); });
        g.tri.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
      last = here;
      at.add(v(cos(a) * cos(lean), sin(lean), sin(a) * cos(lean)).multiplyScalar(long / n)); lean -= 0.27 + t * 0.12;
    }
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.3; g.tube([v(0, 0.09, 0), v(0, 0.05, 0), v(0, -0.03, 0), v(0, -0.08, 0)].map((p) => p.add(top).add(v(cos(a) * 0.13, -0.12, sin(a) * 0.13))), [0.01, 0.065, 0.065, 0.01], 6, 0.3, 2, 0.75); }
  return g.build();
}

function bush(): THREE.BufferGeometry {
  const g = new Grower(), roll = dice(63);
  for (let i = 0; i < 5; i++) { const a = i * 1.4; g.tube([v(cos(a) * 0.05, -0.05, sin(a) * 0.05), v(cos(a) * 0.3, 0.4, sin(a) * 0.3)], [0.025, 0.01], 4, 0.2); }
  for (let i = 0; i < 46; i++) { const a = roll() * PI * 2, y = roll(), r = sqrt(1 - y * y * 0.8), d = v(cos(a) * r, y, sin(a) * r), at = v(d.x * 0.42, 0.12 + d.y * 0.52, d.z * 0.42).multiplyScalar(0.82 + roll() * 0.25), [right, up] = facing(d, 0.34 + roll() * 0.12, roll); g.card(at, right, up, CELL.bracts, v(0, 0.12, 0), 0.6, 0.6 + 0.4 * y); }
  return g.build();
}
/** A round bed of small plants standing up straight. */
export function bed(cell: number, count: number, tall: number, seed: number): THREE.BufferGeometry {
  const g = new Grower(), roll = dice(seed);
  for (let i = 0; i < count; i++) {
    const a = i * 2.4, r = sqrt((i + 0.5) / count) * 0.46, h = (tall * (0.8 + roll() * 0.35) * (1.1 - r * 0.6)) / 2, spin = roll() * PI;
    for (let k = 0; k < 2; k++) { const t = spin + (k * PI) / 2; g.card(v(cos(a) * r, h - 0.02, sin(a) * r), v(cos(t), 0, sin(t)).multiplyScalar(0.17), v(0, h, 0), cell, v(0, -0.6, 0), 0.7, 0.92, undefined, 0, 1); }
  }
  return g.build();
}
export function tuft(): THREE.BufferGeometry {
  const g = new Grower();
  for (let k = 0; k < 2; k++) { const t = (k / 2) * PI; g.card(v(0, 0.48, 0), v(cos(t), 0, sin(t)).multiplyScalar(0.62), v(sin(t) * 0.12, 0.5, -cos(t) * 0.12), CELL.grass, v(0, -9, 0), 1, 1, undefined, 0, 4); }
  return g.build();
}

export const heroTree = (): THREE.BufferGeometry => broad({ seed: 8, tall: 4.1, trunk: 0.2, fork: 1.35, wide: 1.75, deep: 1.15, lobes: 17, each: 15, lobe: 0.68, card: 0.74, cell: CELL.young, hero: true });
export const PLANTS = {
  raintree: () => broad({ seed: 21, tall: 2.35, trunk: 0.13, fork: 0.72, wide: 1.12, deep: 0.5, lobes: 10, each: 10, lobe: 0.45, card: 0.58, cell: CELL.leaves }),
  trumpet: () => broad({ seed: 34, tall: 2.6, trunk: 0.085, fork: 0.95, wide: 0.72, deep: 0.72, lobes: 9, each: 10, lobe: 0.4, card: 0.52, cell: CELL.blossom }),
  pine, palm,
  bougain: bush,
  daisy: () => bed(CELL.daisy, 24, 0.34, 71),
  lavender: () => bed(CELL.lavender, 24, 0.44, 72),
};
/** A small round tree for pavements, cheap enough for hundreds. */
export const streetTree = (): THREE.BufferGeometry => broad({ seed: 90, tall: 1.12, trunk: 0.032, fork: 0.42, wide: 0.2, deep: 0.26, lobes: 5, each: 7, lobe: 0.2, card: 0.32, cell: CELL.leaves });
