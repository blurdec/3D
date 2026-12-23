import gsap from 'gsap';
import * as THREE from 'three';
import { BRIDGE, HOUSE, ISLET, MAIN, height, ground, PATH } from './layout';
import { at, clay, join, paint, rough } from './sculpt';

/** Window panes and the lighthouse lamp. They light up at night. */
export const glass = new THREE.MeshLambertMaterial({ color: '#cfe6ee', emissive: '#ffc873', emissiveIntensity: 0, flatShading: true });

const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
const solid = (g: THREE.BufferGeometry, m: THREE.Material = clay): THREE.Mesh => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };

export interface Building {
  group: THREE.Group;
  /** Spring into place. Without this it simply stands there. */
  rise(changed: () => void): void;
}

const spring = (o: THREE.Object3D, changed: () => void, delay = 0): void => {
  const s = { v: 0 };
  o.scale.setScalar(0.001);
  gsap.to(s, { v: 1, duration: 1.3, delay, ease: 'elastic.out(1, 0.6)', onUpdate: () => { o.scale.set(s.v * (1 + (1 - s.v) * 0.3), Math.max(s.v, 0.001), s.v * (1 + (1 - s.v) * 0.3)); changed(); }, onComplete: () => { o.scale.setScalar(1); changed(); } });
};

export function buildHouse(): Building {
  const group = new THREE.Group(), W = 2.1, H = 1.2, D = 1.65;
  const gable = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, 0.88)]);
  const slope = Math.atan2(0.88, W / 2), run = Math.hypot(0.88, W / 2) + 0.26;
  const roof = (side: number): THREE.BufferGeometry => at(paint(box(run, 0.12, D + 0.46), '#f5a893', 0.02), (side * (W / 2 + 0.17)) / 2, H + 0.42, 0, 0, 0, -side * slope);
  const frame = (x: number, y: number, z: number, turn = 0): THREE.BufferGeometry => at(join(
    at(paint(box(0.52, 0.07, 0.08), '#ffffff'), 0, 0.26, 0), at(paint(box(0.58, 0.08, 0.12), '#ffffff'), 0, -0.26, 0),
    at(paint(box(0.07, 0.52, 0.08), '#ffffff'), 0.24, 0, 0), at(paint(box(0.07, 0.52, 0.08), '#ffffff'), -0.24, 0, 0), at(paint(box(0.04, 0.48, 0.06), '#ffffff'), 0, 0, 0),
  ), x, y, z, 0, turn, 0);
  const bush = (x: number, z: number, r: number, s: number): THREE.BufferGeometry => at(paint(rough(new THREE.IcosahedronGeometry(r, 1), r * 0.1, s), '#a4d99a', 0.03, s), x, r * 0.55, z);
  group.add(solid(join(
    at(paint(box(W + 0.14, 0.3, D + 0.14), '#d9cfd0'), 0, 0.03, 0),
    at(paint(box(W, H, D), '#fff4e2', 0.008), 0, H / 2 + 0.1, 0),
    at(paint(new THREE.ExtrudeGeometry(gable, { depth: D, bevelEnabled: false }), '#fff4e2', 0.008), 0, H + 0.09, -D / 2),
    roof(1), roof(-1),
    at(paint(box(0.3, 0.72, 0.3), '#e7c9b8'), -0.56, H + 0.8, -0.35), at(paint(box(0.38, 0.1, 0.38), '#fbe9da'), -0.56, H + 1.17, -0.35),
    at(paint(box(0.5, 0.86, 0.08), '#8fc9c0', 0.01), 0.42, 0.55, D / 2 + 0.02), at(paint(new THREE.IcosahedronGeometry(0.045, 0), '#ffe2a3'), 0.57, 0.55, D / 2 + 0.09),
    at(paint(box(0.74, 0.12, 0.36), '#e6dcd8'), 0.42, 0.06, D / 2 + 0.24),
    frame(-0.42, 0.78, D / 2 + 0.02), frame(W / 2 + 0.02, 0.78, 0, Math.PI / 2), frame(-W / 2 - 0.02, 0.78, 0, Math.PI / 2),
    at(paint(box(0.62, 0.13, 0.17), '#c99f7d'), -0.42, 0.42, D / 2 + 0.11),
    ...[-0.62, -0.47, -0.32, -0.2].map((x, i) => at(paint(new THREE.IcosahedronGeometry(0.075, 0), ['#ffb0c0', '#ffd98c', '#ffffff', '#ffb0c0'][i]!), x, 0.52, D / 2 + 0.12)),
    bush(1.2, 0.72, 0.3, 4), bush(-1.24, 0.6, 0.34, 6), bush(-1.2, -0.05, 0.24, 8),
  )));
  const pane = (x: number, y: number, z: number, turn = 0): THREE.BufferGeometry => at(box(0.44, 0.46, 0.05), x, y, z, 0, turn, 0);
  group.add(solid(join(pane(-0.42, 0.78, D / 2 + 0.005), pane(W / 2 + 0.005, 0.78, 0, Math.PI / 2), pane(-W / 2 - 0.005, 0.78, 0, Math.PI / 2), at(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 10), 0, H + 0.42, D / 2 + 0.01, Math.PI / 2)), glass));
  group.position.set(HOUSE.x, height(MAIN, HOUSE.x, HOUSE.z) - 0.1, HOUSE.z);
  group.rotation.y = HOUSE.turn;
  return { group, rise: (changed) => spring(group, changed) };
}

