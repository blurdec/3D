import * as THREE from 'three';
import { stageOf, type Look } from '../garden';
import { plant$, type PlantId } from '../plants';
import type { Goods } from './goods';
import { bedShapes, plantShapes } from './shapes';
import { toyMaterial } from './toy';

/* What grows in the planters: up to three plants in each, one mesh for all of them. They go wherever their planter goes. */
export interface Growing { /** The planter. */ id: string; plant: PlantId; /** 0 to 1, and 1 is ready. */ v: number }
export interface Beds {
  group: THREE.Group;
  grow(next: readonly Growing[]): void;
  /** True when something changed that others should know about. */
  move(time: number, dt: number, still: boolean): boolean;
}
const SPOTS: Record<1 | 2 | 3, readonly (readonly [x: number, z: number, turn: number])[]> = { 1: [[0, 0, 0.4]], 2: [[-0.25, 0.02, 0.3], [0.25, -0.02, 2.2]], 3: [[-0.33, 0.04, 0.2], [0, -0.06, 2.4], [0.33, 0.05, 4.1]] };
/** Where the soil is. */
const SOIL = 0.2, MOST = 24;

export function buildBeds(goods: Goods, changed: () => void): Beds {
  const group = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), white = new THREE.Color('#ffffff');
  interface One extends Growing { now: number; look: Look | undefined; pop: number }
  const shapes = new Map<string, THREE.BufferGeometry>(), ids = new Map<string, number>(), asked = new Set<PlantId>();
  let all: One[] = [], batch: THREE.BatchedMesh | undefined, drawn = '', dirty = true;
  function open(): void {
    const need = [...new Set(all.map((o) => o.plant))].filter((x) => !asked.has(x));
    if (!need.length) return;
    for (const x of need) asked.add(x);
    Promise.all([bedShapes(), ...need.map(plantShapes)]).then((packs) => {
      for (const pack of packs) for (const [name, g] of pack) if (!/^(pot|planter)/.test(name)) shapes.set(name, g);
      if (batch) { group.remove(batch); batch.dispose(); }
      const list = [...shapes.values()];
      batch = new THREE.BatchedMesh(MOST, list.reduce((n, g) => n + g.attributes.position!.count, 0), list.reduce((n, g) => n + g.index!.count, 0), toyMaterial(0.16));
      for (const [name, g] of shapes) ids.set(name, batch.addGeometry(g));
      for (let i = 0; i < MOST; i++) { batch.addInstance(0); batch.setVisibleAt(i, false); batch.setColorAt(i, white); }
      batch.castShadow = batch.receiveShadow = true; batch.frustumCulled = false; batch.sortObjects = false;
      group.add(batch); dirty = true; changed();
    }, (e: unknown) => { for (const x of need) asked.delete(x); console.error(e); });
  }
  return {
    group,
    grow(next) {
      const was = new Map(all.map((o) => [`${o.id}${o.plant}`, o])), had = all.length;
      // On opening the page everything already stands as it is. Later growth is seen.
      all = next.map((n) => {
        // Small steps: a round then changes the picture every few seconds, not four times a second.
        const o = was.get(`${n.id}${n.plant}`), v = Math.floor(n.v * 200) / 200;
        if (!o) dirty = true;
        return o ? { ...o, v } : { ...n, v, now: v, look: undefined, pop: drawn ? 0 : 1 };
      });
      if (all.length !== had) dirty = true;
      open();
    },
    move(time, dt, still) {
      if (!batch) return false;
      let busy = dirty, note = false;
      dirty = false;
      const frame = `${goods.turn}`;
      if (frame !== drawn) { drawn = frame; busy = true; }
      for (const o of all) {
        if (o.now !== o.v) { const next = still || o.v < o.now ? o.v : o.now + (o.v - o.now) * (1 - Math.exp(-dt * 2.4)); o.now = Math.abs(next - o.v) < 0.001 ? o.v : next; busy = true; }
        const { look } = stageOf(o.now);
        if (look !== o.look) { if (o.look !== undefined) o.pop = 0; o.look = look; note = true; }
        if (o.pop < 1) { o.pop = still ? 1 : Math.min(1, o.pop + dt / 0.9); busy = true; }
        if (o.v >= 1 && !still) busy = true;
      }
      if (!busy) return note;
      let i = 0;
      all.forEach((o, k) => {
        const on = goods.stand(o.id), { look, size } = stageOf(o.now), { many, size: full } = plant$(o.plant), young = look === 'seeded' || look === 'sprout', name = `${young ? look : `${o.plant}_${look}`}${on?.away ? '_far' : ''}`, id = ids.get(name);
        // Each new stage springs up a little. What is ready gives a small hop now and then.
        const bounce = o.pop < 1 ? 1 - 0.32 * Math.exp(-5 * o.pop) * Math.cos(15 * o.pop) : 1, beat = (time * 0.32 + k * 0.37) % 1, hop = o.v >= 1 && !still && beat < 0.16 ? Math.sin((beat / 0.16) * Math.PI) * 0.09 : 0;
        for (const [x, z, turn] of SPOTS[many]) {
          if (i >= MOST) return;
          const show = !!on?.shown && id !== undefined;
          batch!.setVisibleAt(i, show);
          if (show) {
            const big = size * (young ? 1 : full);
            batch!.setGeometryIdAt(i, id);
            batch!.setMatrixAt(i, m.compose(p.set(x, SOIL, z), q.setFromAxisAngle(up, turn), s.set(big * (2 - bounce) * (1 - hop * 0.4), big * bounce * (1 + hop), big * (2 - bounce) * (1 - hop * 0.4))).premultiply(on.m));
          }
          i++;
        }
      });
      for (; i < MOST; i++) batch.setVisibleAt(i, false);
      // With motion turned off a picture is drawn only when something says so.
      return note || still || all.some((o) => o.pop < 1);
    },
  };
}
