import * as THREE from 'three';
import { KINDS, MOST, type Item, type Kind, type Shape } from '../island';
import { at, join, paint, rough } from './sculpt';

/*
 * Trees, flowers and rocks. Every shape is drawn in one go however many there are, with colour and
 * size set for each one. `tint` marks the parts that take that colour; `bend` how much the wind moves them.
 */

const time = { value: 0 };
const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
material.onBeforeCompile = (s) => {
  s.uniforms.time = time;
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float time; attribute float tint; attribute float bend;')
    .replace('#include <color_vertex>', `
      vColor = vec4(color, 1.);
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb *= mix(vec3(1.), instanceColor.rgb, tint);
      #endif`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 spot = instanceMatrix[3].xz;
        transformed.x += (sin(time * 1.2 + spot.x * .55 + spot.y * .4) * .6 + sin(time * 2.3 + spot.x * 1.3) * .25) * bend * .055;
        transformed.z += sin(time * .95 + spot.y * .7) * bend * .035;
      #endif`);
};

type Geo = THREE.BufferGeometry;
/** Finish a part: how much of the tint it takes, and how far wind bends its top. */
function part(g: Geo, tint: number, wind = 0): Geo {
  const p = g.attributes.position!, n = p.count, bend = new Float32Array(n);
  for (let i = 0; i < n; i++) bend[i] = wind * Math.max(0, p.getY(i)) ** 1.5;
  g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(n).fill(tint), 1));
  g.setAttribute('bend', new THREE.BufferAttribute(bend, 1));
  return g;
}
const WOOD = '#ab8567', STEM = '#8ccb86';
const tube = (top: number, base: number, h: number, sides: number): Geo => new THREE.CylinderGeometry(top, base, h, sides);
const ball = (r: number, detail: number, seed: number, amount = 0.1): Geo => rough(new THREE.IcosahedronGeometry(r, detail), r * amount, seed);

const SHAPES: Record<Shape, () => Geo> = {
  round: () => join(
    part(at(paint(tube(0.08, 0.13, 0.95, 6), WOOD, 0.03), 0, 0.42, 0), 0, 0.3),
    ...([[0, 1.36, 0, 0.56, 1], [0.27, 1.06, 0.18, 0.36, 0.95], [-0.29, 1.1, -0.08, 0.38, 0.97], [0.04, 1.02, -0.3, 0.33, 0.93]] as const)
      .map(([x, y, z, r, l], i) => part(at(paint(ball(r, 1, i + 3), new THREE.Color(l, l, l), 0.03, i + 1), x, y, z), 1, 1))),
  pine: () => join(
    part(at(paint(tube(0.08, 0.12, 0.5, 6), WOOD, 0.03), 0, 0.2, 0), 0, 0.3),
    ...([[0.62, 0.78, 0.74, 0.9], [0.49, 0.7, 1.18, 0.95], [0.34, 0.64, 1.6, 1]] as const)
      .map(([r, h, y, l], i) => part(at(paint(rough(new THREE.ConeGeometry(r, h, 8), 0.025, i + 2), new THREE.Color(l, l, l), 0.03, i + 1), 0, y, 0, 0, i * 0.4, 0), 1, 0.8))),
  palm: () => {
    const trunk = Array.from({ length: 5 }, (_, i) => part(at(paint(tube(0.08 - i * 0.006, 0.108 - i * 0.006, 0.4, 7), i % 2 ? '#c4a07e' : '#b8936f', 0.02), 0.012 * i * i, 0.16 + i * 0.37, 0, 0, 0, -0.065 * i), 0, 0.55));
    const leaves = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2, l = 0.92 + (i % 3) * 0.04;
      const leaf = paint(new THREE.OctahedronGeometry(0.5, 1).scale(0.92, 0.1, 0.27), new THREE.Color(l, l, l), 0.035, i + 1), p = leaf.attributes.position!;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k) + 0.44; p.setY(k, p.getY(k) + 0.12 * x - 0.62 * x * x); p.setX(k, x); }
      return part(at(leaf, 0.2, 1.86, 0, 0, a, 0), 1, 0.75);
    });
    return join(...trunk, ...leaves, ...[0, 2.1, 4.2].map((a) => part(at(paint(new THREE.IcosahedronGeometry(0.085, 0), '#a87b5b', 0.03), 0.2 + Math.cos(a) * 0.12, 1.74, Math.sin(a) * 0.12), 0, 0.75)));
  },
  tulip: () => join(...([[0, 0, 0.56, 0], [0.19, 0.07, 0.42, 0.18], [-0.15, 0.13, 0.46, -0.16], [-0.02, -0.19, 0.4, 0.05]] as const).flatMap(([x, z, h, lean], i) => [
    part(at(paint(tube(0.018, 0.022, h, 4), STEM, 0.03), x, h / 2, z, 0, 0, -lean * 0.4), 0, 0.9),
    part(at(paint(rough(new THREE.CylinderGeometry(0.105, 0.05, 0.17, 6), 0.022, i + 2), new THREE.Color(1 - (i % 2) * 0.05, 1 - (i % 2) * 0.05, 1 - (i % 2) * 0.05), 0.035, i + 1), x + lean * h * 0.35, h + 0.06, z, 0, i, 0), 1, 0.9),
    part(at(paint(new THREE.OctahedronGeometry(0.15, 0).scale(0.3, 1, 0.14), '#9ad48f', 0.03), x + 0.05, 0.12, z, 0, i * 1.7, -0.35), 0, 0.5),
  ])),
  daisy: () => join(...([[0, 0.02, 0.42, 0.28], [0.2, -0.08, 0.3, 0.42], [-0.18, -0.09, 0.34, 0.3], [0.05, 0.21, 0.26, 0.5], [-0.14, 0.17, 0.22, 0.4]] as const).flatMap(([x, z, h, tilt], i) => [
    part(at(paint(tube(0.016, 0.02, h, 4), STEM, 0.03), x, h / 2, z), 0, 0.9),
    part(at(paint(new THREE.CylinderGeometry(0.125, 0.09, 0.04, 8), '#ffffff', 0.025, i + 1), x, h, z, tilt, i, 0), 1, 0.9),
    part(at(paint(new THREE.CylinderGeometry(0.045, 0.05, 0.05, 6), '#ffd36b', 0.03), x, h + 0.028, z + 0.01, tilt, i, 0), 0, 0.9),
  ])),
  lavender: () => join(...Array.from({ length: 6 }, (_, i) => {
    const a = i * 1.05, d = i ? 0.17 : 0, h = 0.4 + (i % 3) * 0.08, x = Math.cos(a) * d, z = Math.sin(a) * d;
    return [
      part(at(paint(tube(0.015, 0.02, h, 4), STEM, 0.03), x, h / 2, z), 0, 0.9),
      part(at(paint(rough(new THREE.ConeGeometry(0.062, 0.3, 5), 0.012, i + 1), new THREE.Color(1 - (i % 2) * 0.07, 1 - (i % 2) * 0.07, 1 - (i % 2) * 0.04), 0.035, i + 1), x, h + 0.1, z), 1, 0.9),
    ];
  }).flat()),
  boulder: () => join(
    part(at(paint(ball(0.38, 0, 11, 0.2).scale(1.05, 0.85, 1), '#ffffff', 0.03, 2), 0, 0.2, 0, 0, 0.4, 0.1), 1),
    part(at(paint(ball(0.21, 0, 5, 0.2), '#f0f0f0', 0.03, 3), 0.33, 0.09, 0.14), 1),
    part(at(paint(ball(0.14, 0, 8, 0.2), '#f7f7f7', 0.03, 4), -0.27, 0.05, 0.27), 1)),
  stack: () => join(...([[0.31, 0.11, 0], [0.22, 0.31, 0.04], [0.14, 0.46, -0.02]] as const).map(([r, y, x], i) =>
    part(at(paint(ball(r, 1, i + 20, 0.07).scale(1, 0.52, 0.92), ['#ececec', '#ffffff', '#f3f3f3'][i]!, 0.03, i + 1), x, y, 0, 0, i, 0.05 * (i - 1)), 1))),
};

