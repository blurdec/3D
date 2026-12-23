import * as THREE from 'three';
import { detail, Kit, look, S, type Look } from './kit';
import { dice } from './layout';
import { CELL, Grower } from './leaf';
import { phone } from './shared';

/** One thing in the village: what people built, what grows on it, and how high it stands. */
export interface Shape { solid: THREE.BufferGeometry; leaves: THREE.BufferGeometry; h: number; /** The top of its chimney. */ smoke?: readonly [number, number, number] }
const { PI, sin, cos, sqrt } = Math, V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const TILE = phone ? 0.29 : 0.205;
export const DAUB = look(S.daub, '#f3e5ca'), ROSE = look(S.daub, '#efcdb9'), STONE = look(S.stone, '#d2c4a8'), OAK = look(S.wood, '#7d5b43'), PLANK = look(S.wood, '#9a7550'), PALE = look(S.wood, '#c9a87e'), IRON = look(S.metal, '#4a4640'), LAMP = look(S.lamp, '#ffc37a', 0, 1.4), STRAW = look(S.straw, '#e3bd62'), CREAM = look(S.plaster, '#f7efe0');
/** Roof tiles take the house's own colour. */
export const ROOF = look(S.slate, '#ffffff', 1);
const DOORS = ['#7fa7a0', '#c97b6e', '#6f8fae', '#d0a24e', '#8c9f68'].map((c) => look(S.wood, c));
/** Roofs: soft reds and clay, some slate blue and moss. */
export const TONES = ['#cf7a5e', '#b9634f', '#d6955f', '#7f9bb2', '#c06a63', '#6f939a', '#c98a72', '#8d9f78'];

/** Plants that grow on and around what the kit builds, in the same place and turn. */
export class Garden {
  g = new Grower(); private roll: () => number; private n = 0;
  constructor(private k: Kit, seed: number) { this.roll = dice(seed); }
  leaf(x: number, y: number, z: number, size: number, cell: number, out: readonly [number, number, number] = [0, 0, 1], shade = 0.9, sway = 0.25): this {
    if (!detail.fine) { if (++this.n % 3) return this; size *= 1.6; }
    const { roll } = this, mid = V(x, y, z).applyMatrix4(this.k.now), n = V(...out).transformDirection(this.k.now), face = n.clone().add(V(roll() - 0.5, roll() - 0.5, roll() - 0.5)).normalize(), right = V(roll() - 0.5, roll() - 0.5, roll() - 0.5).cross(face).normalize(), up = face.clone().cross(right);
    this.g.card(mid, right.multiplyScalar(size / 2), up.multiplyScalar(size / 2), cell, mid.clone().addScaledVector(n, -0.3), sway, shade * (0.82 + roll() * 0.3));
    return this;
  }
  /** Ivy or roses on the wall facing +z, thick at the foot and thinning out as they climb. `lean` is the way they wander. */
  vine(x: number, y: number, w: number, h: number, bloom = 0.25, lean = 0): this {
    const n = Math.round(w * h * (phone ? 34 : 52));
    for (let i = 0; i < n; i++) { const t = this.roll() ** 1.25, wide = w * (1 - t * 0.62) * (0.75 + 0.25 * sin(t * 9 + x)); this.leaf(x + (this.roll() - 0.5) * wide + lean * t * h, y + t * h, 0.05 + this.roll() * 0.07, 0.2 + this.roll() * 0.12, this.roll() < bloom ? CELL.blossom : CELL.leaves, [0, 0.35, 1], 0.68 + 0.3 * t, 0.12); }
    return this;
  }
  bush(x: number, y: number, z: number, r: number, h: number, bloom = 0, cell: number = CELL.leaves): this {
    const n = Math.round(12 + r * 55);
    for (let i = 0; i < n; i++) { const a = this.roll() * PI * 2, t = this.roll(), q = sqrt(1 - t * t * 0.85); this.leaf(x + cos(a) * q * r * 0.8, y + t * h * 0.85, z + sin(a) * q * r * 0.8, r * (0.75 + this.roll() * 0.35), this.roll() < bloom ? CELL.blossom : cell, [cos(a) * q, 0.4 + t, sin(a) * q], 0.6 + t * 0.4); }
    return this;
  }
  /** Upright flowers or grasses. */
  stand(x: number, y: number, z: number, tall: number, cell: number): this {
    if (!detail.fine) { if (++this.n % 2) return this; tall *= 1.2; }
    const mid = V(x, y + tall * 0.48, z).applyMatrix4(this.k.now), spin = this.roll() * PI;
    for (const k of [0, 1]) { const a = spin + (k * PI) / 2; this.g.card(mid, V(cos(a), 0, sin(a)).multiplyScalar(tall * 0.62), V(0, tall / 2, 0), cell, mid.clone().setY(mid.y - 1), 0.6, 0.95, undefined, 0, 1); }
    return this;
  }
  tree(x: number, y: number, z: number, tall: number, r: number, cell: number = CELL.leaves, lobes = 6): this {
    const at = (px: number, py: number, pz: number): THREE.Vector3 => V(x + px, y + py, z + pz).applyMatrix4(this.k.now), mid = at(0, tall - r * 0.9, 0), fork = tall * 0.42;
    this.g.tube([at(0, -0.2, 0), at(0.02, fork * 0.5, 0.02), at(0, fork, 0), at(0.03, tall - r, 0)], [r * 0.17, r * 0.11, r * 0.09, r * 0.03], 6, 0);
    for (let i = 0; i < lobes; i++) {
      const t = (i + 0.5) / lobes, py = 1 - t * 1.35, a = i * 2.4 + this.roll(), q = sqrt(Math.max(0, 1 - py * py)), c = V(cos(a) * q * r * 0.62, py * r * 0.5, sin(a) * q * r * 0.62).add(mid);
      for (let j = 0; j < (!detail.fine ? 5 : phone ? 7 : 10); j++) { const d = V(this.roll() - 0.5, this.roll() - 0.35, this.roll() - 0.5).normalize(), p = c.clone().addScaledVector(d, r * 0.42), n = d.clone().add(V(this.roll() - 0.5, this.roll() - 0.5, this.roll() - 0.5)).normalize(), right = V(this.roll() - 0.5, this.roll() - 0.5, this.roll() - 0.5).cross(n).normalize(), size = r * (0.34 + this.roll() * 0.14) * (detail.fine ? 1 : 1.35); this.g.card(p, right.clone().multiplyScalar(size), n.cross(right).normalize().multiplyScalar(size), cell, mid.clone().setY(mid.y - r * 0.4), 0.6, 0.6 + 0.24 * (py * 0.5 + 0.5) + 0.2 * Math.max(0, d.y)); }
    }
    return this;
  }
}
export const shape = (seed: number, h: number, draw: (k: Kit, v: Garden) => void, lean = 0.012): Shape => { const k = new Kit(), v = new Garden(k, seed); draw(k, v); if (!v.g.pos.length) v.stand(0, -1, 0, 0.1, CELL.reed).stand(0, -1, 0, 0.1, CELL.reed); return { solid: k.build(lean), leaves: v.g.build(), h }; };

