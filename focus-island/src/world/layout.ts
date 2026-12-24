/*
 * The shape of the land and the plan of the village. Plain numbers with no Three.js, so it can all be
 * tested on its own. The sea is at height 0 and one unit is about three metres.
 */

/** The same numbers every time for the same seed. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const { hypot, sin, cos, min, max, abs, floor, exp } = Math;
export const step = (a: number, b: number, x: number): number => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const hash = (x: number, z: number): number => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth random hills, 0 to 1. */
export function noise(x: number, z: number): number {
  const i = floor(x), k = floor(z), u = step(0, 1, x - i), v = step(0, 1, z - k);
  return mix(mix(hash(i, k), hash(i + 1, k), u), mix(hash(i, k + 1), hash(i + 1, k + 1), u), v);
}
export const fbm = (x: number, z: number): number => noise(x, z) * 0.55 + noise(x * 2.1 + 9, z * 2.1) * 0.29 + noise(x * 4.3, z * 4.3 + 5) * 0.16;

/* ---- the first island and the rock with the lighthouse ---- */
interface Blob { x: number; z: number; r: number; seed: number }
export const MAIN: Blob = { x: 0, z: 0, r: 12.6, seed: 1.3 };
export const ISLET: Blob = { x: 19.2, z: -8.6, r: 3.7, seed: 4.1 };
const outline = (l: Blob, a: number): number => l.r * (1 + 0.075 * sin(3 * a + l.seed) + 0.045 * sin(5 * a + l.seed * 2.3) + 0.02 * sin(8 * a - l.seed));
const blob = (l: Blob, x: number, z: number): number => outline(l, Math.atan2(z - l.z, x - l.x)) - hypot(x - l.x, z - l.z);

/* ---- the village: winding lanes around a hill with a castle, behind the first island ---- */
export const TOWN = { x: -13, z: -39, turn: 0.17, y: 1.4 };
export const fromTown = (u: number, v: number): [x: number, z: number] => [TOWN.x + u * cos(TOWN.turn) + v * sin(TOWN.turn), TOWN.z - u * sin(TOWN.turn) + v * cos(TOWN.turn)];
export const toTown = (x: number, z: number): [u: number, v: number] => { const a = x - TOWN.x, b = z - TOWN.z; return [a * cos(TOWN.turn) - b * sin(TOWN.turn), a * sin(TOWN.turn) + b * cos(TOWN.turn)]; };
/** The land grows three times. Each time the village has this much room: half its width, then back to front. */
export const STAGES = [
  { at: 40, u: 17.85, v0: 3.25, v1: 23.45 },
  { at: 100, u: 28.95, v0: -5.65, v1: 23.45 },
  { at: 180, u: 28.95, v0: -23.45, v1: 23.45 },
] as const;
export const stageAt = (rounds: number): number => STAGES.filter((s) => rounds >= s.at).length;
const outside = (stage: number, u: number, v: number): number => {
  const s = STAGES[stage - 1];
  if (!s) return Infinity;
  const a = abs(u) - s.u, b = abs(v - (s.v0 + s.v1) / 2) - (s.v1 - s.v0) / 2;
  return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0);
};
/** Steps outside the village. Below 0 is inside. */
export const outsideTown = (stage: number, x: number, z: number): number => outside(stage, ...toTown(x, z));

const smax = (a: number, b: number, k: number): number => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };
/** Steps from the waterline: above 0 on land, below 0 out at sea. */
export function inland(stage: number, x: number, z: number): number {
  const wild = (noise(x * 0.16 + 3, z * 0.16) - 0.5) * 3.4 + (noise(x * 0.5, z * 0.5 + 7) - 0.5) * 0.9;
  let d = blob(MAIN, x, z) + wild * 0.35;
  if (stage) d = smax(d, 6.4 - outsideTown(stage, x, z) + wild, 7);
  return max(d, blob(ISLET, x, z) + wild * 0.25);
}

