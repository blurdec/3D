import * as THREE from 'three';
import { SPECIES, type Species } from '../card';
import castleFile from '../assets/3d/castle.glb?url';
import homeBear from '../assets/3d/home_bear.glb?url';
import homeCat from '../assets/3d/home_cat.glb?url';
import homeDog from '../assets/3d/home_dog.glb?url';
import homeFox from '../assets/3d/home_fox.glb?url';
import homePanda from '../assets/3d/home_panda.glb?url';
import homeRabbit from '../assets/3d/home_rabbit.glb?url';
import marksFile from '../assets/3d/marks.glb?url';
import shoreFile from '../assets/3d/shore.glb?url';
import { BRIDGE, fromTown, height, HOUSE, ISLET, KEEP_Y, meadow, PIER, SPECIAL, TOWN, type Special } from './layout';
import { shared } from './shared';
import { fetchShapes, toyMaterial, type Shapes } from './toy';

/* The large things the island earns, one of each. */
const HOMES: Record<Species, string> = { cat: homeCat, dog: homeDog, rabbit: homeRabbit, bear: homeBear, fox: homeFox, panda: homePanda };
export const KINDRED = Object.keys(SPECIES) as Species[];
const files = new Map<string, Promise<Shapes>>();
const get = (url: string): Promise<Shapes> => { let p = files.get(url); if (!p) { p = fetchShapes(url); files.set(url, p); p.catch(() => files.delete(url)); } return p; };
export const homeShapes = (who: Species): Promise<Shapes> => get(HOMES[who]);
export const castleShapes = (): Promise<Shapes> => get(castleFile);

export interface Mark { group: THREE.Group; /** Turning wheels, boats on the waves. */ move?(time: number, hour: number): void }
let material: THREE.MeshStandardMaterial | undefined;
const piece = (shapes: Shapes, name: string, tint?: string): THREE.Mesh => {
  const g = shapes.get(name), own = tint ? toyMaterial() : (material ??= toyMaterial());
  if (!g) throw new Error(`no shape ${name}`);
  const m = new THREE.Mesh(g, own);
  m.castShadow = m.receiveShadow = true;
  return m;
};
/** One colour for the parts of a single thing that take a colour. A copy of one, so it uses the same shader as the many. */
const dyed = (shapes: Shapes, name: string, color: string): THREE.InstancedMesh => {
  const m = new THREE.InstancedMesh(shapes.get(name), (material ??= toyMaterial()), 1);
  m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(color)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  return m;
};
/** Full detail up close, light from afar. */
function levels(shapes: Shapes, name: string, tint?: string): THREE.LOD {
  const l = new THREE.LOD(), far = shapes.has(`${name}_far`);
  l.addLevel(tint ? dyed(shapes, name, tint) : piece(shapes, name), 0);
  if (far) l.addLevel(tint ? dyed(shapes, `${name}_far`, tint) : piece(shapes, `${name}_far`), 34);
  return l;
}
export const homeOf = async (who: Species): Promise<THREE.Object3D> => levels(await homeShapes(who), `home_${who}`);

const at = (x: number, y: number, z: number, turn = 0): THREE.Group => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; return g; };
const inTown = (name: Special, up = 0): THREE.Group => { const { u, v, turn } = SPECIAL[name], [x, z] = fromTown(u, v); return at(x, meadow(u, v) + up, z, turn + TOWN.turn); };

export interface Earned { at: number; /** Changes when it must be made again. */ kind(who: Species): string; make(who: Species): Promise<Mark> }
const mark = (at: number, make: (who: Species) => Promise<Mark>, kind: (who: Species) => string = () => ''): Earned => ({ at, make, kind });

