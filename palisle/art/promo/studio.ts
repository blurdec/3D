/* A photo studio for the promo pictures: the real island and the real animals of the game, in front of a camera of our own. Only for `node art/promo/shoot.mjs`. */
import gsap from 'gsap';
import * as THREE from 'three';
import type { Species } from '../../src/card';
import { decorator } from '../../src/decor';
import { earn, type Island } from '../../src/island';
import type { ThemeId } from '../../src/theme';
import type { Dye, GoodId } from '../../src/goods';
import type { Outfit } from '../../src/wardrobe';
import { Crowd } from '../../src/world/crowd';
import { airShapes, findShapes, shapesOf } from '../../src/world/shapes';
import natureFile from '../../src/assets/3d/nature.glb?url';
import { fetchShapes, toyMaterial } from '../../src/world/toy';
import { buildPal, type Clip, type Pal } from '../../src/world/pals';
import { shared } from '../../src/world/shared';
import { createWorld } from '../../src/world/world';

const $ = (id: string): HTMLElement => document.getElementById(id)!;
/* The game keeps its scene to itself. The first scene that anything is added to is that one. */
let scene!: THREE.Scene, renderer!: THREE.WebGLRenderer, eye!: THREE.Camera;
const add = THREE.Object3D.prototype.add;
const scenes: THREE.Scene[] = [];
THREE.Object3D.prototype.add = function (this: THREE.Object3D, ...o: THREE.Object3D[]) { if ((this as THREE.Scene).isScene && !scenes.includes(this as THREE.Scene)) scenes.push(this as THREE.Scene); return add.apply(this, o); } as typeof add;
/* Everything in full detail, however far away. */
const sort = Crowd.prototype.sort; Crowd.prototype.sort = function (at: THREE.Vector3) { sort.call(this, at, 0.0001); };

const FOLK: Species[] = ['cat', 'dog', 'rabbit', 'bear', 'fox', 'panda'];
const wait = (s: number): Promise<void> => new Promise((r) => setTimeout(r, s * 1000));

export interface Setup { rounds: number; seed?: number; hour?: number; theme?: ThemeId; who?: Species; put?: { g: GoodId; x: number; z: number; r?: number; c?: Dye }[] }
export interface Actor { who: Species; clip: Clip; t: number; x: number; y?: number; z: number; turn?: number; size?: number; wear?: Outfit }
export interface Shot { from: [number, number, number]; to: [number, number, number]; fov: number; w: number; h: number;
  /** Clear behind, or the sky and the sea of the game. */ clear?: boolean;
  /** Leave only this much of the sea, as a round base for a small model. */ base?: { x: number; z: number; r: number; deep: number };
  cover?: { x: number; y: number; z: number; r: number }; floor?: number; lift?: number }

let made: Setup | undefined, hidden: THREE.Object3D[] = [];
async function setup(s: Setup): Promise<void> {
  let isle: Island = { seed: s.seed ?? 20, rounds: 0, items: [] };
  for (let i = 0; i < s.rounds; i++) isle = earn(isle).island;
  const things = Object.fromEntries((s.put ?? []).map((p, i) => [`put:p${i}`, { v: { g: p.g, x: p.x, z: p.z, r: p.r ?? 0, ...(p.c && { c: p.c }) }, t: 1 }]));
  const look = { ...decorator()({ items: isle.items, rounds: isle.rounds, things }), ...(s.theme && { theme: s.theme }) }, who = s.who ?? 'cat', none = Object.fromEntries(FOLK.map((k) => [k, {}])) as Record<Species, Outfit>;
  await createWorld($('view') as HTMLCanvasElement, [$('a'), $('b')], $('c'), {
    growth: () => 1, hour: () => s.hour ?? 10, air: () => ({ cloud: 0, rain: 0, snow: 0, bow: 0 }), mood: () => 'idle', talk: () => '', purr: () => '', visited() {}, beds: () => [], tend() {}, knock() {}, spot() {}, calm: () => false, edges() {},
  }, isle, { who, outfits: none, size: 1, temper: 'cuddly', neighbours: FOLK.filter((k) => k !== who), flies: [] }, look, false);
  scene = scenes.find((x) => x.children.length > 8)!;
  scene.onBeforeRender = ((r: THREE.WebGLRenderer, _: THREE.Scene, c: THREE.Camera) => { renderer = r; eye = c; }) as never;
  await wait(s.rounds > 90 ? 9 : 5);
  const real = Math.hypot; Math.hypot = (...v) => real(...v) * 0.0001; gsap.ticker.tick(); Math.hypot = real;
  gsap.ticker.sleep(); made = s;
}

