import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { KINDS, MOST, type Item, type Kind } from '../island';
import { dice, height, HOUSE, inland, MAIN, noise, outsideTown, PATH } from './layout';
import { grow, leafMaterial } from './leaf';
import { heroTree, PLANTS, tuft } from './plants';
import { patch, phone, shared } from './shared';

export interface Props {
  group: THREE.Group;
  /** Show these things, all at full size. */
  reset(items: readonly Item[]): void;
  /** Size of one thing, where 1 is full size. */
  pose(index: number, v: number): void;
  /** Follow the ground as it goes from one stage of the land to another; `t` from 0 to 1. */
  land(from: number, to: number, t: number): void;
  stones(count: number): void;
  tree(growth: number): void;
}

/** A weathered boulder: a ball cut by random planes, then roughened. */
export function boulder(seed: number, squash: number, fine = 4): THREE.BufferGeometry {
  const roll = dice(seed), g = mergeVertices(new THREE.IcosahedronGeometry(1, fine).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position!, at = new THREE.Vector3();
  const cuts = Array.from({ length: 15 }, () => ({ n: new THREE.Vector3(roll() - 0.5, roll() - 0.35, roll() - 0.5).normalize(), d: 0.62 + roll() * 0.3 }));
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i);
    for (const { n, d } of cuts) { const over = at.dot(n) - d; if (over > 0) at.addScaledVector(n, -over * 0.88); }
    at.multiplyScalar(1 + (noise(at.x * 2.3 + seed, at.y * 2.3 + at.z * 1.7) - 0.5) * 0.2 + (noise(at.x * 6 + 3, at.z * 6 + at.y * 5) - 0.5) * 0.07);
    p.setXYZ(i, at.x, at.y * squash, at.z);
  }
  g.computeVertexNormals();
  return g;
}
const join = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const pos: number[] = [], nor: number[] = [], tri: number[] = [];
  for (const g of parts) { const n = pos.length / 3; pos.push(...g.attributes.position!.array); nor.push(...g.attributes.normal!.array); for (const i of g.index!.array) tri.push(i + n); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setIndex(tri);
};
const ROCKS = {
  boulder: () => boulder(4, 0.78).scale(0.56, 0.6, 0.5).translate(0, 0.22, 0),
  stack: () => join([boulder(9, 0.7, 3).scale(0.36, 0.42, 0.34).translate(-0.12, 0.14, 0.02), boulder(12, 0.8, 2).scale(0.24, 0.27, 0.22).translate(0.27, 0.08, 0.16), boulder(15, 0.6, 2).scale(0.15, 0.16, 0.17).translate(0.1, 0.05, -0.34), boulder(18, 0.7, 1).scale(0.1, 0.1, 0.1).translate(-0.4, 0.03, 0.3)]),
};

export function rockMaterial(moss: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.93 });
  patch(m, { noise: shared.noise }, {
    common: 'varying vec3 vAt, vUp;',
    project_vertex: `
      vec4 at = vec4(transformed, 1.); vec3 upward = objectNormal;
      #ifdef USE_INSTANCING
        at = instanceMatrix * at; upward = mat3(instanceMatrix) * upward;
      #endif
      vAt = (modelMatrix * at).xyz; vUp = normalize(mat3(modelMatrix) * upward);`,
  }, {
    common: 'uniform sampler2D noise; varying vec3 vAt, vUp; vec4 grain, coarse; vec3 share; vec4 three(vec3 p) { return texture2D(noise, p.zy) * share.x + texture2D(noise, p.xz) * share.y + texture2D(noise, p.xy) * share.z; }',
    color_fragment: `
      share = pow(abs(normalize(vUp)), vec3(4.)); share /= share.x + share.y + share.z;
      grain = three(vAt * 1.1); coarse = three(vAt * .33 + .4);
      diffuseColor.rgb *= (.55 + .7 * coarse.r) * (.72 + .5 * grain.g);
      float green = smoothstep(.45, .8, normalize(vUp).y + (coarse.r - .5) * .9) * smoothstep(.42, .62, grain.r) * ${moss.toFixed(2)};
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .14, .035), green * .8);`,
    normal_fragment_maps: 'normal = normalize(normal + (viewMatrix * vec4(grain.b - .5, coarse.b - .5, grain.a - .5, 0.)).xyz * .9);',
  });
  return m;
}

