import * as THREE from 'three';
import { HOUSES, makeCastle, makeNooks, makeScaffold, TONES, type Shape } from './houses';
import { detail, Kit, kitMaterial, look, S } from './kit';
import { CASTLE, castleAt, dice, fromTown, KEEP_Y, LANES, LOTS, meadow, noise, NOOKS, offLane, inPond, outsideTown, SPECIAL, TOWN, toTown, type Built } from './layout';
import { CELL, leafMaterial } from './leaf';
import { bed, streetTree, tuft } from './plants';
import { rockMaterial, boulder } from './props';
import { phone, shared } from './shared';

export interface Village {
  /** Everything in here is in the village's own directions. */
  group: THREE.Group;
  /** Lanes, lanterns and trees at one stage, going to another; `t` from 0 to 1. */
  land(from: number, to: number, t: number): void;
  /** What stands now, and how far each has risen, 0 to 1. */
  buildings(list: readonly { b: Built; v: number }[]): void;
  castle(rounds: number, newest: number): void;
  /** Show what is far from the camera with less detail. */
  watch(camera: THREE.Camera, scale: number): boolean;
  /** How high things stand here. */
  roof(x: number, z: number): number;
}
/** Lanterns along the lanes. */
export const LANTERNS: readonly { u: number; v: number; stage: number }[] = (() => {
  const out: { u: number; v: number; stage: number }[] = [];
  for (const l of LANES) for (let i = 5, side = 1; i < l.points.length - 2; i += 9, side = -side) {
    const a = l.points[i - 1]!, b = l.points[i + 1]!, p = l.points[i]!, n = Math.hypot(b.u - a.u, b.v - a.v), u = p.u + ((b.v - a.v) / n) * side * (l.wide / 2 + 0.26), v = p.v - ((b.u - a.u) / n) * side * (l.wide / 2 + 0.26);
    if (offLane(3, u, v) > 0.12 && LOTS.every((q) => Math.hypot(q.u - u, q.v - v) > 1.55) && out.every((q) => Math.hypot(q.u - u, q.v - v) > 2.6)) out.push({ u, v, stage: l.stage });
  }
  return out;
})();
const first = (u: number, v: number): number => { const [x, z] = fromTown(u, v); return [1, 2, 3].find((s) => outsideTown(s, x, z) < -0.6) ?? 9; };

