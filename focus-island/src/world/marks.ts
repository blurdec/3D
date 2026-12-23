import * as THREE from 'three';
import { fromTown, meadow, POND, SPECIAL, TOWN, type Special } from './layout';
import { hull, type Mark } from './home';
import { DAUB, Garden, IRON, OAK, PALE, PLANK, spire, STONE, TILE } from './houses';
import { Kit, kitMaterial, kitMesh, look, S } from './kit';
import { CELL, leafMaterial } from './leaf';

/* The large things of the village that move or stand alone. The castle is with the houses. */
const { PI, sin, cos, floor, sqrt } = Math;
const TRIM = look(S.plaster, '#f8f3e8'), WHITE = look(S.metal, '#f1f0ec'), GOLD = look(S.metal, '#e0b85c'), RED = look(S.slate, '#c9765c'), BLUE = look(S.slate, '#7391ad'), GLASS = look(S.pane, '#26323a', 0, 0.3), LAMP = look(S.lamp, '#ffc37a', 0, 1.4), CANVAS = look(S.cloth, '#f6eedb');
/** Stands in its own part of the village, looking its own way. */
function at(name: Special, k: Kit, v: Garden, bloom: string, ...parts: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group(), s = SPECIAL[name], [x, z] = fromTown(s.u, s.v), green = new THREE.InstancedMesh(v.g.build(), leafMaterial('#7d9a45').material, 1);
  green.setMatrixAt(0, new THREE.Matrix4()); green.setColorAt(0, new THREE.Color(bloom)); green.castShadow = green.receiveShadow = true; green.frustumCulled = false;
  g.position.set(x, name === 'pond' ? POND.y : meadow(s.u, s.v), z); g.rotation.y = TOWN.turn + s.turn; g.add(kitMesh(k.build(0.012)), green, ...parts);
  return g;
}

