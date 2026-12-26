import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CAT, MUSIC_CORNER } from './layout';

export function buildMusicCorner(ground: (x: number, z: number) => number) {
  const group = new THREE.Group(), radio = new THREE.Group(), hit = new THREE.Vector3();
  group.rotation.y = CAT.turn;
  radio.position.set(0.13, 0.54, 0.12);
  group.add(radio);

  const wood = new THREE.MeshStandardMaterial({ color: '#b58362', roughness: 0.8 });
  const cream = new THREE.MeshStandardMaterial({ color: '#fff3d8', roughness: 0.65 });
  const blue = new THREE.MeshStandardMaterial({ color: '#aad7e8', roughness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: '#385968', roughness: 0.65 });
  const mint = new THREE.MeshStandardMaterial({ color: '#b5dbbd', roughness: 0.67 });
  const signal = new THREE.MeshStandardMaterial({ color: '#f9bd79', emissive: '#ffb663', emissiveIntensity: 0.1 });
  const pink = new THREE.MeshStandardMaterial({ color: '#e0ada8', roughness: 0.68 });
  function box(into: THREE.Group, size: [number, number, number], at: [number, number, number], material: THREE.Material, round = 0.025): THREE.Mesh {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 2, round), material);
    mesh.position.set(...at); mesh.castShadow = mesh.receiveShadow = true; into.add(mesh);
    return mesh;
  }
  function disc(into: THREE.Group, radius: number, depth: number, at: [number, number, number], material: THREE.Material, front = false): void {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 20), material);
    if (front) mesh.rotation.x = Math.PI / 2;
    mesh.position.set(...at); mesh.castShadow = true; into.add(mesh);
  }

  box(group, [0.97, 0.09, 0.62], [0, 0.45, 0], wood);
  box(group, [0.86, 0.06, 0.47], [0, 0.15, 0], wood);
  for (const x of [-0.39, 0.39]) for (const z of [-0.23, 0.23]) box(group, [0.075, 0.45, 0.075], [x, 0.23, z], wood);
  box(group, [0.31, 0.055, 0.22], [-0.29, 0.53, 0.14], mint).rotation.y = 0.18;
  box(group, [0.26, 0.045, 0.19], [-0.31, 0.58, 0.14], pink).rotation.y = -0.15;
  box(group, [0.27, 0.05, 0.21], [-0.26, 0.55, -0.12], cream);
  disc(group, 0.087, 0.009, [-0.29, 0.58, -0.12], dark);
  disc(group, 0.024, 0.01, [-0.29, 0.587, -0.12], pink);
  box(group, [0.035, 0.025, 0.12], [-0.17, 0.584, -0.12], blue).rotation.y = 0.43;
  box(group, [0.16, 0.2, 0.14], [0.32, 0.60, -0.2], mint);
  for (const y of [0.56, 0.624]) disc(group, 0.028, 0.013, [0.32, y, -0.125], dark, true);
  box(group, [0.15, 0.043, 0.105], [0.19, 0.201, 0.12], pink);
  box(group, [0.092, 0.011, 0.035], [0.19, 0.224, 0.12], cream);
  for (const x of [0.167, 0.213]) disc(group, 0.012, 0.012, [x, 0.23, 0.12], dark);

  box(radio, [0.51, 0.31, 0.28], [0, 0.117, 0], blue, 0.05);
  box(radio, [0.43, 0.22, 0.035], [0, 0.12, 0.14], cream);
  box(radio, [0.24, 0.065, 0.026], [-0.035, 0.165, 0.163], dark);
  box(radio, [0.035, 0.039, 0.018], [0.012, 0.165, 0.182], signal, 0.006);
  for (const x of [-0.112, -0.055]) disc(radio, 0.019, 0.012, [x, 0.077, 0.168], dark, true);
  disc(radio, 0.051, 0.022, [0.125, 0.095, 0.169], mint, true);
  box(radio, [0.026, 0.32, 0.026], [0.16, 0.29, -0.1], dark, 0.01).rotation.z = -0.44;

  const sphere = new THREE.Sphere(hit, 0.28);
  return {
    group,
    settle() { group.position.set(MUSIC_CORNER.x, ground(MUSIC_CORNER.x, MUSIC_CORNER.z), MUSIC_CORNER.z); },
    hit(ray: THREE.Ray) { radio.getWorldPosition(hit); hit.y += 0.12; return ray.intersectsSphere(sphere); },
    light(on: boolean) { signal.emissiveIntensity = on ? 1.05 : 0.1; },
  };
}
