import * as THREE from 'three';
import { dice } from './layout';
import { BUMP_GLSL, patch, shared } from './shared';

/** What a surface is made of. The shader draws tiles, planks, windows and so on from these numbers. */
export const S = { plaster: 0, daub: 1, wood: 2, pane: 3, slate: 4, straw: 5, metal: 6, lamp: 7, stone: 8, awning: 9, cloth: 10, green: 11, brick: 13, paving: 14, sign: 15, water: 16 } as const;
/** `tint` is how much of the building's own colour it takes. `p` means something different for each surface. */
export interface Look { s: number; c: string; tint?: number; p?: number }
export const look = (s: number, c: string, tint = 0, p = 0): Look => ({ s, c, tint, p });
type V3 = readonly [number, number, number];
interface BoxMore { top?: Look | null; front?: Look; back?: Look; side?: Look; bottom?: boolean; cells?: [across: number, up: number, deep: number] }

/** Buildings are made twice: with every tile and beam, and with fewer for when they are far away. */
export const detail = { fine: true };

/** Collects simple shapes into one geometry with everything the building shader needs. */
export class Kit {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private paint: number[] = []; private surf: number[] = []; private tri: number[] = [];
  private at = new THREE.Matrix4(); private faces = 0; private roll = dice(3);
  /** Where things are being built right now. */
  get now(): THREE.Matrix4 { return this.at; }
  private static color = new THREE.Color();

