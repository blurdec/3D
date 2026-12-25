import * as THREE from 'three';
import { beforeAll, describe, expect, test, vi } from 'vitest';

let fillStuff: typeof import('../src/world/stuff').fillStuff;
beforeAll(async () => { vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('screen', { width: 1400, height: 900 }); ({ fillStuff } = await import('../src/world/stuff')); });

/** Boxes side by side, each in one colour. `dyed` ones take the colour of their own copy. */
function shape(...boxes: { color: string; dyed?: boolean; size?: [number, number, number]; glow?: number; up?: number }[]): THREE.BufferGeometry {
  const pos: number[] = [], color: number[] = [], uv: number[] = [], index: number[] = [], normal: number[] = [];
  boxes.forEach(({ color: tone, dyed, size = [1, 1, 1], glow = 0, up = 0 }, i) => {
    const b = new THREE.BoxGeometry(...size).translate(i * 5, up, 0), c = new THREE.Color(tone), first = pos.length / 3;
    pos.push(...b.attributes.position!.array); normal.push(...b.attributes.normal!.array); index.push(...Array.from(b.index!.array, (v) => v + first));
    // The first point lies in the open, the others in baked shade.
    for (let k = 0; k < 24; k++) { const s = k ? 0.55 : 1; color.push(c.r * s, c.g * s, c.b * s); uv.push(dyed ? 0.502 : 0, 1 - glow); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g.setIndex(index);
}
const kinds = (g: THREE.BufferGeometry): number[] => { const a = g.getAttribute('stuff'); return Array.from({ length: a.count / 24 }, (_, i) => a.getX(i * 24)); };
const WOOD = 1, STONE = 2, GLAZE = 3, LEAF = 4, CLOTH = 5, KNIT = 6, METAL = 7, PLASTER = 8, STRAW = 11;

describe('what things are made of', () => {
  test('a house is plaster, timber and glazed tiles, and its lamp is left alone', () => {
    expect(kinds(fillStuff(shape({ color: '#fff4e0' }, { color: '#b98657' }, { color: '#ffffff', dyed: true }, { color: '#8fc87a' }, { color: '#ffe6a8', glow: 1 }), 'cot_1a'))).toEqual([PLASTER, WOOD, GLAZE, LEAF, 0]);
  });
  test('the same white means stone, cloth or wool, depending on what it belongs to', () => {
    const white = () => shape({ color: '#ffffff', dyed: true });
    expect(kinds(fillStuff(white(), 'boulder'))).toEqual([STONE]);
    expect(kinds(fillStuff(white(), 'rug_round'))).toEqual([KNIT]);
    expect(kinds(fillStuff(white(), 'dress', true))).toEqual([CLOTH]);
    expect(kinds(fillStuff(white(), 'sweater', true))).toEqual([KNIT]);
  });
  test('gold on clothes is metal, and a straw hat is straw', () => {
    expect(kinds(fillStuff(shape({ color: '#eec855' }), 'crown', true))).toEqual([METAL]);
    expect(kinds(fillStuff(shape({ color: '#e6cc85' }, { color: '#ffffff', dyed: true }), 'straw', true))).toEqual([STRAW, CLOTH]);
  });
  test('books on the rug are not knitted', () => { expect(kinds(fillStuff(shape({ color: '#fbe09a', size: [1, 0.02, 1] }, { color: '#fbe09a', up: 0.3 }), 'mat'))).toEqual([KNIT, CLOTH]); });
  test('every point of a part agrees, also in the shade, and grain runs the long way', () => {
    const a = fillStuff(shape({ color: '#b98657', size: [0.2, 3, 0.2] }, { color: '#b98657', size: [0.2, 0.2, 3] }), 'signpost').getAttribute('stuff');
    for (let i = 0; i < a.count; i++) { expect(a.getX(i)).toBe(WOOD); expect(a.getY(i)).toBe(i < 24 ? 1 : 2); }
    expect(a.getZ(0)).not.toBe(a.getZ(24));
  });
});
describe('the switch', () => {
  test('is on until someone turns it off', async () => { const { setStuffed, stuffed } = await import('../src/stuffed'); expect(stuffed()).toBe(true); setStuffed(false); expect(stuffed()).toBe(false); setStuffed(true); });
});
describe('the coat', () => {
  test('grows on feet that only touch the body, and never on the eyes', async () => {
    const { grow } = await import('../src/world/stuff');
    // A head, a trunk, a foot whose corner lies exactly on the trunk, and an eye. Eyes are glossy: u above 0.
    const ball = (r: number, n: number, x: number, y: number, u: number) => { const s = new THREE.SphereGeometry(r, n, n).translate(x, y, 0), c = s.attributes.position!.count; s.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: c }, () => [u, 1]).flat(), 2)); return s; };
    const all = [ball(0.5, 40, 0, 0.9, 0), ball(0.4, 30, 0, 0, 0), ball(0.2, 16, 0, -0.6, 0), ball(0.06, 8, 0, 1.4, 0.4)], g = new THREE.BufferGeometry(), index: number[] = []; let first = 0;
    for (const s of all) { index.push(...Array.from(s.index!.array, (v) => v + first)); first += s.attributes.position!.count; }
    for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(all.flatMap((s) => Array.from(s.attributes[k]!.array)), w));
    grow(g.setIndex(index));
    const pile = g.getAttribute('pile'), at = all.map((s) => s.attributes.position!.count), foot = at[0]! + at[1]!, eye = foot + at[2]!;
    // The poles of a ball have points that no triangle uses.
    const used = new Set(index), of = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i).filter((i) => used.has(i)).map((i) => pile.getX(i)), least = (from: number, n: number) => Math.min(...of(from, n)), most = (from: number, n: number) => Math.max(...of(from, n));
    expect(least(foot, at[2]!)).toBeGreaterThan(0.5);
    expect(most(eye, at[3]!)).toBe(0);
  });
  test('lies flat under a cap, stands up beside it, and a skirt does not flatten the arm next to it', async () => {
    const { pressOf } = await import('../src/world/stuff');
    const skin = (g: THREE.BufferGeometry, bone: number): THREE.BufferGeometry => { const n = g.attributes.position!.count; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : bone)), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4)); g.setAttribute('pile', new THREE.Float32BufferAttribute(new Array(n).fill(1), 1)); return g; };
    const bones = ['belly', 'armL'], root = new THREE.Matrix4(), head = skin(new THREE.SphereGeometry(0.4, 40, 40), 0), cap = skin(new THREE.SphereGeometry(0.43, 40, 12, 0, Math.PI * 2, 0, 1), 0);
    const flat = pressOf(head, { root, bones }, 0.05, { shape: cap, root, bones }), y = (i: number): number => head.attributes.position!.getY(i), all = [...flat.keys()];
    expect(Math.min(...all.filter((i) => y(i) > 0.26).map((i) => flat[i]!))).toBeGreaterThan(0.95);
    expect(Math.max(...all.filter((i) => y(i) < 0.1).map((i) => flat[i]!))).toBe(0);
    // The same points hung on an arm bone: the cap is not on the arm.
    expect(Math.max(...pressOf(skin(new THREE.SphereGeometry(0.4, 40, 40), 1), { root, bones }, 0.05, { shape: cap, root, bones }))).toBe(0);
    // Asked again, it is not worked out again.
    expect(pressOf(head, { root, bones }, 0.05, { shape: cap, root, bones })).toBe(flat);
  });
});
