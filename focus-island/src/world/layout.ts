/*
 * The shape of the land and the plan of the villages. Plain numbers with no Three.js, so it can all be
 * tested on its own. The sea is at height 0 and one unit is about three metres.
 *
 * There are two islands. Each has a plan of its own (`plan`), in the same directions and with the rug and the
 * tree of the round at the same place, so whoever lives there only ever sees one of them. What stands on the
 * first island must never move: the numbers of its plan are pinned down in test/island.test.ts.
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

interface Blob { x: number; z: number; r: number; seed: number }
const outline = (l: Blob, a: number): number => l.r * (1 + 0.075 * sin(3 * a + l.seed) + 0.045 * sin(5 * a + l.seed * 2.3) + 0.02 * sin(8 * a - l.seed));
const blob = (l: Blob, x: number, z: number): number => outline(l, Math.atan2(z - l.z, x - l.x)) - hypot(x - l.x, z - l.z);
const smax = (a: number, b: number, k: number): number => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };

/* ---- one number for a piece of land ---- */
export type Isle = 0 | 1;
/** The second island is found after this many rounds, when the first village is full. From then on rounds count there. */
export const OPENS = 300;
/** Rounds that went to an island. */
export const share = (isle: Isle, rounds: number): number => (isle ? max(0, rounds - OPENS) : rounds);
/** How often the village has grown (0 to 3), then a bit for each plot that was bought, then the island. */
export const landOf = (isle: Isle, rounds: number, plots = 0): number => plan(isle).stageAt(share(isle, rounds)) | (plots << 2) | (isle << 8);
export const grown = (land: number): number => land & 3;
export const plotsOf = (land: number): number => (land >> 2) & 63;
export const isleOf = (land: number): Isle => (land >> 8) as Isle;
/** Steps from the waterline: above 0 on land, below 0 out at sea. */
export const inland = (land: number, x: number, z: number): number => plan(isleOf(land)).inland(land & 255, x, z);
/** Ground level. */
export const height = (land: number, x: number, z: number): number => plan(isleOf(land)).height(land & 255, x, z);

/** Where the companion spends its days, and which way it looks. The ground there is level. */
export const CAT = { x: 1.62, z: 0.02, turn: -0.12 };
const SEAT_Y = 1.34;
/** Where a neighbour sits down to read along. */
export const GUEST = { x: CAT.x + 1.28, z: CAT.z + 0.28 };

type Spot = { u: number; v: number };
type Point = readonly [x: number, z: number];
export type Special = 'clock' | 'library' | 'pond' | 'windmill' | 'watermill' | 'castle' | 'giant' | 'wheel' | 'balloon' | 'stars';
type Kept = Spot & { r: number; turn: number };
/** Land that can be bought. It lies next to the island, and nothing that is earned ever comes to stand on it. */
export interface Plot extends Blob { id: 'beach' | 'meadow' | 'isle'; name: string; /** Out in the water, reached over stones. */ apart?: true; /** The one large thing on it. */ mark: { name: string; x: number; z: number; r: number; turn: number } }
export interface Lane { points: readonly Spot[]; wide: number; stage: number }
interface Spec {
  main: Blob; /** A rock beside it. */ islet: Blob; plots: readonly Plot[];
  town: { x: number; z: number; turn: number; y: number };
  /** The land grows three times. Each time the village has this much room: half its width, then back to front. */
  stages: readonly { at: number; u: number; v0: number; v1: number }[];
  house: { x: number; z: number; r: number; turn: number };
  /** Stepping stones from the front door, past the tree, to the bridge: the four points of a curve. */
  path: readonly [Point, Point, Point, Point];
  bridge: { from: { x: number; z: number }; to: { x: number; z: number } };
  pier: { x: number; z: number; turn: number; long: number };
  /** The way of the neighbours from the first lane to the stones, and then along which of those. */
  trail: readonly Point[]; along: readonly [from: number, to: number];
  /** Ground kept for the large things. `turn` is which way each one looks. */
  special: Partial<Record<Special, Kept>>;
  /** The largest of them, on a hill this high, and one on a mound. */
  hill: { of: Special; high: number; wide: number; flat: number }; mound: Special;
  /** Where the lanes meet. */
  square: Kept;
  lanes: readonly Lane[]; middle: Spot; seeds: readonly [lots: number, steps: number];
  /** Water inside the village, open to the sea on the left. */
  lagoon?: Spot & { wide: number; deep: number; mouth: number };
  /** How far the shore of the village swings in and out. */
  ragged?: number;
  /** The rounds of the parts of the largest thing. */
  parts: readonly number[];
}
const lane = (stage: number, wide: number, ...through: readonly (readonly [u: number, v: number])[]): Lane => {
  const at = (i: number): readonly [number, number] => through[min(max(i, 0), through.length - 1)]!, points: Spot[] = [];
  for (let i = 0; i < through.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.ceil(hypot(c[0] - b[0], c[1] - b[1]) / 0.4);
    for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, on = (j: 0 | 1): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); points.push({ u: on(0), v: on(1) }); }
  }
  return { points, wide, stage };
};

