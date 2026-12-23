import * as THREE from 'three';
import { BLOCKS, dice, LOTS, PITCH, SPECIAL, STAGES, TOWN, toTown, type Built } from './layout';
import { kitMaterial } from './kit';
import { leafMaterial } from './leaf';
import { buildShapes, car, pavement, streetLamp, TONES } from './models';
import { streetTree } from './plants';
import { BUMP_GLSL, patch, shared } from './shared';

export interface City {
  /** Everything in here is in the town's own directions. */
  group: THREE.Group;
  /** Streets and pavements as they are at one stage, going to another; `t` from 0 to 1. */
  streets(from: number, to: number, t: number): void;
  /** The buildings that stand now, and how far each has risen, 0 to 1. */
  buildings(list: readonly { b: Built; v: number }[]): void;
  move(dt: number): void;
  /** How high things stand here. */
  roof(x: number, z: number): number;
}
/** Where pavements are. */
export const FLOOR = TOWN.y + 0.09;
const { w, d, road } = TOWN, HALF = road + 0.35;
type Area = [u0: number, u1: number, v0: number, v1: number];
const area = (stage: number): Area => { const s = STAGES[stage - 1]; if (!s) return [0, 0, 1.5 * PITCH.v, 1.5 * PITCH.v]; return [s.i[0] * PITCH.u - w / 2 - HALF, s.i[1] * PITCH.u + w / 2 + HALF, s.j[0] * PITCH.v - d / 2 - HALF, s.j[1] * PITCH.v + d / 2 + HALF]; };

