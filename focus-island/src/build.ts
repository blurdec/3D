/*
 * Where things may stand, and what stands where. Everything is worked out from small things that are kept by
 * name, so two devices that both moved something agree afterwards:
 *   put:<id>    something bought that stands on the island     { g, x, z, r, c? }
 *               a planter is always put:bed<1–8>, so what grows in it stays with it (garden.ts)
 *   move:<n>    the nth thing the island earned, moved or away { x, z, r } or { off: 1 }
 *   site:<lot>  a village building that stands on another lot  <lot>
 *   look:<lot>  its roof, its walls and which way it faces     { c?, w?, r? }
 * The other islands keep the same names after "dream:", "two:" or "two:dream:" (where.ts). No page and no Three.js here.
 */
import { DYES, good$, GOODS, isGood, stands, type Dye, type GoodId } from './goods';
import { owned } from './purse';
import { KINDS, type Item } from './island';
import { dreamy, isleAt, isleFor, type Where } from './where';
import { CAT, GUEST, inland, isleOf, plan, type Built, type Isle } from './world/layout';
import { get, under, type Things } from './things';

/** One step of the grid, and one step of turning. */
export const GRID = 0.5, TURN = Math.PI / 4;
export const snap = (v: number): number => Math.round(v / GRID) * GRID;
export interface Placed { id: string; g: GoodId; x: number; z: number; /** Steps of an eighth. */ r: number; c?: Dye }
export type Pose = Pick<Placed, 'x' | 'z' | 'r'>;
export const MOST_PLACED = 500;
/** Planters someone may have. */
export const BEDS = 8;
export const bedOf = (id: string): number | undefined => { const n = /^bed([1-9])$/.exec(id)?.[1]; return n && Number(n) <= BEDS ? Number(n) : undefined; };

const num = (v: unknown, far = 90): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= far;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const isDye = (v: unknown): v is Dye => typeof v === 'string' && Object.hasOwn(DYES, v);
export const readPut = (id: string, v: unknown): Placed | undefined => { const p = obj(v); return isGood(p.g) && stands(p.g) && num(p.x) && num(p.z) && num(p.r, 7) ? { id, g: p.g, x: p.x, z: p.z, r: Math.abs(Math.round(p.r)) % 8, ...(isDye(p.c) && { c: p.c }) } : undefined; };

/** Everything that was put somewhere. More of one thing than there are of it cannot stand, whatever another device says. */
export function placed(all: Things, where: Where = ''): Placed[] {
  const have = dreamy(where) ? undefined : owned(all), used = new Map<GoodId, number>(), beds = new Set<string>();
  // What stands on the first island cannot stand on the second as well.
  if (where === 'two:') for (const p of placed(all)) { used.set(p.g, (used.get(p.g) ?? 0) + 1); if (bedOf(p.id)) beds.add(p.id); }
  return under(all, `${where}put:`).flatMap(([id, v]) => readPut(id, v) ?? []).sort((a, b) => (a.id < b.id ? -1 : 1)).filter((p) => {
    // On a real island a planter goes by its number, and nothing else may take that name.
    if (have && (p.g === 'planter' || bedOf(p.id))) return p.g === 'planter' && (bedOf(p.id) ?? Infinity) <= (have.get('planter') ?? 0) && !beds.has(p.id);
    const n = (used.get(p.g) ?? 0) + 1; used.set(p.g, n);
    return !have || n <= (have.get(p.g) ?? 0);
  }).slice(0, MOST_PLACED);
}
/** How many of each are left in the bag. */
export function spare(all: Things): Map<GoodId, number> {
  const out = new Map([...owned(all)].filter(([g]) => stands(g)));
  for (const p of [...placed(all), ...placed(all, 'two:')]) out.set(p.g, out.get(p.g)! - 1);
  return out;
}

/** What this island earned, where someone moved it to. One that was put away, or grows on the other island, has no size. The order never changes. */
export function arranged(items: readonly Item[], all: Things, where: Where = ''): Item[] {
  const moves = new Map(under(all, `${where}move:`)), isle = isleAt(where);
  if (!moves.size && items.every((i) => (i.isle ?? 0) === isle)) return items as Item[];
  return items.map((it, i) => {
    if ((it.isle ?? 0) !== isle) return { ...it, size: 0 };
    const m = obj(moves.get(String(i)));
    if (m.off === 1) return { ...it, size: 0 };
    return num(m.x) && num(m.z) && num(m.r, 7) ? { ...it, x: m.x, z: m.z, turn: m.r * TURN } : it;
  });
}

