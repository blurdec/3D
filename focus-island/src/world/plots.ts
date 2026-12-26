import * as THREE from 'three';
import plotsFile from '../assets/3d/plots.glb?url';
import { boxOf, roundMeets, type Placed } from '../build';
import { KINDS, type Item } from '../island';
import { PLOTS } from '../plots';
import { THEMES, type Theme } from '../theme';
import { Crowd } from './crowd';
import { plan, plotsOf, step } from './layout';
import { phone } from './shared';
import { sown, type Bit } from './sown';
import { fetchShapes, toyMaterial, type Shapes } from './toy';

/* What comes with land that was bought: shells on the beach, flowers on the hill, stones through the water, and one large thing on each. */
export interface Plots {
  group: THREE.Group;
  /** Follow the land from one shape to another; `t` from 0 to 1. */
  land(from: number, to: number, t: number): void;
  /** Small things step aside for these. */
  dress(items: readonly Item[], placed: readonly Placed[], theme: Theme): void;
  watch(eye: THREE.Vector3, scale: number): void;
}
interface Patch { bits: Map<string, Bit[]>; crowds: { name: string; list: Bit[]; crowd: Crowd }[]; large?: THREE.LOD; v: number }
const LARGE = { beach: 'bigshell', meadow: 'sundial', isle: 'moonpost' } as const, SWAYS = new Set(['tuft', 'bud', 'tulips', 'daisy', 'lavender', 'plume']), TREES = new Set(['palm', 'trumpet', 'raintree']), TINY = new Set(['tuft', 'bud', 'pebble', 'scallop', 'seastar']);
const { STONES } = plan(0);

export function buildPlots(ground: (x: number, z: number) => number, nature: Shapes, changed: () => void): Plots {
  const group = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), s = new THREE.Vector3(), color = new THREE.Color();
  const still = toyMaterial(), soft = toyMaterial(0.011), low = toyMaterial(0.12), patches: (Patch | undefined)[] = PLOTS.map(() => undefined);
  let items: readonly Item[] = [], placed: readonly Placed[] = [], theme: Theme = THEMES.spring, shapes: Shapes | undefined, asked = false;
  /** Fetched when the first plot is there. */
  function open(): void {
    if (asked) return;
    asked = true;
    fetchShapes(plotsFile).then((found) => { shapes = found; patches.forEach((x, i) => { if (x) { fill(i, x); show(i, x); } }); changed(); }, (x: unknown) => { asked = false; console.error(x); });
  }
  const make = (from: Shapes, x: Patch, name: string, list: Bit[]): void => {
    const c = new Crowd(group, from, name, TREES.has(name) ? soft : SWAYS.has(name) ? low : still, list.length, TREES.has(name) ? 26 : name === 'tuft' || name === 'bud' ? 30 : 22, { cast: !TINY.has(name), far: name !== 'tuft' });
    c.count = list.length; x.crowds.push({ name, list, crowd: c }); list.forEach((b, n) => c.tone(n, color.set(b.tone(theme))));
  };
  /** What this plot still waits for. */
  function fill(i: number, x: Patch): void {
    for (const [name, list] of x.bits) { const from = nature.has(name) ? nature : shapes; if (from && list.length) { make(from, x, name, list); x.bits.delete(name); } }
    if (!shapes || x.large) return;
    const l = new THREE.LOD(), name = LARGE[PLOTS[i]!.id];
    for (const [far, from] of [['', 0], ['_far', 34]] as const) { const o = new THREE.Mesh(shapes.get(name + far), still); o.castShadow = o.receiveShadow = true; l.addLevel(o, from); }
    x.large = l; group.add(l);
  }
  function show(i: number, x: Patch): void {
    const { mark } = PLOTS[i]!;
    if (x.large) { x.large.visible = x.v > 0; x.large.position.set(mark.x, ground(mark.x, mark.z) - 0.02, mark.z); x.large.rotation.y = mark.turn; x.large.scale.set(1, Math.max(0.01, x.v), 1); }
    for (const { name, list, crowd } of x.crowds) list.forEach((b, n) => {
      const stone = name === 'slab', gone = !x.v || (!stone && (items.some((it) => it.size > 0 && Math.hypot(it.x - b.x, it.z - b.z) < KINDS[it.kind].room * 0.72 + b.room) || placed.some((o) => Math.abs(o.x - b.x) < 3 && Math.abs(o.z - b.z) < 3 && roundMeets(boxOf(o.g, o), { x: b.x, z: b.z, r: b.room }))));
      if (gone) crowd.set(n, m.makeScale(0, 0, 0));
      else crowd.set(n, m.compose(at.set(b.x, stone ? 0.09 * x.v - 0.4 * (1 - x.v) : ground(b.x, b.z) - 0.012, b.z), q.setFromEuler(e.set(0, b.turn, 0)), s.set(b.size, stone ? b.size * 2.4 : b.size * x.v, b.size)));
    });
  }
  return {
    group,
    land(from, to, t) {
      PLOTS.forEach((p, i) => {
        const a = plotsOf(from) >> i & 1, b = plotsOf(to) >> i & 1, v = a && b ? 1 : b ? step(0.45, 0.95, t) : a ? 1 - step(0, 0.45, t) : 0;
        let x = patches[i];
        if (!x) {
          if (!a && !b) return;
          const bits = sown(i, phone);
          if (p.apart) bits.set('slab', STONES.map((o, n) => ({ ...o, tone: () => ['#fdf0dc', '#f9e2cf', '#f3e6ee'][n % 3]!, room: 0 })));
          x = patches[i] = { bits, crowds: [], v }; open(); fill(i, x);
        } else if (!v && !x.v) return;
        x.v = v; show(i, x);
      });
    },
    dress(next, others, colors) {
      items = next; placed = others;
      patches.forEach((x, i) => { if (!x) return; if (colors !== theme) for (const { list, crowd } of x.crowds) list.forEach((b, n) => crowd.tone(n, color.set(b.tone(colors)))); if (x.v) show(i, x); });
      theme = colors;
    },
    watch(eye, scale) { for (const x of patches) if (x) for (const { crowd } of x.crowds) crowd.sort(eye, scale); },
  };
}
