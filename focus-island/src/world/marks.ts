import * as THREE from 'three';
import { fromTown, TOWN } from './layout';
import { blockAt, FLOOR } from './city';
import { hull, type Mark } from './home';
import { Kit, kitMaterial, kitMesh, look, S, type Look } from './kit';

/* The large things of the town, and the wind turbines out at sea. */
const { PI, sin, cos, floor } = Math;
const TRIM = look(S.plaster, '#f8f3e8'), STONE = look(S.stone, '#d3c7b2'), BRICK = look(S.brick, '#c08a72'), DARK = look(S.metal, '#454b50'), WHITE = look(S.metal, '#f1f0ec'), COPPER = look(S.metal, '#8dbcab'), LAWN = look(S.green, '#7d9c4c'), PLAZA = look(S.paving, '#d8cbb8'), HEDGE = look(S.green, '#5f8c3f'), LAMP = look(S.lamp, '#ffc77f', 0, 1), WOOD = look(S.wood, '#a07650'), GOLD = look(S.metal, '#e0b85c');
const inBlock = (name: Parameters<typeof blockAt>[0], ...parts: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group(), { u, v } = blockAt(name), [x, z] = fromTown(u, v);
  g.position.set(x, FLOOR, z); g.rotation.y = TOWN.turn; g.add(...parts);
  return g;
};
const flat = (k: Kit, w: number, d: number, y: number, l: Look, x = 0, z = 0): Kit => k.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], l);
const bench = (k: Kit, x: number, z: number, turn: number): Kit => k.place(x, 0, z, turn, () => { k.box(0, 0.12, 0, 0.5, 0.03, 0.16, WOOD).box(0, 0.18, -0.08, 0.5, 0.13, 0.025, WOOD); for (const s of [-1, 1]) k.box(s * 0.2, 0, 0, 0.03, 0.12, 0.14, DARK); });

export function clockTower(): Mark {
  const k = new Kit();
  flat(k, 9, 6.8, 0.012, PLAZA); k.lathe(0, 0, [[2.5, 0], [2.5, 0.07], [2.2, 0.07], [2.2, 0.14], [0.0001, 0.14]], 32, STONE);
  k.box(0, 0.14, 0, 2, 0.5, 2, STONE).box(0, 0.64, 0, 1.6, 5.4, 1.6, BRICK, { top: null });
  for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) k.box(x, 0.64, z, 0.22, 5.4, 0.22, STONE);
  for (const y of [2.1, 3.8]) k.box(0, y, 0, 1.76, 0.12, 1.76, TRIM);
  k.box(0, 6.04, 0, 2.06, 0.2, 2.06, TRIM).box(0, 6.24, 0, 1.8, 1.7, 1.8, look(S.plaster, '#f5ecdc'), { top: null }).box(0, 7.94, 0, 2.1, 0.16, 2.1, TRIM);
  for (let i = 0; i < 4; i++) k.place(0, 0, 0, (i * PI) / 2, () => {
    k.place(0, 0, 0.8, 0, () => { for (const y of [1.0, 2.6, 4.3]) k.window(0, y, 0.36, 0.72, TRIM, { bars: [2, 3] }); });
    k.place(0, 7.08, 0.9, 0, () => k.place(0, 0, 0, 0, () => { k.lathe(0, 0, [[0.7, 0], [0.7, 0.07], [0.6, 0.07], [0.6, 0.03], [0.0001, 0.03]], 32, (s) => (s < 2 ? GOLD : s === 2 ? GOLD : look(S.lamp, '#fff6df', 0, -1.4))); for (let h = 0; h < 12; h++) { const a = (h / 12) * PI * 2; k.place(sin(a) * 0.5, 0.032, -cos(a) * 0.5, -a, () => k.box(0, 0, 0, h % 3 ? 0.03 : 0.05, 0.012, h % 3 ? 0.09 : 0.14, DARK)); } }, PI / 2));
    k.box(0, 0.14, 1.05, 0.5, 0.95, 0.1, TRIM).box(0, 0.14, 1.08, 0.36, 0.85, 0.1, look(S.wood, '#7c9fb0'));
  });
  k.hip(0, 8.1, 0, 1.9, 1.9, 1.7, 0.06, look(S.tile, '#7fa9a0'), TRIM).box(0, 9.5, 0, 0.34, 0.3, 0.34, TRIM).bar([0, 9.7, 0], [0, 10.6, 0], 0.03, GOLD, 5, 0.008).ball(0, 9.95, 0, 0.09, GOLD, 8);
  for (const [x, z, t] of [[-3.2, 1.6, 0], [3.2, 1.6, 0], [-3.2, -1.6, PI], [3.2, -1.6, PI]] as const) { bench(k, x, z, t); k.box(x, 0, z + (t ? 0.7 : -0.7), 1.5, 0.2, 0.4, STONE).box(x, 0.2, z + (t ? 0.7 : -0.7), 1.4, 0.14, 0.32, look(S.green, z > 0 ? '#e39ab0' : '#8f86cf')); }
  const hand = (l: number, w: number): THREE.BufferGeometry => new Kit().box(0, -0.08, 0, w, l + 0.08, 0.018, look(S.metal, '#32363a')).build();
  const long = new THREE.InstancedMesh(hand(0.48, 0.045), kitMaterial(), 4), short = new THREE.InstancedMesh(hand(0.31, 0.065), kitMaterial(), 4), m = new THREE.Matrix4(), n = new THREE.Matrix4(), group = inBlock('clock', kitMesh(k.build()), long, short);
  let shown = -1;
  return { group, move(_, hour) {
    const minute = floor(hour * 60);
    if (minute === shown) return;
    shown = minute;
    for (const [mesh, turns] of [[long, minute / 60], [short, minute / 720]] as const) { for (let i = 0; i < 4; i++) mesh.setMatrixAt(i, m.makeRotationY((i * PI) / 2).multiply(n.makeTranslation(0, 7.08, mesh === long ? 0.985 : 0.965)).multiply(n.makeRotationZ(-turns * PI * 2))); mesh.instanceMatrix.needsUpdate = true; }
  } };
}