/** Which lot each building of the village stands on. A lot holds one building, so two that want the same are sorted out in the same way everywhere. */
export function sites(all: Things, where: Where = ''): (lot: number) => number {
  const { LOTS } = plan(isleAt(where)), want = new Map(under(all, `${where}site:`).flatMap(([k, v]) => { const a = Number(k); return Number.isInteger(a) && LOTS[a] && typeof v === 'number' && LOTS[v] && LOTS[a].nook === LOTS[v].nook && a !== v ? [[a, v] as const] : []; }));
  if (!want.size) return (lot) => lot;
  const at = new Map<number, number>(), taken = new Set<number>();
  for (const [a, b] of [...want].sort((x, y) => x[0] - y[0])) if (!taken.has(b)) { at.set(a, b); taken.add(b); }
  const left: number[] = [];
  LOTS.forEach((_, i) => { if (at.has(i)) return; if (taken.has(i)) left.push(i); else { at.set(i, i); taken.add(i); } });
  for (const i of left) { const free = LOTS.findIndex((l, j) => l.nook === LOTS[i]!.nook && !taken.has(j)); at.set(i, free); taken.add(free); }
  return (lot) => at.get(lot) ?? lot;
}
export interface Look { /** Roof. */ c?: Dye; /** Walls. */ w?: Dye; r?: number }
export const lookOf = (all: Things, lot: number, where: Where = ''): Look => { const l = obj(get(all, `${where}look:${lot}`)); return { ...(isDye(l.c) && { c: l.c }), ...(isDye(l.w) && { w: l.w }), ...(num(l.r, 7) && { r: Math.abs(Math.round(l.r)) % 8 }) }; };
/** A building as it is shown: its own lot says what it is, `at` says where it stands. */
export interface Standing extends Built { at: number; look: Look }
export function standing(town: readonly Built[], all: Things, where: Where = ''): Standing[] { const to = sites(all, where); return town.map((b) => ({ ...b, at: to(b.lot), look: lookOf(all, b.lot, where) })); }

/* ---- room ---- */
/** A box on the ground, turned. */
export interface Box { x: number; z: number; w: number; d: number; turn: number }
export interface Round { x: number; z: number; r: number }
/** A little smaller than it is, so things on the grid can stand side by side. */
export const boxOf = (g: GoodId, p: Pose): Box => { const half = (v: number): number => v / 2 - Math.min(0.06, v * 0.2), [w, d] = good$(g).size; return { x: p.x, z: p.z, w: half(w), d: half(d), turn: p.r * TURN }; };
const axes = (b: Box): readonly [readonly [number, number], readonly [number, number]] => { const c = Math.cos(b.turn), s = Math.sin(b.turn); return [[c, -s], [s, c]]; };
export function corners(b: Box): [x: number, z: number][] { const [u, v] = axes(b); return ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([i, k]) => [b.x + u[0] * b.w * i + v[0] * b.d * k, b.z + u[1] * b.w * i + v[1] * b.d * k]); }
export function boxesMeet(a: Box, b: Box): boolean {
  const A = axes(a), B = axes(b), dx = b.x - a.x, dz = b.z - a.z, dot = (p: readonly [number, number], q: readonly [number, number]): number => p[0] * q[0] + p[1] * q[1];
  for (const n of [...A, ...B]) {
    const reach = a.w * Math.abs(dot(A[0], n)) + a.d * Math.abs(dot(A[1], n)) + b.w * Math.abs(dot(B[0], n)) + b.d * Math.abs(dot(B[1], n));
    if (Math.abs(dx * n[0] + dz * n[1]) >= reach) return false;
  }
  return true;
}
export function roundMeets(b: Box, o: Round): boolean {
  const [u, v] = axes(b), dx = o.x - b.x, dz = o.z - b.z, a = Math.abs(dx * u[0] + dz * u[1]) - b.w, c = Math.abs(dx * v[0] + dz * v[1]) - b.d;
  return Math.hypot(Math.max(a, 0), Math.max(c, 0)) + Math.min(Math.max(a, c), 0) < o.r;
}

