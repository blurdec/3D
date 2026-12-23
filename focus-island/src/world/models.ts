import type * as THREE from 'three';
import type { Tier } from './layout';
import { Kit, look, S, type Look } from './kit';

/*
 * The buildings of the town. Each stands on a lot about 3 wide and 3.1 deep with its front towards +z.
 * Surfaces with a tint of 1 take the colour of the single building.
 */
const { PI } = Math;
const wall = look(S.plaster, '#ffffff', 1), trim = look(S.plaster, '#f8f3e8'), stone = look(S.stone, '#b5aa9a'), metal = look(S.metal, '#8f9698'), dark = look(S.metal, '#454b50'), roofTop = look(S.plaster, '#b3aca1'), hedge = look(S.green, '#5f8c3f'), lawn = look(S.green, '#79994a'), path = look(S.paving, '#cdc3b3'), lamp = look(S.lamp, '#ffc77f'), red = look(S.tile, '#b9654f'), slate = look(S.tile, '#6f7f8c'), wood = look(S.wood, '#a07650');
const grid = (p = 0, c = '#ffffff', tint = 1): Look => look(S.grid, c, tint, p);

interface Model { h: number; draw(k: Kit): void }
/** Tanks and cooling units, so flat roofs look used. */
function clutter(k: Kit, x: number, y: number, z: number, w: number, d: number): void {
  k.box(x - w * 0.24, y, z - d * 0.2, w * 0.3, 0.26, d * 0.28, look(S.plaster, '#d9d3c7'));
  k.lathe(x + w * 0.24, z - d * 0.2, [[0.13, y + 0.06], [0.13, y + 0.3], [0.02, y + 0.36]], 8, metal);
  for (let i = 0; i < 2; i++) k.box(x + w * (0.08 + i * 0.2), y, z + d * 0.18, 0.17, 0.13, 0.15, metal);
  k.bar([x - w * 0.3, y + 0.26, z - d * 0.1], [x - w * 0.3, y + 0.75, z - d * 0.1], 0.01, dark, 3);
}
function parapet(k: Kit, x: number, y: number, z: number, w: number, d: number, l: Look, h = 0.14): void {
  k.box(x, y, z + d / 2 - 0.03, w, h, 0.06, l).box(x, y, z - d / 2 + 0.03, w, h, 0.06, l).box(x - w / 2 + 0.03, y, z, 0.06, h, d - 0.12, l).box(x + w / 2 - 0.03, y, z, 0.06, h, d - 0.12, l);
}
function garden(k: Kit): void {
  k.quad([-1.4, 0.012, 1.5], [1.4, 0.012, 1.5], [1.4, 0.012, -1.5], [-1.4, 0.012, -1.5], lawn);
  for (const s of [-1, 1]) k.box(s * 0.85, 0, 1.44, 1.08, 0.2, 0.12, hedge).box(s * 1.38, 0, 0, 0.1, 0.2, 2.8, hedge);
  k.quad([-0.2, 0.02, 1.5], [0.2, 0.02, 1.5], [0.2, 0.02, 0.6], [-0.2, 0.02, 0.6], path);
}

