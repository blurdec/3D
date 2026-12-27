import { expect, test } from 'vitest';
import { EMPTY, keepLeaf, keepNote, leafOf, leaves, noteOf, PAGE, readLeaf, roundsOn } from '../src/diary';
import { coverOf, coversOf, inkOf, sheetsOf, wrapIn, write } from '../src/desk';
import { COVER_IDS, INKS, isSticker, STICKERS } from '../src/paper';
import { buy } from '../src/purse';
import { empty } from '../src/save';
import { fits } from '../src/things';

const T = new Date(2026, 11, 25, 15).getTime();
test('a page keeps its mood, words and stickers', () => {
  const leaf = { mood: 2, text: 'อ่านจบบทที่ 4\nดีใจ', stuck: [{ s: 'basic0' as const, x: 20.4, y: 33.6, r: -8 }] }, all = keepLeaf({}, '2026-12-25', leaf, T);
  expect(leafOf(all, '2026-12-25')).toEqual({ ...leaf, stuck: [{ s: 'basic0', x: 20, y: 34, r: -8 }] });
  expect(leafOf(all, '2026-12-24')).toEqual(EMPTY);
  expect([...leaves(all).keys()]).toEqual(['2026-12-25']);
});
test('a page with nothing left on it goes away, and an empty one is never written', () => {
  const all = keepLeaf({}, '2026-12-25', { ...EMPTY, text: 'ก' }, T), none = keepLeaf(all, '2026-12-25', { ...EMPTY, text: '  \n' }, T + 1);
  expect(none['day:2026-12-25']!.v).toBeNull(); expect(leaves(none).size).toBe(0);
  expect(keepLeaf({}, '2026-12-25', EMPTY, T)).toEqual({});
  expect(keepLeaf({}, 'tomorrow', { ...EMPTY, text: 'x' }, T)).toEqual({});
});
test('the fullest page still fits in what the account keeps', () => {
  const stuck = Array.from({ length: 40 }, () => ({ s: 'animals5' as const, x: 100, y: 400, r: -180 }));
  for (const c of ['ก', '"', '\n', '\u0001']) { const all = keepLeaf({}, '2026-12-25', { mood: 5, text: c.repeat(5000) + 'x', stuck }, T); expect(fits('day:2026-12-25', all['day:2026-12-25']!.v)).toBe(true); expect(leafOf(all, '2026-12-25').stuck).toHaveLength(PAGE.stickers); }
});
test('what cannot be understood is left out', () => {
  expect(readLeaf({ m: 9, t: 5, s: [['nope', 1, 2, 3], ['basic1', 'x', 2, 3], ['basic1', 500, -4, 999], 7] })).toEqual({ mood: 0, text: '', stuck: [{ s: 'basic1', x: 100, y: 0, r: 180 }] });
  expect(readLeaf(null)).toEqual(EMPTY);
});
test('a round has a note of its own', () => {
  const all = keepNote({}, T, '  ข้อ 3 ยาก ', T);
  expect(noteOf(all, T)).toBe('ข้อ 3 ยาก'); expect(noteOf(keepNote(all, T, '', T + 1), T)).toBe(''); expect(keepNote({}, T, ' ', T)).toEqual({});
  const e = (h: number, d = 25): { at: number; min: number; sub: string } => ({ at: new Date(2026, 11, d, h).getTime(), min: 25, sub: '' });
  expect(roundsOn([e(20), e(9), e(9, 24)], '2026-12-25').map((x) => new Date(x.at).getHours())).toEqual([9, 20]);
});
test('covers, inks and stickers are only used once they are bought', () => {
  const rich = { ...empty(), log: Array.from({ length: 40 }, (_, i) => ({ at: T - i * 86_400_000, min: 120, sub: '' })), rounds: 40 };
  expect([coversOf({}), inkOf({}), sheetsOf({})]).toEqual([[], undefined, ['basic']]);
  expect(coverOf(wrapIn({}, 'plan', 'cover_daisy', T), 'plan')).toBeUndefined();
  let all = buy(rich, 'cover_daisy', T, false)!; all = buy({ ...rich, things: all }, 'ink_sky', T + 1, false)!; all = buy({ ...rich, things: all }, 'sticker_animals', T + 2, false)!;
  all = write(wrapIn(all, 'plan', 'cover_daisy', T), 'ink_sky', T);
  expect([coverOf(all, 'plan'), coverOf(all, 'diary'), inkOf(all), sheetsOf(all)]).toEqual(['cover_daisy', undefined, 'ink_sky', ['basic', 'animals']]);
  expect(coverOf(wrapIn(all, 'plan', undefined, T + 9), 'plan')).toBeUndefined();
});
test('every ink can be read on the paper, and every sticker has an id', () => {
  const lum = (h: string): number => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i]!, 0);
  for (const [, , c] of Object.values(INKS)) expect((lum('#fffdf6') + 0.05) / (lum(c) + 0.05)).toBeGreaterThan(5);
  expect(STICKERS).toHaveLength(36); expect(isSticker('basic6')).toBe(false); expect(COVER_IDS).toHaveLength(6);
});