/** Why something cannot stand here, in words for whoever is trying. */
export type No = 'ตรงนี้เป็นทะเล' | 'ตรงนี้มีของอยู่แล้ว' | `ตรงนี้เว้นไว้ให้${string}`;
interface Fixed { kept: readonly (Round & { for: string })[]; /** The part of the neighbours' walk that is neither a lane nor paved, in small steps. */ trail: readonly (readonly [number, number])[]; large: readonly { u: number; v: number; r: number }[] }
const fixed: (Fixed | undefined)[] = [];
/** What always stands on an island, or will. */
function fixedOn(isle: Isle): Fixed {
  const { PLOTS, HOUSE, BRIDGE, PIER, ISLET, SPECIAL, TRAIL, GRAND } = plan(isle);
  return (fixed[isle] ??= {
    kept: [
      ...PLOTS.map(({ mark }) => ({ x: mark.x, z: mark.z, r: mark.r, for: mark.name })),
      { ...CAT, r: 0.95, for: 'เพื่อนคู่หู' }, { ...GUEST, r: 0.45, for: 'เพื่อนบ้าน' }, { x: CAT.x - 0.1, z: CAT.z + 1.2, r: 0.6, for: 'เพื่อนคู่หู' }, { x: 0, z: 0, r: 0.75, for: 'ต้นไม้ประจำรอบ' }, { x: HOUSE.x, z: HOUSE.z, r: 2.05, for: 'บ้าน' },
      { ...BRIDGE.from, r: 1.1, for: 'สะพาน' }, { ...BRIDGE.to, r: 1.1, for: 'สะพาน' }, { x: PIER.x, z: PIER.z, r: 1.2, for: 'ท่าเรือ' }, { x: ISLET.x, z: ISLET.z, r: isle ? 2.6 : 1.9, for: isle ? 'บ่อน้ำพุร้อน' : 'ประภาคาร' },
    ],
    trail: TRAIL.slice(0, -1).flatMap((a, i) => { const b = TRAIL[i + 1]!, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.4); return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n] as const); }),
    large: Object.values(SPECIAL).map((s) => ({ ...s, r: s === GRAND && !isle ? 6.3 : s.r })),
  });
}
/** The land and what always stands on it. */
function land(points: readonly (readonly [number, number])[], meets: (o: Round) => boolean, ground: number): No | undefined {
  if (points.some(([x, z]) => inland(ground, x, z) < 0.7)) return 'ตรงนี้เป็นทะเล';
  const isle = isleOf(ground), { PATH, LOTS, SQUARE, LANTERNS, outsideTown, toTown, fromTown, offLane } = plan(isle), always = fixedOn(isle), kept = always.kept.find(meets);
  if (kept) return `ตรงนี้เว้นไว้ให้${kept.for}`;
  if (PATH.some((p) => meets({ ...p, r: 0.3 })) || always.trail.some(([x, z]) => meets({ x, z, r: 0.25 }))) return 'ตรงนี้เว้นไว้ให้ทางเดิน';
  if (points.some(([x, z]) => outsideTown(3, x, z) < 2)) {
    const near = (u: number, v: number, r: number): boolean => { const [x, z] = points[points.length - 1]!, [a, b] = toTown(x, z); return Math.abs(a - u) < r + 3 && Math.abs(b - v) < r + 3; };
    const on = (s: { u: number; v: number }, r: number): boolean => { if (!near(s.u, s.v, r)) return false; const [x, z] = fromTown(s.u, s.v); return meets({ x, z, r }); };
    if (points.some(([x, z]) => offLane(3, ...toTown(x, z)) < 0)) return 'ตรงนี้เว้นไว้ให้ถนน';
    if (LOTS.some((l) => on(l, l.nook ? 1.1 : 1.45)) || always.large.some((s) => on(s, s.r)) || on(SQUARE, SQUARE.r) || LANTERNS.some((l) => on(l, 0.14))) return 'ตรงนี้เว้นไว้ให้หมู่บ้าน';
  }
  return undefined;
}