export const EARNED: readonly Earned[] = [
  /* The first house is the companion's own. */
  mark(5, async (who) => { const g = at(HOUSE.x, TOWN.y - 0.03, HOUSE.z, HOUSE.turn); g.add(await homeOf(who)); return { group: g }; }, (who) => who),
  mark(10, async () => {
    const g = at(BRIDGE.from.x, 0, BRIDGE.from.z, Math.atan2(BRIDGE.from.z - BRIDGE.to.z, BRIDGE.to.x - BRIDGE.from.x));
    g.add(piece(await get(shoreFile), 'bridge'));
    return { group: g };
  }),
  mark(20, async () => {
    const s = await get(shoreFile), x = ISLET.x + 0.2, z = ISLET.z - 0.4, y = height(0, ISLET.x, ISLET.z) - 0.1, g = at(x, y, z), beam = new THREE.Group();
    const tower = piece(s, 'lighthouse'); tower.rotation.y = -0.5; g.add(tower);
    // Two long cones of light that go round at night.
    const light = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { glow: shared.glow }, vertexShader: 'varying float d; varying vec3 n, w; void main() { d = -position.y / 26.; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); w = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float glow; varying float d; varying vec3 n, w; void main() { float e = abs(dot(normalize(n), normalize(w))); gl_FragColor = vec4(vec3(1., .86, .56) * glow * .3 * pow(1. - d, 1.6) * e * e, 1.); }' });
    for (const side of [1, -1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(2.4, 26, 28, 1, true).translate(0, -13, 0), light); c.rotation.z = (side * Math.PI) / 2; c.renderOrder = 4; beam.add(c); }
    beam.position.y = 5.92; g.add(beam);
    return { group: g, move(time) { beam.rotation.y = time * 0.35; beam.visible = shared.glow.value > 0.02; } };
  }),
  mark(55, async () => {
    const s = await get(shoreFile), g = at(PIER.x, 0, PIER.z, -PIER.turn), boat = dyed(s, 'longtail', '#ffffff');
    g.add(piece(s, 'pier'), boat);
    return { group: g, move(time) { boat.position.set(6.4, Math.sin(time * 0.9) * 0.05 - 0.02, 1.45); boat.rotation.set(Math.sin(time * 0.8) * 0.04, 0.06 + Math.sin(time * 0.3) * 0.03, Math.sin(time * 0.7 + 1) * 0.03); } };
  }),
  mark(55, async () => {
    const s = await get(shoreFile), g = new THREE.Group(), boats = (['#ffc4d0', '#ffe29a', '#c8b8f5'] as const).map((c, i) => { const b = dyed(s, 'sailboat', c); g.add(b); return { b, r: 25 + i * 8, a: 0.35 + i * 0.75, v: 0.011 - i * 0.002 }; });
    return { group: g, move(time) { for (const { b, r, a, v } of boats) { const t = a + time * v, x = 4 + Math.cos(t) * r * 1.25, z = 13 + Math.abs(Math.sin(t)) * r * 0.62; b.position.set(x, Math.sin(time * 0.8 + r) * 0.07 - 0.03, z); b.rotation.set(Math.sin(time * 0.6 + r) * 0.05, -Math.atan2(Math.cos(t) * Math.sign(Math.sin(t)) * 0.62, -Math.sin(t) * 1.25), Math.sin(time * 0.75 + r) * 0.05); } } };
  }),
  mark(70, async () => {
    const s = await get(marksFile), g = inTown('clock'), hands: { long: THREE.Mesh; short: THREE.Mesh }[] = [];
    g.add(piece(s, 'clock'));
    for (let i = 0; i < 4; i++) { const face = new THREE.Group(); face.rotation.y = (i * Math.PI) / 2; const long = piece(s, 'clock_long'), short = piece(s, 'clock_short'); long.position.set(0, 5.08, 0.835); short.position.set(0, 5.08, 0.82); face.add(long, short); g.add(face); hands.push({ long, short }); }
    return { group: g, move(_, hour) { for (const h of hands) { h.long.rotation.z = -(hour % 1) * Math.PI * 2; h.short.rotation.z = -((hour % 12) / 12) * Math.PI * 2; } } };
  }),
  mark(85, async () => { const g = inTown('library'); g.add(piece(await get(marksFile), 'library')); return { group: g }; }),
  mark(100, async () => {
    const { u, v } = SPECIAL.pond, [x, z] = fromTown(u, v), g = at(x, TOWN.y + 0.06, z, TOWN.turn), s = await get(marksFile);
    g.position.y = meadow(u + 4.6, v) - 0.05;
    const water = new THREE.Mesh(new THREE.CircleGeometry(3.55, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8fdbe4', roughness: 0.16, transparent: true, opacity: 0.9 }));
    water.position.y = -0.17; water.receiveShadow = true;
    g.add(piece(s, 'pond'), water);
    return { group: g };
  }),
  mark(120, async () => {
    const s = await get(marksFile), g = inTown('windmill'), turn = piece(s, 'sails');
    turn.position.set(0, 4.0, 1.52); g.add(piece(s, 'windmill'), turn);
    return { group: g, move(time) { turn.rotation.z = -time * 0.45; } };
  }),
  mark(150, async () => {
    const s = await get(marksFile), g = inTown('watermill'), turn = piece(s, 'wheel');
    turn.position.set(-1.0, 0.5, 0); g.add(piece(s, 'watermill'), turn);
    return { group: g, move(time) { turn.rotation.x = time * 0.5; } };
  }),
];

/** The parts of the castle that stand, the newest one still rising. */
export function buildCastle(): { group: THREE.Group; show(count: number, newest: number): void } {
  const { u, v } = SPECIAL.castle, [x, z] = fromTown(u, v), group = at(x, KEEP_Y, z, TOWN.turn), parts: THREE.Object3D[] = [];
  let want: [number, number] = [0, 1], asked = false, scaffold: THREE.Object3D | undefined;
  const show = (): void => { const [count, newest] = want; parts.forEach((p, i) => { p.visible = i < count && (i < count - 1 || newest > 0); p.scale.y = i === count - 1 ? Math.max(0.001, newest) : 1; }); if (scaffold) scaffold.visible = count >= 9 && count < parts.length; };
  return {
    group,
    show(count, newest) {
      want = [count, newest];
      if (count && !asked) {
        asked = true;
        castleShapes().then((s) => { for (let i = 0; i < 12; i++) { const p = levels(s, `castle_${String(i).padStart(2, '0')}`); parts.push(p); group.add(p); } scaffold = levels(s, 'scaffold'); group.add(scaffold); show(); group.dispatchEvent({ type: 'ready' } as never); }, (e: unknown) => { asked = false; console.error(e); });
      }
      show();
    },
  };
}