/** The parts of the scene by what they are. */
const parts = (): { ocean: THREE.Mesh; land: THREE.Mesh; sky: THREE.Mesh; sun: THREE.DirectionalLight; lights: THREE.Object3D[] } => {
  const kids = scene.children, mat = (o: THREE.Object3D): THREE.ShaderMaterial | undefined => (o as THREE.Mesh).material as THREE.ShaderMaterial;
  return {
    ocean: kids.find((o) => mat(o)?.uniforms?.shore) as THREE.Mesh, sky: kids.find((o) => mat(o)?.uniforms?.bow) as THREE.Mesh,
    land: kids.find((o) => (o as THREE.Mesh).geometry?.getAttribute('coast')) as THREE.Mesh, sun: kids.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight,
    lights: kids.filter((o) => (o as THREE.Light).isLight || o.type === 'Object3D'),
  };
};

const cast: Pal[] = [], extras: THREE.Object3D[] = [];
async function act(list: Actor[]): Promise<void> {
  for (const p of cast.splice(0)) p.leave();
  for (const a of list) {
    const p = await buildPal(a.who); cast.push(p);
    p.group.position.set(a.x, a.y ?? 0, a.z); p.group.rotation.y = THREE.MathUtils.degToRad(a.turn ?? 0); p.group.scale.setScalar(a.size ?? 1);
    if (a.wear) await new Promise<void>((done) => p.dress(a.wear!, done));
    p.play(a.clip, 0);
    // In small steps, or a movement that happens once would be over before it began.
    const seed = Math.random; Math.random = () => 0.99; for (let t = 0; t < a.t; t += 1 / 30) p.move(Math.min(1 / 30, a.t - t)); Math.random = seed;
    scene.add(p.group);
  }
}
/** Hide all of the island, for a picture of the animals alone. */
function alone(on: boolean): void {
  for (const o of hidden) o.visible = true; hidden = [];
  if (!on) return;
  const { lights } = parts(), keep = new Set<THREE.Object3D>([...lights, ...cast.map((p) => p.group), ...extras]);
  for (const o of scene.children) if (!keep.has(o) && o.visible) { o.visible = false; hidden.push(o); }
}
const catcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.2, color: '#3a4a7a' }));
catcher.receiveShadow = true;
let puck: THREE.Mesh | undefined;

