import * as THREE from 'three';
import { boxOf, roundMeets, type Placed } from '../build';
import { KINDS, MOST, type Item, type Kind } from '../island';
import { THEMES, toneOf, type Theme } from '../theme';
import { Crowd } from './crowd';
import { HOUSE, MAIN, outsideTown, PATH, seabed } from './here';
import { CAT, dice, inland, noise, step } from './layout';
import { phone } from './shared';
import { toyMaterial, type Shapes } from './toy';

export interface Props {
  group: THREE.Group;
  /** Show these things, all at full size. Small plants step aside for them, and for what was put down. */
  reset(items: readonly Item[], placed: readonly Placed[], theme: Theme): void;
  /** Leave this one out: it is being held. */
  hide(index: number | undefined): void;
  /** Size of one thing, where 1 is full size. */
  pose(index: number, v: number): void;
  /** Follow the ground as it goes from one stage of the land to another; `t` from 0 to 1. */
  land(from: number, to: number, t: number): void;
  stones(count: number): void;
  tree(growth: number): void;
  watch(eye: THREE.Vector3, scale: number): void;
  /** Trees between the camera and `head` duck out of the way, and come back later. True while one moves. */
  clear(eye: THREE.Vector3, head: THREE.Vector3 | undefined, dt: number): boolean;
}
const SMALL = ['tuft', 'bud', 'pebble', 'shrub', 'tulips', 'toadstool', 'rail'] as const;
const PETALS = THEMES.spring.petals;