export function clockTower(): Mark {
  const k = new Kit(), v = new Garden(k, 5), H = 4.5, W = 1.5;
  k.box(0, -0.6, 0, W + 0.4, 0.95, W + 0.4, STONE).box(0, 0.35, 0, W + 0.12, 0.2, W + 0.12, STONE).box(0, 0.5, 0, W, H - 0.5, W, STONE, { top: null }).box(0, H, 0, W + 0.26, 0.14, W + 0.26, OAK, { bottom: true }).box(0, H + 0.14, 0, W + 0.12, 1.5, W + 0.12, DAUB, { top: null });
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 20; i++) k.box(x * (W / 2 - 0.05), 0.5 + i * 0.2, z * (W / 2 - 0.05), i % 2 ? 0.3 : 0.2, 0.185, i % 2 ? 0.2 : 0.3, STONE);
  for (let i = 0; i < 4; i++) k.place(0, 0, 0, (i * PI) / 2, () => {
    k.place(0, 0, W / 2 + 0.06, 0, () => {
      for (const s of [-1, 1]) k.box(s * W * 0.5, H + 0.14, 0, 0.11, 1.5, 0.09, OAK).beam([s * W * 0.48, H + 0.2, 0.02], [s * 0.42, H + 0.62, 0.02], 0.06, 0.05, OAK).beam([s * W * 0.48, H + 1.55, 0.02], [s * 0.42, H + 1.15, 0.02], 0.06, 0.05, OAK);
      k.box(0, H + 1.56, 0, W + 0.24, 0.1, 0.12, OAK);
      k.place(0, H + 0.88, 0, 0, () => { k.lathe(0, 0, [[0.58, 0], [0.58, 0.07], [0.5, 0.08], [0.48, 0.04], [0.0001, 0.04]], 28, (s) => (s < 3 ? OAK : look(S.lamp, '#fff1d0', 0, -1.5))); for (let h = 0; h < 12; h++) { const a = (h / 12) * PI * 2; k.place(sin(a) * 0.4, 0.042, -cos(a) * 0.4, -a, () => k.box(0, 0, 0, h % 3 ? 0.026 : 0.042, 0.01, h % 3 ? 0.07 : 0.11, IRON)); } }, PI / 2);
    });
    k.place(0, 0, W / 2, 0, () => { for (const y of [1.55, 2.9]) if (i || y > 2) k.arch(0, y, 0.26, 0.74, GLASS, STONE, 0.06); });
  });
  k.place(0, 0, W / 2 + 0.02, 0, () => { k.arch(0, -0.05, 0.56, 1.05, look(S.wood, '#6f8fae'), STONE, 0.12).box(0.5, 0.86, 0.14, 0.09, 0.13, 0.09, LAMP); v.vine(-0.45, 0, 0.7, 3.4, 0.4, 0.05); }); k.place(W / 2 + 0.02, 0, 0, PI / 2, () => v.vine(0.1, 0, 1.1, 2.6, 0.25, 0.05));
  spire(k, 0, H + 1.64, 0, W + 0.12, 2.5, RED);
  for (let i = 0; i < 12; i++) { const a = 1.2 + i * 0.36; v.stand(cos(a) * 1.35, 0, sin(a) * 1.35, 0.3, i % 2 ? CELL.daisy : CELL.lavender); } v.bush(-1.1, 0, 0.9, 0.34, 0.45, 0.4).bush(1.15, 0, -0.7, 0.36, 0.5);
  const hand = (l: number, w: number): THREE.BufferGeometry => new Kit().box(0, -0.07, 0, w, l + 0.07, 0.016, IRON).build();
  const long = new THREE.InstancedMesh(hand(0.38, 0.036), kitMaterial(), 4), short = new THREE.InstancedMesh(hand(0.25, 0.05), kitMaterial(), 4), m = new THREE.Matrix4(), n = new THREE.Matrix4(), group = at('clock', k, v, '#f0a3b4', long, short);
  let shown = -1;
  return { group, move(_, hour) {
    const minute = floor(hour * 60);
    if (minute === shown) return;
    shown = minute;
    for (const [mesh, turns] of [[long, minute / 60], [short, minute / 720]] as const) { for (let i = 0; i < 4; i++) mesh.setMatrixAt(i, m.makeRotationY((i * PI) / 2).multiply(n.makeTranslation(0, H + 0.88, W / 2 + (mesh === long ? 0.135 : 0.115))).multiply(n.makeRotationZ(-turns * PI * 2))); mesh.instanceMatrix.needsUpdate = true; }
  } };
}

