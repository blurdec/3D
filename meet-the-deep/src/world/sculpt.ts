import * as THREE from 'three';

export type Sdf = (x: number, y: number, z: number) => number;

export const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const smax = (a: number, b: number, k: number): number => -smin(-a, -b, k);

export const ellipsoid = (x: number, y: number, z: number, rx: number, ry: number, rz: number): number => {
  const k0 = Math.hypot(x / rx, y / ry, z / rz);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  return (k0 * (k0 - 1)) / Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
};

/** Capsule whose radius goes from r1 at a to r2 at b. */
export const cone = (x: number, y: number, z: number, a: readonly number[], b: readonly number[], r1: number, r2: number): number => {
  const bx = b[0]! - a[0]!, by = b[1]! - a[1]!, bz = b[2]! - a[2]!;
  const px = x - a[0]!, py = y - a[1]!, pz = z - a[2]!;
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t);
};

export const roundBox = (x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number): number => {
  const qx = Math.abs(x) - hx + r, qy = Math.abs(y) - hy + r, qz = Math.abs(z) - hz + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};

/** Turn a distance function into a smooth mesh (surface nets). */
export function sculpt(f: Sdf, min: [number, number, number], max: [number, number, number], step: number): THREE.BufferGeometry {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i]! - min[i]!) / step) + 1) as [number, number, number];
  const [nx, ny, nz] = n;
  const field = new Float32Array(nx * ny * nz).fill(1e3);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // Test coarse blocks first and skip the ones far from the surface.
  const B = 4, reach = step * B * 1.9;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = f(min[0] + (i + 2) * step, min[1] + (j + 2) * step, min[2] + (k + 2) * step);
    const near = Math.abs(d) < reach;
    for (let c = k; c < Math.min(k + B, nz); c++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++)
      field[at(a, b, c)] = near ? f(min[0] + a * step, min[1] + b * step, min[2] + c * step) : d;
  }
  const id = new Int32Array(field.length).fill(-1);
  const pos: number[] = [];
  const corner = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) {
      const v = field[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!;
      corner[c] = v; if (v < 0) mask |= 1 << c;
    }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (let a = 0; a < 8; a++) for (let bit = 1; bit < 8; bit <<= 1) {
      const b = a | bit;
      if (b === a || ((mask >> a) & 1) === ((mask >> b) & 1)) continue;
      const t = corner[a]! / (corner[a]! - corner[b]!);
      x += (a & 1) + (bit === 1 ? t : 0); y += ((a >> 1) & 1) + (bit === 2 ? t : 0); z += (a >> 2) + (bit === 4 ? t : 0); m++;
    }
    id[at(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + x / m) * step, min[1] + (j + y / m) * step, min[2] + (k + z / m) * step);
  }
  const idx: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = field[at(i, j, k)]! < 0;
    if (s !== field[at(i + 1, j, k)]! < 0) quad(id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, !s);
    if (s !== field[at(i, j + 1, k)]! < 0) quad(id[at(i - 1, j, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, s);
    if (s !== field[at(i, j, k + 1)]! < 0) quad(id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, !s);
  }
  const nor = new Float32Array(pos.length), e = step * 0.5;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i]!, y = pos[i + 1]!, z = pos[i + 2]!;
    const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(a, b, c) || 1;
    nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