/** Oak beams on the wall facing +z, in the old crossed pattern. */
function timbers(k: Kit, w: number, y0: number, y1: number, bays: number, crossed: readonly number[]): void {
  const h = y1 - y0, at = (i: number): number => -w / 2 + (w * i) / bays;
  k.box(0, y0 - 0.03, 0.015, w + 0.05, 0.085, 0.08, OAK, { bottom: true }).box(0, y1 - 0.07, 0.012, w + 0.05, 0.08, 0.065, OAK);
  for (let i = 0; i <= bays; i++) k.box(at(i), y0, 0.012, i % bays ? 0.062 : 0.1, h, 0.06, OAK, { top: null });
  for (const i of crossed) { k.beam([at(i) + 0.03, y0 + 0.04, 0.01], [at(i + 1) - 0.03, y1 - 0.06, 0.01], 0.055, 0.05, OAK); if (i % 2 === 0) k.beam([at(i + 1) - 0.03, y0 + 0.04, 0.008], [at(i) + 0.03, y1 - 0.06, 0.008], 0.055, 0.045, OAK); }
}
/** A window in an oak frame, with a box of flowers under it if you like. */
function pane(k: Kit, v: Garden, x: number, y: number, w: number, h: number, o: { shut?: Look; box?: boolean; frame?: Look } = {}): void {
  k.window(x, y, w, h, o.frame ?? OAK, { bars: [2, h > w * 1.1 ? 3 : 2], ...(o.shut && { shutters: o.shut }) });
  if (!o.box) return;
  k.box(x, y - 0.17, 0.1, w + 0.08, 0.09, 0.11, PLANK);
  for (let i = 0; i < 7; i++) v.leaf(x - w / 2 + (w * i) / 6, y - 0.05, 0.12, 0.17, i % 3 ? CELL.blossom : CELL.leaves, [0, 0.8, 1], 1, 0.1);
}
/** A round-topped door in a ring of stones, with a step and a lantern. */
function door(k: Kit, v: Garden, x: number, y: number, o: { w?: number; h?: number; look: Look; roses?: boolean }): void {
  const w = o.w ?? 0.4, h = o.h ?? 0.72;
  k.arch(x, y, w, h, o.look, STONE).box(x, y - 0.32, 0.14, w + 0.26, 0.32, 0.3, STONE).box(x, y - 0.4, 0.34, w + 0.42, 0.32, 0.26, STONE).ball(x + w * 0.3, y + h * 0.42, 0.03, 0.02, IRON, 5);
  for (const s of [0.3, 0.62]) k.box(x, y + h * s, 0.018, w * 0.86, 0.022, 0.012, IRON);
  k.bar([x + w * 0.5 + 0.2, y + 0.72, 0], [x + w * 0.5 + 0.2, y + 0.72, 0.13], 0.011, IRON, 4).box(x + w * 0.5 + 0.2, y + 0.55, 0.13, 0.075, 0.11, 0.075, LAMP).box(x + w * 0.5 + 0.2, y + 0.66, 0.13, 0.1, 0.025, 0.1, IRON);
  if (o.roses) for (let i = 0; i < 44; i++) { const a = PI * (i / 43) * 1.24 - PI * 0.12, r = w / 2 + 0.17; v.leaf(x + cos(a) * r, a < 0 || a > PI ? y + (h - w / 2) * (0.1 + (i % 6) * 0.15) : y + h - w / 2 + sin(a) * r, 0.1, 0.21, i % 3 ? CELL.leaves : CELL.blossom, [0, 0.3, 1], 0.92, 0.12); }
}
/** Four steep sides that meet in a point, curving out at the foot. */
export function spire(k: Kit, x: number, y: number, z: number, w: number, h: number, l: Look = ROOF, size = TILE): void {
  const a = w / 2 + 0.17, b = w * 0.32, bend = h * 0.3;
  for (let i = 0; i < 4; i++) k.place(x, y, z, (i * PI) / 2, () => { k.tiles([-a, -0.08, a], [a, -0.08, a], [b, bend, b], [-b, bend, b], l, size).tiles([-b, bend, b], [b, bend, b], [0.03, h, 0.03], [-0.03, h, 0.03], l, size); k.quad([a, -0.11, a], [-a, -0.11, a], [0, 0.02, 0], [0, 0.02, 0], OAK); });
  k.bar([x, y + h - 0.1, z], [x, y + h + 0.36, z], 0.02, IRON, 5, 0.006).ball(x, y + h + 0.05, z, 0.05, IRON, 7);
}
function stack(k: Kit, x: number, y: number, z: number, h: number): void {
  k.box(x, y, z, 0.32, h, 0.3, STONE).box(x, y + h, z, 0.4, 0.07, 0.38, STONE);
  for (const s of [-0.08, 0.08]) k.lathe(x + s, z, [[0.055, y + h + 0.07], [0.045, y + h + 0.22], [0.0001, y + h + 0.2]], 7, look(S.brick, '#b9775c'));
}
/** A little house of its own on the slope of a roof, looking to +z. */
function dormer(k: Kit, v: Garden, x: number, y: number, z: number, w = 0.52, wall = DAUB): void {
  k.box(x, y, z - 0.35, w, 0.4, 0.7, wall, { top: null }).place(x, y, z, 0, () => pane(k, v, 0, 0.07, w * 0.56, 0.27, {}));
  k.place(x, y + 0.4, z - 0.32, PI / 2, () => k.roof(0, 0, 0, 0.7, w, 0.4, ROOF, { wall, trim: OAK, over: 0.1, end: 0.1, size: TILE * 0.85 }));
}
/** A barrel, a crate, sacks: whatever stands about by the door. */
function clutter(k: Kit, x: number, z: number, n: number): void {
  k.lathe(x, z, [[0.1, 0], [0.13, 0.12], [0.1, 0.26], [0.09, 0.26], [0.0001, 0.24]], 9, PLANK).lathe(x, z, [[0.125, 0.06], [0.132, 0.09]], 9, IRON);
  if (n > 1) k.place(x + 0.27, 0, z - 0.03, 0.4, () => k.box(0, 0, 0, 0.21, 0.17, 0.2, PALE));
  if (n > 2) k.ball(x + 0.16, 0.08, z + 0.2, 0.1, look(S.cloth, '#d9c7a0'), 8, 0.9);
}