/** A long stone hall with tall windows, a round reading room and a bay of roses. */
export function library(): Mark {
  const k = new Kit(), v = new Garden(k, 8), L = 3.7, D = 1.8, H = 1.75;
  k.box(0, -0.7, 0, L + 0.2, 0.85, D + 0.2, STONE).box(0, 0.1, 0, L, H, D, STONE, { top: null }).roof(0, H + 0.1, 0, L, D, 1.7, RED, { wall: STONE, trim: OAK, size: TILE });
  for (const s of [-1, 1]) k.place(0, 0, 0, s < 0 ? PI : 0, () => k.place(0, 0, D / 2, 0, () => { for (const x of [-1.4, -0.72, 0.72, 1.4]) k.arch(x, 0.42, 0.36, 1.05, GLASS, TRIM, 0.05).box(x, 0.42, 0.016, 0.022, 1.0, 0.015, IRON).box(x, 0.82, 0.016, 0.36, 0.022, 0.015, IRON); for (const x of [-1.76, -1.06, 1.06, 1.76]) k.box(x, -0.1, 0.1, 0.17, 1.3, 0.24, STONE).box(x, 1.2, 0.05, 0.15, 0.4, 0.14, STONE); }));
  k.box(0, -0.7, D / 2 + 0.25, 1.1, 0.82, 0.75, STONE).box(0, 0.1, D / 2 + 0.2, 1.0, 1.5, 0.6, STONE, { top: null }).place(0, 1.6, D / 2, PI / 2, () => k.roof(0, 0, 0, 1.1, 1.0, 0.95, RED, { wall: STONE, trim: OAK, over: 0.14, size: TILE }));
  k.place(0, 0, D / 2 + 0.5, 0, () => { k.arch(0, 0.08, 0.58, 1.05, look(S.wood, '#8c5f45'), TRIM, 0.12).box(0, -0.3, 0.2, 1, 0.38, 0.34, STONE).box(0, -0.36, 0.42, 1.2, 0.34, 0.3, STONE); k.place(0, 1.66, 0, 0, () => k.lathe(0, 0, [[0.2, 0], [0.2, 0.04], [0.15, 0.04], [0.0001, 0.02]], 16, (i) => (i < 3 ? TRIM : GLASS)), PI / 2); for (const s of [-1, 1]) k.box(s * 0.44, 0.75, 0.1, 0.08, 0.12, 0.08, LAMP); for (let i = 0; i < 40; i++) { const a = PI * (i / 39); v.leaf(cos(a) * 0.5, 0.85 + sin(a) * 0.5, 0.12, 0.22, i % 3 ? CELL.leaves : CELL.blossom, [0, 0.3, 1]); } });
  const R = 0.82; k.lathe(-L / 2 - 0.25, 0, [[R * 1.08, -0.7], [R * 1.02, 0.2], [R, 2.7]], 20, STONE).lathe(-L / 2 - 0.25, 0, [[R, 2.65], [R * 1.12, 2.8], [R * 1.12, 2.95]], 20, OAK).cone(-L / 2 - 0.25, 2.96, 0, R * 1.36, 2.0, RED, TILE).ball(-L / 2 - 0.25, 5.0, 0, 0.06, GOLD, 8);
  for (let i = 0; i < 5; i++) k.place(-L / 2 - 0.25, 0, 0, PI * 0.9 + i * 0.63, () => k.place(0, 0, R, 0, () => k.arch(0, i % 2 ? 0.5 : 1.45, 0.26, 0.82, GLASS, TRIM, 0.05)));
  k.box(1.2, 2.4, -0.3, 0.32, 1.5, 0.3, STONE).box(1.2, 3.9, -0.3, 0.4, 0.07, 0.38, STONE);
  k.place(L / 2, 0, 0, PI / 2, () => { v.vine(0, 0, 1.5, 2.3, 0.3); k.arch(0, 1.9, 0.26, 0.5, GLASS, TRIM, 0.05); });
  for (let i = 0; i < 18; i++) { const x = -1.7 + i * 0.2; if (Math.abs(x) > 0.75) v.stand(x, -0.02, D / 2 + 0.34, 0.3, i % 2 ? CELL.daisy : CELL.lavender); } v.bush(1.95, 0, 0.9, 0.36, 0.5, 0.5).bush(-2.4, 0, 0.95, 0.34, 0.4, 0.3).tree(2.45, 0, -0.4, 2.1, 0.75);
  return { group: at('library', k, v, '#e8798f') };
}

