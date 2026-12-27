import * as THREE from 'three';
import type { Shapes } from './toy';

/**
 * Many copies of one shape. What is close is drawn in full, what is far with the light version, and tiny
 * things (`limit` with no light version) not at all.
 */
export class Crowd {
  readonly #near: THREE.InstancedMesh; readonly #far: THREE.InstancedMesh | undefined;
  readonly #at: Float32Array; readonly #tone: Float32Array; readonly #eye = new THREE.Vector3(1e9, 0, 0);
  #changed = true;
  count = 0;
  constructor(parent: THREE.Object3D, shapes: Shapes, name: string, material: THREE.Material, most: number, readonly limit: number, { cast = true, far = true } = {}) {
    const make = (shape: string): THREE.InstancedMesh => {
      const g = shapes.get(shape);
      if (!g) throw new Error(`no shape ${shape}`);
      const m = new THREE.InstancedMesh(g, material, Math.max(1, most));
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, most) * 3).fill(1), 3);
      m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; parent.add(m);
      return m;
    };
    this.#near = make(name); this.#far = far ? make(`${name}_far`) : undefined;
    this.#at = new Float32Array(Math.max(1, most) * 16); this.#tone = new Float32Array(Math.max(1, most) * 3).fill(1);
  }
  set(i: number, m: THREE.Matrix4): void { m.toArray(this.#at, i * 16); this.#changed = true; }
  tone(i: number, c: THREE.Color): void { c.toArray(this.#tone, i * 3); this.#changed = true; }
  /** Sort the copies by how far they are from `eye`, which is in the same space as the copies. */
  sort(eye: THREE.Vector3, scale = 1): void {
    if (!this.#changed && this.#eye.distanceToSquared(eye) < 2.2) return;
    this.#eye.copy(eye); this.#changed = false;
    const limit = (this.limit / scale) ** 2, n = [0, 0], to = [this.#near, this.#far] as const;
    for (let i = 0; i < this.count; i++) {
      const o = i * 16, dx = this.#at[o + 12]! - eye.x, dy = this.#at[o + 13]! - eye.y, dz = this.#at[o + 14]! - eye.z;
      const k = dx * dx + dy * dy + dz * dz > limit ? 1 : 0, mesh = to[k];
      if (!mesh || this.#at[o]! + this.#at[o + 2]! + this.#at[o + 5]! === 0) continue;
      const at = n[k]!++;
      (mesh.instanceMatrix.array as Float32Array).set(this.#at.subarray(o, o + 16), at * 16);
      (mesh.instanceColor!.array as Float32Array).set(this.#tone.subarray(i * 3, i * 3 + 3), at * 3);
    }
    to.forEach((m, k) => { if (!m) return; m.count = n[k]!; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true; });
  }
}
