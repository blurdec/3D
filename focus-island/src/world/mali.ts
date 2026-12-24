import { blend, clamp, cut, egg, join, limb, step, tone, waves, type Cast, type Paint, type Shape, type V3 } from './sculpt';

/* Mali the cat, as formulas: her shape, and what fur grows where. art/animals.py has the same cat for the card. */
const { sin, cos, abs, hypot, max, min, exp } = Math;

// White, with ginger tabby on top.
const WHITE = tone('#fbf0df'), CREAM = tone('#ead9c2'), GINGER = tone('#e3a468'), RUST = tone('#cd8344'), BAR = tone('#a9602c'), PINK = tone('#efc3b2'), NOSE = tone('#d98c8a');
export const LINE = tone('#4b2f21');
const soft = waves(9, 1), mid = waves(4, 2), low = waves(3, 5), wide = waves(5, 7);
const white = (x: number, y: number, z: number): V3 => blend(WHITE, CREAM, clamp(0.5 + 0.5 * soft(x, y, z)));
const ginger = (x: number, y: number, z: number, bars: number): V3 => blend(blend(GINGER, RUST, clamp(0.5 + 0.5 * soft(y, z, x))), BAR, clamp(bars) * 0.8);

/* The head, in units of half its width. x is always the outer side. */
export const K = 0.172;
const SIZE = 1 / K;
type Axis = readonly [number, number, number];
const cross = (a: Axis, b: Axis): Axis => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = ([x, y, z]: Axis): Axis => { const l = hypot(x, y, z); return [x / l, y / l, z / l]; }, dot = (a: Axis, b: Axis): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const EYE = { at: [0.36, 0.015, 0.61] as Axis, r: 0.268, wide: 0.218, up: 0.19, down: 0.168 };
export const EW = unit([0.28, 0.02, 1]);
const EU0 = unit(cross([0, 1, 0], EW)), EV0 = cross(EW, EU0), TILT = 0.07;
export const EU = [0, 1, 2].map((i) => EU0[i]! * cos(TILT) + EV0[i]! * sin(TILT)) as unknown as Axis;
export const EV = [0, 1, 2].map((i) => EV0[i]! * cos(TILT) - EU0[i]! * sin(TILT)) as unknown as Axis;
/** How far outside the opening between the lids, and how far in front of the middle of the eye. */
function slot(x: number, y: number, z: number): readonly [number, number] {
  const q: Axis = [x - EYE.at[0], y - EYE.at[1], z - EYE.at[2]], u = dot(q, EU), v = dot(q, EV), R = (h: number): number => (EYE.wide ** 2 + h * h) / (2 * h), a = R(EYE.up), b = R(EYE.down);
  return [max(hypot(u, v + a - EYE.up) - a, hypot(u, v - b + EYE.down) - b), dot(q, EW)];
}
const EAR = { base: [0.52, 0.5, -0.08] as Axis, tip: [0.8, 1.3, -0.12] as Axis, wide: 0.43 }, AV0: Axis = [EAR.tip[0] - EAR.base[0], EAR.tip[1] - EAR.base[1], EAR.tip[2] - EAR.base[2]], AL = hypot(...AV0), AV = unit(AV0), face = [0.42, 0.1, 1] as Axis, AW = unit([0, 1, 2].map((i) => face[i]! - dot(face, AV) * AV[i]!) as unknown as Axis), AU = cross(AV, AW);
/** Where a point is on the ear: up it, across it, in front of it, and how far from it. */
function ear(x: number, y: number, z: number): { v: number; e: number; front: number; far: number } {
  const q: Axis = [x - EAR.base[0], y - EAR.base[1], z - EAR.base[2]], u = dot(q, AU), v = dot(q, AV) / AL, w = max(0.02, EAR.wide * ((1 - clamp(v) ** 1.5) ** 0.85 + 0.03)), e = u / w, front = dot(q, AW) + 0.22 * (1 - min(e * e, 1.5)) * clamp(1.15 - v);
  const edge = max((abs(u) - w) * 0.8, max(v - 1, -0.25 - v) * AL), flat = abs(front) - 0.035;
  return { v, e, front, far: edge > 0 && flat > 0 ? hypot(edge, flat) : max(edge, flat) };
}
const SMILE = [[0, -0.24], [0, -0.335], [0.07, -0.395], [0.15, -0.385], [0.2, -0.35]] as const;
const lip = (x: number, y: number): number => min(...SMILE.slice(1).map(([bx, by], i) => { const [ax, ay] = SMILE[i]!, dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); return hypot(x - ax - dx * t, y - ay - dy * t); }));
const nose = (x: number, y: number, z: number): number => egg(x, y, z, [0, -0.19, 1.03], [0.08, 0.052, 0.05]);
function headFar(X: number, Y: number, Z: number): number {
  const x = abs(X) * SIZE, y = Y * SIZE, z = Z * SIZE;
  let d = egg(x, y, z, [0, 0.08, -0.05], [0.92, 0.77, 0.84]);
  d = join(d, egg(x, y, z, [0.44, -0.25, 0.3], [0.42, 0.36, 0.42]), 0.24); d = join(d, egg(x, y, z, [0.3, 0.32, 0.5], [0.26, 0.14, 0.16]), 0.2);
  d = join(d, limb(x, y, z, [0, 0.3, 0.6], [0, -0.13, 0.9], 0.2, 0.105), 0.16); d = join(d, egg(x, y, z, [0.125, -0.325, 0.885], [0.175, 0.13, 0.17]), 0.06); d = join(d, egg(x, y, z, [0, -0.5, 0.74], [0.17, 0.11, 0.17]), 0.08);
  d = join(d, hypot(x - EYE.at[0], y - EYE.at[1], z - EYE.at[2]) - EYE.r - 0.045, 0.13); d = join(d, nose(x, y, z), 0.045);
  const [s, w] = slot(x, y, z); d = cut(d, max(s, 0.02 - w), 0.022);
  if (z > 0.3) d += 0.02 * exp(-((lip(x, y) / 0.022) ** 2));
  return join(d, ear(x, y, z).far, 0.12) * K;
}
/** Her smile, as points on the surface from under the nose out to one side. */
export const smile = (side: number): V3[] => SMILE.slice(0, -1).flatMap(([ax, ay], i) => { const [bx, by] = SMILE[i + 1]!; return [0, 0.33, 0.67].map((t) => [ax + (bx - ax) * t, ay + (by - ay) * t] as const); }).concat([SMILE.at(-1)!]).map(([x, y]) => { let z = 1.3 * K; while (z > 0 && headFar(x * K, y * K, z) > 0) z -= 0.0008; return [x * K * side, y * K, z + 0.0035]; });
const headCoat: Paint = (X, Y, Z) => {
  const x = abs(X) * SIZE, y = Y * SIZE, z = Z * SIZE, p = [X * SIZE, y, z] as const, a = ear(x, y, z), on = step(0.09, 0.03, a.far) * step(0.02, 0.3, a.v), inside = a.front > 0 ? on : 0, tuft = inside * step(-0.35, 0.25, -a.e) * step(0.8, 0.1, a.v), [s, w] = slot(x, y, z), rim = w > -0.05 ? s : 1, n = nose(x, y, z), l = z > 0.3 ? lip(x, y) : 9;
  // A white blaze up the middle, white muzzle and chin, and ginger over both ears, a little uneven like a real one.
  const edge = 0.1 + 0.34 * step(0.35, -0.25, y) + 0.05 * mid(...p) + (X < 0 ? 0.06 : 0);
  const g = max(step(-0.035, 0.035, x - edge) * step(-0.42, -0.3, y + 0.08 * mid(p[1], p[2], p[0]) + 0.2 * step(0.4, -0.3, z)), step(0.62, 0.7, y + 0.05 * wide(...p)) * step(0.03, 0.1, x));
  const bars = step(0.25, 0.75, 0.5 + 0.5 * sin(x * 17 + low(...p) * 1.2)) * step(0.35, 0.6, y) * step(-0.35, 0.2, z) + step(0.3, 0.8, 0.5 + 0.5 * sin(y * 15 + z * 4 + low(p[1], p[0], p[2]))) * step(0.55, 0.8, x);
  const fur = blend(blend(white(...p), ginger(...p, bars), g), PINK, inside * 0.7);
  let long = 0.17 + 0.16 * step(0.45, 0.9, x) * step(0.3, -0.2, y) + 0.1 * step(0, -0.6, z);
  long = (long * (0.5 + 0.5 * step(0.95, 0.45, z)) * (1 - on * 0.5) + tuft * 0.3) * (0.42 + 0.58 * step(0.022, 0.2, rim)) * (0.35 + 0.65 * step(0, 0.3, n)) * step(0.02, 0.035, rim) * step(0, 0.02, n) * (0.3 + 0.7 * step(0, 0.07, l));
  const dark = max(step(0.028, 0.008, rim), step(0.03, 0.012, l) * 0.5), bare = blend(blend(fur, LINE, dark), NOSE, step(0.02, 0, n)), side = X < 0 ? -1 : 1;
  const away: V3 = [p[0], y + 0.14 - 0.25 * step(0.3, -0.5, y), z - 1.15], up: V3 = [AV[0] * side + AU[0] * side * a.e * 0.55, AV[1] + AU[1] * a.e * 0.55, AV[2] + AU[2] * a.e * 0.55];
  return { tone: fur, bare, long: long * K, comb: blend(unit(away), up, on) };
};