  /** Do some building in a place of its own: moved, turned around, and tipped. */
  place(x: number, y: number, z: number, turn: number, fn: () => void, tip = 0, roll = 0): this {
    const was = this.at.clone();
    this.at.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, roll, 'YXZ')), new THREE.Vector3(1, 1, 1)));
    fn(); this.at.copy(was);
    return this;
  }
  private vertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, l: Look): number {
    const a = p.clone().applyMatrix4(this.at), b = n.clone().transformDirection(this.at), c = Kit.color.set(l.c);
    this.pos.push(a.x, a.y, a.z); this.nor.push(b.x, b.y, b.z); this.uv.push(u, v); this.paint.push(c.r, c.g, c.b, l.tint ?? 0); this.surf.push(l.s, l.p ?? 0);
    return this.pos.length / 3 - 1;
  }
  /** Four corners, counter-clockwise from the lower left as seen from outside. Without `cells`, the pattern is in world units. */
  quad(a: V3, b: V3, c: V3, d: V3, l: Look, cells?: readonly [number, number], both = false): this {
    const [A, B, C, D] = [a, b, c, d].map((p) => new THREE.Vector3(...p)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const n = C.clone().sub(A).cross(D.clone().sub(B)).normalize(), face = ++this.faces * 41, w = cells?.[0] ?? A.distanceTo(B), h = cells?.[1] ?? A.distanceTo(D), top = cells ? w : D.distanceTo(C), o = cells ? face : 0;
    const i = this.vertex(A, n, o, 0, l); this.vertex(B, n, o + w, 0, l); this.vertex(C, n, o + (w + top) / 2, h, l); this.vertex(D, n, o + (w - top) / 2, h, l);
    this.tri.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return both ? this.quad(b, a, d, c, l, cells) : this;
  }
  three(a: V3, b: V3, c: V3, l: Look): this {
    const [A, B, C] = [a, b, c].map((p) => new THREE.Vector3(...p)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3], n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(), side = B.clone().sub(A).normalize(), w = A.distanceTo(B), t = C.clone().sub(A).dot(side);
    const i = this.vertex(A, n, 0, 0, l); this.vertex(B, n, w, 0, l); this.vertex(C, n, t, C.clone().sub(A).addScaledVector(side, -t).length(), l);
    this.tri.push(i, i + 1, i + 2);
    return this;
  }
  /** Stands on `y`, with its middle at x and z. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, l: Look, o: BoxMore = {}): this {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h, c = o.cells;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], o.front ?? l, c && [c[0], c[1]]);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], o.back ?? o.front ?? l, c && [c[0], c[1]]);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], o.side ?? l, c && [c[2], c[1]]);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], o.side ?? l, c && [c[2], c[1]]);
    if (o.top !== null) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], o.top ?? l);
    if (o.bottom) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], l);
    return this;
  }
  /** A roof with its ridge along x. The two wall triangles under it too, if `wall` is given. */
  gable(x: number, y: number, z: number, w: number, d: number, h: number, over: number, roof: Look, wall?: Look, trim?: Look): this {
    const a = w / 2 + over, b = d / 2, drop = (over * h) / b, e = b + over, t = 0.05;
    for (const s of [1, -1]) {
      const p = (px: number, py: number, pz: number): V3 => [x + px * s, y + py, z + pz * s];
      this.quad(p(-a, -drop, e), p(a, -drop, e), p(a, h, 0), p(-a, h, 0), roof);
      this.quad(p(-a, -drop - t, e), p(a, -drop - t, e), p(a, -drop, e), p(-a, -drop, e), trim ?? roof);
      this.quad(p(a, -drop - t, e), p(-a, -drop - t, e), p(-a, h - t, 0), p(a, h - t, 0), trim ?? roof);
      for (const q of [1, -1]) { // the edge boards at both ends
        const f = (py: number, pz: number): V3 => p(a * q, py, pz), quad = q === 1 ? [f(-drop - t, e), f(h - t, 0), f(h, 0), f(-drop, e)] : [f(h - t, 0), f(-drop - t, e), f(-drop, e), f(h, 0)];
        this.quad(quad[0]!, quad[1]!, quad[2]!, quad[3]!, trim ?? roof);
      }
    }
    if (wall) { this.three([x + w / 2, y, z + b], [x + w / 2, y, z - b], [x + w / 2, y + h - t, z], wall); this.three([x - w / 2, y, z - b], [x - w / 2, y, z + b], [x - w / 2, y + h - t, z], wall); }
    return this;
  }
  /** A roof that slopes on all four sides. */
  hip(x: number, y: number, z: number, w: number, d: number, h: number, over: number, roof: Look, trim?: Look): this {
    const a = w / 2 + over, b = d / 2 + over, r = Math.max(0, a - b), t = 0.05;
    this.box(x, y - t, z, a * 2, t, b * 2, trim ?? roof, { top: null, bottom: true });
    for (const s of [1, -1]) {
      this.quad([x - a * s, y, z + b * s], [x + a * s, y, z + b * s], [x + r * s, y + h, z], [x - r * s, y + h, z], roof);
      this.quad([x + a * s, y, z + b * s], [x + a * s, y, z - b * s], [x + r * s, y + h, z], [x + r * s, y + h, z], roof);
    }
    return this;
  }
  /** A shape turned on a lathe: radius and height from the bottom up. */
  lathe(x: number, z: number, line: readonly (readonly [r: number, y: number])[], sides: number, l: Look | ((segment: number) => Look), cells?: readonly [number, number], soft = false): this {
    if (!detail.fine) sides = Math.max(3, Math.ceil(sides * 0.55));
    let run = 0;
    // Which way each stretch faces, as [up, out]. A soft shape blends them where two stretches meet.
    const faces = line.slice(1).map(([r1, y1], i) => { const [r0, y0] = line[i]!, long = Math.hypot(r1 - r0, y1 - y0); return [(r0 - r1) / long, (y1 - y0) / long] as const; });
    const facing = (i: number, k: number): readonly [number, number] => { const a = faces[i]!, b = soft ? faces[i + (k ? 1 : -1)] ?? a : a, up = a[0] + b[0], out = a[1] + b[1], n = Math.hypot(up, out) || 1; return [up / n, out / n]; };
    const face = ++this.faces * 41;
    line.slice(1).forEach(([r1, y1], i) => {
      const [r0, y0] = line[i]!, own = typeof l === 'function' ? l(i) : l, long = Math.hypot(r1 - r0, y1 - y0), wide = Math.max(r0, r1) * Math.PI * 2;
      const first = this.pos.length / 3;
      for (let s = 0; s <= sides; s++) for (const k of [0, 1]) {
        const a = (s / sides) * Math.PI * 2, [r, y] = k ? [r1, y1] : [r0, y0], [ny, nr] = facing(i, k), u = cells ? face + (s / sides) * cells[0] : (s / sides) * wide, v = cells ? (k ? 1 : 0) * cells[1] : run + (k ? long : 0);
        this.vertex(new THREE.Vector3(x + Math.sin(a) * r, y, z + Math.cos(a) * r), new THREE.Vector3(Math.sin(a) * nr, ny, Math.cos(a) * nr), u, v, own);
      }
      for (let s = 0; s < sides; s++) { const a = first + s * 2; this.tri.push(a, a + 2, a + 3, a, a + 3, a + 1); }
      run += long;
    });
    return this;
  }
  /** A round bar from one point to another. */
  bar(a: V3, b: V3, r: number, l: Look, sides = 5, r2 = r): this {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), long = dir.length(), was = this.at.clone();
    this.at.multiply(new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), new THREE.Vector3(1, 1, 1)));
    this.lathe(0, 0, [[r, 0], [r2, long]], sides, l); this.at.copy(was);
    return this;
  }
  ball(x: number, y: number, z: number, r: number, l: Look, sides = 10, squash = 1): this {
    const rings = detail.fine ? Math.max(4, Math.round(sides * 0.6)) : 3;
    return this.lathe(x, z, Array.from({ length: rings + 1 }, (_, i) => { const a = (i / rings - 0.5) * Math.PI; return [Math.max(0.0001, Math.cos(a) * r), y + Math.sin(a) * r * squash] as const; }), sides, l, undefined, true);
  }
  /** A framed window on the wall facing +z, with its middle at x and its sill at y. */
  window(x: number, y: number, w: number, h: number, frame: Look, o: { shutters?: Look; flowers?: Look; bars?: [number, number]} = {}): this {
    const t = 0.035, [nx, ny] = o.bars ?? [2, 2], flat = (a: number, b: number, c: number, d: number, z: number, l: Look, cells?: readonly [number, number]): this => this.quad([a, c, z], [b, c, z], [b, d, z], [a, d, z], l, cells);
    flat(x - w / 2, x + w / 2, y, y + h, 0.016, look(S.pane, '#26323a'), [1, 1]);
    if (!detail.fine) { flat(x - w / 2 - t, x + w / 2 + t, y - t * 1.8, y + h + t, 0.008, frame).flatBars(x, y, w, h, frame); if (o.shutters) for (const s of [-1, 1]) { const m = x + s * (w * 0.75 + t * 1.6); flat(m - w * 0.23, m + w * 0.23, y - t, y + h + t, 0.02, o.shutters); } return this; }
    this.box(x, y - t, 0.02, w + t * 2, t, 0.05, frame).box(x, y + h, 0.02, w + t * 2.6, t * 1.3, 0.06, frame).box(x - w / 2 - t / 2, y, 0.015, t, h, 0.035, frame, { top: null }).box(x + w / 2 + t / 2, y, 0.015, t, h, 0.035, frame, { top: null });
    for (let i = 1; i < nx; i++) this.box(x - w / 2 + (w * i) / nx, y, 0.012, t * 0.5, h, 0.018, frame, { top: null });
    for (let i = 1; i < ny; i++) this.box(x, y + (h * i) / ny - t / 4, 0.012, w, t * 0.5, 0.018, frame);
    this.box(x, y - t * 1.8, 0.045, w + t * 4, t * 0.9, 0.1, frame);
    if (o.shutters) for (const s of [-1, 1]) this.box(x + s * (w * 0.75 + t * 1.6), y - t, 0.014, w * 0.46, h + t * 2, 0.026, o.shutters);
    if (o.flowers) { this.box(x, y - 0.17, 0.09, w + 0.06, 0.09, 0.1, look(S.wood, '#8a5f3f')); for (let i = 0; i < 5; i++) this.ball(x - w / 2 + (w * i) / 4, y - 0.06, 0.1, 0.058, i % 2 ? o.flowers : look(S.green, '#5d8a3f'), 6, 0.8); }
    return this;
  }
  private flatBars(x: number, y: number, w: number, h: number, l: Look): this { return this.quad([x - 0.012, y, 0.022], [x + 0.012, y, 0.022], [x + 0.012, y + h, 0.022], [x - 0.012, y + h, 0.022], l).quad([x - w / 2, y + h * 0.55, 0.022], [x + w / 2, y + h * 0.55, 0.022], [x + w / 2, y + h * 0.55 + 0.022, 0.022], [x - w / 2, y + h * 0.55 + 0.022, 0.022], l); }
  /** Posts and bars from one point to another along the top of something. */
  rail(a: V3, b: V3, high: number, gap: number, l: Look, thin = 0.018): this {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / gap)), at = (t: number, y: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i <= n; i++) this.bar(at(i / n, 0), at(i / n, high), thin, l, 4);
    return this.bar(at(0, high), at(1, high), thin * 1.4, l, 4).bar(at(0, high * 0.5), at(1, high * 0.5), thin * 0.8, l, 4);
  }
  /** A straight timber from one point to another. `side` is the way its thickness goes. */
  beam(a: V3, b: V3, wide: number, thick: number, l: Look, side: V3 = [0, 0, 1]): this {
    const A = new THREE.Vector3(...a), y = new THREE.Vector3(...b).sub(A), long = y.length(), z = new THREE.Vector3(...side), was = this.at.clone();
    y.normalize(); z.addScaledVector(y, -z.dot(y)).normalize();
    this.at.multiply(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z).setPosition(A));
    this.box(0, 0, 0, wide, long, thick, l, { bottom: true }); this.at.copy(was);
    return this;
  }
  /** A slope covered in single tiles, each lying a little differently. Corners as in `quad`. */
  tiles(a: V3, b: V3, c: V3, d: V3, l: Look, size = 0.17): this {
    if (!detail.fine) size *= 1.9;
    const [A, B, C, D] = [a, b, c, d].map((p) => new THREE.Vector3(...p)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], n = C.clone().sub(A).cross(D.clone().sub(B)).normalize(), up = D.clone().add(C).sub(A).sub(B).normalize(), rows = Math.max(1, Math.round(A.clone().add(B).distanceTo(C.clone().add(D)) / 2 / (size * 0.92)));
    const on = (u: number, t: number, lift: number, slip = 0): V3 => { const p = A.clone().lerp(B, u).lerp(D.clone().lerp(C, u), t).addScaledVector(n, lift).addScaledVector(up, slip); return [p.x, p.y, p.z]; };
    this.quad(a, b, c, d, { ...l, s: S.plaster }); // what shows between the tiles
    for (let r = 0; r < rows; r++) {
      const t0 = r / rows, t1 = Math.min(1, (r + 1.3) / rows), cols = Math.max(1, Math.round(A.clone().lerp(D, t0).distanceTo(B.clone().lerp(C, t0)) / size)), off = r % 2 ? 0.5 : 0;
      for (let i = -1; i < cols; i++) {
        const u0 = Math.max(0, (i + off + 0.03) / cols), u1 = Math.min(1, (i + off + 0.97) / cols);
        if (u1 - u0 < 0.2 / cols) continue;
        const lift = size * (0.2 + this.roll() * 0.14), tip = (this.roll() - 0.5) * size * 0.1, slip = (this.roll() - 0.6) * size * 0.2, p = on(u0, t0, lift + tip, slip), q = on(u1, t0, lift - tip, slip);
        this.quad(p, q, on(u1, t1, 0.006), on(u0, t1, 0.006), l, [1, 1]);
        if (detail.fine) this.quad(on(u0, t0, lift + tip - size * 0.26, slip), on(u1, t0, lift - tip - size * 0.26, slip), q, p, l, [1, 1]);
      }
    }
    return this;
  }
  /** A steep roof with its ridge along x, curving out at the eaves, over a wall with a pointed top. */
  roof(x: number, y: number, z: number, w: number, d: number, h: number, l: Look, o: { wall?: Look; trim: Look; over?: number; end?: number; size?: number }): this {
    const over = o.over ?? 0.2, a = w / 2 + (o.end ?? 0.13), b = d / 2, bend = h * 0.42, e = b + over, low = -over * (h / b) * 0.62, t = 0.06;
    for (const s of [1, -1]) {
      const p = (px: number, py: number, pz: number): V3 => [x + px * s, y + py, z + pz * s];
      this.tiles(p(-a, low, e), p(a, low, e), p(a, bend, b * 0.5), p(-a, bend, b * 0.5), l, o.size).tiles(p(-a, bend, b * 0.5), p(a, bend, b * 0.5), p(a, h, 0), p(-a, h, 0), l, o.size);
      this.quad(p(a, low - t, e), p(-a, low - t, e), p(-a, h - t, 0), p(a, h - t, 0), o.trim);
      for (const q of [1, -1]) this.beam(p(a * q, low - 0.03, e), p(a * q, bend - 0.03, b * 0.5), 0.09, 0.05, o.trim, [1, 0, 0]).beam(p(a * q, bend - 0.03, b * 0.5), p(a * q, h - 0.02, 0), 0.09, 0.05, o.trim, [1, 0, 0]);
      if (o.wall) { const f = (py: number, pz: number): V3 => [x + (w / 2) * s, y + py, z - pz * s]; this.quad(f(0, -b), f(0, b), f(bend - t, b * 0.5), f(bend - t, -b * 0.5), o.wall).three(f(bend - t, -b * 0.5), f(bend - t, b * 0.5), f(h - t, 0), o.wall); }
    }
    const n = detail.fine ? Math.max(2, Math.round((a * 2) / 0.24)) : 2;
    for (let i = 0; i < n; i++) { const u = -a - 0.02 + ((a * 2 + 0.04) * i) / n, v = u + ((a * 2 + 0.04) / n) * 1.12, up = h + 0.012 + this.roll() * 0.02; this.bar([x + u, y + up, z], [x + v, y + up - 0.008, z], 0.068, l, 6, 0.056); }
    return this;
  }
  /** A pointed round roof of single tiles, curving out at the bottom. */
  cone(x: number, y: number, z: number, r: number, h: number, l: Look, size = 0.17): this {
    if (!detail.fine) size *= 1.9;
    const wide = (t: number): number => r * ((1 - t) * 0.82 + 0.18 * (1 - t) ** 4), rows = Math.max(4, Math.round((Math.hypot(h, r) / size) * 1.02));
    this.lathe(x, z, Array.from({ length: 6 }, (_, i) => [Math.max(0.001, wide(i / 5) * 0.99), y + (h * i) / 5] as const), 14, { ...l, s: S.plaster });
    for (let i = 0; i < rows; i++) {
      const t0 = i / rows, t1 = Math.min(1, (i + 1.3) / rows), r0 = wide(t0), r1 = wide(t1), n = Math.max(6, Math.round((Math.PI * 2 * r0) / size)), off = i % 2 ? 0.5 : 0;
      for (let k = 0; k < n; k++) {
        const a = ((k + off + 0.03) / n) * Math.PI * 2, b = ((k + off + 0.97) / n) * Math.PI * 2, lift = size * (0.16 + this.roll() * 0.13), slip = (this.roll() - 0.5) * size * 0.16, at = (g: number, rad: number, py: number): V3 => [x + Math.sin(g) * rad, y + py, z + Math.cos(g) * rad];
        const p = at(a, r0 + lift, t0 * h + slip), q = at(b, r0 + lift, t0 * h + slip);
        this.quad(p, q, at(b, r1 + 0.004, t1 * h), at(a, r1 + 0.004, t1 * h), l, [1, 1]);
        if (detail.fine) this.quad(at(a, r0 + lift - size * 0.1, t0 * h + slip - size * 0.2), at(b, r0 + lift - size * 0.1, t0 * h + slip - size * 0.2), q, p, l, [1, 1]);
      }
    }
    return this.lathe(x, z, [[r * 1.02, y - 0.03], [0.02, y + 0.01]], 18, look(S.wood, '#5b4536'));
  }
  /** An arched opening on the wall facing +z, standing on y: a door, a gate or a tall window, in a ring of stones. */
  arch(x: number, y: number, w: number, h: number, fill: Look, ring?: Look, deep = 0.09): this {
    const r = w / 2, side = h - r, N = 6, at = (i: number, k = r): V3 => { const a = Math.PI * (i / N); return [x + Math.cos(a) * k, y + side + Math.sin(a) * k, 0.012]; }, face = fill.s === S.pane ? ([1, 1] as const) : undefined;
    this.quad([x - r, y, 0.012], [x + r, y, 0.012], [x + r, y + side, 0.012], [x - r, y + side, 0.012], fill, face);
    for (let i = 0; i < N; i++) this.three([x, y + side, 0.012], at(i), at(i + 1), fill);
    if (!ring) return this;
    if (!detail.fine) { const t = 0.09, z = deep * 0.6; for (let i = 0; i < N; i++) { const o = (j: number, k: number): V3 => { const a = Math.PI * (j / N); return [x + Math.cos(a) * k, y + side + Math.sin(a) * k, z]; }; this.quad(o(i, r), o(i, r + t), o(i + 1, r + t), o(i + 1, r), ring); } for (const s of [-1, 1]) this.box(x + s * (r + t / 2), y, z / 2, t, side, z, ring, { top: null }); return this; }
    const stones = Math.max(5, Math.round((Math.PI * r) / 0.13)) | 1, thick = 0.1;
    for (let i = 0; i < stones; i++) { const a = Math.PI * ((i + 0.5) / stones), k = r + thick / 2; this.place(x + Math.cos(a) * k, y + side + Math.sin(a) * k, deep / 2 - 0.02, 0, () => this.box(0, -thick / 2, 0, ((Math.PI * k) / stones) * 0.93, thick * (i === stones >> 1 ? 1.25 : 1), deep + this.roll() * 0.03, ring, { bottom: true }), 0, a - Math.PI / 2); }
    const n = Math.max(1, Math.round(side / 0.17));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) this.box(x + s * (r + thick / 2 + (i % 2 ? 0.012 : -0.004)), y + (side * i) / n, deep / 2 - 0.02, thick * (i % 2 ? 1.2 : 0.95), (side / n) * 0.94, deep + this.roll() * 0.03, ring);
    return this;
  }
  /** `lean` bends everything a little, the way old houses settle. */
  build(lean = 0): THREE.BufferGeometry {
    if (lean) for (let i = 0; i < this.pos.length; i += 3) {
      const x = this.pos[i]!, y = this.pos[i + 1]!, z = this.pos[i + 2]!, up = Math.min(1, Math.max(0, y + 0.1) / 0.8);
      this.pos[i]! += (Math.sin(y * 1.9 + z * 1.3) + Math.sin(z * 2.7 + 1)) * lean * up; this.pos[i + 1]! += Math.sin(x * 2.1 + z * 1.7 + y) * lean * up; this.pos[i + 2]! += (Math.sin(y * 1.6 + x * 1.5 + 2) + Math.sin(x * 2.9)) * lean * up;
    }
    const g = new THREE.BufferGeometry().setIndex(this.tri), put = (name: string, list: number[], n: number): void => { g.setAttribute(name, new THREE.Float32BufferAttribute(list, n)); };
    put('position', this.pos, 3); put('normal', this.nor, 3); put('uv', this.uv, 2); put('paint', this.paint, 4); put('surf', this.surf, 2);
    g.computeBoundingSphere();
    return g;
  }
}

