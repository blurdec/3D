import * as THREE from 'three';
import { BRIDGE, HOUSE, ISLET, PIER } from './layout';
import { DAUB, Garden, OAK, STONE, TILE } from './houses';
import { Kit, kitMesh, look, S } from './kit';
import { CELL, leafMaterial } from './leaf';
import { shared } from './shared';

/** Something large the island earned. `move` keeps its moving parts going. */
export interface Mark { group: THREE.Object3D; move?(time: number, hour: number): void }
type Ground = (x: number, z: number) => number;
const { PI, sin, cos, atan2, hypot } = Math;
const TRIM = look(S.plaster, '#fbf7ee'), ROOF = look(S.slate, '#c9705a'), WOOD = look(S.wood, '#9b7350'), DARK = look(S.metal, '#3d4246'), ROCK = look(S.stone, '#a89d8d'), LAMP = look(S.lamp, '#ffc37a', 0, 2);

export function house(): Mark {
  const k = new Kit(), v = new Garden(k, 3), mint = look(S.wood, '#83b8a1'), door = look(S.wood, '#d98593'), n = TILE * 0.95;
  k.box(-0.1, -0.35, 0.05, 3.1, 0.5, 2.35, STONE);
  k.place(0, 0.15, 0, 0, () => {
    // The main house, with its ridge from side to side.
    k.box(-0.15, 0, -0.2, 2.6, 0.8, 1.6, STONE, { top: null }).box(-0.15, 0.8, -0.2, 2.6, 0.82, 1.6, DAUB, { top: null }).roof(-0.15, 1.62, -0.2, 2.6, 1.6, 1.3, ROOF, { wall: DAUB, trim: OAK, size: n });
    // The wing that looks towards the tree.
    k.box(-0.8, 0, 0.72, 1.05, 0.8, 0.5, STONE, { top: null }).box(-0.8, 0.8, 0.72, 1.05, 0.82, 0.5, DAUB, { top: null });
    k.place(-0.8, 1.62, 0.28, PI / 2, () => k.roof(0, 0, 0, 1.36, 1.05, 1.05, ROOF, { wall: DAUB, trim: OAK, over: 0.14, size: n }));
    for (const [x, z] of [[-1.45, 0.6], [1.15, 0.6], [-1.45, -1], [1.15, -1], [-1.325, 0.97], [-0.275, 0.97]] as const) k.box(x, 0.8, z, 0.1, 0.82, 0.1, OAK, { top: null });
    for (const [x, y] of [[-1.06, 0.8], [-0.54, 0.8]] as const) k.box(x, y, 0.975, 0.055, 0.82, 0.03, OAK);
    k.beam([-1.3, 0.84, 0.975], [-1.08, 1.58, 0.975], 0.05, 0.03, OAK).beam([-0.3, 0.84, 0.975], [-0.52, 1.58, 0.975], 0.05, 0.03, OAK).box(-0.8, 1.58, 0.975, 1.08, 0.07, 0.04, OAK);
    k.box(-0.15, 0.76, -0.2, 2.68, 0.08, 1.68, OAK).box(-0.8, 0.76, 0.72, 1.12, 0.08, 0.56, OAK);
    k.place(-0.8, 0, 0.97, 0, () => k.window(0, 0.22, 0.5, 0.46, TRIM, { shutters: mint }).window(0, 0.98, 0.42, 0.44, TRIM, { shutters: mint }));
    k.place(-0.8, 1.98, 1.005, 0, () => k.window(0, 0, 0.18, 0.2, TRIM, { bars: [2, 1] }));
    // The porch.
    k.box(0.47, -0.02, 0.98, 1.42, 0.06, 0.78, WOOD);
    for (const x of [-0.18, 0.47, 1.12]) k.box(x, 0.04, 1.3, 0.08, 0.8, 0.08, OAK).box(x, 0.76, 1.3, 0.14, 0.06, 0.12, OAK);
    k.tiles([-0.3, 0.84, 1.44], [1.27, 0.84, 1.44], [1.27, 1.12, 0.6], [-0.3, 1.12, 0.6], ROOF, n).box(0.485, 0.79, 1.42, 1.57, 0.06, 0.05, TRIM).quad([1.27, 0.8, 1.44], [-0.3, 0.8, 1.44], [-0.3, 1.06, 0.6], [1.27, 1.06, 0.6], TRIM);
    k.rail([0.5, 0.04, 1.3], [1.12, 0.04, 1.3], 0.27, 0.13, TRIM, 0.014).rail([1.12, 0.04, 1.3], [1.12, 0.04, 0.64], 0.27, 0.13, TRIM, 0.014);
    for (let i = 0; i < 3; i++) k.box(0.14, -0.08 - i * 0.075, 1.46 + i * 0.15, 0.56, 0.075, 0.18, ROCK);
    k.place(0.14, 0.04, 0.6, 0, () => {
      k.box(0, 0, 0.01, 0.4, 0.68, 0.05, TRIM).box(0, 0, 0.03, 0.31, 0.63, 0.05, door).ball(0.11, 0.3, 0.07, 0.018, look(S.metal, '#d8b25a'), 6);
      k.quad([-0.09, 0.38, 0.058], [0.09, 0.38, 0.058], [0.09, 0.56, 0.058], [-0.09, 0.56, 0.058], look(S.pane, '#333'), [1, 1]);
    });
    k.place(0.74, 0, 0.6, 0, () => k.window(0, 0.22, 0.42, 0.42, TRIM, { shutters: mint }));
    k.bar([0.44, 0.8, 1.1], [0.44, 0.7, 1.1], 0.008, DARK, 4).box(0.44, 0.6, 1.1, 0.07, 0.1, 0.07, LAMP).box(0.44, 0.7, 1.1, 0.1, 0.02, 0.1, DARK);
    k.place(0, 0, 0.6, 0, () => k.window(0.55, 1.12, 0.42, 0.36, TRIM, { shutters: mint }));
    // The other sides.
    k.place(1.15, 0, -0.2, PI / 2, () => k.window(0.32, 0.22, 0.4, 0.44, TRIM, { shutters: mint }).window(-0.36, 0.22, 0.4, 0.44, TRIM, { shutters: mint }).window(0, 1.0, 0.44, 0.44, TRIM, { shutters: mint }).window(0, 1.72, 0.22, 0.24, TRIM));
    k.place(-1.45, 0, -0.2, -PI / 2, () => k.window(0.3, 0.22, 0.4, 0.44, TRIM, { shutters: mint }).window(-0.35, 0.22, 0.4, 0.44, TRIM, { shutters: mint }).window(0, 1.0, 0.44, 0.44, TRIM, { shutters: mint }).window(0, 1.72, 0.22, 0.24, TRIM));
    k.place(-0.15, 0, -1, PI, () => { for (const x of [-0.8, 0, 0.8]) k.window(x, 0.22, 0.4, 0.44, TRIM).window(x, 1.0, 0.4, 0.42, TRIM); });
    // Chimney.
    k.box(0.72, 1.7, -0.55, 0.32, 1.42, 0.3, STONE).box(0.72, 3.12, -0.55, 0.4, 0.07, 0.38, STONE).lathe(0.72, -0.55, [[0.07, 3.19], [0.06, 3.34], [0.0001, 3.34]], 8, look(S.plaster, '#9a5b48'));
  });
  // A picket fence with a gate gap, and a letter box.
  const fence = look(S.plaster, '#fdfaf2');
  const run = (x0: number, z0: number, x1: number, z1: number): void => { const n = Math.round(hypot(x1 - x0, z1 - z0) / 0.12); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n; k.place(x, 0, z, atan2(x1 - x0, z1 - z0) + PI / 2, () => k.box(0, 0, 0, 0.055, 0.3, 0.02, fence, { top: null }).three([-0.0275, 0.3, 0.01], [0.0275, 0.3, 0.01], [0, 0.35, 0.01], fence).three([0.0275, 0.3, -0.01], [-0.0275, 0.3, -0.01], [0, 0.35, -0.01], fence)); } k.bar([x0, 0.1, z0], [x1, 0.1, z1], 0.014, fence, 4).bar([x0, 0.24, z0], [x1, 0.24, z1], 0.014, fence, 4); };
  run(-1.75, 1.75, -0.35, 1.95); run(0.7, 1.95, 1.7, 1.7); run(1.7, 1.7, 1.95, 0.2); run(-1.75, 1.75, -1.95, 0.3);
  k.bar([0.62, 0, 2.05], [0.62, 0.32, 2.05], 0.02, WOOD, 5).box(0.62, 0.32, 2.05, 0.1, 0.1, 0.17, look(S.metal, '#d4707f'));
  // Roses up the front, ivy on the side, and flowers by the wall.
  k.place(0, 0.15, 0, 0, () => {
    k.place(-0.8, 0, 1.0, 0, () => { v.vine(-0.4, 0, 0.42, 1.7, 0.4, 0.04); for (const [x, y] of [[0, 0.1], [0, 0.86]] as const) for (let i = 0; i < 8; i++) v.leaf(x - 0.28 + i * 0.08, y + 0.04, 0.05, 0.17, i % 3 ? CELL.blossom : CELL.leaves, [0, 0.8, 1], 1, 0.1); });
    k.place(1.17, 0, -0.2, PI / 2, () => v.vine(-0.55, 0, 0.8, 2.0, 0.1, 0.1)); k.place(1.14, 0, 1.34, 0, () => v.vine(0, 0, 0.3, 1.1, 0.5)); for (let i = 0; i < 20; i++) v.leaf(-0.25 + i * 0.078, 0.9, 1.44, 0.2, i % 3 ? CELL.leaves : CELL.blossom, [0, 0.6, 1]);
  });
  for (let i = 0; i < 15; i++) { const x = -1.6 + i * 0.22; if (x < -0.2 || x > 0.5) v.stand(x, 0, 1.55, 0.3, i % 2 ? CELL.daisy : CELL.lavender); } v.bush(1.55, 0, 0.7, 0.3, 0.42, 0.5).bush(-1.72, 0, -0.3, 0.32, 0.45, 0.1);
  const group = kitMesh(k.build(0.012)), green = new THREE.InstancedMesh(v.g.build(), leafMaterial('#7d9a45').material, 1);
  green.setMatrixAt(0, new THREE.Matrix4()); green.setColorAt(0, new THREE.Color('#f0a3b4')); green.castShadow = green.receiveShadow = true; green.frustumCulled = false; group.add(green);
  group.position.set(HOUSE.x, 1.4, HOUSE.z); group.rotation.y = HOUSE.turn;
  return { group };
}