interface Home { seed: number; w: number; d: number; low: number; up?: number; base: Look; wall?: Look; roof: number; timbered?: boolean; jut?: number; door: number; paint: number; dormers?: readonly number[]; wing?: { x: number; w: number; out: number; h: number }; tower?: { x: number; z: number; r: number; h: number }; stack: readonly [number, number]; vine?: number; bloom?: number; bays?: number }
/** A house from a few numbers. The door looks at +z. */
function home(o: Home): Shape {
  const up = o.up ?? 0, jut = up ? o.jut ?? 0.09 : 0, W = o.w + jut * 2, D = o.d + jut * 2, top = o.low + up, wall = o.wall ?? DAUB, bays = o.bays ?? 4;
  return { smoke: [o.stack[0], top + o.roof + 0.65, o.stack[1]], ...shape(o.seed, top + o.roof + (o.tower ? 1.2 : 0), (k, v) => {
    const paint = DOORS[o.paint % DOORS.length]!, shut = DOORS[(o.paint + 2) % DOORS.length]!, front = o.d / 2;
    k.box(0, -0.7, 0, o.w + 0.1, 0.82, o.d + 0.1, STONE).box(0, 0.1, 0, o.w, o.low - 0.1, o.d, o.base, { top: null });
    if (detail.fine) for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < Math.floor((o.low - 0.12) / 0.19); i++) k.box(x * (o.w / 2 - 0.05), 0.12 + i * 0.19, z * (o.d / 2 - 0.05), i % 2 ? 0.25 : 0.17, 0.175, i % 2 ? 0.17 : 0.25, STONE);
    if (up) k.box(0, o.low, 0, W, up, D, wall, { top: null, bottom: true });
    const sides = [[0, o.w, front], [PI / 2, o.d, o.w / 2], [PI, o.w, front], [-PI / 2, o.d, o.w / 2]] as const;
    sides.forEach(([turn, w, out], i) => {
      if (up) k.place(0, 0, 0, turn, () => k.place(0, 0, out + jut, 0, () => {
        const n = i % 2 ? Math.max(2, bays - 1) : bays, wide = w + jut * 2, bay = wide / n;
        if (o.timbered) timbers(k, wide, o.low, top, n, i % 2 ? [0, n - 1] : [0, n - 1]);
        for (let b = 0; b < n; b++) if (!o.timbered || (b > 0 && b < n - 1) || n === 2) pane(k, v, -wide / 2 + bay * (b + 0.5), o.low + up * 0.3, Math.min(0.36, bay * 0.66), up * 0.46, { box: !i && b % 2 === 1, ...(!o.timbered && { shut }) });
      }));
      k.place(0, 0, 0, turn, () => k.place(0, 0, out, 0, () => { if (i) for (const s of w > 1.7 ? [-0.27, 0.27] : [0]) pane(k, v, s * w, 0.36, 0.32, 0.4, { box: i === 1 && s <= 0 }); }));
    });
    k.place(0, 0, front, 0, () => { door(k, v, o.door, 0.12, { look: paint, roses: (o.bloom ?? 0) > 0 }); for (const x of [-0.36, 0, 0.36]) if (Math.abs(x * o.w - o.door) > 0.46 && !(o.wing && Math.abs(x * o.w - o.wing.x) < o.wing.w / 2 + 0.2)) pane(k, v, x * o.w, 0.36, 0.36, 0.42, { box: true, shut }); });
    k.roof(0, top, 0, W, D, o.roof, ROOF, { wall, trim: OAK, size: TILE });
    for (const s of [-1, 1]) k.place((W / 2) * s, top, 0, (s * PI) / 2, () => { const h = o.roof; k.beam([-D * 0.31, h * 0.3, 0.012], [D * 0.31, h * 0.3, 0.012], 0.06, 0.05, OAK).box(0, 0, 0.01, 0.07, h * 0.94, 0.05, OAK).box(0, -0.04, 0.012, D, 0.08, 0.06, OAK); if (h > 1.05) { k.box(0, h * 0.34, 0.03, 0.28, 0.32, 0.02, wall); pane(k, v, 0, h * 0.38, 0.2, 0.24); } });
    if (o.wing) {
      const { x, w, out, h } = o.wing, z = o.d / 2 + out / 2 - 0.2, deep = out + 0.4;
      k.box(x, -0.7, z, w + 0.1, 0.82, deep + 0.05, STONE).box(x, 0.1, z, w, h - 0.1, deep, o.base, { top: null }).place(x, h, z - 0.25, PI / 2, () => k.roof(0, 0, 0, deep + 0.5, w, o.roof * (0.72 + w * 0.1), ROOF, { wall, trim: OAK, over: 0.15, size: TILE }));
      k.place(x, 0, z + deep / 2, 0, () => { if (up && o.timbered) timbers(k, w, o.low, h, 2, [0, 1]); pane(k, v, 0, 0.36, 0.42, 0.44, { box: true, shut }); if (h > 1.3) pane(k, v, 0, o.low + 0.2, 0.34, 0.36); k.beam([-w * 0.3, h + o.roof * 0.26, 0.012], [w * 0.3, h + o.roof * 0.26, 0.012], 0.055, 0.045, OAK).box(0, h - 0.02, 0.012, w, 0.07, 0.055, OAK); });
    }
    if (o.tower) {
      const { x, z, r, h } = o.tower;
      k.lathe(x, z, [[r * 1.1, -0.7], [r * 1.05, 0.15], [r, 0.3], [r * 0.97, h - 0.25]], 18, STONE).lathe(x, z, [[r * 0.97, h - 0.3], [r * 1.13, h - 0.14], [r * 1.13, h]], 18, OAK).cone(x, h, z, r * 1.42, r * 3.1, ROOF, TILE).bar([x, h + r * 3.0, z], [x, h + r * 3.1 + 0.4, z], 0.018, IRON, 4, 0.006).ball(x, h + r * 3.1 + 0.04, z, 0.045, IRON, 6);
      for (let i = 0; i < 6; i++) k.place(x, 0, z, i * 1.3 + 0.2, () => k.place(0, 0, r * 0.985, 0, () => pane(k, v, 0, 0.45 + (i % 3) * (h * 0.29), 0.2, 0.34, { frame: STONE })));
    }
    for (const x of o.dormers ?? []) dormer(k, v, x, top + o.roof * 0.24, D / 2 - 0.02, 0.5, wall);
    stack(k, o.stack[0], top + 0.1, o.stack[1], o.roof + 0.28);
    // What grows here.
    const bloom = o.bloom ?? 0.2;
    if (o.vine) { k.place(-o.w / 2 + 0.05, 0, front + 0.02, 0, () => v.vine(0.2, 0, 0.85, o.low * 0.95 + up * 0.5, bloom, 0.05)); k.place(o.w / 2 + jut, 0, 0, PI / 2, () => v.vine(-0.25, 0, o.d * o.vine!, top * 0.9, bloom, 0.12)); k.place(-o.w / 2 - 0.02, 0, 0, -PI / 2, () => v.vine(0.3, 0, 0.7, o.low, 0)); }
    for (let i = 0; i < 9; i++) { const x = -o.w / 2 + (o.w * (i + 0.5)) / 9; if (Math.abs(x - o.door) > 0.36 && !(o.wing && Math.abs(x - o.wing.x) < o.wing.w / 2 + 0.15)) v.stand(x, -0.02, front + 0.2, 0.26 + (i % 3) * 0.06, i % 2 ? CELL.daisy : CELL.lavender); }
    v.bush(o.w / 2 + 0.16, -0.05, front - 0.1, 0.27, 0.36, bloom).bush(-o.w / 2 - 0.15, -0.05, -front + 0.3, 0.3, 0.42).bush(o.w / 2 + 0.12, -0.05, -front + 0.2, 0.22, 0.3, 0.4);
    k.place(0, 0, 0, 0, () => clutter(k, o.door > 0 ? o.door - 0.52 : o.door + 0.56, front + 0.2, 1 + (o.seed % 3)));
  }) };
}
/** Houses of each size. */
export const HOUSES: Record<1 | 2 | 3 | 4, () => Shape[]> = {
  1: () => [
    home({ seed: 11, w: 1.95, d: 1.5, low: 0.92, base: STONE, roof: 1.22, door: 0.25, paint: 0, stack: [-0.62, -0.3], vine: 0.5, bloom: 0.35 }),
    home({ seed: 12, w: 1.75, d: 1.55, low: 0.95, base: DAUB, roof: 1.32, door: -0.3, paint: 1, stack: [0.55, -0.35], dormers: [0.3], bloom: 0.4 }),
    home({ seed: 13, w: 2.0, d: 1.4, low: 0.9, base: ROSE, wall: ROSE, roof: 1.12, door: 0.5, paint: 3, stack: [0.66, -0.25], wing: { x: -0.42, w: 0.95, out: 0.42, h: 0.98 }, vine: 0.35 }),
  ],
  2: () => [
    home({ seed: 21, w: 1.9, d: 1.55, low: 0.92, up: 0.8, base: STONE, timbered: true, roof: 1.3, door: -0.42, paint: 2, stack: [0.6, -0.35], vine: 0.45, bloom: 0.3 }),
    home({ seed: 22, w: 1.75, d: 1.65, low: 0.94, up: 0.78, base: DAUB, timbered: true, roof: 1.42, door: 0.3, paint: 4, stack: [-0.55, -0.4], dormers: [0], bays: 3, bloom: 0.4 }),
    home({ seed: 23, w: 2.05, d: 1.5, low: 0.94, up: 0.76, base: STONE, wall: ROSE, jut: 0.02, roof: 1.2, door: 0.02, paint: 0, stack: [0.7, -0.2], vine: 0.6, bays: 3 }),
  ],
  3: () => [
    home({ seed: 31, w: 2.15, d: 1.6, low: 0.95, up: 0.8, base: STONE, timbered: true, roof: 1.4, door: 0.52, paint: 1, stack: [0.76, -0.4], wing: { x: -0.5, w: 1.1, out: 0.5, h: 1.72 }, dormers: [0.55], vine: 0.5, bloom: 0.35 }),
    home({ seed: 32, w: 2.0, d: 1.65, low: 0.95, up: 1.0, base: STONE, timbered: true, jut: 0.12, roof: 1.55, door: -0.1, paint: 3, stack: [-0.65, -0.4], dormers: [-0.42, 0.42], bays: 5, bloom: 0.4 }),
    home({ seed: 33, w: 2.1, d: 1.55, low: 0.95, up: 0.82, base: DAUB, wall: DAUB, jut: 0.02, roof: 1.35, door: -0.45, paint: 2, stack: [-0.7, -0.3], wing: { x: 0.5, w: 1.05, out: 0.4, h: 1.75 }, vine: 0.7, bloom: 0.15, bays: 3 }),
  ],
  4: () => [
    home({ seed: 41, w: 2.0, d: 1.65, low: 0.98, up: 1.05, base: STONE, timbered: true, roof: 1.6, door: 0.42, paint: 0, stack: [0.68, -0.4], dormers: [0.35], tower: { x: -1.02, z: 0.62, r: 0.52, h: 3.15 }, vine: 0.5, bloom: 0.35 }),
    home({ seed: 42, w: 2.1, d: 1.6, low: 0.98, up: 0.95, base: STONE, wall: ROSE, timbered: true, roof: 1.55, door: -0.5, paint: 4, stack: [-0.72, -0.35], tower: { x: 1.02, z: 0.5, r: 0.56, h: 2.85 }, dormers: [-0.4], vine: 0.4, bloom: 0.4 }),
  ],
};