/** The pond: lilies, reeds, a jetty with a boat, and a stone bridge for the ducks. */
export function pond(): Mark {
  const k = new Kit(), v = new Garden(k, 12), r = POND.r, shore = (a: number): number => r * (1 + 0.1 * sin(2 * a + 1) + 0.07 * sin(3 * a + 0.4));
  k.lathe(0, 0, [[r * 1.14, -0.16], [0.0001, -0.16]], 48, look(S.water, '#37898c'));
  for (let i = 0; i < 62; i++) { const a = (i / 62) * PI * 2 + sin(i * 7) * 0.03, d = shore(a) - 0.02 + sin(i * 3) * 0.09, big = 0.12 + (i % 5) * 0.03; k.place(cos(a) * d, -0.12, sin(a) * d, i, () => k.ball(0, 0, 0, big, STONE, 7, 0.7)); }
  for (let i = 0; i < 19; i++) { const a = i * 2.4, d = 0.7 + sqrt(i / 19) * 1.7, x = cos(a) * d, z = sin(a) * d; if (x > 1 && z > -0.6 && z < 1) continue; k.lathe(x, z, [[0.17, -0.148], [0.0001, -0.143]], 9, look(S.green, '#7fae55')); if (i % 3 === 0) for (let j = 0; j < 4; j++) v.leaf(x + (j % 2) * 0.05, -0.08, z + (j >> 1) * 0.05, 0.17, CELL.blossom, [0, 1, 0], 1.05, 0.02); }
  for (let i = 0; i < 52; i++) { const a = 1.9 + i * 0.075, d = shore(a) + sin(i * 5) * 0.16 - 0.06; v.stand(cos(a) * d, -0.2, sin(a) * d, 0.62 + (i % 4) * 0.12, CELL.reed); }
  k.place(shore(0.1), 0, 0.3, 0, () => { k.box(-0.75, -0.02, 0, 1.9, 0.05, 0.55, PLANK, { bottom: true }); for (const x of [-1.62, -0.8, 0.05]) for (const z of [-0.26, 0.26]) k.bar([x, -0.7, z], [x, 0.22, z], 0.035, OAK, 6); k.box(-1.6, 0.24, 0.26, 0.08, 0.12, 0.08, LAMP); });
  k.place(1.35, -0.17, 1.15, 0.5, () => hull(k, 1.05, 0.22, look(S.wood, '#c97b6e'), PLANK, (b) => { b.box(0.1, 0.13, 0, 0.09, 0.02, 0.36, PALE); }));
  v.tree(-2.9, 0, -2.6, 2.6, 1.15, CELL.leaves, 10).tree(3.2, 0, -2.3, 2.1, 0.85, CELL.blossom, 8); for (let i = 0; i < 26; i++) { const a = i * 0.9, d = shore(a) + 0.35 + (i % 3) * 0.2; v.stand(cos(a) * d, 0, sin(a) * d, 0.3, i % 3 ? CELL.daisy : CELL.lavender); }
  return { group: at('pond', k, v, '#f6b3c6') };
}

