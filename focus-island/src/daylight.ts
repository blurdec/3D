/* The colours of the sky, sea and light through the day. Hours run from 0 to 24. No Three.js here. */

export type Part = 'day' | 'evening' | 'night';
export const partOf = (h: number): Part => (h >= 5.6 && h < 16.6 ? 'day' : h >= 16.6 && h < 19 ? 'evening' : 'night');
export const hourNow = (d = new Date()): number => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;

type RGB = readonly [number, number, number];
const COLORS = ['top', 'low', 'sun', 'above', 'below', 'shallow', 'mid', 'deep', 'foam', 'cloud'] as const, POWERS = ['sunPower', 'fillPower', 'glow'] as const;
export type Light = Record<(typeof COLORS)[number], RGB> & Record<(typeof POWERS)[number], number>;

const NIGHT = ['#1d2857', '#5b6fa8', '#bccdff', '#8296d8', '#525a8c', '#79aebf', '#4c7fa6', '#34598c', '#c6d8ee', '#3a4270', 1.05, 1.6, 1] as const;
const DAY = ['#8ccaf0', '#f2f5ea', '#fff1dc', '#e3f3ff', '#f4e6d0', '#cdf3e8', '#a9e6e2', '#8bd3e0', '#ffffff', '#6d6a72', 2.1, 1.75, 0] as const;
/** Sky overhead, sky at the horizon, sun, light from above and below, sea from shore to deep, foam, cloud; then sun, fill and lamp strength. */
const KEYS: readonly (readonly [number, ...(typeof NIGHT | typeof DAY | readonly [string, string, string, string, string, string, string, string, string, string, number, number, number])])[] = [
  [0, ...NIGHT],
  [4.6, ...NIGHT],
  [5.5, '#7f95d6', '#f9c9c4', '#ffd6c4', '#c9c8f2', '#cdb0c4', '#d3e6e8', '#a9c9de', '#8bacd6', '#fbeef0', '#665f82', 0.35, 1.75, 0.8],
  [6.4, '#a5c8f0', '#ffdccb', '#ffd9b8', '#e2e2fa', '#eccdbd', '#dcece2', '#b2dcdf', '#93c4dc', '#fff8f4', '#6f646c', 1.7, 1.6, 0],
  [8, ...DAY],
  [15.6, ...DAY],
  [17.3, '#a9b9e8', '#ffdcb2', '#ffcb98', '#fbe8ea', '#f6d6bf', '#fff0dd', '#eadfe9', '#c2c8ea', '#fff8ef', '#7a625f', 2.0, 1.75, 0],
  [18.3, '#9a92d8', '#ffbfa2', '#ffae8a', '#eccfe6', '#e2b6b4', '#fde0d6', '#dcc6e2', '#b0b0e2', '#ffeee4', '#7d5a6c', 1.25, 1.75, 0.75],
  [18.9, '#6a69b8', '#efaeb2', '#e2adc2', '#c2b3ec', '#ad93bb', '#c8c8e2', '#9caada', '#7a8bcc', '#f0dce8', '#5c5080', 0.4, 1.75, 1],
  [20, ...NIGHT],
  [24, ...NIGHT],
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

/** Where the light comes from: the sun from 5:30 to 18:54, the moon for the rest, both east to west. */
export function lightFrom(hour: number): RGB {
  const h = ((hour % 24) + 24) % 24, day = h >= 5.5 && h < 18.9;
  const t = day ? (h - 5.5) / 13.4 : ((h + 24 - 18.9) % 24) / 10.6, a = Math.PI * (0.14 + 0.72 * t);
  return [Math.cos(a) * 24, 9 + Math.sin(a) * 17, 11];
}