export function bridge(ground: Ground): Mark {
  const k = new Kit(), { from, to } = BRIDGE, long = hypot(to.x - from.x, to.z - from.z), y0 = ground(from.x, from.z) + 0.05, y1 = ground(to.x, to.z) + 0.05, W = 0.95;
  const y = (t: number): number => y0 + (y1 - y0) * t + sin(PI * t) * 0.85, rope = look(S.wood, '#b48a5c'), post = look(S.wood, '#7b5a3f');
  const planks = Math.round(long / 0.155);
  for (let i = 0; i < planks; i++) { const t = (i + 0.5) / planks, tip = atan2(y(t + 0.01) - y(t - 0.01), long * 0.02); k.place(t * long, y(t), 0, 0, () => k.box(0, 0, 0, 0.14, 0.05, W + (i % 3) * 0.03, look(S.wood, ['#a98261', '#9c7656', '#b28d6b'][i % 3]!), { bottom: true }), 0, tip); }
  const N = 18;
  for (const s of [-1, 1]) {
    for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N; k.bar([a * long, y(a) - 0.08, s * W * 0.4], [b * long, y(b) - 0.08, s * W * 0.4], 0.055, post, 5).bar([a * long, y(a) + 0.5, s * W * 0.52], [b * long, y(b) + 0.5, s * W * 0.52], 0.03, rope, 5).bar([a * long, y(a) + 0.28, s * W * 0.52], [b * long, y(b) + 0.28, s * W * 0.52], 0.018, rope, 4); }
    for (let i = 0; i <= 9; i++) { const t = i / 9; k.box(t * long, y(t) - 0.12, s * W * 0.52, 0.075, 0.7, 0.075, post).ball(t * long, y(t) + 0.61, s * W * 0.52, 0.05, post, 6); }
    for (const t of [0.3, 0.7]) k.bar([t * long, -2.4, s * W * 0.46], [t * long, y(t), s * W * 0.4], 0.075, post, 7);
    for (const t of [0, 1]) k.box(t * long, y(t) + 0.58, s * W * 0.52, 0.09, 0.12, 0.09, LAMP).box(t * long, y(t) + 0.7, s * W * 0.52, 0.13, 0.03, 0.13, DARK);
  }
  for (const t of [0.3, 0.7]) k.bar([t * long, 0.35, -W * 0.45], [t * long, y(t) - 0.15, W * 0.42], 0.035, post, 5);
  const group = kitMesh(k.build());
  group.position.set(from.x, 0, from.z); group.rotation.y = -atan2(to.z - from.z, to.x - from.x);
  return { group };
}