/** An old stone windmill with cloth sails. */
export function windmill(): Mark {
  const k = new Kit(), v = new Garden(k, 15), b = new Kit(), H = 3.5;
  k.lathe(0, 0, [[1.28, -0.7], [1.2, 0.2], [1.02, 1.6], [0.86, H]], 22, STONE).lathe(0, 0, [[0.86, H - 0.02], [1.02, H + 0.1], [1.02, H + 0.22]], 22, OAK).cone(0, H + 0.2, 0, 1.28, 1.75, RED, TILE).ball(0, H + 2.0, 0, 0.07, GOLD, 8);
  k.lathe(0, 0, [[1.13, 1.42], [1.52, 1.48], [1.52, 1.54], [1.05, 1.54]], 22, PLANK); for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2, c = ((i + 1) / 14) * PI * 2; k.bar([sin(a) * 1.46, 1.54, cos(a) * 1.46], [sin(a) * 1.46, 1.86, cos(a) * 1.46], 0.02, OAK, 4).bar([sin(a) * 1.46, 1.86, cos(a) * 1.46], [sin(c) * 1.46, 1.86, cos(c) * 1.46], 0.018, OAK, 4); if (i % 2) k.bar([sin(a) * 1.1, 0.95, cos(a) * 1.1], [sin(a) * 1.46, 1.46, cos(a) * 1.46], 0.026, OAK, 4); }
  k.place(0, 0, 1.17, 0, () => k.arch(0, -0.02, 0.5, 0.92, look(S.wood, '#7fa7a0'), TRIM, 0.12).box(0.46, 0.7, 0.05, 0.08, 0.12, 0.08, LAMP)); for (const [a, y] of [[1.3, 0.6], [-1.4, 0.7], [0, 2.1], [1.7, 2.3], [-1.6, 2.2], [PI, 0.7], [PI, 2.2]] as const) k.place(0, 0, 0, a, () => k.place(0, 0, 1.14 - y * 0.088, 0, () => k.arch(0, y, 0.24, 0.5, GLASS, TRIM, 0.05)));
  k.bar([0, H + 0.42, 0.7], [0, H + 0.5, 1.5], 0.075, OAK, 8); k.lathe(1.15, 1.2, [[0.17, 0], [0.2, 0.18], [0.12, 0.3], [0.0001, 0.34]], 9, look(S.cloth, '#ddcba2')).lathe(1.5, 1.0, [[0.16, 0], [0.19, 0.16], [0.11, 0.28], [0.0001, 0.31]], 9, look(S.cloth, '#d4c094'));
  k.place(-0.9, 0, 0.72, -0.9, () => v.vine(0, 0, 0.9, 1.4, 0.4)); v.bush(-1.35, 0, 0.5, 0.36, 0.5, 0.5).bush(1.2, 0, -0.9, 0.4, 0.5); for (let i = 0; i < 16; i++) { const a = i * 0.41 + 0.5; v.stand(cos(a) * 1.75, -0.02, sin(a) * 1.75, 0.32, i % 3 ? CELL.daisy : CELL.lavender); }
  b.lathe(0, 0, [[0.13, -0.08], [0.13, 0.1], [0.0001, 0.18]], 10, OAK);
  for (let i = 0; i < 4; i++) b.place(0, 0, 0, (i / 4) * PI * 2 + 0.3, () => { b.box(0, -0.03, 1.15, 0.07, 0.06, 2.3, OAK, { bottom: true }); for (let j = 0; j < 9; j++) b.box(0.2, 0, 0.55 + j * 0.21, 0.44, 0.025, 0.028, PALE, { bottom: true }); for (const x of [0.41]) b.box(x, 0, 1.4, 0.028, 0.025, 1.72, PALE, { bottom: true }); b.quad([0.05, 0.035, 2.2], [0.39, 0.075, 2.2], [0.39, 0.075, 0.6], [0.05, 0.035, 0.6], CANVAS, undefined, true); });
  const wings = kitMesh(b.build()), hub = new THREE.Group(); hub.position.set(0, H + 0.5, 1.52); hub.rotation.x = PI / 2 - 0.1; hub.add(wings);
  return { group: at('windmill', k, v, '#f5c46b', hub), move(time) { wings.rotation.y = time * 0.42; } };
}