function shoot(s: Shot): string {
  const { ocean, land, sky, sun } = parts(), cam = new THREE.PerspectiveCamera(s.fov, s.w / s.h, 0.3, 2000), clear = s.clear ?? true;
  cam.position.set(...s.from); cam.lookAt(...s.to); if (s.lift) { cam.setViewOffset(s.w, s.h, 0, s.lift, s.w, s.h); } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  sky.visible = !clear; if (!clear) sky.position.copy(cam.position);
  const om = ocean.material as THREE.ShaderMaterial, lm = land.material as THREE.MeshStandardMaterial, fog = scene.fog; if (clear) scene.fog = null;
  if (clear && !s.base) ocean.visible = false;
  if (s.base) {
    const { x, z, r, deep } = s.base;
    if (!om.userData.cut) { om.userData.cut = { value: new THREE.Vector3() }; om.uniforms.cut = om.userData.cut; om.fragmentShader = om.fragmentShader.replace('varying float vOff;\n      void main() {', 'varying float vOff; uniform vec3 cut;\n      void main() { if (cut.z > 0. && distance(vAt.xz, cut.xy) > cut.z) discard;'); if (!om.fragmentShader.includes('uniform vec3 cut')) throw new Error('sea'); om.needsUpdate = true; }
    om.userData.cut.value.set(x, z, r * (1 - 0.7 / 38)); om.uniforms.near!.value = 1e6; om.uniforms.far!.value = 2e6; ocean.visible = true;
    renderer.localClippingEnabled = true; lm.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.45), ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2 + 0.4, n = new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a)); return new THREE.Plane(n, r * 0.97 - n.x * x - n.z * z); })]; lm.needsUpdate = true;
    puck?.removeFromParent();
    // A plate: flat below, round at its foot, with a rim that holds the sea.
    const edge = r / 38, pts: THREE.Vector2[] = [new THREE.Vector2(0, -deep), new THREE.Vector2(r - edge * 2, -deep)], arc = (cx: number, cy: number, by: number, from: number, to: number): void => { for (let i = 0; i <= 10; i++) { const a = from + ((to - from) * i) / 10; pts.push(new THREE.Vector2(cx + Math.cos(a) * by, cy + Math.sin(a) * by)); } };
    arc(r - edge * 2, -deep + edge * 2, edge * 2, -Math.PI / 2, 0); arc(r - edge / 2, edge * 0.7, edge / 2, 0, Math.PI); pts.push(new THREE.Vector2(r - edge, -0.45), new THREE.Vector2(0, -0.45));
    puck = new THREE.Mesh(new THREE.LatheGeometry(pts, 160), new THREE.MeshStandardMaterial({ color: '#ffd5d8', roughness: 0.7, side: THREE.DoubleSide })); puck.position.set(x, 0, z); puck.castShadow = true; scene.add(puck);
  }
  // Birds, clouds and boats would be cut off at the edge of the picture.
  const loose = clear ? scene.children.filter((o) => o.visible && (o.children.some((k) => ((k as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined)?.isMeshLambertMaterial) || (o.children.length === 3 && o.children.every((k) => (k as THREE.Mesh).geometry && (k as THREE.Mesh).geometry === (o.children[0] as THREE.Mesh).geometry)))) : [];
  for (const o of loose) o.visible = false;
  if (s.cover) {
    // The shadows of what is in the picture, as fine as they go.
    const { x, y, z, r } = s.cover, c = sun.shadow.camera; sun.target.position.set(x, y, z); sun.target.updateMatrixWorld(); sun.position.set(x, y, z).addScaledVector(shared.sunDir.value, 160); sun.updateMatrixWorld();
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 160 - r * 1.6; c.far = 160 + r * 1.6; c.updateProjectionMatrix(); sun.shadow.normalBias = Math.max(0.004, (2 * r / 4096) * 1.5);
  }
  if (s.floor !== undefined) { catcher.position.set(s.to[0], s.floor, s.to[2]); catcher.scale.setScalar((s.cover?.r ?? 20) * 6); scene.add(catcher); }
  renderer.setPixelRatio(1); renderer.setSize(s.w, s.h, false); renderer.setClearColor(0, clear ? 0 : 1);
  renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); renderer.shadowMap.needsUpdate = false; renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png');
  for (const o of loose) o.visible = true;
  catcher.removeFromParent(); scene.fog = fog; sky.visible = ocean.visible = true; puck?.removeFromParent(); if (s.base) { lm.clippingPlanes = null; lm.needsUpdate = true; om.userData.cut.value.set(0, 0, 0); }
  return url;
}
/** Things of the island standing alone: trees, flowers, clouds, books, shells. */
interface Thing { n: string; x?: number; y?: number; z?: number; turn?: number; tip?: number; size?: number; dye?: string }
const packs = new Map<string, THREE.BufferGeometry>(), plain = toyMaterial(), fleece = new THREE.MeshLambertMaterial();
async function learn(goods: GoodId[] = []): Promise<string[]> {
  for (const f of [...await Promise.all([fetchShapes(natureFile), findShapes(), airShapes(), ...goods.map(shapesOf)])]) for (const [n, g] of f) packs.set(n, g);
  return [...packs.keys()].filter((n) => !n.endsWith('_far'));
}
function put(list: Thing[]): void {
  for (const o of extras.splice(0)) o.removeFromParent();
  for (const t of list) {
    const g = packs.get(t.n); if (!g) throw new Error(`no ${t.n}`);
    const m = new THREE.InstancedMesh(g, t.n.startsWith('cloud') ? fleece : plain, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(t.dye ?? '#ffffff'));
    m.position.set(t.x ?? 0, t.y ?? 0, t.z ?? 0); m.rotation.set(THREE.MathUtils.degToRad(t.tip ?? 0), THREE.MathUtils.degToRad(t.turn ?? 0), 0); m.scale.setScalar(t.size ?? 1); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    scene.add(m); extras.push(m);
  }
}
const sizes = (): Record<string, number[]> => Object.fromEntries([...packs].filter(([n]) => !n.endsWith('_far')).map(([n, g]) => { g.computeBoundingBox(); return [n, g.boundingBox!.getSize(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2))]; }));
Object.assign(window, { studio: { setup, act, alone, shoot, learn, put, sizes, get scene() { return scene; }, get eye() { return eye; }, get made() { return made; }, THREE, shared } });
document.title = 'ready';