const FIRST: Spec = {
  main: { x: 0, z: 0, r: 12.6, seed: 1.3 }, islet: { x: 19.2, z: -8.6, r: 3.7, seed: 4.1 },
  plots: [
    { id: 'beach', name: 'หาดเปลือกหอย', x: 14.6, z: 9.4, r: 6, seed: 2.2, mark: { name: 'หอยยักษ์', x: 16.4, z: 10.2, r: 1.15, turn: 0.25 } },
    { id: 'meadow', name: 'เนินดอกไม้', x: -18.6, z: 2.6, r: 6.6, seed: 5.3, mark: { name: 'นาฬิกาแดด', x: -19, z: 1.8, r: 1, turn: -0.2 } },
    { id: 'isle', name: 'เกาะจิ๋ว', x: 3.6, z: 19.6, r: 4, seed: 0.4, apart: true, mark: { name: 'ตะเกียงพระจันทร์', x: 5, z: 20, r: 0.7, turn: 0.35 } },
  ],
  town: { x: -13, z: -39, turn: 0.17, y: 1.4 },
  stages: [{ at: 40, u: 17.85, v0: 3.25, v1: 23.45 }, { at: 100, u: 28.95, v0: -5.65, v1: 23.45 }, { at: 180, u: 28.95, v0: -23.45, v1: 23.45 }],
  house: { x: -5.2, z: -3.4, r: 2.5, turn: 0.55 },
  path: [[-3.7, -1], [-1.2, 3.4], [3.4, 2.2], [9.7, -4.7]],
  bridge: { from: { x: 10.2, z: -4.9 }, to: { x: 16.9, z: -7.75 } },
  pier: { x: -6.9, z: 8.7, turn: 2.24, long: 8.4 },
  trail: [[-3.4, -8.4], [-2.2, -5.2]], along: [2, 11],
  special: {
    clock: { u: -4.3, v: 18.6, r: 2.1, turn: 0.5 },
    library: { u: 10.6, v: 12.9, r: 2.9, turn: -0.35 },
    pond: { u: -21.4, v: 17.8, r: 4.3, turn: 0 },
    windmill: { u: 22.6, v: 16.6, r: 2.6, turn: -0.4 },
    watermill: { u: -17.2, v: 19.5, r: 1.9, turn: -0.38 },
    castle: { u: 0, v: -3, r: 7.2, turn: 0 },
  },
  hill: { of: 'castle', high: 4.6, wide: 15.5, flat: 6.2 }, mound: 'windmill',
  square: { u: 0.2, v: 15.1, r: 1.9, turn: 0.3 },
  lanes: [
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
  ],
  middle: { u: 0, v: 13 }, seeds: [611, 2026],
  parts: [100, 110, 120, 131, 142, 154, 166, 178, 192, 208, 228, 250],
};
/* The second island: a village on stilts around a lagoon, under a tree as tall as a castle. */
const SECOND: Spec = {
  main: { x: 0, z: 0, r: 12.4, seed: 4.6 }, islet: { x: -19.9, z: 6, r: 4.3, seed: 2.7 }, plots: [],
  town: { x: -11, z: -39.5, turn: -0.12, y: 1.4 },
  stages: [{ at: 20, u: 17.85, v0: -3.6, v1: 23.45 }, { at: 70, u: 28.95, v0: -7.65, v1: 23.45 }, { at: 140, u: 28.95, v0: -23.45, v1: 23.45 }],
  house: { x: 5.4, z: -3.6, r: 2.5, turn: -0.55 },
  path: [[4.1, -1.1], [3.4, 4.6], [-2, 3.8], [-10.4, 1.1]],
  bridge: { from: { x: -10.9, z: 1.4 }, to: { x: -16.95, z: 4.5 } },
  pier: { x: 6.9, z: 8.7, turn: 0.9, long: 8.4 },
  trail: [[-4.4, -8], [-4.6, -3.6]], along: [12, 4],
  special: {
    giant: { u: 3.6, v: 4.4, r: 7.2, turn: 0 },
    wheel: { u: 21.8, v: 14.6, r: 3.5, turn: -0.35 },
    balloon: { u: -20.6, v: 18.4, r: 2.7, turn: 0.4 },
    stars: { u: 20.6, v: -13.2, r: 2.7, turn: -0.5 },
  },
  hill: { of: 'giant', high: 2.2, wide: 13.4, flat: 6.2 }, mound: 'stars',
  square: { u: -2.6, v: 17, r: 2.1, turn: 0.2 },
  lanes: [
    lane(1, 1.25, [8.6, 28.4], [6.8, 24.4], [1.6, 21.4], [-2.6, 17]), // from the shore to the square
    lane(1, 1.1, [-2.6, 17], [2.4, 15.4], [4.4, 12.2]), // to the door in the tree
    lane(1, 1.05, [-2.6, 17], [-6.4, 14], [-7.2, 9], [-6.8, 3.4], [-4.8, -1.4]), // along the lagoon
    lane(1, 1.05, [1.6, 21.4], [8.4, 19.6], [13.2, 16.2], [14.8, 10.4], [14.2, 4.6]),
    lane(2, 1.05, [-6.4, 14], [-10.4, 15.8], [-16, 15.4], [-22.2, 14.2], [-26, 16.6]),
    lane(2, 1.05, [14.8, 10.4], [18.8, 8.6], [23.6, 6.2], [25.4, 0.4], [21.4, -4.2]),
    lane(2, 1.0, [14.2, 4.6], [15.8, -0.6], [21.4, -4.2]),
    lane(2, 1.0, [-4.8, -1.4], [-9.4, -3.8], [-16.4, -4.4], [-23.4, -3.4]),
    lane(3, 1.05, [21.4, -4.2], [15.4, -7.4], [9.4, -7.8], [2.8, -8.6], [-4.4, -8.4], [-9.4, -3.8]),
    lane(3, 1.0, [9.4, -7.8], [12, -13], [15.6, -18.2], [22.6, -19.4], [26.2, -14.6], [24.8, -8.2], [21.4, -4.2]),
    lane(3, 1.0, [2.8, -8.6], [1.2, -14.2], [-4.2, -18.8], [-12.4, -20], [-19.8, -17.6], [-24.8, -11.4], [-23.4, -3.4]),
    lane(3, 0.95, [-4.4, -8.4], [-10.6, -10.8], [-17.6, -11.8], [-24.8, -11.4]),
  ],
  middle: { u: 1, v: 12 }, seeds: [907, 3107],
  lagoon: { u: -16.6, v: 5.4, wide: 7.4, deep: 6.3, mouth: 2.5 }, ragged: 15,
  parts: [20, 28, 37, 48, 60, 80, 105, 130],
};