export function library(): Mark {
  const k = new Kit(), tall = look(S.grid, '#efe5d1', 0, -0.3), wall = look(S.stone, '#eadfca');
  flat(k, 9, 6.8, 0.012, PLAZA); for (const s of [-1, 1]) flat(k, 2.2, 2, 0.02, LAWN, s * 3.2, 2.2).box(s * 3.2, 0, 3.15, 2.2, 0.16, 0.12, HEDGE).ball(s * 3.2, 0.25, 2.1, 0.34, HEDGE, 8);
  for (let i = 0; i < 5; i++) k.box(0, i * 0.09, 1.62 - i * 0.13, 4 - i * 0.05, 0.09, 1.5, STONE);
  k.box(0, 0, -0.8, 7.6, 0.45, 3.7, STONE).box(0, 0.45, -0.8, 7.2, 2.1, 3.4, wall, { front: tall, side: tall, cells: [11, 1, 5], top: null }).box(0, 2.55, -0.8, 7.5, 0.18, 3.7, TRIM).box(0, 2.73, -0.8, 7.1, 0.3, 3.3, wall, { top: look(S.plaster, '#b8b0a4') });
  k.box(0, 0.45, 0.95, 3.9, 2.12, 0.3, wall, { front: look(S.pane, '#334'), cells: [3, 1, 1] });
  for (let i = 0; i < 6; i++) { const x = -1.75 + i * 0.7; k.box(x, 0.45, 1.65, 0.34, 0.1, 0.34, TRIM).lathe(x, 1.65, [[0.135, 0.55], [0.13, 1.2], [0.11, 2.4]], 12, TRIM).box(x, 2.4, 1.65, 0.32, 0.12, 0.32, TRIM); }
  k.box(0, 2.52, 1.35, 4.1, 0.26, 1.0, TRIM, { bottom: true }).place(0, 2.78, 1.2, PI / 2, () => k.gable(0, 0, 0, 1.25, 4.0, 0.75, 0.08, look(S.metal, '#9fb8ae'), look(S.plaster, '#f3e9d8'), TRIM));
  k.box(0, 2.56, 1.86, 1.9, 0.17, 0.03, look(S.sign, '#7a6a4c', 0, 0.17));
  k.lathe(0, -0.8, [[1.35, 2.9], [1.35, 3.1], [1.18, 3.1]], 24, TRIM).lathe(0, -0.8, [[1.15, 3.1], [1.15, 3.8]], 24, tall, [12, 1]).lathe(0, -0.8, [[1.3, 3.8], [1.3, 3.92]], 24, TRIM).lathe(0, -0.8, Array.from({ length: 9 }, (_, i) => [1.2 * cos((i / 8) * PI * 0.47), 3.92 + 1.15 * sin((i / 8) * PI * 0.5)] as const), 24, COPPER).lathe(0, -0.8, [[0.2, 5.0], [0.2, 5.3], [0.03, 5.5]], 10, TRIM).bar([0, 5.45, -0.8], [0, 5.9, -0.8], 0.02, GOLD, 4);
  for (const s of [-1, 1]) k.box(s * 2.3, 0.45, 1.75, 0.1, 0.55, 0.1, DARK).ball(s * 2.3, 1.08, 1.75, 0.1, LAMP, 8);
  return { group: inBlock('library', kitMesh(k.build())) };
}

