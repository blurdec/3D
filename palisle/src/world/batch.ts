import * as THREE from 'three';

interface Item { shape: number; shown: boolean; m: THREE.Matrix4; r: number; g: number; b: number }

/**
 * Many things of a few shapes, each with its own place, colour and shape of the moment. One InstancedMesh for each shape:
 * with THREE.BatchedMesh an iPad (A13, Safari 27) lost its 3D context two seconds after the first of them was drawn.
 */
export class Batch extends THREE.Group {
  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly items: Item[];
  private stale = true;
  constructor(room: number, private readonly material: THREE.Material) {
    super();
    this.items = Array.from({ length: room }, () => ({ shape: 0, shown: false, m: new THREE.Matrix4(), r: 1, g: 1, b: 1 }));
  }
  addGeometry(shape: THREE.BufferGeometry): number {
    const mesh = new THREE.InstancedMesh(shape, this.material, 0);
    mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false;
    this.add(mesh);
    return this.meshes.push(mesh) - 1;
  }
  setVisibleAt(i: number, shown: boolean): void { const o = this.items[i]!; if (o.shown !== shown) { o.shown = shown; this.stale = true; } }
  setGeometryIdAt(i: number, shape: number): void { const o = this.items[i]!; if (o.shape !== shape) { o.shape = shape; this.stale = true; } }
  setMatrixAt(i: number, m: THREE.Matrix4): void { this.items[i]!.m.copy(m); this.stale = true; }
  /** `wall` is which paint (toy.ts) the walls have. It travels in the red, two for each, since no colour goes above one. */
  setColorAt(i: number, c: THREE.Color, wall = -1): void { Object.assign(this.items[i]!, { r: c.r + 2 * (wall + 1), g: c.g, b: c.b }); this.stale = true; }
  /** The renderer calls this before every picture, shadows included. */
  override updateMatrixWorld(force?: boolean): void {
    if (this.stale) { this.stale = false; this.fill(); }
    super.updateMatrixWorld(force);
  }
  private fill(): void {
    const of = this.meshes.map((): Item[] => []);
    for (const o of this.items) if (o.shown) of[o.shape]?.push(o);
    this.meshes.forEach((mesh, k) => {
      const list = of[k]!;
      mesh.visible = list.length > 0; mesh.count = list.length;
      if (!list.length) return;
      if (mesh.instanceMatrix.count < list.length) {
        // The buffers on the graphics card have a fixed size, so the old ones go.
        mesh.dispose();
        const room = Math.min(this.items.length, list.length * 2);
        mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(room * 16), 16); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3);
      }
      list.forEach((o, i) => { o.m.toArray(mesh.instanceMatrix.array, i * 16); mesh.instanceColor!.setXYZ(i, o.r, o.g, o.b); });
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
      mesh.boundingSphere = mesh.boundingBox = null;
    });
  }
  dispose(): void { for (const mesh of this.meshes) mesh.dispose(); }
}