export type Tier = 1 | 2 | 3 | 4;
/** The small things between the houses. */
export const NOOKS = ['บ่อน้ำ', 'สวนดอกไม้', 'จุดปิกนิก', 'ราวตากผ้า', 'แปลงผัก', 'ศาลาพักผ่อน', 'สวนแอปเปิล', 'คอกแกะ', 'แผงขายของ', 'รังผึ้ง', 'สระเป็ด', 'ม้านั่งใต้ต้นไม้'] as const;
export interface Lot extends Spot { /** The front of a house looks at the lane. */ turn: number; y: number; stage: number; /** The largest house it may ever have. */ cap: Tier; ring: number; nook: boolean }
export interface Built { lot: number; tier: Tier; style: number; tone: number }
export interface Beside extends Spot { turn: number; stage: number }

/** Everything that follows from where things are. */
function build(isle: Isle, spec: Spec) {
  const { main: MAIN, islet: ISLET, plots: PLOTS, town: TOWN, stages: STAGES, house: HOUSE, bridge: BRIDGE, pier: PIER, square: SQUARE, lanes: LANES, lagoon } = spec, SPECIAL = spec.special;
  const GRAND: Kept = SPECIAL[spec.hill.of]!, MOUND = SPECIAL[spec.mound]!, large = Object.entries(SPECIAL) as [Special, Kept][];

  /* ---- the village: winding lanes behind the island one arrives at ---- */
  const fromTown = (u: number, v: number): [x: number, z: number] => [TOWN.x + u * cos(TOWN.turn) + v * sin(TOWN.turn), TOWN.z - u * sin(TOWN.turn) + v * cos(TOWN.turn)];
  const toTown = (x: number, z: number): [u: number, v: number] => { const a = x - TOWN.x, b = z - TOWN.z; return [a * cos(TOWN.turn) - b * sin(TOWN.turn), a * sin(TOWN.turn) + b * cos(TOWN.turn)]; };
  const stageAt = (rounds: number): number => STAGES.filter((s) => rounds >= s.at).length;
  const outside = (stage: number, u: number, v: number): number => {
    const s = STAGES[stage - 1];
    if (!s) return Infinity;
    const a = abs(u) - s.u, b = abs(v - (s.v0 + s.v1) / 2) - (s.v1 - s.v0) / 2;
    return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0);
  };
  /** Steps outside the village. Below 0 is inside. */
  const outsideTown = (land: number, x: number, z: number): number => outside(land & 3, ...toTown(x, z));
  /** Steps from the shore of the lagoon and the channel to the sea. Below 0 is water. */
  const dry = (u: number, v: number): number => {
    if (!lagoon) return Infinity;
    const a = (u - lagoon.u) / lagoon.wide, b = (v - lagoon.v) / lagoon.deep, way = Math.atan2(b, a), pool = (hypot(a, b) - 1 - 0.07 * sin(3 * way + 0.8) - 0.05 * sin(2 * way)) * lagoon.deep, out = lagoon.mouth + max(0, lagoon.u - u - 6) * 0.16;
    return u < lagoon.u ? min(pool, abs(v - lagoon.v - 0.7 * sin(u * 0.3)) - out) : pool;
  };

  /** Steps from the waterline of what was always there or came with the rounds. */
  const own = (stage: number, x: number, z: number): number => {
    const wild = (noise(x * 0.16 + 3, z * 0.16) - 0.5) * 3.4 + (noise(x * 0.5, z * 0.5 + 7) - 0.5) * 0.9;
    let d = blob(MAIN, x, z) + wild * 0.35;
    if (stage) d = smax(d, 6.4 - outsideTown(stage, x, z) + wild + (spec.ragged ? (noise(x * 0.075 + 5, z * 0.075 + 2) - 0.36) * spec.ragged * step(-6, 3, outsideTown(stage, x, z)) : 0), 7);
    if (lagoon && stage) { const [u, v] = toTown(x, z); if (u < 4) d = min(d, dry(u, v) + wild * 0.2); }
    return max(d, blob(ISLET, x, z) + wild * 0.25);
  };
  const shoal = (p: Plot, x: number, z: number): number => blob(p, x, z) + (noise(x * 0.3 + p.seed * 9, z * 0.3) - 0.5) * 1.1;
  /** The plots that were bought, joined to the shore. */
  const bought = (land: number, d: number, x: number, z: number): number => { PLOTS.forEach((p, i) => { if (land & (4 << i) && hypot(x - p.x, z - p.z) < 30) d = p.apart ? max(d, shoal(p, x, z)) : smax(d, shoal(p, x, z), 5); }); return d; };
  const inland = (land: number, x: number, z: number): number => bought(land, own(land & 3, x, z), x, z);
  /** How much the shore here belongs to a green plot. Those slope softly and are grassy almost down to the water. */
  const gentle = (land: number, x: number, z: number): number => PLOTS.reduce((s, p, i) => (p.id !== 'beach' && land & (4 << i) && hypot(x - p.x, z - p.z) < p.r * 1.6 ? max(s, step(-0.5, 1.5, shoal(p, x, z)) * step(5, 3.2, own(land & 3, x, z))) : s), 0);
  /** The same for what grows there: a beach stays sand however wide it is. */
  function turf(land: number, x: number, z: number, d = inland(land, x, z)): number {
    PLOTS.forEach((p, i) => { if (p.id === 'beach' && land & (4 << i) && d > 1.6) { const sandy = step(-1.4, 0.6, shoal(p, x, z)) * step(5, 3.2, own(land & 3, x, z)); d = mix(d, 1.6 + (d - 1.6) * 0.09, sandy); } });
    return land >> 2 && d > 0.9 ? d + gentle(land, x, z) * 1.3 * step(0.9, 2, d) : d;
  }

  /** Stones through the water to the plots that lie apart, a little to the left and right like steps. */
  const STONES = PLOTS.filter((p) => p.apart).flatMap((p) => {
    const long = hypot(p.x - MAIN.x, p.z - MAIN.z), ux = (p.x - MAIN.x) / long, uz = (p.z - MAIN.z) / long, out: { x: number; z: number; turn: number; size: number }[] = [];
    for (let d = MAIN.r - 3; d < long; d += 0.92) { const side = out.length % 2 ? 0.16 : -0.16, x = MAIN.x + ux * d - uz * side, z = MAIN.z + uz * d + ux * side; if (own(0, x, z) < 0.45 && shoal(p, x, z) < 0.45) out.push({ x, z, turn: d * 2.3, size: 0.92 + 0.12 * sin(d * 5) }); }
    return out;
  });

  /** Stepping stones from the front door, past the tree, to the bridge. */
  const PATH: readonly { x: number; z: number; r: number }[] = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16, u = 1 - t, bend = (a: number, b: number, c: number, d: number): number => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d, [a, b, c, d] = spec.path;
    return { x: bend(a[0], b[0], c[0], d[0]), z: bend(a[1], b[1], c[1], d[1]), r: 0.42 };
  });

  /** Ground level. */
  function height(land: number, x: number, z: number): number {
    const stage = land & 3, sea = inland(land, x, z);
    if (sea < 0) return -5 * (1 - exp(sea * 0.1)) + (fbm(x * 0.4, z * 0.4) - 0.5) * 0.35 * step(0, -2, sea);
    const d = turf(land, x, z, sea);
    // Some shores are beaches, others are rock.
    const soft = land >> 2 ? gentle(land, x, z) : 0, isle = step(5, 3, hypot(x - ISLET.x, z - ISLET.z) - 1), rock = (1 - soft) * max(isle, step(0.52, 0.68, noise(x * 0.11 + 31, z * 0.11 + 4)) * step(3, 6, hypot(x + 2, z - 16)));
    const sand = mix(mix(2.5, 0.35, rock), 1.7, soft), rise = step(sand, sand + mix(mix(1.9, 1.05, rock), 3.4, soft), d);
    const hills = (fbm(x * 0.13 + 2, z * 0.13) - 0.35) * 1.9 * step(3, 8, d), crags = rock * (fbm(x * 0.9, z * 0.9) - 0.5) * 0.9 * step(0.1, 1, d) * step(4.5, 2.2, d);
    let wild = d * mix(0.24, 0.32, rock) * (1 - rise) + rise * (TOWN.y - 0.05 + isle * 0.35) + hills + crags;
    PLOTS.forEach((p, i) => { if (p.id === 'meadow' && land & (4 << i)) wild += 1.25 * step(0.6, 5.6, shoal(p, x, z)); else if (p.apart && land & (4 << i)) wild *= 1 - 0.36 * step(-0.5, 1, shoal(p, x, z)); });
    const home = mix(mix(wild, TOWN.y, step(4, 2.1, hypot(x - HOUSE.x, z - HOUSE.z))), SEAT_Y, step(2.1, 1.15, hypot(x - CAT.x, z - CAT.z)));
    if (!stage) return home;
    const [u, v] = toTown(x, z), inner = step(1.8, -1, outside(stage, u, v)) * step(1.5, 5, d);
    return inner ? mix(home, meadow(u, v), inner) : home;
  }

  /* ---- the hill, the lanes and everything beside them, in the village's own directions ---- */
  /** Ground before anything was levelled: the hill of the largest thing, and soft bumps everywhere else. */
  const rolling = (u: number, v: number): number => {
    const { high, wide, flat } = spec.hill, hill = high * step(wide, flat, hypot(u - GRAND.u, (v - GRAND.v) * 1.06)), mound = 1.3 * step(6.5, 2, hypot(u - MOUND.u, v - MOUND.v));
    return TOWN.y + hill + mound + (fbm(u * 0.12 + 20, v * 0.12) - 0.42) * 1.5 * step(6, 11, hypot(u - GRAND.u, v - GRAND.v));
  };
  /** Steps from the edge of the nearest lane there is by then. Below 0 is on it. */
  function offLane(land: number, u: number, v: number): number {
    const stage = land & 3;
    let d = Infinity;
    for (const l of LANES) if (l.stage <= stage) for (const p of l.points) { const a = p.u - u, b = p.v - v; if (abs(a) < 6 && abs(b) < 6) d = min(d, hypot(a, b) - l.wide / 2); }
    return d;
  }

  const LOTS: readonly Lot[] = (() => {
    const roll = dice(spec.seeds[0]), out: Lot[] = [], centre = spec.middle;
    const first = (u: number, v: number, edge: number): number => [1, 2, 3].find((s) => outside(s, u, v) <= -edge) ?? 9;
    const free = (u: number, v: number, r: number, gap: number): boolean => offLane(3, u, v) >= gap && out.every((l) => hypot(l.u - u, l.v - v) >= r + (l.nook ? 1.35 : 1.8)) && large.every(([, s]) => hypot(s.u - u, s.v - v) >= s.r + r) && dry(u, v) > r + 1.6;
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

  const PADS = [...LOTS.map((l) => ({ u: l.u, v: l.v, y: l.y, r: l.nook ? 1.1 : 1.5, fade: 1.2 })), ...large.flatMap(([k, s]) => (k === spec.hill.of ? [] : [{ u: s.u, v: s.v, y: rolling(s.u, s.v), r: s.r, fade: 1.3 }]))];
  /** Level ground on the hill. */
  const KEEP_Y = TOWN.y + spec.hill.high;
  /** The pond is dug a little into the ground. */
  const POND = SPECIAL.pond && { ...SPECIAL.pond, r: 3.1, y: rolling(SPECIAL.pond.u, SPECIAL.pond.v) };
  const inPond = (u: number, v: number): number => { if (!POND) return -Infinity; const a = Math.atan2(v - POND.v, u - POND.u); return POND.r * (1 + 0.1 * sin(2 * a + 1) + 0.07 * sin(3 * a + 0.4)) - hypot(u - POND.u, v - POND.v); };
  /** Ground level in the village, with a level place under every house. */
  function meadow(u: number, v: number): number {
    let y = rolling(u, v);
    for (const p of PADS) { const a = abs(u - p.u), b = abs(v - p.v), far = p.r + p.fade; if (a < far && b < far) y = mix(y, p.y, step(far, p.r, hypot(a, b))); }
    return y - 0.5 * step(-0.15, 0.9, inPond(u, v));
  }

  /**
   * One step for each round after the land first grows: a new house or something beside it, or a larger
   * house where a small one stood. The green in the middle fills first and grows tallest.
   */
  const STEPS: readonly Built[] = (() => {
    const roll = dice(spec.seeds[1]);
    let nook = 0;
    const all = LOTS.flatMap((l, lot) => { const own = roll() * 9; return Array.from({ length: l.cap }, (_, t) => ({ lot, tier: (t + 1) as Tier, style: l.nook ? nook++ % NOOKS.length : floor(roll() * 97), tone: floor(roll() * 97), stage: l.stage, key: l.ring * 24 + t * 13 + own + roll() * 5 })); }).sort((a, b) => a.key - b.key);
    const out: Built[] = [], left = [...all];
    for (let round = STAGES[0]!.at + 1; left.length; round++) {
      const stage = stageAt(round - 1), n = left.findIndex((s) => s.stage <= stage);
      if (n < 0) { round = STAGES.find((s) => s.at >= round)!.at; continue; }
      const { lot, tier, style, tone } = left.splice(n, 1)[0]!;
      out.push({ lot, tier, style, tone });
    }
    return out;
  })();
  /** The round from which nothing new is built. */
  const FULL = STAGES[0]!.at + STEPS.length;
  /** Every building that stands after this many rounds here, at most one for each lot. */
  function townAt(rounds: number): Built[] {
    const now = new Map<number, Built>();
    for (const s of STEPS.slice(0, max(0, rounds - STAGES[0]!.at))) now.set(s.lot, s);
    return [...now.values()];
  }

  /** Things along both sides of the lanes, clear of everything else. */
  const beside = (every: number, from: number, gap: number, room: number, apart: number, taken: readonly Spot[] = []): Beside[] => {
    const out: Beside[] = [];
    for (const l of LANES) for (let i = from, side = 1; i < l.points.length - 2; i += every, side = -side) {
      const a = l.points[i - 1]!, b = l.points[i + 1]!, p = l.points[i]!, n = hypot(b.u - a.u, b.v - a.v), nu = ((b.v - a.v) / n) * side, nv = (-(b.u - a.u) / n) * side, u = p.u + nu * (l.wide / 2 + gap), v = p.v + nv * (l.wide / 2 + gap);
      if (offLane(3, u, v) > gap * 0.55 && hypot(u - SQUARE.u, v - SQUARE.v) > SQUARE.r + 0.5 && LOTS.every((q) => hypot(q.u - u, q.v - v) > room) && [...out, ...taken].every((q) => hypot(q.u - u, q.v - v) > apart) && large.every(([, k]) => hypot(k.u - u, k.v - v) > k.r + 0.1)) out.push({ u, v, stage: l.stage, turn: Math.atan2(-nu, -nv) });
    }
    return out;
  };
  /** Lanterns along the lanes, and benches. */
  const LANTERNS = beside(9, 5, 0.3, 1.6, 2.6), SEATS = beside(23, 12, 0.55, 1.9, 1.4, LANTERNS);
  const [a0, a1] = spec.along, stones = (a0 < a1 ? PATH.slice(a0, a1) : PATH.slice(a1, a0 + 1).reverse()).map((p): Point => [p.x, p.z + 0.15]), lanesEnd = LANES[0]!.points.map((p): Point => fromTown(p.u, p.v)).reverse();
  /** The way the neighbours take from the green over the first island, round the tree. */
  const WALK: readonly Point[] = [...lanesEnd, ...spec.trail, ...stones];
  /** The part of it that is neither a lane nor paved. */
  const TRAIL: readonly Point[] = [lanesEnd.at(-1)!, ...spec.trail, stones[0]!];
  /** The largest thing rises part by part, each at its own round. */
  const PARTS = spec.parts, partsAt = (rounds: number): number => PARTS.filter((at) => rounds >= at).length;
  return { isle, MAIN, ISLET, PLOTS, TOWN, STAGES, HOUSE, PATH, BRIDGE, PIER, SPECIAL, GRAND, SQUARE, STONES, LANES, LOTS, KEEP_Y, LANTERNS, SEATS, WALK, TRAIL, PARTS, FULL, fromTown, toTown, stageAt, outsideTown, inland, shoal, turf, height, dry, offLane, inPond, meadow, townAt, partsAt };
}
export type Plan = ReturnType<typeof build>;
const made: (Plan | undefined)[] = [];
/** The plan of an island. The second is only worked out once someone needs it. */
export function plan(isle: Isle): Plan { return (made[isle] ??= build(isle, isle ? SECOND : FIRST)); }

/* ---- the first island by itself ---- */
export const { PLOTS, turf, BRIDGE, HOUSE, ISLET, KEEP_Y, LANES, LANTERNS, LOTS, MAIN, PATH, PIER, SEATS, SQUARE, STAGES, TOWN, WALK, fromTown, inPond, meadow, offLane, outsideTown, stageAt, toTown, townAt } = plan(0);
export const SPECIAL = FIRST.special as Record<'clock' | 'library' | 'pond' | 'windmill' | 'watermill' | 'castle', Kept>;
export const FULL_TOWN = plan(0).FULL;
/** The castle rises part by part, each at its own round. */
export const CASTLE = FIRST.parts, castleAt = plan(0).partsAt;
/**
 * Lots with something of their own instead of an ordinary house, in the order they are first built on:
 * the other animals move in, and shops open between them. This only says what a building looks like; when
 * each one comes is decided above.
 */
export const SHOPS = { bakery: 'ร้านเบเกอรี่', cafe: 'คาเฟ่', florist: 'ร้านดอกไม้', bookshop: 'ร้านหนังสือ', parlour: 'ร้านไอศกรีม', stationer: 'ร้านเครื่องเขียน', greenhouse: 'เรือนกระจก' } as const;
export type Shop = keyof typeof SHOPS;
const ORDER: readonly (Shop | number | undefined)[] = [0, undefined, 'bakery', undefined, 1, 'cafe', undefined, 2, 'florist', undefined, 'bookshop', 3, 'parlour', 'stationer', 4, undefined, 'greenhouse'];
/** By lot: a shop, or the number of a neighbour. */
export const OWN: ReadonlyMap<number, Shop | number> = (() => {
  const out = new Map<number, Shop | number>();
  // They come in the order they were first built on.
  townAt(FULL_TOWN).filter((b) => !LOTS[b.lot]!.nook).forEach(({ lot }, i) => { const what = ORDER[i]; if (what !== undefined) out.set(lot, what); });
  return out;
})();
/** Whose lot this is on that island. All of them live on the first one. */
export const ownerOf = (isle: Isle, lot: number): Shop | number | undefined => (isle ? undefined : OWN.get(lot));
/** How many homes of neighbours stand. */
export const settled = (town: readonly Built[]): number => town.filter((b) => typeof OWN.get(b.lot) === 'number').length;
/** Rounds it takes until neighbour `n` has a home. */
export function homeAt(n: number): number { for (let r: number = STAGES[0]!.at; r <= FULL_TOWN; r++) if (settled(townAt(r)) > n) return r; return FULL_TOWN; }
const NAMES = [['บ้านหลังเล็ก', 'บ้านสองชั้น', 'บ้านหลังใหญ่', 'บ้านหอคอย'], ['กระท่อมใต้ถุนสูง', 'บ้านระเบียงไม้', 'เรือนไทยสองหลัง', 'หอเรือนยอดแหลม']] as const;
/** What the round built, in words. `neighbours` are the names of whoever may live here. */
export const nameOf = (b: Built, neighbours: readonly string[] = [], isle: Isle = 0): string => {
  const own = isle ? undefined : OWN.get(b.lot);
  if (typeof own === 'number') return b.tier > 1 ? `บ้านของ${neighbours[own] ?? 'เพื่อนบ้าน'}ที่ขยายใหญ่ขึ้น` : `บ้านของ${neighbours[own] ?? 'เพื่อนบ้าน'}`;
  if (own) return b.tier > 1 ? `${SHOPS[own]}ที่ขยายใหญ่ขึ้น` : SHOPS[own];
  return plan(isle).LOTS[b.lot]!.nook ? NOOKS[b.style % NOOKS.length]! : NAMES[isle][b.tier - 1]!;
};
