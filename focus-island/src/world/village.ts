import * as THREE from 'three';
import stiltsFile from '../assets/3d/stilts.glb?url';
import villageFile from '../assets/3d/village.glb?url';
import { boxOf, roundMeets, TURN, type Placed, type Standing } from '../build';
import type { Species } from '../card';
import { DYES, type Dye } from '../goods';
import { THEMES, type Theme } from '../theme';
import { Crowd } from './crowd';
import { GRAND, isle, fromTown, inPond, KEEP_Y, LANES, LANTERNS, LOTS, meadow, offLane, outsideTown, SEATS, SPECIAL, SQUARE, TOWN, toTown, partsAt, owner } from './here';
import { dice, grown, noise, NOOKS } from './layout';
import { buildCastle, homeOf } from './marks';
import { phone, shared } from './shared';
import { fetchShapes, toyMaterial, type Shapes } from './toy';

export interface Village {
  /** Everything in here is in the village's own directions. */
  group: THREE.Group;
  /** The castle, in the directions of the world. */
  castleGroup: THREE.Group;
  /** Lanes, lanterns and trees at one stage, going to another; `t` from 0 to 1. */
  land(from: number, to: number, t: number): void;
  /** What stands now, and how far each has risen, 0 to 1. */
  buildings(list: readonly { b: Standing; v: number }[]): void;
  /** Trees and flowers step aside for what was put down, and everything takes the colours of a theme. */
  dress(placed: readonly Placed[], theme: Theme): void;
  castle(rounds: number, newest: number): void;
  /** Who lives in the homes of the neighbours, in the order they come. */
  neighbours(who: readonly Species[]): void;
  /** Show what is far from the camera with less detail. */
  watch(camera: THREE.Camera, scale: number): void;
  /** How high things stand here. */
  roof(x: number, z: number): number;
}
const NOOK_SIZE = 1, HOME_SIZE = 0.68;
const first = (u: number, v: number): number => { const [x, z] = fromTown(u, v); return [1, 2, 3].find((s) => outsideTown(s, x, z) < -0.6) ?? 9; };

const PAINTS = Object.keys(DYES) as Dye[];
const STILTS = [['stilt_1a', 'stilt_1b'], ['stilt_2a', 'stilt_2b'], ['stilt_3a', 'stilt_3b'], ['stilt_4a', 'stilt_4b']] as const;
const COTS = [['cot_1a', 'cot_1b'], ['cot_2a', 'cot_2b'], ['cot_3a', 'cot_3b'], ['cot_4a', 'cot_4b']] as const;

/** The mouths of the chimneys (art/blender: `chimney`). */
const FLUES: Readonly<Record<string, readonly [x: number, y: number, z: number]>> = { bakery: [0.72, 2.76, -0.62], cot_1b: [0.52, 2.3, -0.28], cot_2a: [0.66, 3.12, -0.4], cot_3a: [0.85, 2.98, -0.5], cot_4a: [0.5, 3.8, -0.25] };

