import * as THREE from 'three';
import { at, clay, join, paint, rough } from './sculpt';

const { smoothstep, lerp } = THREE.MathUtils;

/** The young tree in the middle of the island. It grows from sprout to tree during a focus round. */
export function buildSapling(): { group: THREE.Group; grow(p: number): void; sway(time: number): void } {
  const group = new THREE.Group(), plant = new THREE.Group();
  const add = (g: THREE.BufferGeometry, to: THREE.Group = plant): THREE.Mesh => { const m = new THREE.Mesh(g, clay); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  add(at(paint(new THREE.CylinderGeometry(0.5, 0.74, 0.2, 9), '#cba483', 0.025), 0, 0.02, 0), group);
  const stem = add(at(paint(new THREE.CylinderGeometry(0.075, 0.12, 1, 6), '#a98264', 0.03), 0, 0.5, 0));
  const leaf = (side: number): THREE.BufferGeometry =>
    at(paint(new THREE.OctahedronGeometry(0.3, 0), side > 0 ? '#8fd08a' : '#a5dc93', 0.03).scale(1, 0.2, 0.55), side * 0.26, 0.09, 0, 0, side * 0.35, side * 0.5);
  const leaves = add(join(leaf(1), leaf(-1)));
  const crown = [[0, 0.1, 0, 0.72], [0.42, -0.22, 0.2, 0.5], [-0.4, -0.16, -0.12, 0.54], [0.02, -0.2, -0.44, 0.44]].map(([x, y, z, r], i) => {
    const blob = add(paint(rough(new THREE.IcosahedronGeometry(r, 1), r! * 0.09, i + 5), ['#a6dd98', '#97d592', '#9bd894', '#8fcf90'][i]!, 0.025, i + 1));
    blob.userData.at = new THREE.Vector3(x, y, z);
    return blob;
  });
  group.add(plant);
  return {
    group,
    grow(p) {
      const tall = lerp(0.34, 1.75, smoothstep(p, 0, 0.95)), wide = lerp(0.62, 1.35, p);
      stem.scale.set(wide, tall, wide);
      leaves.position.y = tall;
      leaves.scale.setScalar(Math.max(0.001, lerp(1, 1.5, p) * (1 - smoothstep(p, 0.45, 0.75))));
      crown.forEach((b, i) => {
        const s = smoothstep(p, 0.16 + i * 0.13, 0.6 + i * 0.13), spot = b.userData.at as THREE.Vector3;
        b.visible = s > 0.001;
        b.scale.setScalar(Math.max(0.001, s));
        b.position.set(spot.x * s, tall + 0.28 * s + spot.y * s, spot.z * s);
      });
    },
    sway(time) { plant.rotation.set(Math.sin(time * 0.9) * 0.018, 0, Math.sin(time * 1.15 + 1) * 0.026); },
  };
}