export function park(): Mark {
  const k = new Kit(), way = look(S.paving, '#d9c9ae');
  flat(k, 9.2, 7, 0.012, LAWN); flat(k, 9.2, 0.6, 0.02, way); flat(k, 0.6, 7, 0.022, way, 1.2);
  k.lathe(-1.6, 0.2, [[2.0, 0], [2.0, 0.1], [1.82, 0.1], [1.82, 0.03]], 36, STONE).lathe(-1.6, 0.2, [[1.83, 0.05], [0.0001, 0.05]], 36, look(S.water, '#2f7f84'));
  k.lathe(-1.6, 0.2, [[0.42, 0], [0.36, 0.3], [0.5, 0.36], [0.46, 0.38], [0.1, 0.36], [0.08, 0.7], [0.24, 0.76], [0.2, 0.78], [0.0001, 0.8]], 16, TRIM);
  k.place(2.9, 0, -1.6, 0.3, () => { k.lathe(0, 0, [[0.95, 0], [0.95, 0.12], [0.0001, 0.12]], 8, STONE); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; k.bar([sin(a) * 0.8, 0.12, cos(a) * 0.8], [sin(a) * 0.8, 0.98, cos(a) * 0.8], 0.028, TRIM, 6); } k.lathe(0, 0, [[0.95, 0.96], [0.98, 1.02], [0.5, 1.35], [0.05, 1.5]], 8, look(S.tile, '#d08b97')).ball(0, 1.55, 0, 0.06, GOLD, 7).box(0, 0.86, 0, 0.09, 0.1, 0.09, LAMP); });
  bench(k, 0.6, 1.8, -PI / 2); bench(k, 1.8, 2.4, PI / 2); bench(k, -3.6, -0.55, 0); bench(k, 3.4, 0.6, PI);
  for (const [x, z, c] of [[3.4, 1.9, '#e58aa5'], [2.6, 2.6, '#f1cf66'], [-3.7, -2.2, '#9c8ad6'], [0.2, -2.4, '#e58aa5'], [3.9, -0.7, '#f4efe4']] as const) k.lathe(x, z, [[0.55, 0], [0.5, 0.1], [0.0001, 0.14]], 14, look(S.green, c));
  return { group: inBlock('park', kitMesh(k.build())) };
}

