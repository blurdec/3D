import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './layout';

/** One material for everything solid. Colour comes from the shapes themselves. */
export const clay = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

const c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
/** Colour each face, with a little difference between faces so flat shapes still look hand made. */
export function paint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, vary = 0.02, seed = 1): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position!.count, out = new Float32Array(n * 3), roll = dice(seed);
  g.deleteAttribute('uv');
  for (let i = 0; i < n; i += 3) {
    c.set(color).getHSL(hsl);
    c.setHSL(hsl.h, hsl.s, hsl.l + (roll() - 0.5) * 2 * vary);
    for (let k = 0; k < 3; k++) c.toArray(out, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}

export const at = (g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry =>
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));

/** Push corners about, the same way for corners that share a place, so nothing splits open. */
export function rough(geo: THREE.BufferGeometry, amount: number, seed = 1): THREE.BufferGeometry {
  const p = geo.attributes.position as THREE.BufferAttribute, moved = new Map<string, [number, number, number]>(), roll = dice(seed);
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let m = moved.get(key);
    if (!m) moved.set(key, (m = [roll(), roll(), roll()].map((v) => (v - 0.5) * 2 * amount) as [number, number, number]));
    p.setXYZ(i, p.getX(i) + m[0], p.getY(i) + m[1], p.getZ(i) + m[2]);
  }
  return geo;
}

export function join(...parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts);
  if (!g) throw new Error('These shapes have different attributes');
  g.computeVertexNormals();
  return g;
}

/**
 * Triangles for a disc made of rings with different numbers of points, so they stay about the same
 * size from the middle to the edge. Point 0 is the middle, then each ring in turn.
 */
export function discTriangles(counts: readonly number[]): { tri: number[]; band: number[] } {
  const tri: number[] = [], band: number[] = [];
  let from = 1;
  counts.forEach((n, r) => {
    if (r === 0) for (let j = 0; j < n; j++) { tri.push(0, from + ((j + 1) % n), from + j); band.push(0); }
    else {
      const m = counts[r - 1]!, inner = from - m;
      for (let i = 0, j = 0; i < m || j < n;) {
        const a = inner + (i % m), b = from + (j % n);
        if (j >= n || (i < m && (i + 1) / m < (j + 1) / n)) { tri.push(a, inner + ((i + 1) % m), b); i++; }
        else { tri.push(a, from + ((j + 1) % n), b); j++; }
        band.push(r);
      }
    }
    from += n;
  });
  return { tri, band };
}
