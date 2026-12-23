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
  [0, '#14224a', '#33487a', '#c2cdf2', '#1c5568', '#0a2238', '#1b2747', 2.1, 4.6, 1, 0.45],
  [4.4, '#14224a', '#33487a', '#c2cdf2', '#1c5568', '#0a2238', '#1b2747', 2.1, 4.6, 1, 0.25],
  [5.4, '#3b4f8c', '#d99a95', '#ffb09a', '#3f8a98', '#1d4560', '#a07f93', 0.5, 2, 0.9, 0.25],
  [6.4, '#6295cf', '#f7d2b4', '#ffc890', '#5db4b4', '#1f5f80', '#f0d3c4', 1.9, 1.05, 0.05, 0.1],
  [8.2, '#3f84c9', '#cfe4ef', '#fff0d8', '#54c4be', '#12597f', '#f4f7fa', 2.9, 1, 0, 0],
  [12.5, '#337bc4', '#c9e2f0', '#fff6e8', '#52c8c2', '#0f5880', '#f8fafc', 3.2, 1, 0, 0],
  [15.8, '#3f82c4', '#d6e4e8', '#fff0d2', '#55c2bb', '#135a7c', '#f6f5f2', 3, 1, 0, 0],
  [17.2, '#5e87bd', '#fbd6a4', '#ffbf7a', '#63aca6', '#1f5a76', '#f6d6b8', 2.7, 1, 0.05, 0.1],
  [18.2, '#46598f', '#fba878', '#ff8f52', '#58868f', '#27496a', '#d99a8c', 1.8, 1.5, 0.8, 0.7],
  [18.85, '#283767', '#b87a86', '#e58a80', '#3a6a7c', '#173554', '#7d6480', 0.6, 2.9, 1, 0.9],
  [20, '#18264f', '#3a4d80', '#c2cdf2', '#1f5a6d', '#0b263e', '#222f52', 1.9, 4.4, 1, 0.92],
  [22, '#14224a', '#33487a', '#c2cdf2', '#1c5568', '#0a2238', '#1b2747', 2.1, 4.6, 1, 0.8],
  [24, '#14224a', '#33487a', '#c2cdf2', '#1c5568', '#0a2238', '#1b2747', 2.1, 4.6, 1, 0.45],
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