export function wheel(): Mark {
  const R = 4.1, Y = 5.1, k = new Kit(), r = new Kit(), N = 18, tones = ['#f2a3b3', '#f6d66f', '#9fcbe4', '#a5d6bd'];
  flat(k, 9.2, 7, 0.012, PLAZA);
  for (const z of [-0.75, 0.75]) for (const s of [-1, 1]) k.bar([s * 2.3, 0, z * 2.1], [0, Y, z], 0.13, WHITE, 8, 0.09);
  for (const z of [-0.75, 0.75]) k.bar([-1.2, 2.45, z * 1.55], [1.2, 2.45, z * 1.55], 0.05, WHITE, 6);
  k.bar([0, Y, -0.95], [0, Y, 0.95], 0.16, look(S.metal, '#e58a9c'), 12).box(0, 0, 0, 3.2, 0.3, 1.6, WOOD).rail([-1.5, 0.3, 0.75], [1.5, 0.3, 0.75], 0.25, 0.25, WHITE);
  k.box(-3.3, 0, 1.9, 1.0, 0.85, 0.8, look(S.plaster, '#fbf3e2'), { front: look(S.shop, '#fbf3e2'), cells: [1, 1, 1], top: null }).hip(-3.3, 0.85, 1.9, 1.0, 0.8, 0.36, 0.1, look(S.awning, '#e58a9c'), TRIM);
  for (const [x, z, c] of [[3.2, 2.2, '#f6d66f'], [3.5, -2.2, '#9fcbe4'], [-3.4, -2.1, '#f2a3b3']] as const) k.bar([x, 0, z], [x, 0.9, z], 0.02, DARK, 4).lathe(x, z, [[0.62, 0.78], [0.02, 1.08]], 10, look(S.awning, c)).lathe(x, z, [[0.24, 0.4], [0.0001, 0.41]], 10, WOOD);
  for (const z of [-0.42, 0.42]) for (const rad of [R, R * 0.86]) for (let i = 0; i < 48; i++) { const a = (i / 48) * PI * 2, b = ((i + 1) / 48) * PI * 2; r.bar([sin(a) * rad, cos(a) * rad, z], [sin(b) * rad, cos(b) * rad, z], 0.035, WHITE, 5); }
  for (let i = 0; i < N; i++) { const a = (i / N) * PI * 2, p = (d: number, z: number, t = a): [number, number, number] => [sin(t) * d, cos(t) * d, z]; for (const z of [-0.42, 0.42]) r.bar(p(0.15, z * 1.6), p(R, z), 0.014, WHITE, 4).bar(p(R * 0.86, z), p(R, z, a + PI / N), 0.014, WHITE, 3).ball(...p(R + 0.05, z), 0.06, look(S.lamp, tones[i % 4]!, 0, 2), 6).ball(...p(R * 0.86, z, a + PI / N), 0.045, look(S.lamp, tones[(i + 1) % 4]!, 0, 2), 6); r.bar(p(R, -0.42), p(R, 0.42), 0.03, WHITE, 5); }
  const rim = kitMesh(r.build()), c = new Kit();
  c.lathe(0, 0, [[0.0001, -0.56], [0.2, -0.54], [0.24, -0.4]], 10, look(S.metal, '#ffffff', 1)).lathe(0, 0, [[0.23, -0.4], [0.23, -0.2]], 10, look(S.pane, '#334'), [5, 1]).lathe(0, 0, [[0.25, -0.2], [0.18, -0.08], [0.03, 0]], 10, look(S.metal, '#ffffff', 1));
  const cabins = new THREE.InstancedMesh(c.build(), kitMaterial(), N), m = new THREE.Matrix4();
  cabins.castShadow = true; cabins.frustumCulled = false; for (let i = 0; i < N; i++) cabins.setColorAt(i, new THREE.Color(tones[i % 4]!));
  rim.position.y = Y;
  return { group: inBlock('wheel', kitMesh(k.build()), rim, cabins), move(time) { const turn = time * 0.09; rim.rotation.z = -turn; for (let i = 0; i < N; i++) { const a = (i / N) * PI * 2 + turn; cabins.setMatrixAt(i, m.makeTranslation(sin(a) * R, Y + cos(a) * R, 0)); } cabins.instanceMatrix.needsUpdate = true; } };
}