export function buildBridge(): Building {
  const group = new THREE.Group(), { from, to } = BRIDGE, dx = to.x - from.x, dz = to.z - from.z, long = Math.hypot(dx, dz), COUNT = 19;
  const inner = new THREE.Group();
  inner.position.set(from.x, 0, from.z); inner.rotation.y = -Math.atan2(dz, dx);
  const a = height(MAIN, from.x, from.z), b = height(ISLET, to.x, to.z), arch = (t: number): number => a + (b - a) * t + Math.sin(t * Math.PI) * 0.55 + 0.05;
  const planks = new THREE.InstancedMesh(paint(rough(box((long / COUNT) * 0.8, 0.09, 1.15), 0.012), '#d9b18c', 0.03), clay, COUNT), stones = new THREE.InstancedMesh(paint(rough(new THREE.CylinderGeometry(0.29, 0.33, 0.12, 7), 0.03), '#e9dfd6', 0.02), clay, PATH.length);
  planks.castShadow = planks.receiveShadow = stones.receiveShadow = true;
  const m = new THREE.Object3D(), tone = new THREE.Color();
  const plank = (i: number, s: number): void => {
    const t = (i + 0.5) / COUNT, e = 0.01;
    m.position.set(t * long, arch(t) + (1 - s) * 1.4, 0);
    m.rotation.set(0, 0, Math.atan2(arch(t + e) - arch(t - e), 2 * e * long));
    m.scale.setScalar(Math.max(s, 0.001)); m.updateMatrix(); planks.setMatrixAt(i, m.matrix); planks.instanceMatrix.needsUpdate = true;
  };
  const stone = (i: number, s: number): void => {
    const p = PATH[i]!;
    m.position.set(p.x, ground([MAIN], p.x, p.z) - 0.02, p.z); m.rotation.set(0, i * 1.9, 0);
    m.scale.setScalar(Math.max(s * (0.88 + (i % 3) * 0.1), 0.001)); m.updateMatrix(); stones.setMatrixAt(i, m.matrix); stones.instanceMatrix.needsUpdate = true;
  };
  for (let i = 0; i < COUNT; i++) { plank(i, 1); planks.setColorAt(i, tone.setScalar(0.93 + (i * 7 % 5) * 0.018)); }
  for (let i = 0; i < PATH.length; i++) stone(i, 1);
  const posts: THREE.BufferGeometry[] = [], N = 6;
  for (const side of [-0.56, 0.56]) {
    for (let i = 0; i <= N; i++) posts.push(at(paint(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 6), '#b98f6d', 0.02), (i / N) * long, arch(i / N) - 0.12, side), at(paint(new THREE.IcosahedronGeometry(0.08, 0), '#e8c4a0'), (i / N) * long, arch(i / N) + 0.66, side));
    for (let i = 0; i < N; i++) { const p = i / N, q = (i + 1) / N, u = (q - p) * long, v = arch(q) - arch(p); posts.push(at(paint(box(Math.hypot(u, v), 0.055, 0.055), '#c99f7c', 0.02), ((p + q) / 2) * long, (arch(p) + arch(q)) / 2 + 0.5, side, 0, 0, Math.atan2(v, u))); }
  }
  const rails = solid(join(...posts));
  inner.add(planks, rails); group.add(inner, stones);
  return {
    group,
    rise(changed) {
      const go = { v: 0 };
      const show = (): void => {
        const back = (x: number): number => { const c = Math.min(1, Math.max(0, x)); return 1 + 2.2 * (c - 1) ** 3 + 1.2 * (c - 1) ** 2; };
        for (let i = 0; i < PATH.length; i++) stone(i, back(go.v * 2.6 - i * 0.09));
        for (let i = 0; i < COUNT; i++) plank(i, back(go.v * 3.4 - 0.9 - i * 0.075));
        rails.scale.y = Math.max(0.001, back(go.v * 3 - 1.9)); rails.position.y = (1 - rails.scale.y) * a;
        changed();
      };
      show();
      gsap.to(go, { v: 1, duration: 2.6, ease: 'none', onUpdate: show, onComplete: () => { rails.scale.y = 1; rails.position.y = 0; changed(); } });
    },
  };
}