const TIER: Record<Tier, Model[]> = {
  1: [
    { h: 2.1, draw(k) { // a cottage with a porch
      garden(k);
      k.box(0, 0, -0.2, 2, 1.0, 1.5, wall, { top: null, front: wall, back: grid(), side: grid(), cells: [3, 1, 2] }).gable(0, 1.0, -0.2, 2, 1.5, 0.82, 0.16, red, wall, trim);
      k.place(0, 0, 0.55, 0, () => k.window(-0.6, 0.32, 0.4, 0.4, trim, { shutters: look(S.wood, '#8fb8a4') }).window(0.6, 0.32, 0.4, 0.4, trim, { shutters: look(S.wood, '#8fb8a4') }).box(0, 0, 0, 0.32, 0.64, 0.05, look(S.wood, '#b8705f')));
      k.box(0, 0, 0.8, 0.9, 0.06, 0.5, stone).gable(0, 0.78, 0.76, 0.86, 0.56, 0.0001, 0.05, red, undefined, trim); for (const s of [-1, 1]) k.box(s * 0.38, 0.06, 0.98, 0.05, 0.72, 0.05, trim);
      k.box(0, 0.66, 0.6, 0.06, 0.08, 0.06, lamp).box(0.6, 1.2, -0.5, 0.2, 0.75, 0.2, look(S.brick, '#a86e58')).ball(-1.05, 0.2, 0.95, 0.24, hedge, 7).ball(1.05, 0.18, 0.7, 0.2, look(S.green, '#d98aa4'), 7);
    } },
    { h: 2.5, draw(k) { // two floors under a hipped roof
      garden(k);
      k.box(-0.15, 0, -0.25, 1.6, 1.62, 1.4, wall, { top: null, front: grid(), side: grid(), cells: [3, 2, 2] }).hip(-0.15, 1.64, -0.25, 1.6, 1.4, 0.62, 0.2, slate, trim).box(-0.15, 0.8, -0.25, 1.64, 0.05, 1.44, trim);
      k.box(0.95, 0, 0.05, 0.72, 0.8, 1.2, wall, { top: null }).hip(0.95, 0.8, 0.05, 0.72, 1.2, 0.32, 0.1, slate, trim).box(0.95, 0, 0.65, 0.54, 0.56, 0.03, look(S.wood, '#e9e2d4'));
      k.box(-0.15, 0, 0.47, 0.3, 0.62, 0.05, look(S.wood, '#6f8fa8')).box(-0.15, 0.7, 0.6, 0.6, 0.04, 0.34, trim).box(0.1, 0.56, 0.48, 0.06, 0.08, 0.06, lamp).ball(-1.1, 0.22, 0.8, 0.26, hedge, 7);
    } },
    { h: 2.6, draw(k) { // a wooden house on posts, with a steep roof
      garden(k);
      for (const x of [-0.8, 0, 0.8]) for (const z of [-0.8, 0.0, 0.62]) k.box(x, 0, z, 0.08, 0.62, 0.08, wood);
      const teak = look(S.wood, '#a9744c'), pane = look(S.grid, '#b27d54', 0, 0.2);
      k.box(0, 0.6, -0.05, 2.1, 0.07, 1.75, wood, { bottom: true }).box(0, 0.67, -0.25, 1.85, 0.78, 1.2, teak, { top: null, front: pane, side: pane, cells: [4, 1, 2] });
      k.gable(0, 1.45, -0.25, 1.85, 1.2, 1.02, 0.16, red, teak, look(S.wood, '#7d5436')); for (const s of [-1, 1]) k.bar([s * 1.09, 2.42, -0.25], [s * 1.14, 2.68, -0.25], 0.025, wood, 4, 0.006);
      k.rail([-1.02, 0.67, 0.8], [0.42, 0.67, 0.8], 0.24, 0.15, wood, 0.014); for (let i = 0; i < 6; i++) k.box(0.76, 0.52 - i * 0.1, 0.88 + i * 0.1, 0.5, 0.04, 0.11, wood); k.box(0.45, 1.2, 0.4, 0.07, 0.1, 0.07, lamp);
    } },
  ],
  2: [
    { h: 3.1, draw(k) { // three shophouses in a row
      for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.95, h = [2.62, 2.9, 2.62][i]!, own = look(S.grid, ['#ffffff', '#f6ead6', '#ffffff'][i]!, i === 1 ? 0 : 1);
        k.box(x, 0, 0.1, 0.94, 0.72, 2.5, trim, { top: null, front: look(S.shop, '#ffffff', 1), back: wall, side: wall, cells: [1, 1, 1] }).box(x, 0.72, 0.1, 0.94, h - 0.72, 2.5, wall, { front: own, side: wall, cells: [2, 3, 4], top: roofTop });
        k.box(x, h, 1.32, 0.96, 0.16, 0.1, trim).box(x, 0.7, 1.4, 0.94, 0.06, 0.14, trim).box(x, 1.36, 1.4, 0.94, 0.04, 0.1, trim).quad([x - 0.44, 0.52, 1.85], [x + 0.44, 0.52, 1.85], [x + 0.44, 0.74, 1.36], [x - 0.44, 0.74, 1.36], look(S.awning, ['#d98a8f', '#7fb4a0', '#e0b45f'][i]!), undefined, true);
        k.box(x, 0.8, 1.37, 0.74, 0.2, 0.05, look(S.sign, ['#c96f78', '#4f8f7a', '#c98f3c'][i]!, 0, 0.2)); clutter(k, x, h, -0.1, 0.8, 1.8); }
    } },
    { h: 3.0, draw(k) { // an old trading house with arches below and a tiled roof
      k.box(0, 0, -0.15, 2.8, 0.85, 2.2, wall, { top: null, front: look(S.shop, '#ffffff', 1), cells: [3, 1, 3] }).box(0, 0.85, 0.1, 2.8, 1.35, 2.7, wall, { top: null, bottom: true, front: grid(-0.8), side: grid(-0.8), cells: [6, 2, 5] });
      for (let i = 0; i < 4; i++) k.box(-1.3 + i * 0.866, 0, 1.36, 0.17, 0.85, 0.17, trim); for (let i = 0; i < 3; i++) k.box(-0.866 + i * 0.866, 0.7, 1.4, 0.7, 0.15, 0.08, trim);
      k.box(0, 0.84, 0.1, 2.88, 0.08, 2.78, trim).box(0, 1.52, 1.47, 2.84, 0.05, 0.08, trim).box(0, 2.16, 0.1, 2.92, 0.08, 2.82, trim).hip(0, 2.24, 0.1, 2.84, 2.74, 0.75, 0.08, red, trim).box(0, 2.24, 1.42, 0.9, 0.42, 0.14, wall).three([-0.45, 2.66, 1.495], [0.45, 2.66, 1.495], [0, 2.92, 1.495], trim);
      for (const x of [-0.866, 0, 0.866]) k.box(x, 0.56, 1.3, 0.08, 0.1, 0.08, lamp);
    } },
    { h: 2.9, draw(k) { // a café with a roof terrace
      k.box(-0.2, 0, 0, 2.3, 0.85, 2.5, wall, { front: look(S.shop, '#ffffff', 1), side: look(S.shop, '#ffffff', 1), back: wall, cells: [3, 1, 3], top: wood }).box(-0.65, 0.85, -0.35, 1.4, 1.1, 1.7, wall, { front: grid(0.8), side: grid(0.4), cells: [2, 1, 3], top: roofTop });
      parapet(k, -0.65, 1.95, -0.35, 1.4, 1.7, trim); k.rail([-1.3, 0.85, 1.2], [0.9, 0.85, 1.2], 0.26, 0.16, dark, 0.012).rail([0.9, 0.85, 1.2], [0.9, 0.85, -1.2], 0.26, 0.16, dark, 0.012);
      for (const [x, z, c] of [[0.45, 0.65, '#e8a0ac'], [0.45, -0.4, '#a5cbe0'], [-0.6, 0.9, '#f3d67a']] as const) k.bar([x, 0.85, z], [x, 1.4, z], 0.012, dark, 4).lathe(x, z, [[0.36, 1.3], [0.01, 1.48]], 8, look(S.plaster, c)).lathe(x, z, [[0.14, 1.05], [0.0001, 1.06]], 8, wood);
      k.quad([-1.3, 0.6, 1.62], [0.9, 0.6, 1.62], [0.9, 0.86, 1.26], [-1.3, 0.86, 1.26], look(S.awning, '#e0909c'), undefined, true).box(-0.65, 2.0, 0.52, 0.9, 0.24, 0.05, look(S.sign, '#b5566a', 0, 0.2)); for (let i = 0; i < 9; i++) k.box(-1.3 + i * 0.275, 1.5 - Math.sin((i / 8) * PI) * 0.12, 1.16, 0.035, 0.045, 0.035, lamp);
      for (const x of [1.2, 1.35]) k.ball(x, 0.2, 0.9 - (x - 1.2) * 6, 0.18, hedge, 7);
    } },
    { h: 3.6, draw(k) { // four floors of small flats
      k.box(0, 0, 0, 2.6, 0.7, 2.6, trim, { top: null, front: look(S.shop, '#ffffff', 1), side: grid(), back: grid(), cells: [4, 1, 4] }).box(0, 0.7, 0, 2.6, 2.4, 2.6, wall, { front: grid(0.5), side: grid(), cells: [4, 4, 4], top: roofTop });
      for (let f = 0; f < 4; f++) for (const x of [-0.65, 0.65]) k.box(x, 0.72 + f * 0.6, 1.4, 1.0, 0.05, 0.3, trim, { bottom: true }).box(x, 0.77 + f * 0.6, 1.54, 1.0, 0.2, 0.02, look(S.metal, '#e8e3d8')); parapet(k, 0, 3.1, 0, 2.6, 2.6, trim, 0.2); clutter(k, 0, 3.1, 0, 2.2, 2);
    } },
  ],
  3: [
    { h: 6.2, draw(k) { // flats with balconies
      k.box(0, 0, 0, 2.7, 0.8, 2.8, stone, { front: look(S.shop, '#e9e2d6'), side: look(S.shop, '#e9e2d6'), cells: [4, 1, 4], top: roofTop }).box(0, 0.8, 0, 2.5, 5, 2.4, wall, { front: grid(0.8), side: grid(), cells: [6, 10, 4], top: roofTop });
      for (let f = 0; f < 10; f++) for (const s of [1, -1]) for (const x of [-0.78, 0.78]) k.box(x, 0.82 + f * 0.5, s * 1.34, 0.82, 0.045, 0.3, trim, { bottom: true }).box(x, 0.865 + f * 0.5, s * 1.48, 0.82, 0.17, 0.015, look(S.metal, '#b9cdd2'));
      k.box(0, 0.8, 1.24, 0.34, 5.25, 0.12, look(S.curtain, '#cfe0e4'), { cells: [1, 10, 1] }).box(0, 5.8, 0, 0.9, 0.45, 0.9, trim); parapet(k, 0, 5.8, 0, 2.5, 2.4, trim); clutter(k, 0.2, 5.8, 0, 2, 2);
    } },
    { h: 6.6, draw(k) { // offices with long windows
      k.box(-0.15, 0, 0, 2.3, 0.95, 2.5, look(S.curtain, '#d5e2e4'), { cells: [5, 1, 5], top: roofTop }).box(-0.15, 0.95, 0, 2.4, 5, 2.6, wall, { front: look(S.ribbon, '#ffffff', 1), side: look(S.ribbon, '#ffffff', 1), cells: [8, 10, 8], top: roofTop });
      k.box(1.12, 0, -0.1, 0.55, 6.4, 1.5, look(S.stone, '#cbbfae'), { top: roofTop }).box(1.12, 5.4, 0.66, 0.42, 0.7, 0.04, look(S.sign, '#5f8fb0', 0, 0.35)).box(-0.15, 0.9, 1.5, 1.4, 0.05, 0.5, metal, { bottom: true }); parapet(k, -0.15, 5.95, 0, 2.4, 2.6, wall, 0.18); clutter(k, -0.15, 5.95, 0, 2, 2.2);
    } },
    { h: 5.6, draw(k) { // a hotel that steps back, with gardens on its terraces
      k.box(0, 0, 0, 2.8, 0.9, 2.8, trim, { front: look(S.shop, '#f3ead9'), side: look(S.shop, '#f3ead9'), cells: [4, 1, 4], top: roofTop });
      ([[2.7, 2.7, 0.9, 3], [2.7, 2.0, 2.4, 3], [2.7, 1.3, 3.9, 3]] as const).forEach(([w, d, y, n]) => { const z = (d - 2.7) / 2; k.box(0, y, z, w, n * 0.5, d, wall, { front: grid(0.6), side: grid(), cells: [6, n, Math.round(d * 1.6)], top: wood }); k.box(0, y + n * 0.5, z + d / 2 - 0.08, w, 0.16, 0.14, hedge).box(0, y + n * 0.5, z + d / 2 - 0.0, w + 0.04, 0.07, 0.05, trim); });
      k.box(0.6, 5.4, -0.7, 1.2, 0.24, 0.06, look(S.sign, '#c77f8d', 0, 0.24)).box(-0.6, 5.4, -0.8, 0.9, 0.3, 0.7, trim).box(0, 0.8, 1.6, 1.1, 0.05, 0.5, look(S.metal, '#d8b36a'), { bottom: true });
    } },
  ],
  4: [
    { h: 14, draw(k) { // glass, cut at an angle at the top
      k.box(0, 0, 0, 2.8, 1.1, 2.9, stone, { front: look(S.shop, '#e4ded2'), side: look(S.shop, '#e4ded2'), cells: [4, 1, 4], top: roofTop }); const g = look(S.curtain, '#ffffff', 1), H = 11.6;
      k.box(0, 1.1, 0, 2.4, H, 2.4, g, { cells: [6, 23, 6], top: null }); const y = 1.1 + H;
      k.quad([-1.2, y, 1.2], [1.2, y, 1.2], [1.2, y + 0.25, 1.2], [-1.2, y + 0.25, 1.2], g, [6, 1]).quad([1.2, y, -1.2], [-1.2, y, -1.2], [-1.2, y + 1.5, -1.2], [1.2, y + 1.5, -1.2], g, [6, 3]).quad([1.2, y, 1.2], [1.2, y, -1.2], [1.2, y + 1.5, -1.2], [1.2, y + 0.25, 1.2], g, [6, 2]).quad([-1.2, y, -1.2], [-1.2, y, 1.2], [-1.2, y + 0.25, 1.2], [-1.2, y + 1.5, -1.2], g, [6, 2]).quad([-1.2, y + 0.25, 1.2], [1.2, y + 0.25, 1.2], [1.2, y + 1.5, -1.2], [-1.2, y + 1.5, -1.2], look(S.metal, '#a9b6ba'));
      for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) k.box(x, 1.1, z, 0.1, H + (z < 0 ? 1.5 : 0.25), 0.1, metal);
    } },
    { h: 12.6, draw(k) { // two slabs of flats
      k.box(0, 0, 0, 2.8, 1.0, 2.9, stone, { front: look(S.shop, '#ece5d8'), side: look(S.shop, '#ece5d8'), cells: [4, 1, 4], top: lawn });
      for (const [x, z, n] of [[-0.68, -0.25, 22], [0.68, 0.25, 19]] as const) { k.box(x, 1, z, 1.15, n * 0.5, 2.2, wall, { front: grid(0.8), side: grid(0.4), cells: [2, n, 5], top: roofTop }); for (let f = 0; f < n; f++) k.box(x, 1 + f * 0.5, z, 1.3, 0.05, 2.44, trim, { bottom: true, top: trim }); k.box(x, 1 + n * 0.5, z, 1.2, 0.3, 2.3, trim, { top: roofTop }).box(x, 1.3 + n * 0.5, z - 0.3, 0.6, 0.35, 0.7, metal); }
    } },
    { h: 15.6, draw(k) { // steps up to a spire
      k.box(0, 0, 0, 2.8, 1.1, 2.9, stone, { front: look(S.shop, '#e9dcc6'), side: look(S.shop, '#e9dcc6'), cells: [4, 1, 4], top: roofTop }); let y = 1.1;
      for (const [w, n] of [[2.5, 11], [1.95, 6], [1.35, 4]] as const) { k.box(0, y, 0, w, n * 0.5, w, wall, { front: grid(0.1), side: grid(0.1), cells: [Math.round(w * 2.6), n, Math.round(w * 2.6)], top: roofTop }); for (let i = 0; i <= 3; i++) for (const s of [1, -1]) { const p = -w / 2 + (w * i) / 3; k.box(p, y, (s * w) / 2, 0.1, n * 0.5 + 0.18, 0.1, trim).box((s * w) / 2, y, p, 0.1, n * 0.5 + 0.18, 0.1, trim); } y += n * 0.5; k.box(0, y, 0, w + 0.12, 0.09, w + 0.12, trim); }
      k.lathe(0, 0, [[0.62, y + 0.09], [0.5, y + 0.6], [0.2, y + 1.3], [0.05, y + 1.9], [0.012, y + 3.2]], 8, look(S.metal, '#86aa9d')).box(0, y + 0.1, 0, 0.9, 0.12, 0.9, lamp);
    } },
    { h: 13.4, draw(k) { // round, with bright rings
      k.lathe(0, 0, [[1.42, 0], [1.42, 1.05]], 28, look(S.shop, '#e6e0d5'), [9, 1]).lathe(0, 0, [[1.46, 1.05], [1.46, 1.15], [0.0001, 1.15]], 28, trim).lathe(0, 0, [[1.18, 1.15], [1.18, 12.4]], 28, look(S.curtain, '#ffffff', 1), [18, 22]);
      for (let f = 0; f <= 22; f += 2) k.lathe(0, 0, [[1.18, 1.12 + f * 0.511], [1.27, 1.12 + f * 0.511], [1.27, 1.17 + f * 0.511], [1.18, 1.17 + f * 0.511]], 28, trim);
      k.lathe(0, 0, [[1.18, 12.4], [1.05, 12.7], [1.05, 13.0], [0.0001, 13.0]], 28, metal).lathe(0, 0, [[1.0, 12.72], [1.0, 12.96]], 28, lamp).bar([0, 13, 0], [0, 14.2, 0], 0.03, metal, 5, 0.008);
    } },
  ],
};
export const TONES: Record<Tier, readonly string[]> = {
  1: ['#f6e3c0', '#f0b3aa', '#a9d6bd', '#f5d888', '#a8cde6', '#fbf1dc', '#dcb4d6'],
  2: ['#efa79c', '#9bd1b4', '#f3cd74', '#9ac4e2', '#f8e7c6', '#d2a5cd', '#f2b083', '#f6c3cd'],
  3: ['#f5dfbb', '#eeb7ab', '#b0d8c3', '#f2d690', '#afcfe6', '#f0ebdf', '#dfbdd8'],
  4: ['#a9d4ee', '#a6dccb', '#d3dcf0', '#f0bfc6', '#c0cdf0', '#f2dfb4'],
};
export interface Shape { tier: Tier; h: number; geometry: THREE.BufferGeometry }
export const buildShapes = (): Shape[] => (Object.keys(TIER).map(Number) as Tier[]).flatMap((tier) => TIER[tier].map((m) => { const k = new Kit(); if (tier > 1) k.quad([-1.51, 0.012, 1.72], [1.51, 0.012, 1.72], [1.51, 0.012, -1.45], [-1.51, 0.012, -1.45], path); m.draw(k); return { tier, h: m.h, geometry: k.build() }; }));