export function buildVillage(): Village {
  const group = new THREE.Group(), roll = dice(404), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), color = new THREE.Color();
  group.position.set(TOWN.x, 0, TOWN.z); group.rotation.y = TOWN.turn;

  /* Houses, small places and the castle share two meshes: what was built, and what grows on it. */
  const sizes = [1, 2, 3, 4] as const, shapes: Shape[] = [], add = (list: readonly Shape[]): number[] => list.map((x) => shapes.push(x) - 1), make = (): { of: number[][]; nooks: number[]; parts: number[]; scaffold: number } => ({ of: sizes.map((t) => add(HOUSES[t]())), nooks: add(makeNooks()), parts: add(makeCastle()), scaffold: add([makeScaffold()])[0]! });
  const { of, nooks, parts, scaffold } = make(), FAR = shapes.length;
  detail.fine = false; make(); detail.fine = true;
  const many = LOTS.length * 2 + CASTLE.length + 1, sum = (k: 'solid' | 'leaves', f: (g: THREE.BufferGeometry) => number): number => shapes.reduce((n, x) => n + f(x[k]), 0);
  const batch = (k: 'solid' | 'leaves', material: THREE.Material): THREE.BatchedMesh => {
    const b = new THREE.BatchedMesh(many, sum(k, (g) => g.attributes.position!.count), sum(k, (g) => g.index!.count), material);
    for (const x of shapes) b.addGeometry(x[k]);
    for (let i = 0; i < many; i++) { b.addInstance(0); b.setVisibleAt(i, false); }
    b.castShadow = b.receiveShadow = true; b.frustumCulled = false; b.sortObjects = false; group.add(b);
    return b;
  };
  const solid = batch('solid', kitMaterial()), leaves = batch('leaves', leafMaterial('#7d9a45').material), BLOOMS = ['#f0a3b4', '#f7d9dc', '#e8798f', '#f5c46b', '#fff4e4', '#c99be0'];
  let used = 0;
  const what: { shape: number; far: boolean; x: number; y: number; z: number }[] = [], eye = new THREE.Vector3();
  const put = (shape: number, u: number, y: number, v: number, turn: number, wide: number, high: number, tone: string, bloom: string): void => {
    const i = used++;
    m.compose(p.set(u, y, v), q.setFromAxisAngle(up, turn), s.set(wide, high, wide));
    const w = (what[i] ??= { shape: -1, far: true, x: 0, y: 0, z: 0 }); w.shape = shape; w.x = u; w.y = y; w.z = v;
    for (const b of [solid, leaves]) { b.setGeometryIdAt(i, shape + (w.far ? FAR : 0)); b.setMatrixAt(i, m); b.setVisibleAt(i, true); }
    solid.setColorAt(i, color.set(tone)); leaves.setColorAt(i, color.set(bloom));
  };

  /* Trees, bushes, flowers, grass, lanterns and the stones that line the lanes. */
  interface Bit { u: number; v: number; turn: number; size: number; stage: number; y?: number }
  const spots = (count: number, tries: number, ok: (u: number, v: number) => boolean, size: () => number): Bit[] => { const out: Bit[] = []; for (let i = 0; i < tries && out.length < count; i++) { const u = (roll() * 2 - 1) * 29.5, v = (roll() * 2 - 1) * 24, stage = first(u, v); if (stage < 4 && ok(u, v)) out.push({ u, v, turn: roll() * 6.3, size: size(), stage }); } return out; };
  const near = (u: number, v: number, r: number): boolean => LOTS.some((l) => Math.hypot(l.u - u, l.v - v) < r) || Object.values(SPECIAL).some((k) => Math.hypot(k.u - u, k.v - v) < k.r - 0.2 + r * 0.2);
  const tall = spots(phone ? 90 : 150, 4000, (u, v) => offLane(3, u, v) > 0.75 && !near(u, v, 2), () => 1.3 + roll() * 1.1), hill = Array.from({ length: phone ? 26 : 46 }, () => { const a = roll() * 6.3, r = 7.3 + roll() * 4.5; return { u: Math.sin(a) * r, v: -3 + Math.cos(a) * r, turn: a, size: 1.2 + roll() * 1.3, stage: first(Math.sin(a) * r, -3 + Math.cos(a) * r) }; }).filter((b) => offLane(3, b.u, b.v) > 0.6 && !near(b.u, b.v, 1.9) && b.stage < 4);
  const flowers = spots(phone ? 260 : 620, 9000, (u, v) => offLane(3, u, v) > 0.12 && !near(u, v, 1.2) && inPond(u, v) < -0.3 && noise(u * 0.22 + 3, v * 0.22) > 0.46, () => 0.5 + roll() * 0.55), grass = spots(phone ? 5000 : 15000, 60000, (u, v) => offLane(3, u, v) > 0.02 && inPond(u, v) < -0.05 && Math.hypot(u, v + 3) > 5.6, () => 0.13 + roll() * 0.15);
  const kerb: Bit[] = LANES.flatMap((l) => l.points.flatMap((a, i) => { const b = l.points[i + 1]; if (!b) return []; const n = Math.hypot(b.u - a.u, b.v - a.v); return [-1, 1].flatMap((side) => { const off = l.wide / 2 + 0.02 + roll() * 0.1, u = a.u + ((b.v - a.v) / n) * off * side, v = a.v - ((b.u - a.u) / n) * off * side; return offLane(3, u, v) > -0.12 && roll() < 0.82 ? [{ u, v, turn: roll() * 6.3, size: 0.75 + roll() * 0.6, stage: l.stage }] : []; }); }));
  const post = new Kit(), iron = look(S.metal, '#4a4640');
  post.lathe(0, 0, [[0.075, -0.2], [0.06, 0.08], [0.03, 0.12], [0.022, 0.95]], 7, iron).bar([0, 0.93, 0], [0.16, 1.02, 0], 0.013, iron, 4).bar([0.16, 1.02, 0], [0.16, 0.95, 0], 0.009, iron, 3).box(0.16, 0.8, 0, 0.09, 0.13, 0.09, look(S.lamp, '#ffc37a', 0, 2)).lathe(0.16, 0, [[0.085, 0.93], [0.02, 0.985]], 6, iron).box(0.16, 0.785, 0, 0.105, 0.018, 0.105, iron);
  const layer = (list: readonly Bit[], g: THREE.BufferGeometry, material: THREE.Material, cast: boolean, tone?: (b: Bit) => string): { list: readonly Bit[]; mesh: THREE.InstancedMesh } => { const mesh = new THREE.InstancedMesh(g, material, Math.max(1, list.length)), order = [...list].sort((a, b) => a.stage - b.stage); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.frustumCulled = false; if (tone) order.forEach((b, i) => mesh.setColorAt(i, color.set(tone(b)))); group.add(mesh); return { list: order, mesh }; };
  const layers = [
    layer([...tall, ...hill], streetTree(), leafMaterial('#7a9a42').material, true),
    layer(flowers.filter((_, i) => i % 3), bed(CELL.daisy, 9, 0.34, 71), leafMaterial('#7f9d45').material, false, (b) => ['#ffffff', '#ffe08a', '#f7bccb', '#f28f7c'][Math.floor(b.turn * 3) % 4]!),
    layer(flowers.filter((_, i) => i % 3 === 0), bed(CELL.lavender, 9, 0.42, 72), leafMaterial('#86a05a').material, false, (b) => ['#a08be0', '#8d9fe6', '#d79be0'][Math.floor(b.turn * 3) % 3]!),
    layer(grass, tuft(), leafMaterial('#628229').material, false, (b) => (noise(b.u * 0.3, b.v * 0.3) > 0.5 ? '#7f9038' : roll() < 0.5 ? '#628229' : '#6d8c2e')),
    layer(kerb, boulder(29, 0.45, 2).scale(0.15, 0.1, 0.12), rockMaterial(0.5), false, (b) => ['#cbbfa8', '#b9ad98', '#d6cab2'][Math.floor(b.turn * 3) % 3]!),
    layer(LANTERNS.map((l) => ({ ...l, turn: roll() * 6.3, size: 1 })), post.build(), kitMaterial(), true),
  ];

  /* Soft round pictures that face the camera: the glow of each lantern, and smoke from some chimneys. */
  const PUFFS = 6, SMOKERS = 16, lights = LANTERNS.length, soft = new THREE.BufferGeometry(), total = lights + PUFFS * SMOKERS, seat = new Float32Array(total * 3), kind = new Float32Array(total).fill(-1);
  soft.setAttribute('position', new THREE.BufferAttribute(seat, 3)); soft.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  for (let i = 0; i < lights; i++) { const l = LANTERNS[i]!; seat.set([l.u, meadow(l.u, l.v) + 0.86, l.v], i * 3); }
  for (let i = lights; i < total; i++) kind[i] = 1 + ((i - lights) % PUFFS) / PUFFS;
  const air = new THREE.Points(soft, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { time: shared.time, glow: shared.glow, low: shared.low, high: { value: 1 } },
    vertexShader: `attribute float kind; uniform float time, glow, high; varying float vKind, vFade;
      void main() {
        vec3 p = position; vKind = kind; float t = fract(kind + time * .055 + position.x * .37); vFade = 1.;
        if (kind > .5) { p.y += t * 2.6; p.x += t * t * 1.3 + sin(t * 9. + position.z) * .1; p.z += sin(t * 7. + position.x) * .12; vFade = smoothstep(0., .14, t) * (1. - t); }
        vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v;
        float wide = kind > .5 ? mix(.28, 1.15, t) : 1.5 * glow; gl_PointSize = position.y < -5. || kind < -.5 ? 0. : wide * high * projectionMatrix[1][1] / -v.z * .5;
      }`,
    fragmentShader: `uniform vec3 low; uniform float glow; varying float vKind, vFade;
      void main() { float d = length(gl_PointCoord - .5) * 2., a = pow(max(1. - d, 0.), 2.); gl_FragColor = vKind > .5 ? vec4((mix(low, vec3(1.), .55) * (1. - glow * .7)) * a * .5 * vFade, a * .5 * vFade) : vec4(vec3(1., .56, .2) * a * glow * .75, 0.); }`,
  }));
  air.frustumCulled = false; air.renderOrder = 3; group.add(air);
  air.onBeforeRender = (renderer) => { (air.material as THREE.ShaderMaterial).uniforms.high!.value = renderer.domElement.height; };

  let heights = new Map<number, number>(), keep = 0;
  let houses: readonly { b: Built; v: number }[] = [], castle: [rounds: number, newest: number] = [0, 1];
  function draw(): void {
    for (let i = 0; i < used; i++) for (const b of [solid, leaves]) b.setVisibleAt(i, false);
    used = 0; heights = new Map();
    let smokers = 0;
    for (const { b, v } of houses) {
      if (v <= 0) continue;
      const l = LOTS[b.lot]!, all = of[b.tier - 1]!, shape = l.nook ? nooks[b.style % NOOKS.length]! : all[b.style % all.length]!, own = 0.94 + ((b.style * 7 + b.tone) % 9) * 0.016, wide = own * (0.8 + 0.2 * Math.min(1, v));
      heights.set(b.lot, shapes[shape]!.h * own * v);
      const top = shapes[shape]!.smoke;
      if (top && v >= 1 && smokers < SMOKERS && (b.lot * 7) % 5 < 2) { const c = Math.cos(l.turn), n = Math.sin(l.turn), at = lights + smokers++ * PUFFS; for (let j = 0; j < PUFFS; j++) seat.set([l.u + (top[0] * c + top[2] * n) * own, l.y + top[1] * own, l.v + (top[2] * c - top[0] * n) * own], (at + j) * 3); }
      put(shape, l.u, meadow(l.u, l.v) - 0.02, l.v, l.turn, wide, own * v, TONES[b.tone % TONES.length]!, BLOOMS[(b.tone + b.style) % BLOOMS.length]!);
    }
    for (let i = lights + smokers * PUFFS; i < total; i++) seat[i * 3 + 1] = -9;
    soft.attributes.position!.needsUpdate = true;
    const [rounds, newest] = castle, n = castleAt(rounds), { u, v } = SPECIAL.castle;
    keep = 0;
    parts.slice(0, n).forEach((shape, i) => { const t = i === n - 1 ? newest : 1; if (t > 0) { put(shape, u, KEEP_Y, v, 0, 1, t, '#ffffff', BLOOMS[i % 4]!); keep = Math.max(keep, KEEP_Y - TOWN.y + shapes[shape]!.h * t); } });
    if (n >= 9 && n < CASTLE.length) put(scaffold, u, KEEP_Y, v, 0, 1, 1, '#ffffff', '#ffffff');
  }
  return {
    group,
    land(from, to, t) {
      for (const { list, mesh } of layers) {
        let n = 0;
        for (const b of list) {
          if (b.stage > to) break;
          const v = b.stage <= from ? 1 : THREE.MathUtils.smoothstep(t, 0.3, 0.9);
          if (v <= 0) break;
          mesh.setMatrixAt(n++, m.compose(p.set(b.u, b.y ??= meadow(b.u, b.v) - 0.015, b.v), q.setFromAxisAngle(up, b.turn), s.set(b.size, b.size * v, b.size)));
        }
        mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.visible = n > 0;
      }
      LANTERNS.forEach((l, i) => { kind[i] = l.stage <= (t >= 0.8 ? to : from) ? 0 : -1; }); soft.attributes.kind!.needsUpdate = true;
    },
    buildings(list) { houses = list; draw(); },
    watch(camera, scale) {
      group.worldToLocal(eye.copy(camera.position));
      let changed = false;
      for (let i = 0; i < used; i++) {
        const w = what[i]!, d = Math.hypot(eye.x - w.x, eye.y - w.y, eye.z - w.z) * scale, far = d > (w.far ? 21 : 24);
        if (far === w.far) continue;
        w.far = far; changed = true;
        for (const b of [solid, leaves]) b.setGeometryIdAt(i, w.shape + (far ? FAR : 0));
      }
      return changed;
    },
    castle(rounds, newest) { castle = [rounds, newest]; draw(); },
    roof(x, z) {
      const [u, v] = toTown(x, z);
      let top = Math.hypot(u - SPECIAL.castle.u, v - SPECIAL.castle.v) < 6.4 ? keep && keep - 4 : 0;
      LOTS.forEach((l, i) => { const h = heights.get(i); if (h && Math.hypot(u - l.u, v - l.v) < 1.9) top = Math.max(top, h); });
      return top;
    },
  };
}