export interface Props {
  group: THREE.Group;
  time: { value: number };
  /** Show these things, replacing what was there. */
  reset(items: readonly Item[]): void;
  /** Draw one thing at this share of its full size. */
  pose(index: number, scale: number): void;
  poseAll(): void;
}

export function buildProps(ground: (x: number, z: number) => number): Props {
  const group = new THREE.Group(), meshes = new Map<Shape, THREE.InstancedMesh>(), m = new THREE.Object3D(), tone = new THREE.Color();
  for (const shape of Object.keys(SHAPES) as Shape[]) {
    const mesh = new THREE.InstancedMesh(SHAPES[shape](), material, MOST);
    mesh.count = 0;
    mesh.setColorAt(0, tone);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false; // everything is on screen together almost always
    meshes.set(shape, mesh);
    group.add(mesh);
  }
  let all: { item: Item; mesh: THREE.InstancedMesh; slot: number }[] = [];
  const kind = (k: Kind): (typeof KINDS)[Kind] => KINDS[k];
  const pose = (index: number, s: number): void => {
    const { item, mesh, slot } = all[index]!;
    // A little squash and stretch while it springs up. Extra growth goes upwards, so neighbours keep their room.
    const wide = item.size * s * (1 + (1 - s) * 0.35), tall = item.size * s * (1 + 0.55 * (1 - 1 / (1 + item.grown * 0.35)));
    m.position.set(item.x, ground(item.x, item.z) - 0.05, item.z);
    m.rotation.y = item.turn;
    m.scale.set(Math.max(wide, 0.001), Math.max(tall, 0.001), Math.max(wide, 0.001));
    m.updateMatrix(); mesh.setMatrixAt(slot, m.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  };
  return {
    group, time, pose,
    poseAll() { all.forEach((_, i) => pose(i, 1)); },
    reset(items) {
      for (const mesh of meshes.values()) mesh.count = 0;
      all = items.map((item) => {
        const { shape, tones } = kind(item.kind), mesh = meshes.get(shape)!, slot = mesh.count++;
        mesh.setColorAt(slot, tone.set(tones[item.tone % tones.length]!));
        mesh.instanceColor!.needsUpdate = true;
        return { item, mesh, slot };
      });
      all.forEach((_, i) => pose(i, 1));
      for (const mesh of meshes.values()) mesh.visible = mesh.count > 0;
    },
  };
}