export function car(): THREE.BufferGeometry {
  const k = new Kit(), body = look(S.metal, '#ffffff', 1), glass = look(S.pane, '#223'), tyre = look(S.plaster, '#2a2b2d');
  k.box(0, 0.05, 0, 0.72, 0.1, 0.3, body).box(-0.03, 0.15, 0, 0.42, 0.09, 0.27, glass, { top: body });
  k.quad([0.18, 0.15, 0.135], [0.18, 0.15, -0.135], [0.12, 0.24, -0.12], [0.12, 0.24, 0.12], glass, [1, 1]);
  for (const x of [-0.22, 0.22]) for (const s of [-1, 1]) k.bar([x, 0.055, s * 0.12], [x, 0.055, s * 0.158], 0.055, tyre, 8);
  for (const s of [-1, 1]) k.box(0.355, 0.085, s * 0.1, 0.02, 0.035, 0.06, look(S.lamp, '#fff2d0', 0, 3)).box(-0.355, 0.09, s * 0.1, 0.02, 0.03, 0.06, look(S.lamp, '#ff3b2e', 0, 1));
  return k.build();
}
export function streetLamp(): THREE.BufferGeometry {
  const k = new Kit();
  k.bar([0, 0, 0], [0, 0.12, 0], 0.045, dark, 6, 0.03).bar([0, 0.1, 0], [0, 1.25, 0], 0.018, dark, 5).bar([0, 1.24, 0], [0, 1.32, 0.34], 0.013, dark, 4).box(0, 1.29, 0.4, 0.075, 0.03, 0.2, dark).box(0, 1.27, 0.4, 0.06, 0.022, 0.17, look(S.lamp, '#ffd9a0', 0, 4), { bottom: true });
  return k.build();
}
/** The raised pavement of one block, with grass where nothing is built yet. */
export function pavement(w: number, d: number): THREE.BufferGeometry {
  const k = new Kit();
  k.box(0, -0.4, 0, w, 0.49, d, look(S.stone, '#b9b1a4'), { top: look(S.paving, '#c9c0b2') }).quad([-w / 2 + 0.35, 0.094, d / 2 - 0.5], [w / 2 - 0.35, 0.094, d / 2 - 0.5], [w / 2 - 0.35, 0.094, -d / 2 + 0.5], [-w / 2 + 0.35, 0.094, -d / 2 + 0.5], lawn);
  return k.build();
}