/** A mill with a wheel that turns in the pond. */
export function watermill(): Mark {
  const k = new Kit(), v = new Garden(k, 18), w = new Kit(), R = 0.86;
  k.box(0.2, -0.8, 0, 1.75, 1.95, 1.6, STONE, { top: null }).box(0.2, 1.15, 0, 1.85, 0.75, 1.7, DAUB, { top: null }).place(0.2, 1.9, 0, 0, () => k.roof(0, 0, 0, 1.85, 1.7, 1.35, BLUE, { wall: DAUB, trim: OAK, size: TILE }));
  for (const [t, wide, out] of [[0, 1.85, 0.85], [PI, 1.85, 0.85], [PI / 2, 1.7, 1.125], [-PI / 2, 1.7, 0.725]] as const) k.place(0, 0, 0, t, () => k.place(Math.abs(sin(t)) > 0.5 ? 0 : 0.2 * cos(t), 0, out, 0, () => { for (const x of [-0.5, -0.17, 0.17, 0.5]) k.box(x * wide, 1.15, 0.01, 0.075, 0.75, 0.05, OAK); for (const y of [1.12, 1.84]) k.box(0, y, 0.012, wide + 0.04, 0.075, 0.06, OAK); k.window(0, 1.32, 0.34, 0.36, OAK); for (const s of [-1, 1]) k.beam([s * wide * 0.48, 1.2, 0.01], [s * wide * 0.2, 1.82, 0.01], 0.055, 0.045, OAK); }));
  k.place(0.35, 0, 0.8, 0, () => { k.arch(0, 0.02, 0.46, 0.8, look(S.wood, '#d0a24e'), STONE).box(0.42, 0.62, 0.08, 0.08, 0.12, 0.08, LAMP).box(0, -0.35, 0.16, 0.8, 0.36, 0.34, STONE); }); k.place(1.075, 0, 0, PI / 2, () => v.vine(0, 0, 1.1, 1.8, 0.35)); k.box(0.75, 2.5, -0.35, 0.3, 1.0, 0.28, STONE).box(0.75, 3.5, -0.35, 0.38, 0.06, 0.36, STONE);
  k.box(-1.25, -0.9, 0.95, 0.24, 1.55, 0.26, STONE).box(-1.25, -0.9, -0.95, 0.24, 1.55, 0.26, STONE).bar([-1.4, 0.5, 0], [-0.6, 0.5, 0], 0.06, OAK, 8).box(-1.36, -0.9, 0, 0.12, 1.36, 0.3, STONE);
  v.bush(1.25, 0, 0.85, 0.32, 0.42, 0.4); for (let i = 0; i < 9; i++) v.stand(-0.4 + i * 0.2, 0, 1.12 + (i % 2) * 0.12, 0.28, i % 3 ? CELL.daisy : CELL.lavender);
  for (const x of [-0.17, 0.17]) for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2, b = ((i + 1) / 20) * PI * 2; w.beam([x, cos(a) * R, sin(a) * R], [x, cos(b) * R, sin(b) * R], 0.1, 0.035, OAK, [1, 0, 0]); if (i % 5 === 0) w.bar([x, 0, 0], [x, cos(a) * R, sin(a) * R], 0.026, PLANK, 5); }
  for (let i = 0; i < 14; i++) w.place(0, 0, 0, 0, () => w.box(0, R * 0.84, 0, 0.32, 0.2, 0.025, PLANK, { bottom: true }), (i / 14) * PI * 2);
  const wheel = kitMesh(w.build()); wheel.position.set(-1.0, 0.5, 0);
  return { group: at('watermill', k, v, '#fff4e4', wheel), move(time) { wheel.rotation.x = time * 0.5; } };
}

/** Sailing boats on slow rounds of the bay. They come with the pier. */
export function sails(): Mark {
  const k = hull(new Kit(), 2.4, 0.4, look(S.plaster, '#fbf7ef'), look(S.wood, '#b98d62'), (b) => { b.box(-0.1, 0.24, 0, 0.7, 0.16, 0.44, TRIM).bar([0.15, 0.2, 0], [0.15, 3.4, 0], 0.025, WHITE, 5); const s = look(S.plaster, '#ffffff', 1); b.three([0.12, 0.6, 0], [-1.15, 0.6, 0.12], [0.14, 3.3, 0], s).three([-1.15, 0.6, 0.12], [0.12, 0.6, 0], [0.14, 3.3, 0], s).three([1.15, 0.4, 0], [0.22, 0.55, 0.1], [0.18, 2.9, 0], s).three([0.22, 0.55, 0.1], [1.15, 0.4, 0], [0.18, 2.9, 0], s); });
  const paths = [[30, 14, 13, 6, 0.028, 0, '#fff8ec'], [-30, 12, 15, 5, 0.022, 2, '#f7c6cf'], [42, -8, 6, 12, 0.026, 4, '#cfe4f0'], [6, 26, 17, 5, 0.018, 1, '#f8e3a0']] as const, mesh = new THREE.InstancedMesh(k.build(), kitMaterial(), paths.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  mesh.frustumCulled = false; paths.forEach((x, i) => mesh.setColorAt(i, new THREE.Color(x[6])));
  return { group: mesh, move(time) { paths.forEach(([x, z, a, b, speed, from], i) => { const t = time * speed + from; mesh.setMatrixAt(i, m.compose(p.set(x + cos(t) * a, sin(time + i) * 0.04, z + sin(t) * b), q.setFromEuler(e.set(0.1 + sin(time * 0.9 + i) * 0.04, Math.atan2(-cos(t) * b, -sin(t) * a), cos(time * 0.7 + i) * 0.03)), one)); }); mesh.instanceMatrix.needsUpdate = true; } };
}