export function buildProps(ground: (x: number, z: number) => number, shapes: Shapes): Props {
  const group = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), color = new THREE.Color(), roll = dice(5);
  const still = toyMaterial(), soft = toyMaterial(0.011), low = toyMaterial(0.12);
  const crowds = Object.fromEntries((Object.keys(KINDS) as Kind[]).map((k) => [k, new Crowd(group, shapes, k, KINDS[k].group === 'tree' ? soft : KINDS[k].group === 'flower' ? low : still, MOST, 24)])) as Record<Kind, Crowd>;

  let items: readonly Item[] = [], slots: number[] = [], placed: readonly Placed[] = [], theme: Theme = THEMES.spring, held: number | undefined;
  const sizes: number[] = [], ducks: number[] = [];
  function pose(i: number, v: number): void {
    const it = items[i]!, big = it.size * (1 + Math.min(it.grown, 12) * 0.07) * v * (1 - (ducks[i] ?? 0)) * (i === held ? 0 : 1);
    sizes[i] = v;
    crowds[it.kind].set(slots[i]!, m.compose(p.set(it.x, ground(it.x, it.z) - 0.02, it.z), q.setFromEuler(e.set(0, it.turn, 0)), s.set(big, big * (1 + Math.min(it.grown, 12) * 0.05), big)));
  }

  /* The tree of the round. Three shapes hand over to each other as the time goes by. */
  const tree = new THREE.Group(), grow = (['sprout', 'sapling', 'grandtree'] as const).map((n) => { const x = new THREE.Mesh(shapes.get(n), soft); x.castShadow = x.receiveShadow = true; x.visible = false; tree.add(x); return x; });
  /** The rug where the companion sits. */
  const mat = new THREE.Mesh(shapes.get('mat'), toyMaterial(0, false, false));
  mat.castShadow = mat.receiveShadow = true; mat.position.set(CAT.x, 0, CAT.z); mat.rotation.y = CAT.turn; mat.scale.setScalar(0.8); tree.rotation.y = 2.9;
  group.add(tree, mat);

  /* Stepping stones. */
  const walk = new Crowd(group, shapes, 'slab', still, PATH.length, 26), turns = PATH.map(() => [roll() * 6.3, 0.9 + roll() * 0.25] as const);
  PATH.forEach((_, i) => walk.tone(i, color.set(['#fdf0dc', '#f9e2cf', '#f3e6ee'][i % 3]!)));

  /* What was always here: tufts, small flowers, pebbles on the beach, low bushes and a length of fence along the back. */
  interface Bit { x: number; z: number; turn: number; size: number; tone: string; room: number }
  const bits: Record<(typeof SMALL)[number], Bit[]> = { tuft: [], bud: [], pebble: [], shrub: [], tulips: [], toadstool: [], rail: [] };
  const busy = (x: number, z: number, r: number): boolean => Math.hypot(x, z) < 0.7 + r || Math.hypot(x - CAT.x, z - CAT.z) < 0.95 + r || Math.hypot(x - HOUSE.x, z - HOUSE.z) < 2.6 + r || PATH.some((a) => Math.hypot(x - a.x, z - a.z) < 0.42 + r) || outsideTown(1, x, z) < 0.3 + r;
  const sow = (kind: (typeof SMALL)[number], count: number, r: number, d0: number, d1: number, size: () => number, tone: (x: number, z: number) => string, ok: (x: number, z: number) => boolean = () => true): void => {
    for (let tries = 0; bits[kind].length < count && tries < count * 12; tries++) {
      const x = (roll() * 2 - 1) * MAIN.r * 1.1, z = (roll() * 2 - 1) * MAIN.r * 1.1, d = inland(seabed(), x, z);
      if (d > d0 && d < d1 && !busy(x, z, r) && ok(x, z)) bits[kind].push({ x, z, turn: roll() * 6.3, size: size(), tone: tone(x, z), room: r });
    }
  };
  sow('shrub', 13, 0.35, 3.4, 5.2, () => 0.9 + roll() * 0.6, () => '#ffffff');
  sow('tulips', 22, 0.24, 3.6, 12, () => 0.85 + roll() * 0.4, () => PETALS[1 + Math.floor(roll() * 4)]!);
  sow('toadstool', 7, 0.15, 3.6, 12, () => 0.8 + roll() * 0.6, () => ['#f7a4a4', '#fbc08a', '#c9b4f2'][Math.floor(roll() * 3)]!);
  sow('bud', phone ? 330 : 620, 0.05, 3.3, 14, () => 0.9 + roll() * 0.8, (x, z) => PETALS[Math.floor(noise(x * 0.35 + 3, z * 0.35) * 7.9) % 5]!, (x, z) => noise(x * 0.8, z * 0.8 + 6) > 0.42);
  sow('tuft', phone ? 700 : 1500, 0.04, 3.1, 14, () => 0.8 + roll() * 0.7, () => THEMES.spring.tufts[Math.floor(roll() * 3)]!, (x, z) => roll() < 0.25 + noise(x * 0.7 + 4, z * 0.7));
  sow('pebble', 60, 0.1, 0.4, 2.2, () => 0.5 + roll() * 0.9, () => ['#efe6e2', '#e2d8e2', '#f8ddd2'][Math.floor(roll() * 3)]!);
  for (let i = 0; i < 15; i++) { const a = -2.62 + i * 0.105, r = 8.35; if (i !== 7) bits.rail.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, turn: -a + Math.PI / 2, size: 0.87, tone: '#ffffff', room: 0.3 }); }
  const small = Object.fromEntries(SMALL.map((k) => { const c = new Crowd(group, shapes, k, k === 'tuft' || k === 'bud' || k === 'tulips' ? low : still, bits[k].length, k === 'tuft' || k === 'bud' ? 30 : 22, { cast: k !== 'tuft' && k !== 'bud' && k !== 'pebble', far: k !== 'tuft' }); c.count = bits[k].length; bits[k].forEach((b, i) => c.tone(i, color.set(b.tone))); return [k, c]; })) as Record<(typeof SMALL)[number], Crowd>;
  /** The same flower or tuft in the colours of this theme. */
  const tinted = (k: 'tuft' | 'bud' | 'tulips', tone: string): string => { const from = k === 'tuft' ? THEMES.spring.tufts : THEMES.spring.petals, i = (from as readonly string[]).indexOf(tone); return (k === 'tuft' ? theme.tufts : theme.petals)[Math.max(i, 0)]!; };
  /** Small things step aside for what was earned or put down. */
  function strew(): void {
    for (const k of SMALL) bits[k].forEach((b, i) => {
      const gone = items.some((it) => it.size > 0 && Math.hypot(it.x - b.x, it.z - b.z) < KINDS[it.kind].room * 0.72 + b.room) || placed.some((o) => Math.abs(o.x - b.x) < 2 && Math.abs(o.z - b.z) < 2 && roundMeets(boxOf(o.g, o), { x: b.x, z: b.z, r: b.room }));
      if (gone) small[k].set(i, m.makeScale(0, 0, 0)); else small[k].set(i, m.compose(p.set(b.x, ground(b.x, b.z) - 0.012, b.z), q.setFromEuler(e.set(0, b.turn, 0)), s.setScalar(b.size)));
    });
  }

  return {
    group,
    reset(next, others, colors) {
      if (colors !== theme) { theme = colors; for (const k of ['tuft', 'bud', 'tulips'] as const) bits[k].forEach((b, i) => small[k].tone(i, color.set(tinted(k, b.tone)))); }
      placed = others; items = next; sizes.length = 0; ducks.length = next.length; slots = [];
      for (const c of Object.values(crowds)) c.count = 0;
      next.forEach((it, i) => { const c = crowds[it.kind]; slots[i] = c.count++; c.tone(slots[i]!, color.set(toneOf(theme, it.kind, it.tone))); pose(i, 1); });
      strew();
    },
    pose,
    hide(i) { const was = held; held = i; for (const k of [was, i]) if (k !== undefined && items[k]) pose(k, 1); },
    land() {
      items.forEach((_, i) => pose(i, sizes[i] ?? 1));
      PATH.forEach((a, i) => walk.set(i, m.compose(p.set(a.x, ground(a.x, a.z) - 0.01, a.z), q.setFromEuler(e.set(0, turns[i]![0], 0)), s.setScalar(turns[i]![1]))));
      strew();
      tree.position.set(0, ground(0, 0) - 0.02, 0); mat.position.y = ground(CAT.x, CAT.z) + 0.005;
    },
    stones(count) { walk.count = count; walk.tone(0, color.set('#fdf0dc')); },
    tree(t) {
      // A sprout for the first fifth, a sapling until past the middle, then a tree that fills out.
      const stage = t < 0.2 ? 0 : t < 0.55 ? 1 : 2, size = stage === 0 ? 0.8 + (t / 0.2) * 0.7 : stage === 1 ? 0.8 + ((t - 0.2) / 0.35) * 0.8 : 0.56 + step(0.55, 1, t) * 0.62;
      grow.forEach((x, i) => { x.visible = i === stage; x.scale.setScalar(size); });
    },
    clear(eye, head, dt) {
      let moved = false;
      const dx = head ? head.x - eye.x : 0, dz = head ? head.z - eye.z : 0, d = Math.hypot(dx, dz) || 1;
      items.forEach((it, i) => {
        const tall = KINDS[it.kind].group === 'tree', r = (tall ? 1.25 : it.kind === 'bougain' ? 0.6 : 0.3) * it.size;
        let want = 0;
        if (head) {
          const x = it.x - eye.x, z = it.z - eye.z, along = (x * dx + z * dz) / d, side = Math.abs(x * dz - z * dx) / d;
          // In front of what is looked at, or so close to the camera that it would fill the picture. A view from high up passes over it.
          if (eye.y + (head.y - eye.y) * Math.min(1, (along + r) / d) < (tall ? 2.9 : 0.9) * it.size + 1 && ((along > -r && along < d - 0.7 && side < 1.3 * (along / d) + r) || (tall && along > -r && along < d * 0.6 && side < along * 0.9 + r))) want = 1;
        }
        const now = ducks[i] ?? 0;
        if (now === want) return;
        const next = now + Math.max(-dt * 2.6, Math.min(dt * 2.6, want - now));
        ducks[i] = Math.abs(next - want) < 0.001 ? want : next; pose(i, sizes[i] ?? 1); moved = true;
      });
      return moved;
    },
    watch(eye, scale) { for (const c of [...Object.values(crowds), ...Object.values(small), walk]) c.sort(eye, scale); },
  };
}