export const HOUSE = { x: -5.2, z: -3.4, r: 2.5, turn: 0.55 };
/** Stepping stones from the front door, past the tree, to the bridge. */
export const PATH: readonly { x: number; z: number; r: number }[] = Array.from({ length: 17 }, (_, i) => {
  const t = i / 16, u = 1 - t, bend = (a: number, b: number, c: number, d: number): number => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return { x: bend(-3.7, -1.2, 3.4, 9.7), z: bend(-1, 3.4, 2.2, -4.7), r: 0.42 };
});
/** Where the bridge meets each shore. */
export const BRIDGE = { from: { x: 10.2, z: -4.9 }, to: { x: 16.9, z: -7.75 } };
/** Where the companion spends its days, and which way it looks. The ground there is level. */
export const CAT = { x: 1.62, z: 0.02, turn: -0.12 };
const SEAT_Y = 1.34;
export const PIER = { x: -6.9, z: 8.7, turn: 2.24, long: 8.4 };

/** Ground level. `stage` is how many times the land has grown. */
export function height(stage: number, x: number, z: number): number {
  const d = inland(stage, x, z);
  if (d < 0) return -5 * (1 - exp(d * 0.1)) + (fbm(x * 0.4, z * 0.4) - 0.5) * 0.35 * step(0, -2, d);
  // Some shores are beaches, others are rock.
  const isle = step(5, 3, hypot(x - ISLET.x, z - ISLET.z) - 1), rock = max(isle, step(0.52, 0.68, noise(x * 0.11 + 31, z * 0.11 + 4)) * step(3, 6, hypot(x + 2, z - 16)));
  const sand = mix(2.5, 0.35, rock), rise = step(sand, sand + mix(1.9, 1.05, rock), d);
  const hills = (fbm(x * 0.13 + 2, z * 0.13) - 0.35) * 1.9 * step(3, 8, d), crags = rock * (fbm(x * 0.9, z * 0.9) - 0.5) * 0.9 * step(0.1, 1, d) * step(4.5, 2.2, d);
  const wild = d * mix(0.24, 0.32, rock) * (1 - rise) + rise * (TOWN.y - 0.05 + isle * 0.35) + hills + crags;
  const home = mix(mix(wild, TOWN.y, step(4, 2.1, hypot(x - HOUSE.x, z - HOUSE.z))), SEAT_Y, step(2.1, 1.15, hypot(x - CAT.x, z - CAT.z)));
  if (!stage) return home;
  const [u, v] = toTown(x, z), inner = step(1.8, -1, outside(stage, u, v)) * step(1.5, 5, d);
  return inner ? mix(home, meadow(u, v), inner) : home;
}

/* ---- the hill, the lanes and everything beside them, in the village's own directions ---- */
type Spot = { u: number; v: number };
export type Special = 'clock' | 'library' | 'pond' | 'windmill' | 'watermill' | 'castle';
/** Ground kept for the large things. `turn` is which way each one looks. */
export const SPECIAL: Record<Special, Spot & { r: number; turn: number }> = {
  clock: { u: -4.3, v: 18.6, r: 2.1, turn: 0.5 },
  library: { u: 10.6, v: 12.9, r: 2.9, turn: -0.35 },
  pond: { u: -21.4, v: 17.8, r: 4.3, turn: 0 },
  windmill: { u: 22.6, v: 16.6, r: 2.6, turn: -0.4 },
  watermill: { u: -17.2, v: 19.5, r: 1.9, turn: -0.38 },
  castle: { u: 0, v: -3, r: 7.2, turn: 0 },
};
/** Ground before anything was levelled: the castle hill, and soft bumps everywhere else. */
const rolling = (u: number, v: number): number => {
  const hill = 4.6 * step(15.5, 6.2, hypot(u, (v + 3) * 1.06)), mound = 1.3 * step(6.5, 2, hypot(u - SPECIAL.windmill.u, v - SPECIAL.windmill.v));
  return TOWN.y + hill + mound + (fbm(u * 0.12 + 20, v * 0.12) - 0.42) * 1.5 * step(6, 11, hypot(u, v + 3));
};

/** The square with the fountain, where the lanes meet. */
export const SQUARE = { u: 0.2, v: 15.1, r: 1.9 };