/** The tower rises floor by floor from round 100, and is finished at 250. */
export const FLOORS = 52;
export const floorsAt = (rounds: number): number => Math.max(0, Math.min(FLOORS, Math.round(((rounds - 100) / 150) * FLOORS)));
export function tower(): Mark & { grow(rounds: number): void } {
  const H = 0.5, k = new Kit(), floorShape = (skin: Look | null): THREE.BufferGeometry => {
    const f = new Kit(), n = 24, at = (i: number, r: number): [number, number] => { const a = (i / n) * PI * 2, c = Math.abs(cos(a)), s = Math.abs(sin(a)), l = r / (c ** 5 + s ** 5) ** 0.2; return [sin(a) * l, cos(a) * l]; };
    for (let i = 0; i < n; i++) { const [x0, z0] = at(i, 1.95), [x1, z1] = at(i + 1, 1.95), [a0, b0] = at(i, 2.06), [a1, b1] = at(i + 1, 2.06); if (skin) f.quad([x0, 0.05, z0], [x1, 0.05, z1], [x1, H, z1], [x0, H, z0], skin, [1, 1]); f.quad([a0, 0, b0], [a1, 0, b1], [a1, 0.06, b1], [a0, 0.06, b0], TRIM).three([a0, 0.06, b0], [a1, 0.06, b1], [0, 0.06, 0], look(S.plaster, '#b9b2a6')).three([a1, 0, b1], [a0, 0, b0], [0, 0, 0], TRIM); }
    if (!skin) for (let i = 0; i < 8; i++) { const [x, z] = at(i * 3 + 1.5, 1.6); f.box(x, 0.06, z, 0.12, H - 0.06, 0.12, look(S.plaster, '#a9a297'), { top: null }); }
    return f.build();
  };
  flat(k, 9.2, 7, 0.012, PLAZA).lathe(0, 0, [[2.9, 0], [2.9, 0.12], [0.0001, 0.12]], 40, STONE).lathe(0, 0, [[2.3, 0.12], [2.3, 0.85]], 32, look(S.shop, '#e8e0d2'), [12, 1]).lathe(0, 0, [[2.6, 0.85], [2.6, 0.95], [0.0001, 0.95]], 32, TRIM);
  for (const x of [-3.6, 3.6]) for (const z of [-2, 2]) k.lathe(x, z, [[0.5, 0], [0.5, 0.18], [0.0001, 0.18]], 14, STONE).ball(x, 0.34, z, 0.34, HEDGE, 9);
  const glass = new THREE.InstancedMesh(floorShape(look(S.curtain, '#c3dcea')), kitMaterial(), FLOORS), bare = new THREE.InstancedMesh(floorShape(null), kitMaterial(), 3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const x of [glass, bare]) { x.castShadow = x.receiveShadow = true; x.frustumCulled = false; }
  const c = new Kit(), yellow = look(S.metal, '#e8b23e'), lattice = (a: [number, number, number], b: [number, number, number], n: number, wide: number): void => {
    const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), side = Math.abs(D.y) > 1 ? [[1, 0, 1], [1, 0, -1], [-1, 0, -1], [-1, 0, 1]] : [[0, 1, 0], [0, -0.6, 1], [0, -0.6, -1], [0, 1, 0]], p = (t: number, i: number): [number, number, number] => [A.x + D.x * t + side[i % 4]![0]! * wide, A.y + D.y * t + side[i % 4]![1]! * wide, A.z + D.z * t + side[i % 4]![2]! * wide];
    for (let i = 0; i < 4; i++) { c.bar(p(0, i), p(1, i), 0.022, yellow, 4); for (let j = 0; j < n; j++) c.bar(p(j / n, i), p((j + 1) / n, i + 1), 0.012, yellow, 3); }
  };
  lattice([0, 0, 0], [0, 4.2, 0], 9, 0.13); lattice([-1.3, 3.7, 0], [4.4, 3.7, 0], 12, 0.12); c.box(-1.2, 3.35, 0, 0.5, 0.45, 0.3, look(S.plaster, '#a9a297')).box(0.2, 3.3, 0.2, 0.26, 0.34, 0.24, look(S.pane, '#334')).bar([0, 4.2, 0], [0, 4.8, 0], 0.03, yellow, 4, 0.02).bar([0, 4.75, 0], [3.8, 3.85, 0], 0.008, DARK, 3).bar([0, 4.75, 0], [-1.2, 3.85, 0], 0.008, DARK, 3).bar([3.2, 3.6, 0], [3.2, 1.6, 0], 0.007, DARK, 3).box(3.2, 1.45, 0, 0.5, 0.12, 0.2, look(S.metal, '#8a9196')).ball(0, 4.85, 0, 0.05, look(S.lamp, '#ff4a3a', 0, 3), 6);
  const crane = kitMesh(c.build()), t = new Kit();
  t.lathe(0, 0, [[1.25, 0], [1.1, 0.5], [0.7, 1.3], [0.28, 2.3], [0.1, 3.2], [0.02, 5.2]], 20, look(S.curtain, '#d6e6ee'), [10, 5]).lathe(0, 0, [[1.3, -0.02], [1.3, 0.08]], 20, look(S.lamp, '#ffe2ae', 0, 1)).ball(0, 5.2, 0, 0.07, look(S.lamp, '#ff4a3a', 0, 3), 6);
  const crown = kitMesh(t.build()), group = inBlock('tower', kitMesh(k.build()), glass, bare, crane, crown);
  const size = (i: number): number => 1 - (i / FLOORS) ** 1.6 * 0.36;
  return {
    group,
    grow(rounds) {
      const done = rounds >= 250, n = floorsAt(rounds), put = (mesh: THREE.InstancedMesh, at: number, i: number): void => { mesh.setMatrixAt(at, m.compose(new THREE.Vector3(0, 0.95 + i * H, 0), q.setFromAxisAngle(up, i * 0.036), new THREE.Vector3(size(i), 1, size(i)))); };
      for (let i = 0; i < n; i++) put(glass, i, i);
      for (let i = 0; i < 3; i++) put(bare, i, n + i);
      glass.count = n; bare.count = done ? 0 : 3; glass.instanceMatrix.needsUpdate = bare.instanceMatrix.needsUpdate = true;
      crane.visible = !done; crown.visible = done; crown.position.y = 0.95 + FLOORS * H; crane.position.y = 0.95 + (n + 3) * H;
    },
    move(time) { crane.rotation.y = sin(time * 0.05) * 1.6; },
  };
}