const SURFACES = /* glsl */`
  uniform sampler2D noise; uniform float awake, glow, sunPower, time; uniform vec3 top, low, sunColor;
  varying vec4 vPaint; varying vec2 vSurf, vGrid; varying vec3 vAt, vNor, vOwn; varying float vHigh; flat varying float vSeed;
  vec3 tone, shine; float rough, metal, bumps;
  // How much of the pixel is inside a rectangle of one cell.
  float inside(vec2 f, vec2 a, vec2 b, vec2 w) { vec2 q = clamp((f - a) / w + .5, 0., 1.) * clamp((b - f) / w + .5, 0., 1.); return q.x * q.y; }
  void glassy(float h, vec2 g, float cover, float mirror) {
    vec3 V = normalize(cameraPosition - vAt), N = normalize(vNor), R = reflect(-V, N);
    float nv = max(dot(N, V), 0.), F = mirror + (1. - mirror) * pow(1. - nv, 5.), curtain = step(.52, fract(h * 13.7)) * step(.24 + fract(h * 5.1) * .2, abs(g.x - .5));
    vec3 room = mix(vec3(.03, .042, .05), vec3(.085, .105, .115), fract(h * 3.7)) + curtain * vec3(.22, .2, .17);
    tone = mix(tone, room, cover); rough = mix(rough, .12, cover);
    vec3 sky = mix(low, top, smoothstep(-.1, .75, R.y)) * mix(.45, 1., smoothstep(-.35, .12, R.y));
    float on = step(fract(h * 7.31), awake);
    vec3 warm = mix(vec3(1., .47, .15), vec3(1., .66, .34), fract(h * 17.));
    shine = mix(shine, sky * F * .85 + warm * on * max(glow, .25) * (.55 + .75 * g.y) * (.85 + .85 * fract(h * 41.)) * (1. - curtain * .35), cover);
  }
  // Uneven rounded stones in wandering rows: colour, and how far each stands out.
  vec4 rubble(vec2 u) {
    vec4 q = texture2D(noise, u * .23); float row = u.y / .165 + (q.r - .5) * 1.5, r = floor(row), x = u.x / .27 + hash2(vec2(r, 1.)) * 9.; x += .34 * sin(x * 1.9 + r * 2.3);
    float c = floor(x), h = hash2(vec2(c, r) + 3.), k = fract(h * 17.); vec2 f = vec2(fract(x), fract(row)), e = (abs(f - .5) - .5) * vec2(.27, .165) + .058; float d = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .044;
    float w = fwidth(row) * .165, on = 1. - smoothstep(-.006 - w, .006 + w, d), far = smoothstep(20., 70., length(vViewPosition));
    vec3 own = mix(vec3(1.1, 1.0, .84), vec3(.84, .93, 1.02), k) * (.72 + .46 * h);
    return vec4(mix(mix(vec3(.66, .6, .5), own, on), vec3(.93, .91, .87), far * .7), on * (1. - smoothstep(-.05, .0, d) * .75));
  }
  void surface() {
    vec2 u = vGrid, w = max(fwidth(u) * 1.2, vec2(.001)); int s = int(vSurf.x + .5); float p = vSurf.y;
    vec4 n = texture2D(noise, u * .19 + vSeed), m = texture2D(noise, vec2(vAt.x + vAt.z, vAt.y) * .06 + vSeed); float close = 1. - smoothstep(18., 60., length(vViewPosition));
    tone = mix(vPaint.rgb, vPaint.rgb * vOwn, vPaint.a); rough = .88; metal = 0.; bumps = 0.; shine = vec3(0.);
    // Rain and dust.
    float dirt = .9 + .2 * m.r;
    if (s == ${S.plaster}) { tone *= dirt * (.95 + .1 * n.g); bumps = n.g * .006; }
    else if (s == ${S.daub}) {
      // Old plaster: every house has its own shade, and stones show where it has come away.
      vec4 r = rubble(u); float bare = smoothstep(.02, .1, m.r * .62 + n.r * .38 - .56 + p - vHigh * .02);
      tone *= mix(vec3(1.05, .985, .88), vec3(.985, 1., .985), vSeed) * (.86 + .24 * m.r) * (.93 + .14 * n.g);
      tone *= 1. - .22 * smoothstep(.0, .5, bare) * (1. - bare); // a dark rim around the hole
      tone = mix(tone, vec3(.56, .5, .4) * r.rgb, bare); bumps = mix(n.g * .012 + n.r * .01, r.a * .026 - .014, bare) * close;
    } else if (s == ${S.slate}) {
      float id = floor((u.x + .5) / 41.), h = hash2(vec2(id, 5.)), g = fract(id * .618);
      tone *= (.72 + .5 * h) * mix(vec3(1.06, .98, .92), vec3(.92, 1., 1.06), g) * (.84 + .3 * n.g);
      tone = mix(tone, vec3(.2, .26, .07), smoothstep(.56, .74, m.r + (h - .5) * .16) * .55); // moss
      tone *= mix(1., .62 + .38 * smoothstep(1., .55, u.y), close); rough = .84; bumps = n.g * .01 * close;
    } else if (s == ${S.straw}) { vec4 g = texture2D(noise, vec2(u.x * 1.9, u.y * .22) + vSeed); tone *= (.55 + .8 * g.r) * (.8 + .35 * n.g); bumps = g.r * .03 * close; rough = .95; }
    else if (s == ${S.wood}) {
      float row = u.y / .15, id = floor(row), f = fract(row), h = hash2(vec2(id, 3.)); vec4 g = texture2D(noise, vec2(u.x * .12 + h, u.y * 1.9));
      tone *= (.74 + .36 * h) * (.72 + .5 * g.r) * mix(1., .45 + .55 * smoothstep(0., .09, f) * smoothstep(1., .91, f), close); bumps = g.r * .012 * close; rough = .82;
    } else if (s == ${S.pane}) { float h = hash2(floor(u) + vSeed * 91. + floor(vAt.yy * 3.)); tone = vec3(.05); glassy(h, fract(u), 1., .16 + p); }
    else if (s == ${S.metal}) { rough = .42; metal = .55; tone *= .85 + .3 * n.r; }
    else if (s == ${S.lamp}) { shine = tone * max(glow, .04) * (2.2 + p); rough = .4; }
    else if (s == ${S.sign}) { float row = inside(fract(vec2(u.x * 5.3, u.y * 3.1 / max(p, .1))), vec2(.2, .3), vec2(.85, .72), fwidth(u) * 5.); tone = mix(tone, vec3(.95, .93, .88), row * .75); shine = tone * glow * 1.1; rough = .5; }
    else if (s == ${S.stone}) { vec4 r = rubble(u); tone *= r.rgb * dirt * (.9 + .2 * n.g); bumps = (r.a * .03 + n.g * .008) * close; }
    else if (s == ${S.brick}) {
      vec2 t = u / vec2(.17, .065); t.x += .5 * mod(floor(t.y), 2.); vec2 id = floor(t), f = fract(t); float h = hash2(id + 3.), joint = 1. - inside(f, vec2(.03, .06), vec2(.97, .94), fwidth(t) + .03);
      tone *= mix(1., .82 + .34 * h, .3 + .7 * close) * (.86 + .28 * n.g) * dirt; tone = mix(tone, tone * .62 + .05, joint * close); bumps = (1. - joint) * .012 * close + n.g * .008;
    } else if (s == ${S.awning}) { float t = inside(fract(vec2(u.x / .3, .5)), vec2(.0, -1.), vec2(.5, 2.), vec2(w.x / .3, 1.)); tone = mix(tone, vec3(.93, .9, .84), t); rough = .95; }
    else if (s == ${S.cloth}) { tone *= .92 + .14 * n.g; rough = .95; shine = tone * sunColor * min(sunPower, 2.) * .06; }
    else if (s == ${S.green}) { vec4 g = texture2D(noise, vAt.xz * .7 + vAt.y * .5); tone *= .5 + .9 * g.g; bumps = g.g * .04 * close; }
    else if (s == ${S.paving}) {
      vec2 t = u / vec2(.42, .42), id = floor(t), f = fract(t); float h = hash2(id), joint = 1. - inside(f, vec2(.03), vec2(.97), fwidth(t) + .02);
      tone *= mix(1., .88 + .22 * h, close) * (.86 + .28 * m.r) * (.92 + .16 * n.g); tone *= 1. - .35 * joint * close;
    }
    else if (s == ${S.water}) {
      vec2 t = texture2D(noise, vAt.xz * .16 + vec2(time * .012, time * .008)).ba + texture2D(noise, vAt.xz * .31 - time * .011).ba - 1.; vec3 N = normalize(vec3(-t.x * .22, 1., -t.y * .22)), V = normalize(cameraPosition - vAt), R = reflect(-V, N);
      rough = .1; shine = mix(low, top, smoothstep(0., .8, R.y)) * (.04 + .7 * pow(1. - max(dot(N, V), 0.), 4.)); tone *= .85 + .3 * n.r;
    }
    // Darker near the ground and lit by street lamps after dark.
    if (s != ${S.paving} && s != ${S.water}) tone *= mix(.62, 1., smoothstep(-.05, .55, vHigh));
    shine += tone * vec3(1., .62, .3) * glow * .42 * exp(-max(vHigh, 0.) * 1.15);
  }`;