/** Everything on the island that something new must keep clear of. */
export interface Scene { /** `landOf` in world/layout.ts. */ land: number; items: readonly Item[]; placed: readonly Placed[] }
const roundOf = (it: Item): Round => ({ x: it.x, z: it.z, r: KINDS[it.kind].room * 0.72 });
const middle = (b: Box): (readonly [number, number])[] => { const c = corners(b); return [...c, ...c.map(([x, z], i): [number, number] => { const [a, d] = c[(i + 1) % 4]!; return [(x + a) / 2, (z + d) / 2]; }), [b.x, b.z]]; };
/** May this stand here? Nothing means yes. `self` is the one being moved. */
export function whyNot(g: GoodId, p: Pose, { land: ground, items, placed: others }: Scene, self?: string): No | undefined {
  const box = boxOf(g, p), flat = !!good$(g).flat, no = land(middle(box), (o) => roundMeets(box, o), ground);
  if (no) return no;
  if (others.some((o) => o.id !== self && !!good$(o.g).flat === flat && boxesMeet(box, boxOf(o.g, o)))) return 'ตรงนี้มีของอยู่แล้ว';
  return !flat && items.some((it) => it.size > 0 && roundMeets(box, roundOf(it))) ? 'ตรงนี้มีของอยู่แล้ว' : undefined;
}
/** The same for something the island earned. */
export function whyNotItem(index: number, p: Pose, { land: ground, items, placed: others }: Scene): No | undefined {
  const it = items[index]!, r = KINDS[it.kind].room * 0.72, ring = Array.from({ length: 8 }, (_, i): [number, number] => [p.x + Math.cos(i * TURN) * r, p.z + Math.sin(i * TURN) * r]);
  const no = land([...ring, [p.x, p.z]], (o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + r, ground);
  if (no) return no;
  if (others.some((o) => !good$(o.g).flat && roundMeets(boxOf(o.g, o), { ...p, r }))) return 'ตรงนี้มีของอยู่แล้ว';
  return items.some((o, i) => i !== index && o.size > 0 && Math.hypot(o.x - p.x, o.z - p.z) < roundOf(o).r + r) ? 'ตรงนี้มีของอยู่แล้ว' : undefined;
}
/** The closest free place, looking outwards in rings. */
export function nearest(p: Pose, free: (p: Pose) => boolean, far = 14): Pose | undefined {
  const x0 = snap(p.x), z0 = snap(p.z);
  for (let r = 0; r <= far / GRID; r++) {
    let best: Pose | undefined, d = Infinity;
    for (let i = -r; i <= r; i++) for (let k = -r; k <= r; k++) {
      if (Math.max(Math.abs(i), Math.abs(k)) !== r) continue;
      const q = { x: x0 + i * GRID, z: z0 + k * GRID, r: p.r }, e = Math.hypot(q.x - p.x, q.z - p.z);
      if (e < d && free(q)) { best = q; d = e; }
    }
    if (best) return best;
  }
  return undefined;
}

/** Where a festival would like its things: around the rug, as the camera beside the companion sees them. */
const WISHES: readonly Pose[] = [{ x: 0.7, z: -2.1, r: 0 }, { x: 2.85, z: -1.35, r: 0 }, { x: -0.15, z: -0.7, r: 1 }, { x: 3.6, z: -2.6, r: 0 }, { x: 4, z: 0.6, r: 7 }];
/** A festival puts its things on free ground only. When someone needs the place, they move over. */
export function festoon(show: readonly GoodId[], scene: Scene): Placed[] {
  const out: Placed[] = [];
  show.forEach((g, i) => {
    const wish = WISHES[i % WISHES.length]!, at = nearest(wish, (p) => !whyNot(g, p, { ...scene, placed: [...scene.placed, ...out] }), 4);
    if (at) out.push({ id: `feast:${i}`, g, ...at });
  });
  return out;
}

/** What someone put or moved on the island where the next round goes, as places where nothing new may grow. */
export function settledOn(all: Things, { items, rounds }: { items: readonly Item[]; rounds: number }): Round[] {
  const isle = isleFor(rounds), where: Where = isle ? 'two:' : '';
  return [
    ...placed(all, where).map((p) => { const [w, d] = GOODS[p.g].size; return { x: p.x, z: p.z, r: Math.hypot(w, d) / 2 * 0.85 }; }),
    ...arranged(items, all, where).flatMap((it, i) => (it !== items[i] && it.size > 0 ? [{ x: it.x, z: it.z, r: KINDS[it.kind].room }] : [])),
  ];
}
