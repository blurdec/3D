import * as THREE from 'three';
import type { Species } from '../card';
import { cloth$, type ClothId, type Slot } from '../clothes';
import { isPlain, pushOut, surface, type Fit } from '../fit';
import { DYES, type Dye } from '../goods';
import { fillStuff } from './stuff';
import { fetchModel, toyMaterial } from './toy';

/* Clothes from the boutique. Each file holds what one animal can wear in one place, cut to its own body (art/blender/clothes.py). */
const FILES = import.meta.glob<string>('../assets/3d/clothes/*.glb', { query: '?url', import: 'default', eager: true });
export interface Pattern { shape: THREE.BufferGeometry; bones: readonly string[]; rest: THREE.Matrix4[]; bind: THREE.Matrix4; /** From the points of the file to the animal standing at rest. */ space: THREE.Matrix4 }

const dyed = new Map<string, THREE.BufferGeometry>();
/** The same shape in the colour of someone's choice. Points that take it have a u of a half or more. */
function inColour(key: string, from: THREE.BufferGeometry, tone: string): THREE.BufferGeometry {
  let g = dyed.get(key);
  if (g) return g;
  g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(from.attributes)) g.setAttribute(name, a);
  g.setIndex(from.index);
  const uv = from.getAttribute('uv'), color = from.getAttribute('color'), n = uv.count, to = new Float32Array(n * 3), kind = new Float32Array(n * 2), c = new THREE.Color(tone), dye = [c.r, c.g, c.b];
  for (let i = 0; i < n; i++) {
    const own = uv.getX(i) >= 0.5; kind[i * 2] = own ? Math.max(0, uv.getX(i) - 0.502) : uv.getX(i); kind[i * 2 + 1] = uv.getY(i);
    for (let k = 0; k < 3; k++) to[i * 3 + k] = color.getComponent(i, k) * (own ? dye[k]! : 1);
  }
  g.setAttribute('color', new THREE.BufferAttribute(to, 3)); g.setAttribute('uv', uv);
  fillStuff(g, key.split(':')[1]!, true); g.setAttribute('uv', new THREE.BufferAttribute(kind, 2));
  dyed.set(key, g);
  return g;
}
export async function patternOf(who: Species, slot: Slot, id: ClothId, c?: Dye): Promise<Pattern> {
  const { scene } = await fetchModel(FILES[`../assets/3d/clothes/${who}_${cloth$(id).feast ? 'party' : slot}.glb`]!), found = scene.getObjectByName(id), o = found instanceof THREE.SkinnedMesh ? found : undefined;
  if (!o) throw new Error(`nothing called ${id}`);
  const dye = c ?? cloth$(id).dye;
  scene.updateMatrixWorld(true);
  return { space: spaceOf(o), shape: inColour(`${who}:${id}:${dye ?? ''}`, o.geometry as THREE.BufferGeometry, dye ? DYES[dye][1] : '#ffffff'), bones: o.skeleton.bones.map((b) => b.name), rest: o.skeleton.boneInverses, bind: o.bindMatrix };
}
/** The bones must stand as the file has them: this is asked before anything moves. */
export const spaceOf = (o: THREE.SkinnedMesh): THREE.Matrix4 => new THREE.Matrix4().multiplyMatrices(o.skeleton.bones[0]!.matrixWorld, o.skeleton.boneInverses[0]!);

/** A few hundred points of a mesh, as they are when the animal stands at rest. */
function pointsOf(shape: THREE.BufferGeometry, to: THREE.Matrix4, most: number): Float32Array {
  const at = shape.getAttribute('position'), every = Math.max(1, Math.ceil(at.count / most)), out = new Float32Array(Math.ceil(at.count / every) * 3), v = new THREE.Vector3();
  for (let i = 0, n = 0; i < at.count; i += every, n += 3) v.fromBufferAttribute(at, i).applyMatrix4(to).toArray(out, n);
  return out;
}
/** The skin of an animal at rest, to keep moved clothes out of it. */
export function skinOf(o: THREE.SkinnedMesh, space: THREE.Matrix4): ReturnType<typeof surface> {
  const to = new THREE.Matrix4().multiplyMatrices(space, o.bindMatrix), shape = o.geometry as THREE.BufferGeometry, at = shape.getAttribute('position'), normal = shape.getAttribute('normal'), turn = new THREE.Matrix3().getNormalMatrix(to), v = new THREE.Vector3();
  const points = new Float32Array(at.count * 3), normals = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).applyMatrix4(to).toArray(points, i * 3); v.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize().toArray(normals, i * 3); }
  return surface(points, normals);
}
/** One piece on one animal: the mesh, and how it was made. */
export interface Sewn { mesh: THREE.SkinnedMesh; slot: Slot; bind: THREE.Matrix4; space: THREE.Matrix4; points?: Float32Array; middle?: THREE.Vector3 }
export const sewnOf = (mesh: THREE.SkinnedMesh, slot: Slot, space: THREE.Matrix4): Sewn => ({ mesh, slot, space, bind: mesh.bindMatrix.clone() });

/** Move, turn and size a worn piece about its own middle, and keep it out of the body. */
export function tailor(w: Sewn, f: Fit | undefined, body: () => ReturnType<typeof surface> | undefined): void {
  if (!f || isPlain(f)) { w.mesh.bindMatrix.copy(w.bind); return; }
  w.points ??= pointsOf(w.mesh.geometry as THREE.BufferGeometry, new THREE.Matrix4().multiplyMatrices(w.space, w.bind), 320);
  w.middle ??= new THREE.Box3().setFromArray(w.points as unknown as number[]).getCenter(new THREE.Vector3());
  const c = w.middle, move = new THREE.Matrix4().compose(new THREE.Vector3(c.x + f.x, c.y + f.y, c.z + f.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(f.r)), new THREE.Vector3(f.s, f.s, f.s)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  const skin = body();
  if (skin) {
    const now = new Float32Array(w.points.length), v = new THREE.Vector3();
    for (let i = 0; i < now.length; i += 3) v.fromArray(w.points, i).applyMatrix4(move).toArray(now, i);
    const [x, y, z] = pushOut(skin, w.points, now);
    move.premultiply(new THREE.Matrix4().makeTranslation(x, y, z));
  }
  w.mesh.bindMatrix.copy(w.space).invert().multiply(move).multiply(w.space).multiply(w.bind);
}

let material: THREE.MeshStandardMaterial | undefined;
/** Sewn onto the bones of the animal that wears it. */
export function sew(p: Pattern, bones: ReadonlyMap<string, THREE.Object3D>): THREE.SkinnedMesh {
  const mesh = new THREE.SkinnedMesh(p.shape, (material ??= toyMaterial(0, false, false, 0.5)));
  mesh.bind(new THREE.Skeleton(p.bones.map((n) => bones.get(n) as THREE.Bone), p.rest), p.bind);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