export interface Lane { points: readonly Spot[]; wide: number; stage: number }
const lane = (stage: number, wide: number, ...through: readonly (readonly [u: number, v: number])[]): Lane => {
  const at = (i: number): readonly [number, number] => through[min(max(i, 0), through.length - 1)]!, points: Spot[] = [];
  for (let i = 0; i < through.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.ceil(hypot(c[0] - b[0], c[1] - b[1]) / 0.4);
    for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, on = (j: 0 | 1): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); points.push({ u: on(0), v: on(1) }); }
  }
  return { points, wide, stage };
};
export const LANES: readonly Lane[] = [
  lane(1, 1.25, [-3.4, 27.5], [-2.2, 23.4], [1.2, 19.4], [0, 14.8]), // from the first island to the green
  lane(1, 1.15, [0, 14.8], [4.6, 12.6], [6.6, 9.8], [3.4, 7.6], [0.3, 5.9], [0, 3.2], [0, 0.4]), // up to the castle gate
  lane(1, 1.05, [0, 14.8], [-5, 14.6], [-9.6, 12.4], [-14.2, 14]),
  lane(1, 1.05, [1.2, 19.4], [6.6, 18.8], [12, 17], [15.6, 12.6]),
  lane(1, 0.95, [-5, 14.6], [-7, 10.4], [-11.4, 7.6], [-15.4, 7.2]),
  lane(2, 1.05, [-14.2, 14], [-18.4, 12.6], [-23.4, 10.6], [-25.2, 4.4], [-21.6, -1.6]),
  lane(2, 1.05, [15.6, 12.6], [19.8, 9.4], [23.8, 4.2], [21.8, -2.4]),
  lane(2, 0.95, [-15.4, 7.2], [-18.2, 4], [-21.6, -1.6]),
  lane(2, 0.9, [15.6, 12.6], [14.6, 6.8], [17, 1.6], [21.8, -2.4]),
  lane(3, 1.05, [21.8, -2.4], [19.6, -9], [12.4, -13.6], [3.8, -16.6], [-5.2, -16.2], [-13.2, -12.6], [-19.2, -7.8], [-21.6, -1.6]),
  lane(3, 0.95, [-5.2, -16.2], [-8.6, -19.8], [-15.4, -20], [-22.6, -16.6], [-25.4, -10.4]),
  lane(3, 0.95, [12.4, -13.6], [16.4, -18.4], [23, -19.2], [25.6, -13.6], [19.6, -9]),
];
/** Steps from the edge of the nearest lane there is by then. Below 0 is on it. */
export function offLane(stage: number, u: number, v: number): number {
  let d = Infinity;
  for (const l of LANES) if (l.stage <= stage) for (const p of l.points) { const a = p.u - u, b = p.v - v; if (abs(a) < 6 && abs(b) < 6) d = min(d, hypot(a, b) - l.wide / 2); }
  return d;
}

export type Tier = 1 | 2 | 3 | 4;
/** The small things between the houses. */
export const NOOKS = ['บ่อน้ำ', 'สวนดอกไม้', 'จุดปิกนิก', 'ราวตากผ้า', 'แปลงผัก', 'ศาลาพักผ่อน', 'สวนแอปเปิล', 'คอกแกะ', 'แผงขายของ', 'รังผึ้ง', 'สระเป็ด', 'ม้านั่งใต้ต้นไม้'] as const;
export interface Lot extends Spot { /** The front of a house looks at the lane. */ turn: number; y: number; stage: number; /** The largest house it may ever have. */ cap: Tier; ring: number; nook: boolean }
export const LOTS: readonly Lot[] = (() => {
  const roll = dice(611), out: Lot[] = [], centre = { u: 0, v: 13 };
  const first = (u: number, v: number, edge: number): number => [1, 2, 3].find((s) => outside(s, u, v) <= -edge) ?? 9;
  const free = (u: number, v: number, r: number, gap: number): boolean => offLane(3, u, v) >= gap && out.every((l) => hypot(l.u - u, l.v - v) >= r + (l.nook ? 1.35 : 1.8)) && Object.values(SPECIAL).every((s) => hypot(s.u - u, s.v - v) >= s.r + r);
  const add = (u: number, v: number, turn: number, stage: number, nook: boolean): void => { const ring = hypot(u - centre.u, v - centre.v) / 9; out.push({ u, v, turn, y: rolling(u, v), stage, ring, nook, cap: nook ? 1 : ring < 1.05 ? 4 : ring < 2.3 ? 3 : roll() < 0.5 ? 3 : 2 }); };
  for (const l of LANES) for (let i = 3; i < l.points.length - 1; i += 2) for (const side of roll() < 0.5 ? [1, -1] : [-1, 1]) {
    const a = l.points[i - 1]!, b = l.points[i + 1]!, p = l.points[i]!, long = hypot(b.u - a.u, b.v - a.v), nu = ((b.v - a.v) / long) * side, nv = (-(b.u - a.u) / long) * side, out2 = l.wide / 2 + 1.75 + roll() * 0.7;
    const u = p.u + nu * out2, v = p.v + nv * out2, stage = max(l.stage, first(u, v, 1.4));
    if (stage < 4 && free(u, v, 1.72, 1.55)) add(u, v, Math.atan2(-nu, -nv) + (roll() - 0.5) * 0.3, stage, false);
  }
  for (let i = 0; i < 5000; i++) {
    const u = (roll() * 2 - 1) * 27.6, v = (roll() * 2 - 1) * 22, stage = first(u, v, 1.3);
    if (stage < 4 && free(u, v, 1.4, 1.15) && offLane(3, u, v) < 7) add(u, v, roll() * 6.28, stage, true);
  }
  return out;
})();