export function buildProps(ground: (x: number, z: number) => number): Props {
  const levels = new Map<number, Float32Array>();
  let laid = false;
  /** Ground level under every tuft at one stage, worked out once. */
  const under = (stage: number): Float32Array => { let l = levels.get(stage); if (!l) levels.set(stage, (l = Float32Array.from(spots, ([x, z]) => height(stage, x, z)))); return l; };
  const group = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), color = new THREE.Color();
  const leafy = { raintree: '#6f8f35', trumpet: '#789a40', pine: '#55793f', palm: '#8aa544', bougain: '#668a3a', daisy: '#6f9040', lavender: '#7d9460' }, rocky = rockMaterial(1);
  const meshes = Object.fromEntries((Object.keys(KINDS) as Kind[]).map((k) => {
    const rock = k === 'boulder' || k === 'stack', mesh = new THREE.InstancedMesh(rock ? ROCKS[k]() : PLANTS[k](), rock ? rocky : leafMaterial(leafy[k]).material, MOST);
    mesh.castShadow = mesh.receiveShadow = true; mesh.count = 0; mesh.frustumCulled = false; group.add(mesh);
    return [k, mesh];
  })) as unknown as Record<Kind, THREE.InstancedMesh>;

  let items: readonly Item[] = [], slots: number[] = [];
  const sizes: number[] = [];
  function pose(i: number, v: number): void {
    const it = items[i]!, mesh = meshes[it.kind], big = it.size * (1 + Math.min(it.grown, 12) * 0.07) * v;
    sizes[i] = v;
    mesh.setMatrixAt(slots[i]!, m.compose(p.set(it.x, ground(it.x, it.z) - 0.02, it.z), q.setFromEuler(e.set(0, it.turn, 0)), s.set(big, big * (1 + Math.min(it.grown, 12) * 0.05), big)));
    mesh.instanceMatrix.needsUpdate = true;
  }

  /* The tree in the middle. */
  const own = leafMaterial('#6f9238', true), tree = new THREE.Mesh(heroTree(), own.material);
  tree.customDepthMaterial = own.depth; tree.castShadow = tree.receiveShadow = true; tree.frustumCulled = false; group.add(tree);

  /* Stepping stones. */
  const slab = boulder(23, 0.5, 3).scale(0.4, 0.2, 0.34), walk = new THREE.InstancedMesh(slab, rockMaterial(0.35), PATH.length), roll = dice(5);
  const turns = PATH.map(() => [roll() * 6.3, 0.85 + roll() * 0.3] as const);
  walk.castShadow = walk.receiveShadow = true; walk.frustumCulled = false; walk.count = 0; group.add(walk);
  PATH.forEach((_, i) => walk.setColorAt(i, color.set(['#b5ab9c', '#a79e90', '#bdb3a2'][i % 3]!)));

  /* Grass on the first island, where people look closest. */
  const blades = phone ? 6000 : 15000, spots: [number, number, number, number][] = [];
  for (let tries = 0; spots.length < blades && tries < blades * 5; tries++) {
    const x = (roll() * 2 - 1) * MAIN.r, z = (roll() * 2 - 1) * MAIN.r, d = inland(0, x, z);
    if (d < 3 + noise(x * 1.1, z * 1.1) * 1.6 || Math.hypot(x, z) < 0.42 || Math.hypot(x - HOUSE.x, z - HOUSE.z) < 2.45 || PATH.some((s) => Math.hypot(x - s.x, z - s.z) < 0.46) || outsideTown(1, x, z) < 0.3 || roll() > 0.35 + noise(x * 0.7 + 4, z * 0.7) * 1.1) continue;
    spots.push([x, z, roll() * 6.3, 0.1 + roll() * 0.12]);
  }
  const dry = new THREE.Color('#8a8a3e'), { material: lawn } = leafMaterial('#628229'), grass = new THREE.InstancedMesh(tuft(), lawn, spots.length);
  grass.receiveShadow = true; grass.frustumCulled = false; group.add(grass);
  spots.forEach(([x, z], i) => grass.setColorAt(i, color.set('#628229').lerp(dry, Math.max(0, noise(x * 0.4, z * 0.4 + 8) - 0.35))));

  return {
    group,
    reset(next) {
      items = next; sizes.length = 0; slots = [];
      for (const mesh of Object.values(meshes)) mesh.count = 0;
      next.forEach((it, i) => { const mesh = meshes[it.kind]; slots[i] = mesh.count++; mesh.setColorAt(slots[i]!, color.set(KINDS[it.kind].tones[it.tone] ?? '#fff')); pose(i, 1); });
      for (const mesh of Object.values(meshes)) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    pose,
    land(from, to, t) {
      const a = under(from), b = under(to);
      items.forEach((_, i) => pose(i, sizes[i] ?? 1));
      PATH.forEach((a, i) => walk.setMatrixAt(i, m.compose(p.set(a.x, ground(a.x, a.z), a.z), q.setFromEuler(e.set(0, turns[i]![0], 0)), s.setScalar(turns[i]![1]))));
      spots.forEach(([x, z, turn, tall], i) => { if (!laid || Math.abs(a[i]! - b[i]!) > 0.003) grass.setMatrixAt(i, m.compose(p.set(x, a[i]! + (b[i]! - a[i]!) * t - 0.015, z), q.setFromEuler(e.set(0, turn, 0)), s.set(tall * 1.1, tall, tall * 1.1))); });
      laid = true;
      walk.instanceMatrix.needsUpdate = grass.instanceMatrix.needsUpdate = true;
      tree.position.set(0, ground(0, 0) - 0.03, 0);
    },
    stones(count) { walk.count = count; },
    tree(growth) { grow.value = growth; },
  };
}