export const LAMP = 4.62;
export function buildLighthouse(): Building {
  const group = new THREE.Group(), radius = (y: number): number => 0.98 - y * 0.098, bands = 5, tall = 4.1;
  const tower = Array.from({ length: bands }, (_, i) => { const h = tall / bands, y = i * h; return at(paint(new THREE.CylinderGeometry(radius(y + h), radius(y), h, 12), i % 2 ? '#f7a99a' : '#fff6ea', 0.012, i + 1), 0, y + h / 2, 0); });
  group.add(solid(join(
    at(paint(rough(new THREE.CylinderGeometry(1.15, 1.35, 0.35, 10), 0.05), '#d8cfd8', 0.025), 0, 0.02, 0),
    ...tower,
    at(paint(new THREE.CylinderGeometry(0.86, 0.66, 0.16, 12), '#fff6ea', 0.01), 0, tall + 0.06, 0),
    ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return at(paint(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 4), '#8aa5b5'), Math.cos(a) * 0.79, tall + 0.3, Math.sin(a) * 0.79); }),
    at(paint(new THREE.TorusGeometry(0.79, 0.028, 4, 20), '#8aa5b5'), 0, tall + 0.46, 0, Math.PI / 2),
    ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return at(paint(box(0.05, 0.66, 0.05), '#8aa5b5'), Math.cos(a) * 0.45, tall + 0.46, Math.sin(a) * 0.45, 0, -a, 0); }),
    at(paint(new THREE.ConeGeometry(0.72, 0.62, 12), '#f09a8b', 0.015), 0, tall + 1.09, 0), at(paint(new THREE.IcosahedronGeometry(0.1, 0), '#ffe2a3'), 0, tall + 1.44, 0),
    at(paint(box(0.5, 0.86, 0.16), '#8fc9c0', 0.01), 0, 0.5, 0.93, -0.09), at(paint(box(0.6, 0.1, 0.22), '#ffffff'), 0, 0.97, 0.9),
  )));
  group.add(solid(join(
    at(new THREE.CylinderGeometry(0.4, 0.4, 0.64, 12), 0, LAMP - 0.06, 0),
    ...[1.75, 2.95].map((y) => at(box(0.26, 0.36, 0.06), 0, y, radius(y) - 0.005, -0.09)),
  ), glass));
  group.position.set(ISLET.x, height(ISLET, ISLET.x, ISLET.z) - 0.12, ISLET.z);
  group.rotation.y = -0.35;
  return { group, rise: (changed) => spring(group, changed) };
}