const PADS = [...LOTS.map((l) => ({ u: l.u, v: l.v, y: l.y, r: l.nook ? 1.1 : 1.5, fade: 1.2 })), ...Object.entries(SPECIAL).flatMap(([k, s]) => (k === 'castle' ? [] : [{ u: s.u, v: s.v, y: rolling(s.u, s.v), r: s.r, fade: 1.3 }]))];
/** Level ground inside the castle. */
export const KEEP_Y = TOWN.y + 4.6;
/** The pond is dug a little into the ground. */
export const POND = { ...SPECIAL.pond, r: 3.1, y: rolling(SPECIAL.pond.u, SPECIAL.pond.v) };
const shoreOf = (a: number): number => POND.r * (1 + 0.1 * sin(2 * a + 1) + 0.07 * sin(3 * a + 0.4));
export const inPond = (u: number, v: number): number => shoreOf(Math.atan2(v - POND.v, u - POND.u)) - hypot(u - POND.u, v - POND.v);
/** Ground level in the village, with a level place under every house. */
export function meadow(u: number, v: number): number {
  let y = rolling(u, v);
  for (const p of PADS) { const a = abs(u - p.u), b = abs(v - p.v), far = p.r + p.fade; if (a < far && b < far) y = mix(y, p.y, step(far, p.r, hypot(a, b))); }
  return y - 0.5 * step(-0.15, 0.9, inPond(u, v));
}

export interface Built { lot: number; tier: Tier; style: number; tone: number }
/**
 * One step for each round after the land first grows: a new house or something beside it, or a larger
 * house where a small one stood. The green in the middle fills first and grows tallest.
 */
const STEPS: readonly Built[] = (() => {
  const roll = dice(2026);
  let nook = 0;
  const all = LOTS.flatMap((l, lot) => { const own = roll() * 9; return Array.from({ length: l.cap }, (_, t) => ({ lot, tier: (t + 1) as Tier, style: l.nook ? nook++ % NOOKS.length : floor(roll() * 97), tone: floor(roll() * 97), stage: l.stage, key: l.ring * 24 + t * 13 + own + roll() * 5 })); }).sort((a, b) => a.key - b.key);
  const out: Built[] = [], left = [...all];
  for (let round = STAGES[0].at + 1; left.length; round++) {
    const stage = stageAt(round - 1), n = left.findIndex((s) => s.stage <= stage);
    if (n < 0) { round = STAGES.find((s) => s.at >= round)!.at; continue; }
    const { lot, tier, style, tone } = left.splice(n, 1)[0]!;
    out.push({ lot, tier, style, tone });
  }
  return out;
})();
/**
 * Lots with something of their own instead of an ordinary house, in the order they are first built on:
 * the other animals move in, and shops open between them. This only says what a building looks like; when
 * each one comes is decided above.
 */