export function lighthouse(ground: Ground): Mark {
  const k = new Kit(), white = look(S.plaster, '#fbf6ec'), coral = look(S.plaster, '#e0776f'), H = 5.4, r = (y: number): number => 0.98 - 0.4 * (y / H) ** 0.8;
  k.lathe(0, 0, [[1.32, -0.5], [1.26, 0.2], [1.1, 0.24]], 28, ROCK);
  k.lathe(0, 0, Array.from({ length: 11 }, (_, i) => [r((i / 10) * H), 0.2 + (i / 10) * H] as const), 28, (i) => (Math.floor(i / 2) % 2 ? coral : white));
  const top = H + 0.2;
  k.lathe(0, 0, [[0.58, top - 0.16], [0.86, top], [0.86, top + 0.07], [0.0001, top + 0.07]], 28, TRIM);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2, b = ((i + 1) / 16) * PI * 2, p = (t: number, y: number): [number, number, number] => [sin(t) * 0.81, top + y, cos(t) * 0.81]; k.bar(p(a, 0.05), p(a, 0.34), 0.014, DARK, 4).bar(p(a, 0.34), p(b, 0.34), 0.018, DARK, 4).bar(p(a, 0.2), p(b, 0.2), 0.01, DARK, 4); }
  k.lathe(0, 0, [[0.5, top + 0.05], [0.5, top + 0.22]], 12, coral).lathe(0, 0, [[0.47, top + 0.22], [0.47, top + 0.86]], 12, look(S.pane, '#334', 0, 0.12), [12, 1]).lathe(0, 0, [[0.2, top + 0.3], [0.24, top + 0.5], [0.2, top + 0.72], [0.0001, top + 0.74]], 12, look(S.lamp, '#ffd58c', 0, 4));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; k.bar([sin(a) * 0.48, top + 0.2, cos(a) * 0.48], [sin(a) * 0.48, top + 0.88, cos(a) * 0.48], 0.016, DARK, 4); }
  k.lathe(0, 0, [[0.62, top + 0.84], [0.62, top + 0.9], [0.5, top + 1.05], [0.28, top + 1.24], [0.07, top + 1.34], [0.05, top + 1.42]], 24, look(S.metal, '#d1675f')).ball(0, top + 1.46, 0, 0.075, look(S.metal, '#e9c46a'), 8).bar([0, top + 1.5, 0], [0, top + 1.85, 0], 0.012, DARK, 4);
  [[0.4, 1.5], [2.3, 2.7], [4.1, 3.9], [5.6, 4.7]].forEach(([a, y]) => k.place(sin(a!) * r(y! - 0.2) * 0.99, y!, cos(a!) * r(y! - 0.2) * 0.99, a!, () => k.window(0, 0, 0.17, 0.3, TRIM, { bars: [1, 2] })));
  // Keeper's hut.
  k.place(-0.25, 0.1, 1.25, 0.25, () => {
    k.box(0, -0.4, 0, 1.5, 1.12, 1.0, white, { top: null }).roof(0, 0.72, 0, 1.5, 1.0, 0.72, ROOF, { wall: white, trim: OAK, over: 0.12, size: TILE });
    k.place(0, 0, 0.5, 0, () => k.box(-0.3, 0, 0.01, 0.3, 0.55, 0.04, look(S.wood, '#6f9fb8')).window(0.32, 0.18, 0.34, 0.32, TRIM, { shutters: look(S.wood, '#6f9fb8') }));
    k.place(-0.75, 0, 0, -PI / 2, () => k.window(0, 0.18, 0.34, 0.32, TRIM)).place(0.75, 0, 0, PI / 2, () => k.window(0, 0.18, 0.34, 0.32, TRIM));
  });
  const group = kitMesh(k.build());
  group.position.set(ISLET.x + 0.2, ground(ISLET.x, ISLET.z) - 0.1, ISLET.z - 0.4); group.rotation.y = -0.5;

  // Two beams that sweep the sea after dark. They fade at their edges, along their length, and close to the eye.
  const cone = new THREE.CylinderGeometry(0.16, 2.6, 26, 24, 1, true).translate(0, -13, 0).rotateZ(PI / 2 + 0.03);
  const beam = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { glow: shared.glow },
    vertexShader: 'varying float along; varying vec3 n, e; void main() { along = 1. - uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); e = -p.xyz; n = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float glow; varying float along; varying vec3 n, e; void main() { float rim = abs(dot(normalize(n), normalize(e))), a = pow(rim, 2.2) * pow(1. - along, 1.6) * smoothstep(1.5, 9., length(e)); gl_FragColor = vec4(vec3(1., .86, .58) * a * glow * .36, 1.); }',
  });
  const lamps = new THREE.Group();
  lamps.position.y = top + 0.52;
  for (const a of [0, PI]) { const m = new THREE.Mesh(cone, beam); m.rotation.y = a; m.renderOrder = 5; lamps.add(m); }
  group.add(lamps);
  return { group, move(time) { lamps.rotation.y = time * 0.32; lamps.visible = shared.glow.value > 0.05; } };
}