/* The rest of her, sitting up, in the island's own units. */
function bodyFar(X: number, y: number, z: number): number {
  const x = abs(X);
  let d = egg(x, y, z, [0, 0.165, -0.075], [0.15, 0.165, 0.165]); d = join(d, egg(x, y, z, [0, 0.3, 0.015], [0.108, 0.17, 0.108]), 0.07); d = join(d, egg(x, y, z, [0.066, 0.29, 0.035], [0.055, 0.1, 0.07]), 0.04);
  d = join(d, egg(x, y, z, [0.12, 0.115, -0.005], [0.07, 0.112, 0.13]), 0.035); d = join(d, limb(x, y, z, [0.128, 0.03, 0.05], [0.122, 0.026, 0.165], 0.034, 0.031), 0.03);
  return join(d, limb(x, y, z, [0, 0.36, 0.015], [0, 0.47, 0.03], 0.088, 0.085), 0.05);
}
const bodyCoat: Paint = (x, y, z) => {
  const a = abs(x), bib = step(0.055, 0.02, a - 0.05 * step(0.1, 0.35, y) - 0.4 * max(0, z - 0.06) + 0.012 * mid(x * 6, y * 6, z * 6)) * step(-0.02, 0.05, z), foot = step(0.06, 0.035, y) * step(0, 0.06, z), bars = step(0.35, 0.8, 0.5 + 0.5 * sin(z * 62 + y * 26 + low(x * 8, y * 8, z * 8) * 1.3));
  const fur = blend(ginger(x * 5, y * 5, z * 5, bars * 0.85), white(x * 5, y * 5, z * 5), max(bib, foot, step(0.05, 0.02, y)));
  return { tone: fur, long: (0.036 + 0.026 * bib + 0.01 * mid(x * 5, y * 5, z * 5)) * (1 - 0.68 * foot) * step(0.004, 0.03, y) * (1 - 0.6 * step(0.37, 0.41, y)), comb: [x * 0.8, -1, z < 0 ? -0.25 : 0.15] };
};
const legFar = (x: number, y: number, z: number): number => {
  let d = limb(x, y, z, [0, 0, -0.012], [0, -0.13, 0], 0.044, 0.033); d = join(d, limb(x, y, z, [0, -0.13, 0], [0, -0.265, 0.008], 0.033, 0.027), 0.02); d = join(d, egg(x, y, z, [0, -0.28, 0.03], [0.036, 0.026, 0.05]), 0.018);
  // Toes.
  return join(d, min(...[-0.021, 0, 0.021].map((t) => egg(x, y, z, [t, -0.284, 0.066 - abs(t) * 0.35], [0.0125, 0.017, 0.02]))), 0.006);
};
const legCoat: Paint = (x, y, z) => ({ tone: white(x * 5, y * 5, z * 5), long: 0.011 + 0.016 * step(-0.2, 0, y), comb: [0, -1, 0.1] });
/* The tail lies on the grass beside her and comes round towards her feet. */
const TAIL = Array.from({ length: 12 }, (_, i): V3 => { const t = i / 11, a = -0.5 + t * 2.75; return [-sin(a) * (0.235 + 0.03 * t) - 0.06, 0.045 + 0.012 * sin(t * 7) - 0.012 * t, -cos(a) * 0.2 + 0.09 + 0.02 * t]; });
/** Where the tail grows. */
export const START = TAIL[0]!;
const tailFar = (x: number, y: number, z: number): number => { let d = 9; TAIL.slice(1).forEach((b, i) => { d = join(d, limb(x, y, z, TAIL[i]!, b, 0.03 - i * 0.0007, 0.0293 - i * 0.0007), 0.012); }); return d; };
const tailCoat: Paint = (x, y, z) => {
  let near = 9, i = 0; TAIL.forEach(([a, b, c], k) => { const d = hypot(x - a, y - b, z - c); if (d < near) { near = d; i = k; } });
  const a = TAIL[max(0, i - 1)]!, b = TAIL[min(11, i + 1)]!, tip = step(8.4, 9.6, i + 0.5 * mid(x * 9, y * 9, z * 9));
  return { tone: blend(ginger(x * 5, y * 5, z * 5, step(0.4, 0.8, 0.5 + 0.5 * sin(i * 2.4 + 1))), white(x * 5, y * 5, z * 5), tip), long: 0.034 + 0.008 * soft(x * 4, y * 4, z * 4), comb: [b[0] - a[0], b[1] - a[1], b[2] - a[2]] };
};
/* A knitted scarf: twice round, and one end hanging down. */
const WOOL = tone('#a5e6cd'), SHADE = tone('#62b89b');
const scarfFar = (x: number, y: number, z: number): number => {
  const a = Math.atan2(x, z - 0.03), r = hypot(x, z - 0.03), ring = (at: number, big: number, lean: number, thick: number): number => { const h = y - at - lean * cos(a) - 0.005 * sin(a * 3 + at * 90); return hypot(max(0, abs(h) - 0.013), r - big) - thick; };
  const q = [x - 0.045 - 0.12 * (0.4 - y), y - 0.33, z - 0.138 - 0.16 * (0.4 - y)] as const, end = hypot(max(0, abs(q[0]) - 0.026), max(0, abs(q[1]) - 0.062), max(0, abs(q[2]) - 0.004)) - 0.010;
  return join(join(ring(0.402, 0.112, -0.012, 0.027), ring(0.44, 0.106, -0.002, 0.025), 0.006), end, 0.008);
};
const scarfCoat: Paint = (x, y, z, nx, ny, nz) => {
  const a = Math.atan2(x, z - 0.03), hang = y < 0.375 && z > 0.13 ? 1 : 0, col = hang ? x * 190 : a * 26, row = hang ? y * 190 : (y * 190) + (hypot(x, z - 0.03) * 120), s = abs((((col % 1) + 1) % 1) - 0.5) * 2, loop = 0.5 + 0.5 * sin((row + s * 0.9) * 3.4);
  return { tone: blend(SHADE, WOOL, 0.45 + 0.55 * loop * (0.4 + 0.6 * s)), long: 0.0075, comb: [sin(x * 900) + ny, sin(y * 900) + nz, sin(z * 900) + nx] };
};

export const PARTS = {
  head: { far: headFar, coat: headCoat, low: [-0.2, -0.135, -0.18], high: [0.2, 0.245, 0.2], fine: 0.0044, coarse: 0.0078 },
  trunk: { far: bodyFar, coat: bodyCoat, low: [-0.23, -0.02, -0.27], high: [0.23, 0.5, 0.23], fine: 0.014, coarse: 0.017 },
  leg: { far: legFar, coat: legCoat, low: [-0.06, -0.32, -0.07], high: [0.06, 0.055, 0.1], fine: 0.0056, coarse: 0.01 },
  tail: { far: tailFar, coat: tailCoat, low: [-0.36, -0.01, -0.15], high: [0.12, 0.1, 0.34], fine: 0.012, coarse: 0.0135 },
  scarf: { far: scarfFar, coat: scarfCoat, low: [-0.16, 0.24, -0.13], high: [0.16, 0.49, 0.2], fine: 0.0046, coarse: 0.009 },
} satisfies Record<string, Shape>;
export type Part = keyof typeof PARTS;
export type Casts = Record<Part, readonly [under: Cast, over: Cast]>;