export function buildCity(): City {
  const group = new THREE.Group(), roll = dice(404), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), color = new THREE.Color();
  group.position.set(TOWN.x, 0, TOWN.z); group.rotation.y = TOWN.turn;

  /* Streets, drawn by the shader: asphalt, lane marks, crossings, and pools of lamplight. */
  const now = { value: new THREE.Vector4() }, tar = new THREE.MeshStandardMaterial({ roughness: 0.9 }), [u0, u1, v0, v1] = area(3), f = (n: number): string => n.toFixed(3);
  patch(tar, { noise: shared.noise, glow: shared.glow, now }, { common: 'varying vec2 vTown;', begin_vertex: 'vTown = position.xz;' }, {
    common: `uniform sampler2D noise; uniform float glow; uniform vec4 now; varying vec2 vTown; ${BUMP_GLSL} float pool, wear;`,
    color_fragment: `
      vec2 g = vTown; if (g.x < now.x || g.x > now.y || g.y < now.z || g.y > now.w) discard;
      vec2 P = vec2(${f(PITCH.u)}, ${f(PITCH.v)}), B = vec2(${f(w / 2)}, ${f(d / 2)}), at = abs(g - P * floor(g / P + .5)), q = at - B; float edge = min(min(g.x - now.x, now.y - g.x), min(g.y - now.z, now.w - g.y));
      vec4 n = texture2D(noise, g * .11), n2 = texture2D(noise, g * .9); wear = n2.g;
      vec3 tar = vec3(.092, .096, .104) * (.78 + .4 * n.r) * (.8 + .4 * n2.g); vec2 px = fwidth(g) * 1.2;
      // Darker where the wheels go, and in the gutter.
      float across = q.x > 0. && q.y < 0. ? q.x : q.y; tar *= 1. - .16 * smoothstep(.12, .0, abs(abs(across - .85) - .42)); tar *= .62 + .38 * smoothstep(.0, .14, across);
      bool alongV = q.x > 0. && q.y < 0., alongU = q.y > 0. && q.x < 0.; float inner = alongV ? -q.y : -q.x, run = alongV ? g.y : g.x, pw = alongV ? px.x : px.y;
      if (alongV || alongU) {
        float line = smoothstep(.022 + pw, .022, abs(across - .85)) * smoothstep(.5, .46, abs(fract(run / 1.1) - .5) * 2. * .9) * step(.95, inner);
        float zebra = smoothstep(.25 + pw, .25 - pw, abs(fract(across / .243 + .5) - .5) * 2. * .5 + .0) * step(.2, inner) * step(inner, .62), stop = step(.72, inner) * step(inner, .79) * step(across, .85);
        tar = mix(tar, vec3(.62, .61, .57), clamp(line + zebra + stop, 0., 1.) * (.62 + .3 * n2.r) * .9);
      }
      vec2 slab = g / .42; float joint = 1. - smoothstep(.0, .06, min(abs(fract(slab.x) - .5), abs(fract(slab.y) - .5)) * 2.);
      if (edge < .35) tar = vec3(.50, .46, .40) * (.82 + .3 * n.r) * (1. - .2 * joint) * (.55 + .45 * smoothstep(.0, .03, abs(edge - .33)));
      pool = exp(-1.5 * dot(at - vec2(${f(w / 4)}, ${f(d / 2 + 0.3)}), at - vec2(${f(w / 4)}, ${f(d / 2 + 0.3)}))) + exp(-1.5 * dot(at - vec2(${f(w / 2 + 0.3)}, 0.), at - vec2(${f(w / 2 + 0.3)}, 0.)));
      diffuseColor.rgb = tar;`,
    roughnessmap_fragment: 'roughnessFactor = .72 + .25 * wear;',
    emissivemap_fragment: 'totalEmissiveRadiance += (diffuseColor.rgb * 2.2 + .02) * vec3(1., .66, .34) * (pool * 1.25 + .12) * glow;',
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, v1 - v0).rotateX(-Math.PI / 2).translate((u0 + u1) / 2, TOWN.y + 0.018, (v0 + v1) / 2), tar);
  ground.receiveShadow = true; group.add(ground);

  const many = (g: THREE.BufferGeometry, material: THREE.Material, count: number, cast = true): THREE.InstancedMesh => { const mesh = new THREE.InstancedMesh(g, material, count); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; group.add(mesh); return mesh; };
  const kit = kitMaterial(), slabs = many(pavement(w, d), kit, BLOCKS.length);
  const lampAt: { u: number; v: number; turn: number; stage: number }[] = [], treeAt: { u: number; v: number; size: number; stage: number }[] = [];
  for (const b of BLOCKS) {
    for (const a of [-1, 1]) { for (const c of [-1, 1]) lampAt.push({ u: b.u + (a * w) / 4, v: b.v + c * (d / 2 - 0.1), turn: c > 0 ? 0 : Math.PI, stage: b.stage }); lampAt.push({ u: b.u + a * (w / 2 - 0.1), v: b.v, turn: (a * Math.PI) / 2, stage: b.stage }); }
    for (const c of [-1, 1]) for (const a of [-1, 0, 1]) treeAt.push({ u: b.u + a * w * 0.475, v: b.v + c * (d / 2 - (a ? 0.22 : 0.16)), size: 0.85 + roll() * 0.35, stage: b.stage });
    if (b.special === 'park') for (let i = 0; i < 26; i++) { const x = (roll() - 0.5) * (w - 1), z = (roll() - 0.5) * (d - 1.2); if (Math.hypot(x + 1.6, z - 0.2) > 2.1 && Math.abs(x - 1.2) > 0.5 && Math.abs(z) > 0.45 && Math.hypot(x - 2.9, z + 1.6) > 1.1) treeAt.push({ u: b.u + x, v: b.v + z, size: 1.2 + roll() * 0.7, stage: b.stage }); }
  }
  const lamps = many(streetLamp(), kit, lampAt.length), trees = many(streetTree(), leafMaterial('#6d8f38').material, treeAt.length);
  const shapes = buildShapes(), houses = shapes.map((x) => many(x.geometry, kit, LOTS.length));

  /* Cars keep left, so each one circles the block on its left. */
  const loops = BLOCKS.flatMap((b) => { const speed = 0.75 + roll() * 0.45, n = b.stage === 1 ? 2 : 3, first = roll(); return Array.from({ length: n }, (_, i) => ({ b, speed, at: first + (i + roll() * 0.5) / n })); });
  const cars = many(car(), kit, loops.length, false);
  loops.forEach((_, i) => cars.setColorAt(i, color.set(['#f4f1ea', '#e58a94', '#8fbfd6', '#f2cf6b', '#5b6670', '#a9d0b8', '#d9d6d0'][Math.floor(roll() * 7)]!)));
  let live = 0;
  const HU = w / 2 + 0.42, HV = d / 2 + 0.42, R = 0.4, arc = (R * Math.PI) / 2, sides = [2 * (HV - R), 2 * (HU - R), 2 * (HV - R), 2 * (HU - R)], round = sides.reduce((a, b) => a + b + arc, 0);
  function drive(): void {
    let n = 0;
    for (const c of loops) {
      if (c.b.stage > live) continue;
      let left = (c.at % 1) * round, u = HU, v = HV - R, turn = Math.PI / 2; // starts at the front right corner, going away from the first island
      for (let i = 0; i < 4; i++) {
        const go = Math.min(left, sides[i]!); u += Math.cos(turn) * go; v -= Math.sin(turn) * go; left -= go; if (left <= 0) break;
        const a = Math.min(left / arc, 1) * (Math.PI / 2), ox = u - Math.sin(turn) * R, oz = v - Math.cos(turn) * R; turn += a; u = ox + Math.sin(turn) * R; v = oz + Math.cos(turn) * R; left -= a * R; if (left <= 0) break;
      }
      cars.setMatrixAt(n++, m.compose(p.set(c.b.u + u, TOWN.y + 0.02, c.b.v + v), q.setFromAxisAngle(up, turn), s.setScalar(1)));
    }
    cars.count = n; cars.instanceMatrix.needsUpdate = true;
  }

  let roofs = new Map<number, number>();
  return {
    group,
    streets(from, to, t) {
      const a = area(from), b = area(to), grow = THREE.MathUtils.smoothstep(t, 0, 0.7);
      now.value.set(...(a.map((x, i) => x + (b[i]! - x) * grow) as Area)); ground.visible = to > 0 && (from > 0 || t > 0);
      const place = <T extends { u: number; v: number; stage: number }>(mesh: THREE.InstancedMesh, list: readonly T[], y: number, turn: (x: T) => number, size: (x: T) => number, late: number): void => {
        let n = 0;
        for (const x of list) { if (x.stage > to) continue; const v = x.stage <= from ? 1 : THREE.MathUtils.smoothstep(t, late, late + 0.3); if (v <= 0) continue; const z = size(x); mesh.setMatrixAt(n++, m.compose(p.set(x.u, y, x.v), q.setFromAxisAngle(up, turn(x)), s.set(z, z * v, z))); }
        mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
      };
      place(slabs, BLOCKS, TOWN.y, () => 0, () => 1, 0.3); place(lamps, lampAt, FLOOR, (x) => x.turn, () => 1, 0.7); place(trees, treeAt, FLOOR, (x) => x.u * 3, (x) => x.size, 0.7);
      live = t >= 1 ? to : from; drive();
    },
    buildings(list) {
      roofs = new Map(list.map(({ b, v }) => [b.lot, v * 15]));
      const counts = houses.map(() => 0);
      for (const { b, v } of list) {
        if (v <= 0) continue;
        const own = shapes.flatMap((x, i) => (x.tier === b.tier ? [i] : [])), i = own[b.style % own.length]!, l = LOTS[b.lot]!, mesh = houses[i]!, n = counts[i]!++, high = 0.9 + ((b.style * 7 + b.tone) % 9) * 0.025, wide = 0.82 + 0.18 * Math.min(1, v);
        roofs.set(b.lot, shapes[i]!.h * high * v);
        mesh.setMatrixAt(n, m.compose(p.set(l.u, FLOOR, l.v), q.setFromAxisAngle(up, l.face > 0 ? 0 : Math.PI), s.set(wide, high * v, wide)));
        mesh.setColorAt(n, color.set(TONES[b.tier][b.tone % TONES[b.tier].length]!));
      }
      houses.forEach((mesh, i) => { mesh.count = counts[i]!; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; });
    },
    move(dt) { if (!live) return; for (const c of loops) c.at += (c.speed * dt) / round; drive(); },
    roof(x, z) {
      const [u, v] = toTown(x, z);
      let top = 0;
      LOTS.forEach((l, i) => { const h = roofs.get(i); if (h && Math.abs(u - l.u) < 1.9 && Math.abs(v - l.v) < 2.1) top = Math.max(top, h); });
      return top;
    },
  };
}
export const blockAt = (name: keyof typeof SPECIAL): { u: number; v: number } => ({ u: SPECIAL[name][0] * PITCH.u, v: SPECIAL[name][1] * PITCH.v });
