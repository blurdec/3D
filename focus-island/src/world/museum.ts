import * as THREE from 'three';
import { SEA_IDS, isShape, type FindShape, type FlyId, type SeaId } from '../finds';
import type { Dye, GoodId } from '../goods';
import { dyeOf } from './goods';
import { findShapes, shapesOf } from './shapes';

/** What has really been found, and up to three favourites. Everything else in the museum stays empty. */
export interface Show { flies: readonly FlyId[]; sea: readonly SeaId[]; best: readonly { g: GoodId | FindShape; c?: Dye }[] }
export interface Exhibits {
  group: THREE.Group;
  /** Put it all in place. `on` says whether the room is still open once the shapes are there. */
  set(show: Show, on: () => boolean): Promise<void>;
  /** True while something moves. */
  move(dt: number): boolean;
  clear(): void;
}
/* Where things stand in art/blender/rooms.py: ten niches on the left wall, a cage, and three stands. */
const NICHE = (i: number): [number, number, number] => [-1.875, i < 5 ? 1.55 : 0.97, 0.02 - ((i % 5) - 2) * 0.515];
const STANDS = [[0.86, 0.725, -1.18], [0.1, 0.545, -1.18], [1.62, 0.545, -1.18]] as const;
const CAGE = { x: -1.12, z: -1, low: 0.72, high: 1.36 };
interface Flier { group: THREE.Group; right: THREE.Object3D; left: THREE.Object3D; a: number; r: number; y: number; way: number; pace: number }

export function buildExhibits(solid: (g: THREE.BufferGeometry, c?: string) => THREE.InstancedMesh, still: () => boolean): Exhibits {
  const group = new THREE.Group(), fliers: Flier[] = [];
  let time = 0;
  function pose(f: Flier): void {
    const a = f.a + time * 0.32 * f.pace * f.way, beat = still() ? 0.5 : 0.42 + Math.sin(time * 9 * f.pace + f.a * 3) * 0.72;
    f.group.position.set(CAGE.x + Math.cos(a) * f.r, f.y + (still() ? 0 : Math.sin(time * 1.3 * f.pace + f.a) * 0.07), CAGE.z + Math.sin(a) * f.r);
    // The head looks along the circle, a little upwards.
    f.group.rotation.set(0.55, Math.atan2(Math.sin(a) * f.way, -Math.cos(a) * f.way), 0, 'YXZ');
    f.right.rotation.z = beat; f.left.rotation.z = -beat;
  }
  function clear(): void { group.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); }); group.clear(); fliers.length = 0; }
  /** As large as fits, standing on its lowest point. */
  function stand(m: THREE.Object3D, box: THREE.Box3, [x, y, z]: readonly [number, number, number], turn: number, wide: number, high: number): void {
    const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), s = Math.min(wide / Math.max(size.x, size.z), high / size.y), holder = new THREE.Group();
    m.position.x -= mid.x; m.position.y -= box.min.y; m.position.z -= mid.z; holder.add(m);
    holder.scale.setScalar(s); holder.position.set(x, y, z); holder.rotation.y = turn; group.add(holder);
  }
  return {
    group,
    async set(show, on) {
      const [finds, best] = await Promise.all([show.flies.length || show.sea.length ? findShapes() : undefined, Promise.all(show.best.map(async ({ g, c }) => ({ g, c, shape: (await shapesOf(g)).get(g)! })))]);
      if (!on()) return;
      clear();
      for (const id of show.sea) { const g = finds!.get(`sea_${id}`)!, m = solid(g); stand(m, g.boundingBox!, NICHE(SEA_IDS.indexOf(id)), Math.PI / 2, 0.4, 0.42); }
      show.flies.forEach((id, i) => {
        const wing = finds!.get(`fly_${id}_wing`)!, right = solid(wing), left = solid(wing), body = solid(finds!.get('fly_body')!), one = new THREE.Group();
        left.scale.x = -1; for (const m of [right, left, body]) m.castShadow = false;
        one.add(right, left, body); one.scale.setScalar(0.17); group.add(one);
        const f: Flier = { group: one, right, left, a: i * 2.4, r: 0.16 + 0.2 * ((i * 0.618) % 1), y: CAGE.low + (CAGE.high - CAGE.low) * ((i + 0.5) / show.flies.length), way: i % 2 ? 1 : -1, pace: 0.8 + 0.4 * ((i * 0.37) % 1) };
        fliers.push(f); pose(f);
      });
      best.forEach(({ g, c, shape }, i) => {
        const m = solid(shape, isShape(g) ? '#ffffff' : dyeOf(g, c)), tip = g.startsWith('fly_') ? 0.95 : 0, box = shape.boundingBox!.clone();
        if (tip) { m.rotation.x = tip; box.applyMatrix4(new THREE.Matrix4().makeRotationX(tip)); }
        stand(m, box, STANDS[i]!, 0.35, 0.54, 0.66);
      });
    },
    move(dt) { if (!fliers.length || still()) return false; time += dt; fliers.forEach(pose); return true; },
    clear,
  };
}
