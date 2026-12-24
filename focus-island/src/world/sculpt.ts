/*
 * Animals: a body is a formula that says how far any point is from its surface. Here that is turned
 * into a mesh, with the colour and the lie of the fur at every corner. fur.ts draws it.
 */
export type V3 = readonly [number, number, number];
export type Far = (x: number, y: number, z: number) => number;
const { hypot, max, min, abs, sin, ceil } = Math;

export const clamp = (t: number): number => max(0, min(1, t));
export const step = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function egg(x: number, y: number, z: number, [cx, cy, cz]: V3, [rx, ry, rz]: V3): number {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = hypot(a, b, c);
  return (k * (k - 1)) / max(hypot(a / rx, b / ry, c / rz), 1e-6);
}
export function limb(x: number, y: number, z: number, a: V3, b: V3, ra: number, rb: number): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz));
  return hypot(px - dx * t, py - dy * t, pz - dz * t) - ra - (rb - ra) * t;
}
/** Two shapes as one, with a soft fold of about `k` between them. */
export const join = (a: number, b: number, k: number): number => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return b + (a - b) * h - k * h * (1 - h); };
export const cut = (a: number, b: number, k: number): number => -join(-a, b, k);
/** Smooth and random, about -1 to 1. */
export function waves(scale: number, seed: number): Far {
  let s = seed * 9301 + 49297; const roll = (): number => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const w = Array.from({ length: 6 }, () => [(roll() - 0.5) * 3 * scale, (roll() - 0.5) * 3 * scale, (roll() - 0.5) * 3 * scale, roll() * 6.28] as const);
  return (x, y, z) => { let v = 0; for (const [a, b, c, d] of w) v += sin(x * a + y * b + z * c + d); return v / 2.8; };
}

function mesh(far: Far, low: V3, high: V3, cell: number): { pos: number[]; nor: number[]; tri: number[] } {
  const B = 5, [nx, ny, nz] = [0, 1, 2].map((i) => ceil((high[i]! - low[i]!) / cell / B) * B + 1) as [number, number, number], grid = new Float32Array(nx * ny * nz).fill(NaN), made = new Int32Array(nx * ny * nz).fill(-1);
  const at = (i: number, j: number, k: number): number => i + nx * (j + ny * k), val = (i: number, j: number, k: number): number => { const n = at(i, j, k), v = grid[n]!; return v === v ? v : (grid[n] = far(low[0] + i * cell, low[1] + j * cell, low[2] + k * cell)); };
  const pos: number[] = [], nor: number[] = [], tri: number[] = [], cells: [number, number, number][] = [], reach = cell * B * 1.5, e = cell * 0.3;
  for (let K = 0; K < nz - 1; K += B) for (let J = 0; J < ny - 1; J += B) for (let I = 0; I < nx - 1; I += B) {
    if (abs(far(low[0] + (I + B / 2) * cell, low[1] + (J + B / 2) * cell, low[2] + (K + B / 2) * cell)) > reach) continue;
    for (let k = K; k < K + B; k++) for (let j = J; j < J + B; j++) for (let i = I; i < I + B; i++) {
      let x = 0, y = 0, z = 0, n = 0;
      const edge = (a: number, b: number, ax: number, ay: number, az: number, dx: number, dy: number, dz: number): void => { if (a < 0 !== b < 0) { const t = a / (a - b); x += ax + dx * t; y += ay + dy * t; z += az + dz * t; n++; } };
      for (let p = 0; p < 2; p++) for (let q = 0; q < 2; q++) { edge(val(i, j + p, k + q), val(i + 1, j + p, k + q), 0, p, q, 1, 0, 0); edge(val(i + p, j, k + q), val(i + p, j + 1, k + q), p, 0, q, 0, 1, 0); edge(val(i + p, j + q, k), val(i + p, j + q, k + 1), p, q, 0, 0, 0, 1); }
      if (!n) continue;
      let X = low[0] + (i + x / n) * cell, Y = low[1] + (j + y / n) * cell, Z = low[2] + (k + z / n) * cell, gx = 0, gy = 0, gz = 0;
      for (let r = 0; r < 2; r++) {
        gx = far(X + e, Y, Z) - far(X - e, Y, Z); gy = far(X, Y + e, Z) - far(X, Y - e, Z); gz = far(X, Y, Z + e) - far(X, Y, Z - e); const l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
        if (!r) { const d = max(-cell, min(cell, far(X, Y, Z))); X -= gx * d; Y -= gy * d; Z -= gz * d; }
      }
      made[at(i, j, k)] = pos.length / 3; cells.push([i, j, k]); pos.push(X, Y, Z); nor.push(gx, gy, gz);
    }
  }
  const quad = (inside: boolean, ...n: number[]): void => { const [a, b, c, d] = n.map((m) => made[m]!) as [number, number, number, number]; if (min(a, b, c, d) < 0) return; if (inside) tri.push(a, b, c, a, c, d); else tri.push(a, c, b, a, d, c); };
  for (const [i, j, k] of cells) {
    const v = val(i, j, k) < 0;
    if (j && k && val(i + 1, j, k) < 0 !== v) quad(v, at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k));
    if (i && k && val(i, j + 1, k) < 0 !== v) quad(v, at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1));
    if (i && j && val(i, j, k + 1) < 0 !== v) quad(v, at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k));
  }
  return { pos, nor, tri };
}

/** What grows at one place: its colour, how long the fur is there, and which way it lies. */
export interface Coat { tone: V3; bare?: V3; long: number; comb: V3 }
export type Paint = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => Coat;
const linear = (c: number): number => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const tone = (hex: string): V3 => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255)) as unknown as V3;
export const blend = (a: V3, b: V3, t: number): V3 => (t <= 0 ? a : t >= 1 ? b : [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);

export interface Shape { far: Far; coat: Paint; low: V3; high: V3; /** The smallest detail in the skin, and in the fur over it. */ fine: number; coarse: number }
export interface Cast { index: Uint32Array; position: Float32Array; normal: Float32Array; color: Float32Array; hair: Float32Array; comb: Float32Array }
export function cast(s: Shape, furry: boolean): Cast {
  const { pos, nor, tri } = mesh(s.far, s.low, s.high, furry ? s.coarse : s.fine), n = pos.length / 3, color = new Float32Array(n * 3), hair = new Float32Array(furry ? n : 0), comb = new Float32Array(furry ? n * 3 : 0);
  for (let i = 0; i < n; i++) {
    const a = i * 3, nx = nor[a]!, ny = nor[a + 1]!, nz = nor[a + 2]!, c = s.coat(pos[a]!, pos[a + 1]!, pos[a + 2]!, nx, ny, nz);
    color.set(furry ? c.tone : c.bare ?? c.tone, a);
    if (!furry) continue;
    const d = c.comb[0] * nx + c.comb[1] * ny + c.comb[2] * nz, x = c.comb[0] - d * nx, y = c.comb[1] - d * ny, z = c.comb[2] - d * nz, l = hypot(x, y, z) || 1;
    hair[i] = c.long; comb.set([x / l, y / l, z / l], a);
  }
  return { index: new Uint32Array(tri), position: new Float32Array(pos), normal: new Float32Array(nor), color, hair, comb };
}