/** Wattle fence between two points. */
function fence(k: Kit, a: readonly [number, number], b: readonly [number, number], h = 0.3): void { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3)), at = (i: number, y: number): [number, number, number] => [a[0] + ((b[0] - a[0]) * i) / n, y, a[1] + ((b[1] - a[1]) * i) / n]; for (let i = 0; i <= n; i++) k.bar(at(i, -0.15), at(i, h + (i % 2) * 0.03), 0.022, OAK, 5, 0.017); for (const y of [0.3, 0.62, 0.9]) k.bar(at(0, h * y), at(n, h * y), 0.014, PLANK, 4); }
const fruit = (k: Kit, x: number, y: number, z: number, n: number, r: number, l: Look, spread: number, seed: number): void => { const roll = dice(seed); for (let i = 0; i < n; i++) k.ball(x + (roll() - 0.5) * spread, y + roll() * r, z + (roll() - 0.5) * spread, r, l, 6, 0.95); };

/** The small things between the houses, in the order of their names. */
export const makeNooks = (): Shape[] => [
  shape(51, 1.5, (k, v) => { // a well
    k.lathe(0, 0, [[0.46, -0.3], [0.46, 0.42], [0.34, 0.42], [0.34, 0.1], [0.0001, 0.1]], 16, (i) => (i > 2 ? look(S.water, '#2d6f78') : STONE));
    for (const s of [-1, 1]) k.box(s * 0.4, 0.3, 0, 0.075, 0.85, 0.075, OAK); k.bar([-0.42, 0.88, 0], [0.42, 0.88, 0], 0.035, PLANK, 7).bar([0.42, 0.88, 0], [0.56, 0.88, 0], 0.014, IRON, 4).bar([0.56, 0.88, 0], [0.56, 0.74, 0], 0.014, IRON, 4).bar([0.05, 0.88, 0], [0.05, 0.56, 0], 0.007, PALE, 3).lathe(0.05, 0, [[0.06, 0.42], [0.085, 0.57], [0.07, 0.57], [0.0001, 0.45]], 8, PLANK);
    k.roof(0, 1.12, 0, 0.9, 0.78, 0.42, ROOF, { trim: OAK, over: 0.08, end: 0.06, size: TILE * 0.8 }); v.bush(-0.55, 0, 0.3, 0.2, 0.22, 0.4).stand(0.6, 0, 0.35, 0.3, CELL.daisy).stand(0.45, 0, -0.5, 0.3, CELL.lavender);
  }),
  shape(52, 0.8, (k, v) => { // a flower garden
    fence(k, [-1, 0.95], [-0.25, 0.95]); fence(k, [0.25, 0.95], [1, 0.95]); fence(k, [1, 0.95], [1, -0.95]); fence(k, [1, -0.95], [-1, -0.95]); fence(k, [-1, -0.95], [-1, 0.95]);
    k.arch(0, -0.05, 0.42, 0.95, look(S.green, '#5a7d3a'), OAK, 0.07); for (let i = 0; i < 46; i++) { const a = PI * (i / 45), r = 0.3; v.leaf(cos(a) * r, 0.68 + sin(a) * r, 0.95, 0.2, i % 2 ? CELL.blossom : CELL.leaves, [cos(a), sin(a), 0.6], 0.95); }
    for (let i = 0; i < 38; i++) { const a = i * 2.4, r = sqrt((i + 1) / 38) * 0.82; if (Math.abs(cos(a) * r) > 0.16 || sin(a) * r < 0) v.stand(cos(a) * r, -0.02, sin(a) * r, 0.3 + (i % 4) * 0.04, i % 3 ? CELL.daisy : CELL.lavender); } v.bush(-0.7, 0, -0.65, 0.28, 0.5, 0.7).bush(0.72, 0, -0.6, 0.24, 0.4, 0.6);
  }),
  shape(53, 1, (k, v) => { // hay, and the cart it came on
    k.lathe(-0.42, -0.25, [[0.5, -0.05], [0.56, 0.18], [0.46, 0.5], [0.24, 0.78], [0.0001, 0.92]], 14, STRAW, undefined, true).bar([-0.42, 0.8, -0.25], [-0.42, 1.12, -0.25], 0.018, OAK, 4);
    k.place(0.5, 0, 0.3, 0.7, () => { k.box(0, 0.26, 0, 0.95, 0.04, 0.5, PLANK, { bottom: true }); for (const s of [-1, 1]) { k.box(0, 0.3, s * 0.24, 0.95, 0.15, 0.025, PLANK).bar([0.45, 0.28, s * 0.18], [1.0, 0.16, s * 0.14], 0.02, OAK, 5); k.place(-0.08, 0.2, s * 0.31, 0, () => { for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, b = ((i + 1) / 12) * PI * 2; k.bar([sin(a) * 0.2, cos(a) * 0.2, 0], [sin(b) * 0.2, cos(b) * 0.2, 0], 0.022, OAK, 4); if (i % 2) k.bar([0, 0, 0], [sin(a) * 0.2, cos(a) * 0.2, 0], 0.012, PALE, 3); } }); } k.ball(0, 0.36, 0, 0.3, STRAW, 10, 0.75).ball(-0.26, 0.36, 0.02, 0.22, STRAW, 9, 0.8).ball(0.24, 0.34, 0, 0.22, STRAW, 9, 0.8); });
    v.stand(-0.95, 0, 0.35, 0.3, CELL.daisy).stand(-0.2, 0, 0.6, 0.26, CELL.daisy).stand(0.9, 0, -0.5, 0.3, CELL.lavender);
  }),
  shape(54, 1.1, (k, v) => { // washing on a line
    for (const s of [-1, 1]) k.bar([s * 0.95, -0.2, 0], [s * 0.98, 0.95, 0], 0.03, OAK, 6).bar([s * 0.98 - 0.15, 0.9, 0], [s * 0.98 + 0.15, 0.9, 0], 0.018, OAK, 5);
    k.bar([-0.96, 0.9, 0], [0, 0.82, 0], 0.006, PALE, 3).bar([0, 0.82, 0], [0.96, 0.9, 0], 0.006, PALE, 3);
    [['#f7f3e8', 0.42, 0.5], ['#e9a9a4', 0.3, 0.36], ['#9fc3d6', 0.36, 0.44], ['#f3d98a', 0.24, 0.3], ['#f7f3e8', 0.3, 0.4]].reduce((x, [c, w, h], i) => { const a = x as number, b = a + (w as number), y = 0.86 - 0.05 * (1 - Math.abs((a + b) / 2)), sway = 0.05 * (i % 2 ? 1 : -1); k.quad([a, y - (h as number), sway], [b, y - (h as number), sway * 0.4], [b, y, 0], [a, y, 0], look(S.cloth, c as string), undefined, true); return b + 0.045; }, -0.86 as number);
    k.lathe(0.55, 0.4, [[0.13, 0], [0.19, 0.16], [0.16, 0.16], [0.0001, 0.05]], 10, PALE); v.bush(-0.9, 0, -0.3, 0.22, 0.26, 0.4).stand(0.2, 0, -0.35, 0.26, CELL.daisy);
  }),
  shape(55, 0.6, (k, v) => { // vegetables in rows
    fence(k, [-0.95, -0.85], [0.95, -0.85]); fence(k, [-0.95, -0.85], [-0.95, 0.85]); fence(k, [0.95, -0.85], [0.95, 0.85]); const soil = look(S.straw, '#8a6446');
    for (let r = 0; r < 4; r++) { const x = -0.66 + r * 0.44; k.lathe(0, 0, [[0.0001, -5], [0.0001, -4.9]], 3, soil).box(x, -0.06, 0, 0.28, 0.12, 1.5, soil); for (let i = 0; i < 7; i++) { const z = -0.64 + i * 0.21; if (r === 0) k.ball(x, 0.1, z, 0.072, look(S.green, '#8fb765'), 7, 0.8); else if (r === 1) { v.leaf(x, 0.14, z, 0.2, CELL.leaves, [0, 1, 0], 1); if (i % 2) k.ball(x + 0.05, 0.1, z, 0.085, look(S.plaster, '#e58a3c'), 8, 0.75); } else if (r === 2) v.stand(x, 0.04, z, 0.22, CELL.reed); else { k.bar([x, 0, z], [x, 0.5, z], 0.01, PALE, 3); for (let j = 0; j < 3; j++) v.leaf(x, 0.16 + j * 0.13, z, 0.17, CELL.leaves, [0.3, 0.4, 0.5], 0.9); k.ball(x + 0.05, 0.28, z + 0.02, 0.028, look(S.plaster, '#d94f3d'), 5); } } }
    k.bar([0.75, 0, -0.6], [0.75, 0.75, -0.6], 0.02, OAK, 4).bar([0.5, 0.52, -0.6], [1, 0.52, -0.6], 0.016, OAK, 4).box(0.75, 0.32, -0.6, 0.18, 0.24, 0.09, look(S.cloth, '#6f8fae')).ball(0.75, 0.66, -0.6, 0.075, look(S.cloth, '#ead2a0'), 8).lathe(0.75, -0.6, [[0.17, 0.7], [0.07, 0.73], [0.045, 0.84], [0.0001, 0.85]], 9, STRAW); // someone to scare the birds
  }),
  shape(56, 1.6, (k, v) => { // an old arch
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(s * (0.5 + (i % 2) * 0.012), -0.1 + i * 0.17, 0, 0.32 - (i % 2) * 0.03, 0.165, 0.32, STONE);
    for (let i = 0; i < 9; i++) { const a = (PI * (i + 0.5)) / 9; if (i !== 6) k.place(cos(a) * 0.5, 0.92 + sin(a) * 0.5, 0, 0, () => k.box(0, -0.14, 0, 0.185, 0.28, 0.3 - (i % 2) * 0.02, STONE, { bottom: true }), 0, a - PI / 2); }
    k.place(0.95, 0, 0.4, 0.5, () => k.box(0, -0.05, 0, 0.3, 0.2, 0.24, STONE), 0.2).place(-0.9, 0, 0.45, 0.2, () => k.box(0, -0.05, 0, 0.24, 0.17, 0.2, STONE)); k.box(-0.86, -0.1, 0, 0.42, 0.4, 0.28, STONE).box(0.84, -0.1, 0, 0.4, 0.62, 0.28, STONE);
    k.place(-0.5, 0, 0.17, 0, () => v.vine(0, 0, 0.45, 1.2, 0.2)); for (let i = 0; i < 26; i++) { const a = PI * (0.15 + i / 32); v.leaf(cos(a) * 0.6, 0.94 + sin(a) * 0.62, (i % 3) * 0.12 - 0.1, 0.24, i % 4 ? CELL.leaves : CELL.blossom, [cos(a), sin(a) + 0.4, 0.4]); } for (const [x, z] of [[-0.3, 0.5], [0.4, 0.6], [1.0, -0.3], [-0.9, -0.35]] as const) v.stand(x, 0, z, 0.32, CELL.daisy);
  }),
  shape(57, 1.8, (k, v) => { // apple trees
    for (const [x, z, h] of [[-0.55, -0.35, 1.7], [0.6, -0.15, 1.5], [-0.05, 0.62, 1.35]] as const) { v.tree(x, 0, z, h, 0.56); const roll = dice(h * 100); for (let i = 0; i < 9; i++) { const a = roll() * 7; k.ball(x + cos(a) * 0.44, h - 0.72 + roll() * 0.5, z + sin(a) * 0.44, 0.042, look(S.plaster, '#d9503f'), 6); } }
    k.lathe(0.35, 0.72, [[0.11, 0], [0.15, 0.15], [0.0001, 0.12]], 9, PALE); fruit(k, 0.35, 0.13, 0.72, 6, 0.04, look(S.plaster, '#d9503f'), 0.17, 3); k.place(0.2, 0, -0.1, 0.6, () => { for (const s of [-0.11, 0.11]) k.bar([s, 0, 0.18], [s * 0.6, 0.95, -0.14], 0.016, PLANK, 4); for (let i = 1; i < 6; i++) k.bar([-0.1, i * 0.15, 0.18 - i * 0.05], [0.1, i * 0.15, 0.18 - i * 0.05], 0.012, PLANK, 3); }); v.stand(-0.8, 0, 0.4, 0.28, CELL.daisy).stand(0.9, 0, 0.5, 0.26, CELL.daisy);
  }),
  shape(58, 0.7, (k, v) => { // sheep
    fence(k, [-1.05, 1], [0.2, 1]); fence(k, [1.05, 1], [1.05, -1]); fence(k, [1.05, -1], [-1.05, -1]); fence(k, [-1.05, -1], [-1.05, 1]); const wool = look(S.cloth, '#f6f0e2'), face = look(S.plaster, '#4f463f');
    for (const [x, z, t] of [[-0.5, 0.15, 0.6], [0.35, -0.4, 2.4], [0.5, 0.45, -0.9]] as const) k.place(x, 0, z, t, () => { k.ball(0, 0.27, 0, 0.19, wool, 10, 0.82).ball(0, 0.28, -0.12, 0.17, wool, 9, 0.85).ball(0, 0.28, 0.1, 0.16, wool, 9, 0.85).ball(0, 0.36, 0.26, 0.082, face, 8).ball(0, 0.43, 0.22, 0.075, wool, 7); for (const a of [-0.08, 0.08]) for (const b of [-0.14, 0.12]) k.bar([a, 0, b], [a, 0.17, b], 0.022, face, 4); for (const s of [-1, 1]) k.ball(s * 0.085, 0.38, 0.23, 0.03, face, 5, 0.6); });
    k.box(-0.7, 0, -0.7, 0.5, 0.14, 0.2, PLANK).ball(-0.7, 0.13, -0.7, 0.16, STRAW, 8, 0.4); v.stand(0.9, 0, 0.8, 0.24, CELL.daisy).stand(-0.2, 0, 0.75, 0.2, CELL.reed).stand(-0.9, 0, 0.6, 0.24, CELL.daisy);
  }),
  shape(59, 1.3, (k, v) => { // a market stall
    for (const x of [-0.75, 0.75]) for (const z of [-0.36, 0.36]) k.bar([x, -0.1, z], [x, z > 0 ? 1.0 : 1.25, z], 0.028, OAK, 5);
    k.quad([-0.92, 0.95, 0.56], [0.92, 0.95, 0.56], [0.92, 1.3, -0.46], [-0.92, 1.3, -0.46], look(S.awning, '#d9796c'), undefined, true); for (let i = 0; i < 8; i++) k.three([-0.92 + i * 0.23, 0.95, 0.56], [-0.8 + i * 0.23, 0.84, 0.57], [-0.69 + i * 0.23, 0.95, 0.56], look(S.cloth, i % 2 ? '#f5ecd9' : '#d9796c'));
    k.box(0, 0, 0.16, 1.5, 0.4, 0.46, PLANK); [['#d9503f', 0], ['#e9a83a', 1], ['#8fb765', 2], ['#e58a3c', 3]].forEach(([c, i]) => { const x = -0.54 + (i as number) * 0.36; k.place(x, 0.4, 0.18, 0, () => k.box(0, 0, 0, 0.3, 0.07, 0.34, PALE), 0.12); fruit(k, x, 0.46, 0.2, 9, 0.045, look(S.plaster, c as string), 0.24, 7 + (i as number)); }); clutter(k, -0.95, 0.42, 3);
    k.bar([0, 1.0, 0.4], [0, 0.88, 0.4], 0.006, IRON, 3).box(0, 0.77, 0.4, 0.08, 0.11, 0.08, LAMP); v.stand(0.98, 0, 0.3, 0.3, CELL.daisy);
  }),
  shape(60, 0.9, (k, v) => { // beehives
    for (const [x, z] of [[-0.45, 0], [0.12, -0.25], [0.55, 0.2]] as const) { k.box(x, 0, z, 0.42, 0.16, 0.36, PLANK); for (const a of [-1, 1]) k.box(x + a * 0.16, -0.1, z, 0.04, 0.14, 0.3, OAK); k.lathe(x, z, [[0.17, 0.16], [0.185, 0.22], [0.18, 0.29], [0.165, 0.31], [0.16, 0.37], [0.13, 0.4], [0.115, 0.45], [0.07, 0.48], [0.0001, 0.51]], 14, STRAW).box(x, 0.17, z + 0.175, 0.07, 0.04, 0.02, IRON); }
    for (let i = 0; i < 30; i++) { const a = i * 2.4, r = 0.35 + sqrt(i / 30) * 0.75; v.stand(cos(a) * r, -0.02, sin(a) * r * 0.9 + 0.1, 0.3, i % 3 ? CELL.lavender : CELL.daisy); }
  }),
  shape(61, 0.7, (k, v) => { // ducks
    k.lathe(0, 0, [[1.02, -0.1], [0.98, 0.05], [0.86, 0.03]], 26, STONE).lathe(0, 0, [[0.88, 0.015], [0.0001, 0.015]], 26, look(S.water, '#3b8a8e'));
    for (let i = 0; i < 15; i++) { const a = (i / 15) * PI * 2 + (i % 3) * 0.1; k.place(cos(a) * 0.96, 0, sin(a) * 0.96, a, () => k.ball(0, 0.02, 0, 0.12 + (i % 4) * 0.025, STONE, 6, 0.6)); }
    for (const [x, z, t, c] of [[0.25, 0.2, 0.8, '#f8f4ea'], [-0.35, -0.1, -1.2, '#f8f4ea'], [0.05, -0.45, 2, '#a88a62']] as const) k.place(x, 0.02, z, t, () => k.ball(0, 0.06, 0, 0.1, look(S.plaster, c), 9, 0.68).ball(0, 0.18, 0.075, 0.05, look(S.plaster, c), 8).bar([0, 0.08, 0.05], [0, 0.17, 0.07], 0.03, look(S.plaster, c), 6).bar([0, 0.175, 0.11], [0, 0.17, 0.165], 0.02, look(S.plaster, '#eda23f'), 5, 0.012));
    for (let i = 0; i < 11; i++) { const a = -0.6 + i * 0.17; v.stand(cos(a) * 0.98, 0, sin(a) * 0.98, 0.46, i % 3 ? CELL.reed : CELL.lavender); } v.bush(-0.9, 0, -0.5, 0.25, 0.32, 0.3);
  }),
  shape(62, 2.1, (k, v) => { // a bench in the shade
    v.tree(-0.1, 0, -0.35, 2.15, 0.85, CELL.blossom, 9); k.box(0, 0.2, 0.32, 0.9, 0.05, 0.24, PLANK).box(0, 0.36, 0.2, 0.9, 0.16, 0.035, PLANK); for (const s of [-1, 1]) k.box(s * 0.36, -0.1, 0.3, 0.09, 0.3, 0.2, STONE).box(s * 0.36, 0.2, 0.2, 0.04, 0.32, 0.035, OAK);
    k.bar([0.75, -0.1, 0.4], [0.75, 0.75, 0.4], 0.022, IRON, 5).box(0.75, 0.75, 0.4, 0.1, 0.14, 0.1, LAMP).box(0.75, 0.89, 0.4, 0.13, 0.03, 0.13, IRON); for (const [x, z] of [[-0.7, 0.4], [0.5, -0.6], [-0.75, -0.6], [0.95, 0]] as const) v.stand(x, 0, z, 0.28, CELL.daisy);
  }),
];