let made: THREE.MeshStandardMaterial | undefined;
/** The one material of everything people built. */
export function kitMaterial(): THREE.MeshStandardMaterial {
  if (made) return made;
  made = new THREE.MeshStandardMaterial();
  patch(made, { time: shared.time, noise: shared.noise, awake: shared.awake, glow: shared.glow, sunPower: shared.sunPower, top: shared.top, low: shared.low, sunColor: shared.sunColor }, {
    common: 'attribute vec4 paint; attribute vec2 surf; varying vec4 vPaint; varying vec2 vSurf, vGrid; varying vec3 vAt, vNor, vOwn; varying float vHigh; flat varying float vSeed;',
    project_vertex: `
      vec4 at = vec4(transformed, 1.); vec3 turned = objectNormal; vHigh = position.y; vPaint = paint; vSurf = surf; vGrid = uv; vOwn = vec3(1.); vSeed = 0.;
      #ifdef USE_INSTANCING
        at = instanceMatrix * at; turned = mat3(instanceMatrix) * turned; vSeed = fract(dot(instanceMatrix[3].xyz, vec3(.317, .533, .719)));
      #endif
      #ifdef USE_INSTANCING_COLOR
        vOwn = instanceColor.rgb;
      #endif
      #ifdef USE_BATCHING
        at = batchingMatrix * at; turned = mat3(batchingMatrix) * turned; vSeed = fract(dot(batchingMatrix[3].xyz, vec3(.317, .533, .719)));
      #endif
      #ifdef USE_BATCHING_COLOR
        vOwn = getBatchingColor(getIndirectIndex(gl_DrawID)).rgb;
      #endif
      vAt = (modelMatrix * at).xyz; vNor = mat3(modelMatrix) * turned;`,
  }, {
    common: `${BUMP_GLSL}\n${SURFACES}`,
    color_fragment: 'surface(); diffuseColor.rgb = tone;',
    roughnessmap_fragment: 'roughnessFactor = rough;',
    metalnessmap_fragment: 'metalnessFactor = metal;',
    normal_fragment_maps: 'if (bumps > 0.) normal = bump(normal, -vViewPosition, bumps);',
    emissivemap_fragment: 'totalEmissiveRadiance += shine;',
  });
  return made;
}
export function kitMesh(g: THREE.BufferGeometry): THREE.Mesh { const m = new THREE.Mesh(g, kitMaterial()); m.castShadow = m.receiveShadow = true; return m; }