export function buildVillage(nature: Shapes, changed: () => void): Village {
  const group = new THREE.Group(), roll = dice(404), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), color = new THREE.Color(), eye = new THREE.Vector3(), paint = new THREE.Vector4();
  group.position.set(TOWN.x, 0, TOWN.z); group.rotation.y = TOWN.turn;
  const keepOf = buildCastle(), material = toyMaterial();

  /* Every building that comes more than once shares one mesh. It is fetched when the village begins. */
  let batch: THREE.BatchedMesh | undefined, asked = false, ids = new Map<string, number>(), tall = new Map<string, number>(), used = 0;
  const what: { near: number; far: number; away: boolean; x: number; y: number; z: number }[] = [];
  function open(): void {
    if (asked) return;
    asked = true;
    // The other island has houses of its own. The small places between them and the fountain are the same.
    Promise.all([fetchShapes(villageFile), isle ? fetchShapes(stiltsFile) : undefined]).then(([common, own]) => {
      const shapes: Shapes = own ? new Map([...own, ...[...common].filter(([n]) => /^(nook|fountain)/.test(n))]) : common, all = [...shapes.values()], many = LOTS.length * 2 + 1;
      const b = new THREE.BatchedMesh(many, all.reduce((n, g) => n + g.attributes.position!.count, 0), all.reduce((n, g) => n + g.index!.count, 0), material);
      for (const [name, g] of shapes) { ids.set(name, b.addGeometry(g)); tall.set(name, g.boundingBox!.max.y); }
      for (let i = 0; i < many; i++) { b.addInstance(0); b.setVisibleAt(i, false); b.setColorAt(i, color.set('#ffffff')); }
      b.castShadow = b.receiveShadow = true; b.frustumCulled = false; b.sortObjects = false;
      batch = b; group.add(b); draw(); changed();
    }, (e: unknown) => { asked = false; console.error(e); });
  }
  const put = (name: string, u: number, y: number, v: number, turn: number, wide: number, high: number, dye: string, wall?: Dye): void => {
    if (!batch) return;
    const i = used++, w = (what[i] ??= { near: 0, far: 0, away: true, x: 0, y: 0, z: 0 });
    w.near = ids.get(name)!; w.far = ids.get(`${name}_far`)!; w.x = u; w.y = y; w.z = v;
    batch.setGeometryIdAt(i, w.away ? w.far : w.near); batch.setMatrixAt(i, m.compose(p.set(u, y, v), q.setFromAxisAngle(up, turn), s.set(wide, high, wide))); color.set(dye); batch.setColorAt(i, paint.set(color.r, color.g, color.b, wall ? 2 + PAINTS.indexOf(wall) : 1)); batch.setVisibleAt(i, true);
  };
  /* The homes of the neighbours are too different to share. */
  let folk: readonly Species[] = [];
  const homes = new Map<number, { who: Species; box: THREE.Group }>();
  function home(i: number, lot: number, more: number, size: number, v: number): void {
    const who = folk[i], l = LOTS[lot]!; let h = homes.get(i);
    if (!who) return;
    if (h?.who !== who) {
      if (h) group.remove(h.box);
      const box = new THREE.Group(); h = { who, box }; homes.set(i, h); group.add(box);
      homeOf(who).then((o) => { box.add(o); changed(); }, (e: unknown) => { console.error(e); if (homes.get(i)?.box === box) homes.delete(i); });
    }
    h.box.visible = v > 0; h.box.position.set(l.u, l.y - 0.02, l.v); h.box.rotation.y = l.turn + more; h.box.scale.set(size, size * Math.max(v, 0.001), size);
  }

  /* Trees, bushes, flowers, grass, lanterns, benches and the stones that line the lanes. */
  interface Bit { u: number; v: number; turn: number; size: number; stage: number; tone: string; y?: number; gone?: boolean }
  const pick = (list: readonly string[]): string => list[Math.floor(roll() * list.length)]!;
  const spots = (count: number, tries: number, ok: (u: number, v: number) => boolean, size: () => number, tones: readonly string[]): Bit[] => { const out: Bit[] = []; for (let i = 0; i < tries && out.length < count; i++) { const u = (roll() * 2 - 1) * 29.5, v = (roll() * 2 - 1) * 24, stage = first(u, v); if (stage < 4 && ok(u, v)) out.push({ u, v, turn: roll() * 6.3, size: size(), stage, tone: pick(tones) }); } return out; };
  const near = (u: number, v: number, r: number): boolean => LOTS.some((l) => Math.hypot(l.u - u, l.v - v) < r) || Math.hypot(u - SQUARE.u, v - SQUARE.v) < SQUARE.r + r * 0.4 || Object.values(SPECIAL).some((k) => Math.hypot(k.u - u, k.v - v) < k.r - 0.2 + r * 0.2);
  const free = (gap: number, r: number) => (u: number, v: number): boolean => offLane(3, u, v) > gap && !near(u, v, r) && inPond(u, v) < -0.6;
  const { raintree: greens, trumpet: pinks, pine: firs } = THEMES.spring.tones, { petals } = THEMES.spring;
  const half = phone ? 0.6 : 1, hill = (n: number, tones: readonly string[]): Bit[] => Array.from({ length: n }, () => { const a = roll() * 6.3, r = 7.4 + roll() * 4.6, u = GRAND.u + Math.sin(a) * r, v = GRAND.v + Math.cos(a) * r; return { u, v, turn: a, size: 0.8 + roll() * 0.55, stage: first(u, v), tone: pick(tones) }; }).filter((b) => b.stage < 4 && offLane(3, b.u, b.v) > 0.6 && !near(b.u, b.v, 1.9));
  const swaying = toyMaterial(0.011), low = toyMaterial(0.12);
  /** How much ground each kind takes, so it steps aside when something is put there. */
  const ROOM: Readonly<Record<string, number>> = { raintree: 0.62, trumpet: 0.55, pine: 0.45, shrub: 0.35, daisy: 0.3, lavender: 0.3, tulips: 0.2, seat: 0.4, lanepost: -9 };
  const layer = (name: string, list: readonly Bit[], mat: THREE.Material, limit: number, opts: { cast?: boolean; far?: boolean } = {}): { name: string; room: number; list: Bit[]; crowd: Crowd } => { const order = [...list].sort((a, b) => a.stage - b.stage), crowd = new Crowd(group, nature, name, mat, order.length, limit, opts); order.forEach((b, i) => crowd.tone(i, color.set(b.tone))); return { name, room: ROOM[name] ?? 0.05, list: order, crowd }; };
  const kerb: Bit[] = LANES.flatMap((l) => l.points.flatMap((a, i) => { const b = l.points[i + 1]; if (!b || i % 2) return []; const n = Math.hypot(b.u - a.u, b.v - a.v); return [-1, 1].flatMap((side) => { const off = l.wide / 2 + 0.05 + roll() * 0.08, u = a.u + ((b.v - a.v) / n) * off * side, v = a.v - ((b.u - a.u) / n) * off * side; return offLane(3, u, v) > -0.1 && roll() < 0.6 ? [{ u, v, turn: roll() * 6.3, size: 0.8 + roll() * 0.6, stage: l.stage, tone: pick(['#f6ece6', '#ece0ea', '#fbe6d6']) }] : []; }); }));
  const fixed = (list: readonly { u: number; v: number; turn: number; stage: number }[]): Bit[] => list.map((l) => ({ ...l, size: 1, tone: '#ffffff' }));
  const layers = [
    layer('raintree', [...spots(Math.round(72 * half), 4000, free(0.75, 2), () => 0.85 + roll() * 0.5, greens), ...hill(Math.round(20 * half), greens)], swaying, 20),
    layer('trumpet', [...spots(Math.round(40 * half), 3000, free(0.75, 2), () => 0.9 + roll() * 0.5, pinks), ...hill(Math.round(14 * half), pinks)], swaying, 20),
    layer('pine', [...spots(Math.round(34 * half), 3000, free(0.75, 2), () => 0.9 + roll() * 0.6, firs), ...hill(Math.round(16 * half), firs)], swaying, 20),
    layer('shrub', spots(Math.round(120 * half), 6000, free(0.35, 1.75), () => 0.8 + roll() * 0.7, ['#ffffff']), toyMaterial(0.03), 17),
    layer('daisy', spots(Math.round(90 * half), 6000, free(0.3, 1.6), () => 0.8 + roll() * 0.5, petals), low, 15, { cast: false }),
    layer('lavender', spots(Math.round(60 * half), 6000, free(0.3, 1.6), () => 0.8 + roll() * 0.5, ['#c0aaf0', '#aab4f3', '#e3b2ec']), low, 15, { cast: false }),
    layer('tulips', spots(Math.round(120 * half), 8000, (u, v) => { const d = offLane(3, u, v); return d > 0.22 && d < 0.9 && !near(u, v, 1.4) && inPond(u, v) < -0.4; }, () => 0.9 + roll() * 0.4, petals), low, 15, { cast: false }),
    layer('bud', spots(Math.round(1500 * half), 20000, (u, v) => offLane(3, u, v) > 0.1 && !near(u, v, 1.1) && inPond(u, v) < -0.3 && noise(u * 0.3 + 3, v * 0.3) > 0.45, () => 1 + roll() * 0.9, petals), low, 24, { cast: false }),
    layer('tuft', spots(Math.round(2600 * half), 30000, (u, v) => offLane(3, u, v) > 0.06 && inPond(u, v) < -0.2 && Math.hypot(u - GRAND.u, v - GRAND.v) > 5.6, () => 1 + roll() * 0.9, THEMES.spring.tufts), low, 24, { cast: false, far: false }),
    layer('pebble', kerb, material, 20, { cast: false }),
    layer('lanepost', fixed(LANTERNS), material, 18),
    layer('seat', fixed(SEATS), material, 18),
  ];

  /* Soft round pictures that face the camera: the glow of each lantern, and smoke from some chimneys. */
  const PUFFS = 6, SMOKERS = 16, lights = LANTERNS.length, soft = new THREE.BufferGeometry(), total = lights + PUFFS * SMOKERS, seat = new Float32Array(total * 3), kind = new Float32Array(total).fill(-1);
  soft.setAttribute('position', new THREE.BufferAttribute(seat, 3)); soft.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  for (let i = 0; i < lights; i++) { const l = LANTERNS[i]!; seat.set([l.u + Math.cos(l.turn) * 0.17, meadow(l.u, l.v) + 0.88, l.v - Math.sin(l.turn) * 0.17], i * 3); }
  for (let i = lights; i < total; i++) { kind[i] = 1 + ((i - lights) % PUFFS) / PUFFS; seat[i * 3 + 1] = -9; }
  const air = new THREE.Points(soft, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { time: shared.time, glow: shared.glow, low: shared.low, high: { value: 1 } },
    vertexShader: `attribute float kind; uniform float time, glow, high; varying float vKind, vFade;
      void main() {
        vec3 p = position; vKind = kind; float t = fract(kind + time * .055 + position.x * .37); vFade = 1.;
        if (kind > .5) { p.y += t * 2.2; p.x += t * t * 1.1 + sin(t * 9. + position.z) * .1; p.z += sin(t * 7. + position.x) * .12; vFade = smoothstep(0., .14, t) * (1. - t); }
        vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v;
        float wide = kind > .5 ? mix(.22, .85, t) : 1.6 * glow; gl_PointSize = position.y < -5. || kind < -.5 ? 0. : wide * high * projectionMatrix[1][1] / -v.z * .5;
      }`,
    fragmentShader: `uniform vec3 low; uniform float glow; varying float vKind, vFade;
      void main() { float d = length(gl_PointCoord - .5) * 2., a = pow(max(1. - d, 0.), 2.), puff = smoothstep(1., .72, d); gl_FragColor = vKind > .5 ? vec4((mix(low, vec3(1.), .75) * (1. - glow * .45)) * puff * .62 * vFade, puff * .62 * vFade) : vec4(vec3(1., .66, .3) * a * glow * .6, 0.); }`,
  }));
  air.frustumCulled = false; air.renderOrder = 3; group.add(air);
  air.onBeforeRender = (renderer) => { (air.material as THREE.ShaderMaterial).uniforms.high!.value = renderer.domElement.height; };

  let heights = new Map<number, number>(), keep = 0, stage = 0;
  let houses: readonly { b: Standing; v: number }[] = [], theme: Theme = THEMES.spring, bare = '', last: readonly [number, number, number] = [0, 0, 0];
  function draw(): void {
    if (batch) for (let i = 0; i < used; i++) batch.setVisibleAt(i, false);
    used = 0; heights = new Map();
    let smokers = 0;
    for (const h of homes.values()) h.box.visible = false;
    if (stage) put('fountain', SQUARE.u, meadow(SQUARE.u, SQUARE.v), SQUARE.v, 0.3, 0.78, 0.78, '#ffffff');
    for (const { b, v } of houses) {
      if (v <= 0) continue;
      const l = LOTS[b.at]!, own = owner(b.lot), bigger = 0.9 + b.tier * 0.045, more = (b.look.r ?? 0) * TURN, turn = l.turn + more;
      if (typeof own === 'number') { home(own, b.at, more, HOME_SIZE * bigger, v); heights.set(b.at, 2.6 * v); continue; }
      const name = l.nook ? `nook_${String(b.style % NOOKS.length).padStart(2, '0')}` : own ?? (isle ? STILTS : COTS)[b.tier - 1]![b.style % 2]!, size = l.nook ? NOOK_SIZE : own ? bigger : 0.95 + ((b.style * 7 + b.tone) % 9) * 0.012, wide = size * (0.8 + 0.2 * Math.min(1, v));
      heights.set(b.at, (tall.get(name) ?? 2) * size * v);
      const top = FLUES[name];
      if (top && v >= 1 && smokers < SMOKERS && (b.lot * 7) % 5 < 3) { const c = Math.cos(turn), n = Math.sin(turn), at = lights + smokers++ * PUFFS; for (let j = 0; j < PUFFS; j++) seat.set([l.u + (top[0] * c + top[2] * n) * size, l.y + top[1] * size, l.v + (top[2] * c - top[0] * n) * size], (at + j) * 3); }
      put(name, l.u, meadow(l.u, l.v) - 0.02, l.v, turn, wide, size * v, b.look.c ? DYES[b.look.c][1] : theme.dyes[b.tone % theme.dyes.length]!, b.look.w);
    }
    for (let i = lights + smokers * PUFFS; i < total; i++) seat[i * 3 + 1] = -9;
    soft.attributes.position!.needsUpdate = true;
  }
  const me: Village = {
    group, castleGroup: keepOf.group,
    land(before, after, t) {
      const from = grown(before), to = grown(after);
      last = [from, to, t];
      for (const { list, crowd } of layers) {
        let n = 0;
        for (const b of list) {
          if (b.stage > to) break;
          const v = b.stage <= from ? 1 : THREE.MathUtils.smoothstep(t, 0.3, 0.9);
          if (v <= 0) break;
          if (b.gone) crowd.set(n++, m.makeScale(0, 0, 0)); else crowd.set(n++, m.compose(p.set(b.u, b.y ??= meadow(b.u, b.v) - 0.015, b.v), q.setFromAxisAngle(up, b.turn), s.set(b.size, b.size * v, b.size)));
        }
        crowd.count = n;
      }
      LANTERNS.forEach((l, i) => { kind[i] = l.stage <= (t >= 0.8 ? to : from) ? 0 : -1; }); soft.attributes.kind!.needsUpdate = true;
      const now = t >= 0.8 ? to : from;
      if (to) open();
      if (now !== stage) { stage = now; draw(); }
    },
    buildings(list) { houses = list; draw(); },
    dress(placed, next) {
      if (next !== theme) {
        theme = next;
        const was = THEMES.spring, sets: Partial<Record<string, readonly [from: readonly string[], to: readonly string[]]>> = { raintree: [greens, next.tones.raintree], trumpet: [pinks, next.tones.trumpet], pine: [firs, next.tones.pine], daisy: [petals, next.petals], tulips: [petals, next.petals], bud: [petals, next.petals], tuft: [was.tufts, next.tufts] };
        for (const { name, list, crowd } of layers) { const set = sets[name]; if (set) list.forEach((b, i) => crowd.tone(i, color.set(set[1][Math.max(0, set[0].indexOf(b.tone)) % set[1].length]!))); }
        draw();
      }
      // Only what stands in the village matters here.
      const near = placed.filter((o) => outsideTown(3, o.x, o.z) < 3).map((o) => { const [u, v] = toTown(o.x, o.z), box = boxOf(o.g, o); return { u, v, box: { ...box, x: u, z: v, turn: box.turn - TOWN.turn } }; }), key = near.map((o) => `${o.u.toFixed(1)} ${o.v.toFixed(1)} ${o.box.w} ${o.box.turn.toFixed(1)}`).join();
      if (key === bare) return;
      bare = key;
      for (const { list, room } of layers) for (const b of list) b.gone = near.some((o) => Math.abs(o.u - b.u) < 3 && Math.abs(o.v - b.v) < 3 && roundMeets(o.box, { x: b.u, z: b.v, r: room * b.size }));
      me.land(...last);
    },
    neighbours(who) { if (who.join() === folk.join()) return; folk = who; draw(); },
    watch(camera, scale) {
      group.worldToLocal(eye.copy(camera.position));
      for (const { crowd } of layers) crowd.sort(eye, scale);
      for (let i = 0; batch && i < used; i++) {
        const w = what[i]!, d = Math.hypot(eye.x - w.x, eye.y - w.y, eye.z - w.z) * scale, away = d > (w.away ? 21 : 24);
        if (away !== w.away) { w.away = away; batch.setGeometryIdAt(i, away ? w.far : w.near); }
      }
    },
    castle(rounds, newest) { const n = partsAt(rounds); keepOf.show(n, newest); keep = n ? KEEP_Y - TOWN.y + (isle ? [4, 6.4, 8, 10, 10, 10, 13, 13][n - 1]! : n < 9 ? 5.5 : n < 11 ? 8 : 12.4) * (n === 1 ? newest : 1) : 0; },
    roof(x, z) {
      const [u, v] = toTown(x, z);
      let top = Math.hypot(u - GRAND.u, v - GRAND.v) < 6.4 ? keep && keep - 4 : 0;
      LOTS.forEach((l, i) => { const h = heights.get(i); if (h && Math.hypot(u - l.u, v - l.v) < 1.9) top = Math.max(top, h); });
      return top;
    },
  };
  return me;
}