/* ---- the castle, in the order its parts are built ---- */
const ASH = look(S.stone, '#d9ceb8'), BLUE = look(S.slate, '#7391ad'), FLAG = look(S.cloth, '#d9707a');
/** The toothed edge along the top of a wall. */
function teeth(k: Kit, long: number, y: number, z: number, deep = 0.2): void { const n = Math.max(2, Math.round(long / 0.36)); for (let i = 0; i < n; i++) k.box(-long / 2 + (long * (i + 0.5)) / n, y, z, (long / n) * 0.58, 0.26, deep, ASH); }
function rampart(k: Kit, x: number, z: number, long: number, turn: number, h = 2.1): void { k.place(x, 0, z, turn, () => { k.box(0, -1, 0, long, h + 1, 0.56, ASH, { top: look(S.paving, '#c9bda4') }); teeth(k, long, h, 0.2); k.box(0, h - 0.13, 0.3, long, 0.09, 0.07, ASH); for (const s of long > 3 ? [-0.25, 0.25] : [0]) k.place(s * long, 0, 0.285, 0, () => k.arch(0, h * 0.45, 0.09, 0.42, look(S.metal, '#2f2b28'))); }); }
function turret(k: Kit, x: number, z: number, r: number, h: number, o: { roof?: number; y?: number; flag?: boolean } = {}): void {
  const y = o.y ?? -1;
  k.lathe(x, z, [[r * 1.12, y], [r * 1.04, y + 1.2], [r, h - 0.4]], 20, ASH).lathe(x, z, [[r, h - 0.42], [r * 1.18, h - 0.2], [r * 1.18, h]], 20, ASH);
  if (o.roof) { k.cone(x, h + 0.02, z, r * 1.42, o.roof, BLUE, TILE * 1.1).bar([x, h + o.roof - 0.1, z], [x, h + o.roof + 0.75, z], 0.02, IRON, 4, 0.01); if (o.flag) k.quad([x, h + o.roof + 0.42, z], [x + 0.55, h + o.roof + 0.5, z + 0.1], [x + 0.5, h + o.roof + 0.62, z + 0.08], [x, h + o.roof + 0.72, z], FLAG, undefined, true); } else { k.lathe(x, z, [[r * 1.18, h], [0.0001, h]], 20, look(S.paving, '#c9bda4')); const n = Math.round(r * 9); for (let i = 0; i < n; i++) k.place(x, h, z, (i / n) * PI * 2, () => k.box(0, 0, r * 1.08, 0.26, 0.26, 0.18, ASH)); }
  for (let i = 0; i < 5; i++) k.place(x, 0, z, i * 1.7, () => k.place(0, 0, r * 1.012, 0, () => k.arch(0, Math.max(0.8, y + 0.5) + i * Math.max(0.2, (h - y - 1.6) / 6), 0.12, 0.4, look(S.pane, '#26323a'))));
}
export const makeCastle = (): Shape[] => [
  shape(71, 4, (k, v) => { // the gate
    for (const s of [-1, 1]) turret(k, s * 1.12, 4.1, 0.66, 3.1); k.box(0, 1.35, 4.1, 1.5, 1.5, 1.0, ASH, { bottom: true, top: look(S.paving, '#c9bda4') }).box(-0.62, -1, 4.1, 0.26, 2.4, 1, ASH).box(0.62, -1, 4.1, 0.26, 2.4, 1, ASH);
    k.place(0, 0, 4.6, 0, () => { k.arch(0, -0.02, 0.98, 1.4, OAK, ASH, 0.14); teeth(k, 1.1, 2.85, -0.1); for (const x of [-0.3, 0, 0.3]) k.box(x, 0, 0.016, 0.022, 1.3, 0.02, IRON); for (const y of [0.3, 0.7, 1.1]) k.box(0, y, 0.016, 0.9, 0.022, 0.02, IRON); for (const s of [-1, 1]) k.quad([s * 0.42 - 0.13, 1.72, 0.02], [s * 0.42 + 0.13, 1.72, 0.02], [s * 0.42 + 0.13, 2.45, 0.02], [s * 0.42 - 0.13, 2.45, 0.02], FLAG).box(s * 0.75, 1.1, 0.22, 0.1, 0.14, 0.1, LAMP); });
    k.place(1.12, 0, 4.78, 0.2, () => v.vine(0, -0.1, 0.8, 1.9, 0.25)); v.bush(-1.8, -0.1, 4.7, 0.4, 0.5, 0.2).bush(1.95, -0.1, 4.6, 0.35, 0.42);
  }),
  shape(72, 4.6, (k, v) => { turret(k, -4, 3.4, 0.9, 3.6, { roof: 2.1 }); rampart(k, -2.4, 3.9, 2.4, -0.12); k.place(-2.5, 0, 4.2, -0.12, () => v.vine(0, -0.2, 1.6, 1.8, 0.3)); }),
  shape(73, 4.6, (k, v) => { turret(k, 4, 3.4, 0.9, 3.4); rampart(k, 2.4, 3.9, 2.4, 0.12); v.bush(2.8, -0.2, 4.5, 0.4, 0.5, 0.5); }),
  shape(74, 5, (k, v) => { turret(k, -4.2, -3.2, 0.95, 3.9); rampart(k, -4.35, 0.1, 5.2, -PI / 2 - 0.03); k.place(-4.66, 0, 0.6, -PI / 2, () => v.vine(0, -0.3, 2.2, 1.9, 0.1)); }),
  shape(75, 5.6, (k, v) => { turret(k, 4.2, -3.2, 0.95, 4.2, { roof: 2.3 }); rampart(k, 4.35, 0.1, 5.2, PI / 2 + 0.03); k.place(4.66, 0, -0.8, PI / 2, () => v.vine(0, -0.3, 1.8, 2, 0.35)); }),
  shape(76, 2.4, (k) => { rampart(k, 0, -3.75, 7, PI); }),
  shape(77, 3.6, (k, v) => { // the great hall
    k.box(-2.3, -0.4, 0.5, 2.2, 2.1, 3.4, ASH, { top: null }).place(-2.3, 1.7, 0.5, PI / 2, () => k.roof(0, 0, 0, 3.4, 2.2, 1.75, BLUE, { wall: ASH, trim: OAK, size: TILE }));
    k.place(-1.2, 0, 0.5, PI / 2, () => { for (const x of [-1.1, -0.35, 0.4, 1.15]) k.arch(x, 0.55, 0.32, 0.88, look(S.pane, '#26323a', 0, 0.3), STONE, 0.05); }); k.place(-2.3, 0, 2.2, 0, () => { door(k, v, 0, 0.1, { look: DOORS[1]!, w: 0.5, h: 0.95, roses: true }); k.arch(0, 1.75, 0.3, 0.55, look(S.pane, '#26323a', 0, 0.3), STONE, 0.05); }); stack(k, -3, 2.1, -0.7, 1.7);
  }),
  shape(78, 3, (k, v) => { // the chapel and its garden
    k.box(2.6, -0.4, 1.6, 1.5, 1.7, 1.9, ASH, { top: null }).place(2.6, 1.3, 1.6, PI / 2, () => k.roof(0, 0, 0, 1.9, 1.5, 1.35, BLUE, { wall: ASH, trim: OAK, size: TILE })); k.place(2.6, 0, 2.55, 0, () => { door(k, v, 0, 0.08, { look: DOORS[3]!, w: 0.38, h: 0.74 }); k.lathe(0, 0, [[0.0001, -9], [0.0001, -8.9]], 3, STONE); }); k.box(2.6, 2.4, 2.3, 0.42, 0.75, 0.42, ASH); spire(k, 2.6, 3.15, 2.3, 0.42, 0.9, BLUE, TILE * 0.8);
    k.place(1.84, 0, 1.5, -PI / 2, () => { for (const x of [-0.5, 0.2]) k.arch(x, 0.4, 0.22, 0.6, look(S.pane, '#26323a', 0, 0.4), STONE, 0.04); }); for (let i = 0; i < 16; i++) v.stand(0.4 + (i % 4) * 0.34, 0, 1.6 + (i >> 2) * 0.35, 0.3, i % 3 ? CELL.daisy : CELL.lavender); v.tree(3.3, 0, -0.9, 1.9, 0.75);
  }),
  shape(79, 5, (k, v) => { k.box(1.0, -0.5, -1.5, 2.9, 4.3, 2.7, ASH, { top: look(S.paving, '#c9bda4') }).box(1.0, -0.6, -1.5, 3.1, 0.9, 2.9, ASH).box(1.0, 1.9, -1.5, 3, 0.1, 2.8, ASH); keepWindows(k, 0.7, 2.3); k.place(1.0, 0, -0.15, 0, () => { door(k, v, -0.4, 0.12, { look: DOORS[2]!, w: 0.5, h: 0.95 }); v.vine(0.9, 0, 0.9, 2.8, 0.2); }); }),
  shape(80, 8, (k) => { k.box(1.0, 3.8, -1.5, 2.8, 3.1, 2.6, ASH, { top: look(S.paving, '#c9bda4') }).box(1.0, 6.75, -1.5, 3.1, 0.16, 2.9, ASH); keepWindows(k, 4.4, 1.15); }),
  shape(81, 10, (k) => { for (const x of [-0.35, 2.35]) for (const z of [-2.75, -0.25]) turret(k, x, z, 0.44, 7.9, { roof: 1.7, y: 5.6, flag: x < 0 && z > -1 }); for (let i = 0; i < 4; i++) k.place(1, 6.9, -1.5, (i * PI) / 2, () => teeth(k, 2, 0, 1.4)); }),
  shape(82, 13, (k) => { k.box(1.0, 6.9, -1.5, 1.8, 1.7, 1.7, look(S.daub, '#f3e5ca'), { top: null }); for (let i = 0; i < 4; i++) k.place(1, 0, -1.5, (i * PI) / 2, () => k.place(0, 0, i % 2 ? 0.9 : 0.85, 0, () => { timbers(k, i % 2 ? 1.7 : 1.8, 6.95, 8.6, 3, [0, 2]); k.arch(0, 7.35, 0.34, 0.8, look(S.pane, '#26323a', 0, 0.5)); })); spire(k, 1, 8.6, -1.5, 1.9, 3.4, BLUE); k.bar([1, 11.9, -1.5], [1, 13, -1.5], 0.025, IRON, 5, 0.012).quad([1, 12.4, -1.5], [2.0, 12.52, -1.35], [1.92, 12.72, -1.35], [1, 12.95, -1.5], FLAG, undefined, true); }),
];
function keepWindows(k: Kit, y: number, gap: number): void { for (let i = 0; i < 4; i++) k.place(1, 0, -1.5, (i * PI) / 2, () => k.place(0, 0, (i % 2 ? 1.45 : 1.35) + (y > 3 ? -0.05 : 0), 0, () => { for (const x of [-0.75, 0.75]) for (const g of [0, 1]) if (i || x > 0 || g || y > 3) k.arch(x, y + g * gap, 0.26, 0.66, look(S.pane, '#26323a', 0, 0.2), STONE, 0.05); })); }
/** Poles and planks around the keep until it is finished. */
export const makeScaffold = (): Shape => shape(83, 9, (k) => { for (let i = 0; i < 4; i++) k.place(1, 0, -1.5, (i * PI) / 2, () => { for (const x of [-1.75, -0.6, 0.6, 1.75]) k.bar([x, -0.2, 1.78], [x, 7.7, 1.78], 0.035, PALE, 5); for (const y of [1.7, 3.4, 5.1, 6.8]) k.box(0, y, 1.68, 3.5, 0.04, 0.34, PLANK, { bottom: true }).bar([-1.8, y + 0.42, 1.8], [1.8, y + 0.42, 1.8], 0.022, PALE, 4); k.bar([-1.75, 0, 1.8], [-0.6, 3.4, 1.8], 0.024, PALE, 4).bar([0.6, 3.4, 1.8], [1.75, 6.8, 1.8], 0.024, PALE, 4); }); });