export const SHOPS = { bakery: 'ร้านเบเกอรี่', cafe: 'คาเฟ่', florist: 'ร้านดอกไม้', bookshop: 'ร้านหนังสือ', parlour: 'ร้านไอศกรีม', stationer: 'ร้านเครื่องเขียน', greenhouse: 'เรือนกระจก' } as const;
export type Shop = keyof typeof SHOPS;
const PLAN: readonly (Shop | number | undefined)[] = [0, undefined, 'bakery', undefined, 1, 'cafe', undefined, 2, 'florist', undefined, 'bookshop', 3, 'parlour', 'stationer', 4, undefined, 'greenhouse'];
/** By lot: a shop, or the number of a neighbour. */
export const OWN: ReadonlyMap<number, Shop | number> = (() => {
  const seen = new Set<number>(), out = new Map<number, Shop | number>();
  for (const { lot } of STEPS) { if (LOTS[lot]!.nook || seen.has(lot)) continue; const what = PLAN[seen.size]; seen.add(lot); if (what !== undefined) out.set(lot, what); }
  return out;
})();
export const FULL_TOWN = STAGES[0].at + STEPS.length;
/** Every building that stands after this many rounds, at most one for each lot. */
export function townAt(rounds: number): Built[] {
  const now = new Map<number, Built>();
  for (const s of STEPS.slice(0, max(0, rounds - STAGES[0].at))) now.set(s.lot, s);
  return [...now.values()];
}
/** How many homes of neighbours stand. */
export const settled = (town: readonly Built[]): number => town.filter((b) => typeof OWN.get(b.lot) === 'number').length;
/** Rounds it takes until neighbour `n` has a home. */
export function homeAt(n: number): number { for (let r: number = STAGES[0].at; r <= FULL_TOWN; r++) if (settled(townAt(r)) > n) return r; return FULL_TOWN; }
/** What the round built, in words. `neighbours` are the names of whoever may live here. */
export const nameOf = (b: Built, neighbours: readonly string[] = []): string => {
  const own = OWN.get(b.lot);
  if (typeof own === 'number') return b.tier > 1 ? `บ้านของ${neighbours[own] ?? 'เพื่อนบ้าน'}ที่ขยายใหญ่ขึ้น` : `บ้านของ${neighbours[own] ?? 'เพื่อนบ้าน'}`;
  if (own) return b.tier > 1 ? `${SHOPS[own]}ที่ขยายใหญ่ขึ้น` : SHOPS[own];
  return LOTS[b.lot]!.nook ? NOOKS[b.style % NOOKS.length]! : ['บ้านหลังเล็ก', 'บ้านสองชั้น', 'บ้านหลังใหญ่', 'บ้านหอคอย'][b.tier - 1]!;
};

/** The castle rises part by part, each at its own round. */
export const CASTLE = [100, 110, 120, 131, 142, 154, 166, 178, 192, 208, 228, 250] as const;
export const castleAt = (rounds: number): number => CASTLE.filter((at) => rounds >= at).length;

/** Things along both sides of the lanes, clear of everything else. */
const beside = (every: number, from: number, gap: number, room: number, apart: number, taken: readonly { u: number; v: number }[] = []): { u: number; v: number; turn: number; stage: number }[] => {
  const out: { u: number; v: number; turn: number; stage: number }[] = [];
  for (const l of LANES) for (let i = from, side = 1; i < l.points.length - 2; i += every, side = -side) {
    const a = l.points[i - 1]!, b = l.points[i + 1]!, p = l.points[i]!, n = hypot(b.u - a.u, b.v - a.v), nu = ((b.v - a.v) / n) * side, nv = (-(b.u - a.u) / n) * side, u = p.u + nu * (l.wide / 2 + gap), v = p.v + nv * (l.wide / 2 + gap);
    if (offLane(3, u, v) > gap * 0.55 && hypot(u - SQUARE.u, v - SQUARE.v) > SQUARE.r + 0.5 && LOTS.every((q) => hypot(q.u - u, q.v - v) > room) && [...out, ...taken].every((q) => hypot(q.u - u, q.v - v) > apart) && Object.values(SPECIAL).every((k) => hypot(k.u - u, k.v - v) > k.r + 0.1)) out.push({ u, v, stage: l.stage, turn: Math.atan2(-nu, -nv) });
  }
  return out;
};
/** Lanterns along the lanes, and benches. */
export const LANTERNS = beside(9, 5, 0.3, 1.6, 2.6);
export const SEATS = beside(23, 12, 0.55, 1.9, 1.4, LANTERNS);
/** The way the neighbours take from the green over the first island, round the tree. */
export const WALK: readonly (readonly [x: number, z: number])[] = [...LANES[0]!.points.map((p) => fromTown(p.u, p.v)).reverse(), [-3.4, -8.4], [-2.2, -5.2], ...PATH.slice(2, 11).map((p) => [p.x, p.z + 0.15] as const)];
/** Where one of them sits down to read along. */
export const GUEST = { x: CAT.x + 1.28, z: CAT.z + 0.28 };
