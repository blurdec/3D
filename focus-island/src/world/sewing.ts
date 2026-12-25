import * as THREE from 'three';
import type { Species } from '../card';
import { cloth$, type ClothId, type Slot } from '../clothes';
import { DYES, type Dye } from '../goods';
import { fillStuff } from './stuff';
import { fetchModel, toyMaterial } from './toy';

/* Clothes from the boutique. Each file holds what one animal can wear in one place, cut to its own body (art/blender/clothes.py). */
const FILES = import.meta.glob<string>('../assets/3d/clothes/*.glb', { query: '?url', import: 'default', eager: true });
export interface Pattern { shape: THREE.BufferGeometry; bones: readonly string[]; rest: THREE.Matrix4[]; bind: THREE.Matrix4 }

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
  return { shape: inColour(`${who}:${id}:${dye ?? ''}`, o.geometry as THREE.BufferGeometry, dye ? DYES[dye][1] : '#ffffff'), bones: o.skeleton.bones.map((b) => b.name), rest: o.skeleton.boneInverses, bind: o.bindMatrix };
}
let material: THREE.MeshStandardMaterial | undefined;
/** Sewn onto the bones of the animal that wears it. */
export function sew(p: Pattern, bones: ReadonlyMap<string, THREE.Object3D>): THREE.SkinnedMesh {
  const mesh = new THREE.SkinnedMesh(p.shape, (material ??= toyMaterial(0, false, false, 0.5)));
  mesh.bind(new THREE.Skeleton(p.bones.map((n) => bones.get(n) as THREE.Bone), p.rest), p.bind);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
