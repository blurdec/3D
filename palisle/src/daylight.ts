/* The colours of the sky, sea and light through the day. Hours run from 0 to 24. No Three.js here. */

export type Part = 'day' | 'evening' | 'night';
export const partOf = (h: number): Part => (h >= 5.6 && h < 16.6 ? 'day' : h >= 16.6 && h < 19 ? 'evening' : 'night');
export const hourNow = (d = new Date()): number => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;

type RGB = readonly [number, number, number];
const COLORS = ['top', 'low', 'sun', 'shallow', 'deep', 'cloud'] as const, POWERS = ['sunPower', 'fillPower', 'glow', 'awake'] as const;
export type Light = Record<(typeof COLORS)[number], RGB> & Record<(typeof POWERS)[number], number>;
type Key = readonly [hour: number, top: string, low: string, sun: string, shallow: string, deep: string, cloud: string, sunPower: number, fillPower: number, glow: number, awake: number];

/** Sky overhead and at the horizon, sun, sea near the shore and far out, clouds; then sun, light from all around, lamps, and the share of windows lit. */
const KEYS: readonly Key[] = [
  [0, '#27336e', '#5566ab', '#c9d4ff', '#4f86b8', '#2c4a8c', '#7d8cc9', 1.0, 1.5, 1, 0.45],
  [4.4, '#27336e', '#5566ab', '#c9d4ff', '#4f86b8', '#2c4a8c', '#7d8cc9', 1.0, 1.5, 1, 0.25],
  [5.4, '#6f7cc4', '#f0b9c4', '#ffc4b0', '#83b4cf', '#5a7fb8', '#f3cfd8', 0.9, 1.3, 0.85, 0.25],
  [6.4, '#8fbdec', '#ffe3cf', '#ffdcae', '#a5e2dd', '#6cb6dc', '#fff1ea', 1.9, 0.95, 0.05, 0.1],
  [8.2, '#79c1f0', '#def2fb', '#fff1d6', '#a8ece2', '#63c0e6', '#ffffff', 2.5, 0.9, 0, 0],
  [12.5, '#6fbcf0', '#d9f1fc', '#fff6e4', '#a6ede4', '#5cbce6', '#ffffff', 2.7, 0.9, 0, 0],
  [15.8, '#7cc0ee', '#e3f1f6', '#fff0d2', '#aaebe0', '#64bee2', '#fffdf8', 2.6, 0.9, 0, 0],
  [17.2, '#93b4ea', '#ffe0bd', '#ffd09a', '#b2e0d6', '#74b2dc', '#fff0df', 2.4, 0.95, 0.08, 0.15],
  [18.2, '#8b8fd9', '#ffc1a6', '#ffac7e', '#a5bfd6', '#6f8fcb', '#ffd3c4', 1.7, 1.15, 0.75, 0.75],
  [18.85, '#5c63b4', '#d79dbb', '#f2a7a4', '#7d9fcd', '#4b64ab', '#c7a4cc', 0.85, 1.35, 1, 0.95],
  [20, '#2f3c7c', '#6474b8', '#c9d4ff', '#558cbd', '#305094', '#8492ce', 1.0, 1.5, 1, 0.95],
  [22, '#27336e', '#5566ab', '#c9d4ff', '#4f86b8', '#2c4a8c', '#7d8cc9', 1.0, 1.5, 1, 0.8],
  [24, '#27336e', '#5566ab', '#c9d4ff', '#4f86b8', '#2c4a8c', '#7d8cc9', 1.0, 1.5, 1, 0.45],
];
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as RGB;
const TABLE = KEYS.map(([h, ...v]) => ({ h, colors: v.slice(0, COLORS.length).map((c) => rgb(c as string)), powers: v.slice(COLORS.length) as number[] }));

export function lightAt(hour: number): Light {
  const h = ((hour % 24) + 24) % 24, i = Math.max(1, TABLE.findIndex((k) => h <= k.h)), a = TABLE[i - 1]!, b = TABLE[i]!;
  const t = (h - a.h) / (b.h - a.h), mix = (x: number, y: number): number => x + (y - x) * t;
  return Object.fromEntries([
    ...COLORS.map((k, n) => [k, a.colors[n]!.map((v, j) => mix(v, b.colors[n]![j]!))]),
    ...POWERS.map((k, n) => [k, mix(a.powers[n]!, b.powers[n]!)]),
  ]) as Light;
}

/** Where the light comes from: the sun from 5:24 to 18:51, the moon for the rest, both east to west. */
export function lightFrom(hour: number): RGB {
  const h = ((hour % 24) + 24) % 24, day = h >= 5.4 && h < 18.85;
  const t = day ? (h - 5.4) / 13.45 : ((h + 24 - 18.85) % 24) / 10.55, a = Math.PI * (0.06 + 0.88 * t), up = Math.sin(a);
  const x = Math.cos(a) * 0.95, y = 0.12 + up * 0.92, z = 0.52, l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}
