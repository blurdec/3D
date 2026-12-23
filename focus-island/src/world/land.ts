import * as THREE from 'three';
import { dice, outline, PROFILE, type Land } from './layout';
import { clay, discTriangles } from './sculpt';

/** Face colour for each step of the profile, from the middle outwards. */
const BANDS = ['#c3e8ac', '#c0e6aa', '#bbe3a7', '#b5dfa3', '#afdb9f', '#a5d397', '#dfb891', '#f9e8c4', '#f6e1b8', '#e6d3ab', '#c9cfae'];

export function buildLand(l: Land): THREE.Mesh {
  const roll = dice(Math.round(l.seed * 1000)), rings = PROFILE.slice(1), cell = 1.35;
  const counts = rings.map(([k]) => Math.max(6, Math.round((2 * Math.PI * k * l.r) / cell / (k > 1.3 ? 1.5 : 1))));
  const points: THREE.Vector3[] = [new THREE.Vector3(0, l.top + PROFILE[0]![1], 0)];
  rings.forEach(([k, y], r) => {
    const n = counts[r]!, loose = k < 0.9 ? 0.32 : k > 1.1 ? 0.2 : 0.06;
    for (let i = 0; i < n; i++) {
      const a = ((i + (r % 2) * 0.5 + (roll() - 0.5) * loose) / n) * Math.PI * 2, d = outline(l, a) * k + (roll() - 0.5) * loose * 1.6;
      points.push(new THREE.Vector3(Math.cos(a) * d, l.top + y + (roll() - 0.5) * (k < 0.9 ? 0.05 : 0.03), Math.sin(a) * d));
    }
  });
  const { tri, band } = discTriangles(counts), pos = new Float32Array(tri.length * 3), col = new Float32Array(tri.length * 3), c = new THREE.Color();
  for (let f = 0; f < band.length; f++) {
    c.set(BANDS[band[f]!]!).offsetHSL(0, 0, (roll() - 0.5) * 0.028);
    for (let k = 0; k < 3; k++) { const i = f * 3 + k; points[tri[i]!]!.toArray(pos, i * 3); c.toArray(col, i * 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, clay);
  mesh.position.set(l.x, 0, l.z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
