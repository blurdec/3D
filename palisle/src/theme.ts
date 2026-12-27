/* The colours of the whole island. The first comes with every island, the others from the shop. Pictures of them: art/blender/shopshots.py. */
import type { Kind } from './island';

type Rgb = readonly [number, number, number];
export interface Theme {
  /** Grass: two large shades, small patches, bright spots, and the rim along the sand. */
  grass: readonly [Rgb, Rgb, Rgb, Rgb, Rgb];
  /** What each kind of plant and stone can look like. */
  tones: Record<Kind, readonly string[]>;
  /** Roofs, awnings and doors. */
  dyes: readonly string[];
  /** Small flowers, and tufts of grass. */
  petals: readonly string[]; tufts: readonly string[];
}
const spring: Theme = {
  grass: [[0.62, 0.83, 0.52], [0.74, 0.89, 0.58], [0.58, 0.82, 0.6], [0.8, 0.92, 0.63], [0.84, 0.94, 0.68]],
  tones: {
    raintree: ['#a5d98a', '#93cf86', '#bbe08f'], trumpet: ['#f9b4c6', '#fbc6d2', '#f5a3bd'], pine: ['#86cdb0', '#97d6b4', '#7cc4a6'], palm: ['#a9da8c', '#b9e095'],
    bougain: ['#f49bb6', '#d9a3e2', '#fbb08c', '#fff3f6'], daisy: ['#ffffff', '#ffeeb0', '#ffd2df'], lavender: ['#c0aaf0', '#aab4f3'], boulder: ['#e2d8dd', '#ece4e0', '#d8d2dc'], stack: ['#e8dfdc', '#dcd5de'],
  },
  dyes: ['#f7a9b8', '#a9c9ee', '#f8d383', '#a5dcc0', '#c8b6f0', '#f9bb94', '#f3a0a0', '#9fd6d6'],
  petals: ['#ffffff', '#ffc9d6', '#ffe08f', '#d6c6fa', '#bfe0ff'], tufts: ['#8fcf7c', '#a4d98a', '#83c479'],
};
export const THEMES = {
  spring,
  sakura: {
    ...spring,
    grass: [[0.7, 0.85, 0.58], [0.82, 0.9, 0.66], [0.93, 0.83, 0.82], [0.98, 0.88, 0.88], [0.96, 0.92, 0.82]],
    tones: { ...spring.tones, raintree: ['#fbc3d2', '#f8b2c6', '#fdd6df'], trumpet: ['#f7a4bd', '#fbbdce', '#f493b0'], pine: ['#a9d8b8', '#b8dfc0', '#9ccfae'], palm: ['#c3e0a2', '#cfe6ac'], bougain: ['#f58fae', '#f9b1c4', '#fff3f6', '#e7a8dd'], daisy: ['#ffe3ea', '#ffffff', '#ffc4d3'], lavender: ['#dcb3ee', '#f0b6dc'] },
    dyes: ['#f49db2', '#fbc4cf', '#c9b0ea', '#f7b3a0', '#fff0ee', '#e999c4', '#b9cdf0', '#f5a4a4'],
    petals: ['#ffffff', '#ffc2d2', '#ffd9e2', '#f3c4ee', '#ffe9b8'], tufts: ['#a7d48c', '#bcdc98', '#f3bccb'],
  },
  autumn: {
    ...spring,
    grass: [[0.8, 0.81, 0.47], [0.9, 0.86, 0.54], [0.86, 0.76, 0.46], [0.96, 0.84, 0.55], [0.95, 0.9, 0.66]],
    tones: { ...spring.tones, raintree: ['#f5b26b', '#f29d62', '#f8cb74'], trumpet: ['#ee8b72', '#f3a27f', '#e67a6b'], pine: ['#a9bf86', '#b8c98c', '#98b27c'], palm: ['#d5cf7c', '#dfd888'], bougain: ['#f08a5f', '#e8726b', '#f7c15f', '#fff0dc'], daisy: ['#fff1cf', '#ffd98a', '#ffc28f'], lavender: ['#c99ad2', '#d9a08f'], boulder: ['#e4d6cb', '#eee0d2', '#d9cbc6'] },
    dyes: ['#e98f6e', '#f2b45f', '#c9826f', '#f7d08a', '#b7b06c', '#d99aa0', '#a9b58c', '#f0a583'],
    petals: ['#fff4dc', '#ffcf85', '#ffb08a', '#f7dc6f', '#e9a7a0'], tufts: ['#c9bb5e', '#dcc66c', '#b9ad58'],
  },
  sea: {
    ...spring,
    grass: [[0.55, 0.82, 0.68], [0.68, 0.89, 0.74], [0.5, 0.78, 0.72], [0.76, 0.93, 0.8], [0.84, 0.95, 0.84]],
    tones: { ...spring.tones, raintree: ['#8fd8b4', '#7ccfb0', '#a8e2bd'], trumpet: ['#a9d3f4', '#bfdff7', '#97c4ee'], pine: ['#76c6bb', '#88d0c2', '#69b9b2'], palm: ['#96dba4', '#a8e2ab'], bougain: ['#8fb8f0', '#fff3f6', '#b0a9f0', '#8fd6e6'], daisy: ['#ffffff', '#d9efff', '#ffeeb0'], lavender: ['#9fb4f3', '#a8d0f5'], boulder: ['#dbe3ea', '#e9eef0', '#cfd9e4'], stack: ['#e2e8ec', '#d3dce6'] },
    dyes: ['#7fb2e8', '#a7d3f2', '#fdfdfb', '#6fc3cf', '#9aa8ea', '#f8d383', '#8fd3c4', '#5f9bdc'],
    petals: ['#ffffff', '#cbe6ff', '#fff0b0', '#c9ccff', '#b4ece6'], tufts: ['#76c9a0', '#8ed6ad', '#69bd98'],
  },
} as const satisfies Record<string, Theme>;
export type ThemeId = keyof typeof THEMES;
export const isTheme = (v: unknown): v is ThemeId => typeof v === 'string' && Object.hasOwn(THEMES, v);
export const toneOf = (t: Theme, kind: Kind, tone: number): string => t.tones[kind][tone % t.tones[kind].length]!;