/** The pier, a sailing boat and a long-tail boat. */
export function pier(): Mark {
  const k = new Kit(), { long } = PIER, deck = 0.62, post = look(S.wood, '#6d5038');
  const board = (x: number, z: number, i: number, wide: number): void => { k.box(x, deck, z, 0.15, 0.05, wide, look(S.wood, ['#a88a6c', '#9b7d60', '#b39679'][i % 3]!), { bottom: true }); };
  for (let i = 0; i < long / 0.165; i++) board(i * 0.165, 0, i, 1.15);
  for (let i = 0; i < 17; i++) board(long - 1.3 + i * 0.165, 1.2, i, 1.4);
  for (let x = 0.4; x < long + 1; x += 1.45) for (const s of [-1, 1]) k.bar([x, -3.4, s * 0.5], [x, deck + (s > 0 ? 0.05 : 0.34), s * 0.5], 0.075, post, 7).bar([x, deck - 0.1, -0.5], [x, deck - 0.1, 0.5], 0.05, post, 5);
  for (const [x, z] of [[long - 1.2, 1.8], [long + 1.2, 1.8], [long + 1.2, 0.4]] as const) k.bar([x, -3.4, z], [x, deck + 0.3, z], 0.075, post, 7);
  for (const [x, z] of [[2.4, 0.5], [5.2, 0.5], [long + 1.2, -0.45]] as const) k.bar([x, deck, z], [x, deck + 1.05, z], 0.022, DARK, 5).box(x, deck + 1.02, z, 0.1, 0.13, 0.1, LAMP).box(x, deck + 1.15, z, 0.14, 0.025, 0.14, DARK);
  k.box(long + 0.6, deck + 0.05, 1.4, 0.3, 0.24, 0.3, WOOD).box(long + 0.25, deck + 0.05, 1.55, 0.24, 0.18, 0.24, WOOD).lathe(long - 0.5, 1.5, [[0.12, deck + 0.05], [0.15, deck + 0.2], [0.12, deck + 0.36], [0.0001, deck + 0.36]], 10, look(S.wood, '#8a6a4b'));
  const group = new THREE.Group();
  group.add(kitMesh(k.build())); group.position.set(PIER.x, 0, PIER.z); group.rotation.y = -PIER.turn;

  const boats: { at: THREE.Object3D; x: number; z: number; turn: number; phase: number }[] = [], berth = (g: THREE.BufferGeometry, x: number, z: number, turn: number): void => { const at = kitMesh(g); group.add(at); boats.push({ at, x, z, turn, phase: x * 1.7 }); };
  berth(hull(new Kit(), 2.5, 0.42, look(S.plaster, '#fbf7ef'), look(S.wood, '#b98d62'), (b) => {
    b.box(-0.15, 0.24, 0, 0.8, 0.2, 0.5, TRIM).bar([0.2, 0.2, 0], [0.2, 3.3, 0], 0.025, look(S.metal, '#c9c4ba'), 5).bar([0.2, 0.62, 0], [-1.1, 0.62, 0], 0.02, WOOD, 5);
    sail(b, [0.16, 0.7, 0], [-1.05, 0.68, 0], [0.18, 3.15, 0], '#fffaf0'); sail(b, [1.2, 0.4, 0], [0.3, 0.6, 0], [0.24, 2.7, 0], '#f7c9d0');
  }).build(), long - 3.1, -1.25, 0.06);
  berth(hull(new Kit(), 2.9, 0.3, look(S.wood, '#9a6a44'), look(S.wood, '#c79a6c'), (b) => {
    for (const x of [-0.7, 0.5]) for (const s of [-1, 1]) b.bar([x, 0.15, s * 0.24], [x, 0.78, s * 0.24], 0.012, DARK, 4);
    b.quad([-0.85, 0.76, 0.34], [0.65, 0.76, 0.34], [0.65, 0.86, 0], [-0.85, 0.86, 0], look(S.awning, '#7fb4a0'), undefined, true).quad([0.65, 0.76, -0.34], [-0.85, 0.76, -0.34], [-0.85, 0.86, 0], [0.65, 0.86, 0], look(S.awning, '#7fb4a0'), undefined, true);
    b.bar([1.42, 0.35, 0], [1.6, 0.72, 0], 0.03, WOOD, 5).ball(1.5, 0.55, 0, 0.07, look(S.green, '#e58aa5'), 7).bar([-1.3, 0.32, 0], [-2.1, 0.02, 0.1], 0.012, DARK, 4);
  }).build(), long - 5.2, 1.2, PI + 0.04);
  return { group, move(time) { for (const b of boats) { const t = time * 1.1 + b.phase; b.at.position.set(b.x, sin(t) * 0.035 + 0.02, b.z); b.at.rotation.set(sin(t * 0.83) * 0.035, b.turn, cos(t * 0.71) * 0.018); } } };
}
function sail(k: Kit, a: [number, number, number], b: [number, number, number], c: [number, number, number], color: string): void { const l = look(S.plaster, color); k.three(a, b, c, l).three(b, a, c, l); }
/** A small boat with a pointed bow towards +x. */
export function hull(k: Kit, long: number, wide: number, side: ReturnType<typeof look>, deck: ReturnType<typeof look>, fit: (k: Kit) => void): Kit {
  const n = 9, row = (i: number): { x: number; w: number; top: number } => { const t = i / n; return { x: (t - 0.5) * long, w: wide * Math.min(1, (1 - t) * 2.4 + 0.02) ** 0.62 * (0.82 + 0.18 * Math.min(1, t * 4)), top: 0.24 + 0.2 * t ** 3 }; };
  for (let i = 0; i < n; i++) {
    const a = row(i), b = row(i + 1);
    for (const s of [1, -1]) {
      const p = (r: typeof a, w: number, y: number): [number, number, number] => [r.x, y, r.w * w * s], A = p(a, 0.62, -0.16), B = p(b, 0.62, -0.16), C = p(b, 1, b.top), D = p(a, 1, a.top);
      if (s > 0) k.quad(A, B, C, D, side); else k.quad(B, A, D, C, side);
      const E = p(a, 0.86, a.top), F = p(b, 0.86, b.top); if (s > 0) k.quad(D, C, F, E, deck); else k.quad(C, D, E, F, deck);
    }
    k.quad([a.x, 0.12, a.w * 0.86], [b.x, 0.12, b.w * 0.86], [b.x, 0.12, -b.w * 0.86], [a.x, 0.12, -a.w * 0.86], deck);
  }
  const e = row(0); k.quad([e.x, -0.16, -e.w * 0.62], [e.x, -0.16, e.w * 0.62], [e.x, e.top, e.w], [e.x, e.top, -e.w], side);
  fit(k); return k;
}
