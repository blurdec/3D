import * as THREE from 'three';
import { boxOf, roundMeets, type Placed } from '../build';
import { KINDS, type Item } from '../island';
import { CAT, height, inland, isleOf, outsideTown, PIER } from './layout';
import shellPicture from '../ui/icons/shell.webp';

/* The shells of the day. The server says which there are and how far along the beach; where that is on this island is worked out here. */
export interface Find { id: number; /** Along the beach, 0 to 1. */ at: number }
export interface Treasure {
  group: THREE.Group;
  /** Lays these out, clear of everything that stands there. */
  lay(finds: readonly Find[], land: number, items: readonly Item[], placed: readonly Placed[]): void;
  hit(ray: THREE.Ray): Find & { x: number; y: number; z: number } | undefined;
  /** Where the first of them lies. */ first(): { x: number; y: number; z: number } | undefined;
  move(time: number, still: boolean): void;
}
interface Dot { x: number; z: number }
const MOST = 5, ROOM = 0.55, STEP = 0.6;

/** Dry sand in front of the companion, from one end of the beach to the other. */
export function sand(land: number): Dot[] {
  const out: Dot[] = [], isle = isleOf(land);
  for (let x = -26; x < 34; x += STEP) for (let z = -3; z < 26; z += STEP) {
    const d = inland(land, x, z), y = height(land, x, z);
    if (d > 0.75 && d < 1.6 && y > 0.08 && y < 0.8 && Math.hypot(x - PIER.x, z - PIER.z) > 1.8 && Math.hypot(x - CAT.x, z - CAT.z) > 2.6 && (isle || outsideTown(3, x, z) > 1.4)) out.push({ x, z });
  }
  const turn = (p: Dot): number => Math.atan2(p.z - CAT.z + 3, p.x - CAT.x);
  return out.sort((a, b) => turn(b) - turn(a));
}
/** One place for each, apart from each other and from whatever stands on the beach. */
export function places(finds: readonly Find[], land: number, items: readonly Item[], placed: readonly Placed[]): (Find & Dot)[] {
  const all = sand(land), free = all.filter((p) => !items.some((i) => i.size > 0 && Math.hypot(i.x - p.x, i.z - p.z) < KINDS[i.kind].room + ROOM) && !placed.some((o) => Math.abs(o.x - p.x) < 5 && Math.abs(o.z - p.z) < 5 && roundMeets(boxOf(o.g, o), { ...p, r: ROOM }))), from = free.length >= finds.length ? free : all, out: (Find & Dot)[] = [];
  for (const f of finds) {
    const want = Math.min(from.length - 1, Math.floor(f.at * from.length));
    for (const apart of [2.4, 1.2, 0]) {
      let best: Dot | undefined, far = Infinity;
      from.forEach((p, i) => { const d = Math.abs(i - want); if (d < far && !out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < apart)) { far = d; best = p; } });
      if (best) { out.push({ ...f, ...(best as Dot) }); break; }
    }
  }
  return out;
}

export function buildTreasure(ground: (x: number, z: number) => number, changed: () => void): Treasure {
  const group = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), ball = new THREE.Sphere();
  // The same little shell that is counted everywhere else, so nobody takes it for a stone.
  const picture = new THREE.TextureLoader().load(shellPicture, changed); picture.colorSpace = THREE.SRGBColorSpace;
  const shells = Array.from({ length: MOST }, () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: picture, transparent: true, alphaTest: 0.05 })); o.center.set(0.5, 0.18); o.renderOrder = 3; return o; });
  const halo = new THREE.InstancedMesh(new THREE.RingGeometry(0.4, 0.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3b8', transparent: true, opacity: 0.85, depthWrite: false }), MOST), star = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.085, 0).scale(0.55, 1.5, 0.55), new THREE.MeshBasicMaterial({ color: '#fffbe0' }), MOST * 2);
  halo.renderOrder = 2;
  for (const x of [halo, star]) { x.frustumCulled = false; x.count = 0; group.add(x); }
  group.add(...shells); group.visible = false;
  let list: (Find & Dot)[] = [], was = '', slept = false;
  /** Which way the sand leans there, so the ring lies on it. */
  const lean = new THREE.Vector3(), tilt = (x: number, z: number): THREE.Vector3 => lean.set(ground(x - 0.4, z) - ground(x + 0.4, z), 0.8, ground(x, z - 0.4) - ground(x, z + 0.4)).normalize();
  function draw(time: number): void {
    list.forEach((f, i) => {
      const y = ground(f.x, f.z), beat = Math.sin(time * 2.1 + f.id * 1.7);
      const o = shells[i]!; o.position.set(f.x, y + 0.1 + 0.06 * (1 + beat), f.z); o.scale.setScalar(0.92 + 0.04 * beat); o.material.rotation = 0.1 * beat;
      halo.setMatrixAt(i, m.compose(at.set(f.x, y + 0.2, f.z), q.setFromUnitVectors(up, tilt(f.x, f.z)), s.setScalar(1 + 0.16 * beat)));
      for (const k of [0, 1]) { const t = (time * 0.42 + f.id * 0.31 + k * 0.5) % 1, a = f.id * 2 + k * 2.6; star.setMatrixAt(i * 2 + k, m.compose(at.set(f.x + 0.34 * Math.cos(a), y + 0.35 + t * 0.75, f.z + 0.34 * Math.sin(a)), q.setFromEuler(e.set(0, time + k, 0)), s.setScalar(Math.sin(t * Math.PI)))); }
    });
    for (const x of [halo, star]) x.instanceMatrix.needsUpdate = true;
  }
  return {
    group,
    lay(finds, land, items, placed) {
      const next = finds.length ? places(finds.slice(0, MOST), land, items, placed) : [], key = JSON.stringify(next);
      if (key === was) return;
      was = key; list = next; halo.count = list.length; shells.forEach((o, i) => { o.visible = i < list.length; }); star.count = list.length * 2; group.visible = list.length > 0; slept = false;
      draw(0.4); changed();
    },
    hit(ray) { for (const f of list) { const y = ground(f.x, f.z); if (ray.intersectsSphere(ball.set(at.set(f.x, y + 0.25, f.z), 0.72))) return { ...f, y }; } return undefined; },
    first() { const f = list[0]; return f && { x: f.x, y: ground(f.x, f.z), z: f.z }; },
    move(time, still) { if (!list.length || (still && slept)) return; slept = still; draw(still ? 0.4 : time); },
  };
}