export function turbines(): Mark {
  const group = new THREE.Group(), k = new Kit(), at = [[27, -26], [32.5, -34], [30, -44], [37, -51], [33, -61]] as const, b = new Kit(), H = 8.4;
  for (const [x, z] of at) k.lathe(x, z, [[0.34, -3], [0.34, 0.9]], 14, look(S.plaster, '#efc454')).lathe(x, z, [[0.5, 0.9], [0.5, 0.98], [0.0001, 0.98]], 14, DARK).lathe(x, z, [[0.24, 0.98], [0.12, H]], 14, WHITE).place(x, H + 0.08, z, 0.25, () => k.box(0, -0.13, -0.1, 0.3, 0.28, 0.85, WHITE).ball(0, 0.2, -0.4, 0.035, look(S.lamp, '#ff4a3a', 0, 3), 6));
  b.lathe(0, 0, [[0.15, -0.1], [0.14, 0.06], [0.0001, 0.22]], 12, WHITE);
  // Each blade is a thin twisted leaf: narrow at the hub, widest a little way out, then tapering to a tip.
  for (let i = 0; i < 3; i++) b.place(0, 0, 0, (i / 3) * PI * 2, () => b.quad([-0.05, 0.035, 0.05], [0.05, 0.035, 0.05], [0.17, 0.035, 0.7], [-0.06, 0.085, 0.7], WHITE, undefined, true).quad([-0.06, 0.085, 0.7], [0.17, 0.035, 0.7], [0.03, 0.03, 3.5], [-0.02, 0.03, 3.5], WHITE, undefined, true));
  const rotors = new THREE.InstancedMesh(b.build(), kitMaterial(), at.length), m = new THREE.Matrix4(), n = new THREE.Matrix4();
  rotors.castShadow = false; rotors.frustumCulled = false;
  group.add(kitMesh(k.build()), rotors);
  return { group, move(time) { at.forEach(([x, z], i) => rotors.setMatrixAt(i, m.makeTranslation(x, H + 0.08, z).multiply(n.makeRotationY(0.25)).multiply(n.makeTranslation(0, 0, 0.42)).multiply(n.makeRotationX(PI / 2)).multiply(n.makeRotationY(time * (0.75 + i * 0.06) + i)))); rotors.instanceMatrix.needsUpdate = true; } };
}

/** Sailing boats on slow rounds of the bay. They come with the pier. */
export function sails(): Mark {
  const k = hull(new Kit(), 2.4, 0.4, look(S.plaster, '#fbf7ef'), look(S.wood, '#b98d62'), (b) => { b.box(-0.1, 0.24, 0, 0.7, 0.16, 0.44, TRIM).bar([0.15, 0.2, 0], [0.15, 3.4, 0], 0.025, WHITE, 5); const s = look(S.plaster, '#ffffff', 1); b.three([0.12, 0.6, 0], [-1.15, 0.6, 0.12], [0.14, 3.3, 0], s).three([-1.15, 0.6, 0.12], [0.12, 0.6, 0], [0.14, 3.3, 0], s).three([1.15, 0.4, 0], [0.22, 0.55, 0.1], [0.18, 2.9, 0], s).three([0.22, 0.55, 0.1], [1.15, 0.4, 0], [0.18, 2.9, 0], s); });
  const paths = [[30, 14, 13, 6, 0.028, 0, '#fff8ec'], [-30, 12, 15, 5, 0.022, 2, '#f7c6cf'], [42, -8, 6, 12, 0.026, 4, '#cfe4f0'], [6, 26, 17, 5, 0.018, 1, '#f8e3a0']] as const, mesh = new THREE.InstancedMesh(k.build(), kitMaterial(), paths.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  mesh.frustumCulled = false; paths.forEach((x, i) => mesh.setColorAt(i, new THREE.Color(x[6])));
  return { group: mesh, move(time) { paths.forEach(([x, z, a, b, speed, from], i) => { const t = time * speed + from; mesh.setMatrixAt(i, m.compose(p.set(x + cos(t) * a, sin(time + i) * 0.04, z + sin(t) * b), q.setFromEuler(e.set(0.1 + sin(time * 0.9 + i) * 0.04, Math.atan2(-cos(t) * b, -sin(t) * a), cos(time * 0.7 + i) * 0.03)), one)); }); mesh.instanceMatrix.needsUpdate = true; } };
}
