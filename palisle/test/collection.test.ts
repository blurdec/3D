import { describe, expect, test } from 'vitest';
import { CHAPTER_IDS, collection, favour, leaf, onShow } from '../src/collection';
import { BUY } from '../src/economy';
import { bringsOn, findsOf, FLY_IDS, note, SEA, SEA_IDS } from '../src/finds';
import { empty, type Entry, type Save } from '../src/save';
import { LIMIT, fits, put } from '../src/things';

const at = (d: string, min = 25): Entry => ({ at: new Date(d).getTime(), min, sub: '' });
const mine = (log: Entry[], more: Partial<Save> = {}): Save => ({ ...empty(), log, rounds: log.length, ...more });
const NOW = new Date('2026-12-25T12:00').getTime();

describe('butterflies and the sea', () => {
  test('a butterfly comes at its own hour, and the long round has its own', () => {
    const f = findsOf(mine([at('2026-06-02T07:10'), at('2026-06-02T20:30', 50)]));
    expect(f.get('lemon')).toMatchObject({ n: 2 });
    expect([...f.keys()]).toEqual(expect.arrayContaining(['dawn', 'moon', 'scholar']));
    expect(f.has('dusk')).toBe(false);
  });
  test('the festival butterfly only comes during a festival', () => {
    expect(findsOf(mine([at('2026-12-24T10:00')])).has('feast')).toBe(true);
    expect(findsOf(mine([at('2026-06-14T10:00')])).has('feast')).toBe(false);
  });
  test('the sea brings one thing on a day with an hour, and the same one everywhere', () => {
    const half = findsOf(mine([at('2026-06-02T10:00'), at('2026-06-02T11:00')])), whole = findsOf(mine([at('2026-06-02T10:00'), at('2026-06-02T11:00'), at('2026-06-02T12:00'), at('2026-06-02T13:00')]));
    const sea = (f: ReturnType<typeof findsOf>) => SEA_IDS.filter((id) => f.has(id));
    expect(sea(half)).toEqual([]);
    expect(sea(whole)).toEqual([bringsOn('2026-06-02')]);
    expect(whole.get(bringsOn('2026-06-02'))!.n).toBe(1);
  });
  test('over two years every kind turns up, about as often as it says', () => {
    const n = new Map<string, number>(), days = 730;
    for (let i = 0; i < days; i++) { const d = new Date(2026, 0, 1 + i), k = bringsOn(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); n.set(k, (n.get(k) ?? 0) + 1); }
    expect(SEA_IDS.reduce((s, id) => s + SEA[id].odds, 0)).toBe(100);
    for (const id of SEA_IDS) expect(Math.abs((n.get(id)! / days) * 100 - SEA[id].odds)).toBeLessThan(4);
  });
  test('what was found once is written down, and stays without its round', () => {
    const save = mine([at('2026-06-02T07:10')]), first = note(save, NOW)!;
    expect(first.got).toEqual(expect.arrayContaining(['lemon', 'dawn']));
    expect(note({ log: save.log, things: first.things }, NOW)).toBeUndefined();
    expect(findsOf({ log: [], things: first.things }).get('dawn')).toEqual({ n: 1, at: save.log[0]!.at });
    for (const k of Object.keys(first.things)) expect(fits(k, first.things[k]!.v) && k.length < LIMIT.name).toBe(true);
  });
  test('rounds without an hour bring no butterfly that needs one', () => {
    const f = findsOf(mine([{ ...at('2026-06-02T12:00'), vague: true }]));
    expect(FLY_IDS.filter((id) => f.has(id))).toEqual(['lemon']);
  });
});

describe('the collection book', () => {
  test('a new island has its companion, its planter and nothing else', () => {
    const all = collection(mine([]), NOW);
    expect(all.filter((p) => p.have).map((p) => `${p.chapter}:${p.id}`)).toEqual(['pals:cat', 'decor:planter']);
    for (const c of CHAPTER_IDS) expect(all.some((p) => p.chapter === c)).toBe(true);
  });
  test('every piece has a name of its own page, a line, and a way to get it', () => {
    const all = collection(mine([]), NOW), keys = all.map((p) => `${p.chapter}:${p.id}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const p of all) { expect(p.name && p.say && p.how, p.id).toBeTruthy(); expect(fits(`fav:${p.chapter}:${p.id}`, 1), p.id).toBe(true); }
    expect(all.length).toBeGreaterThan(200);
  });
  test('what was bought is there, since the day it was bought', () => {
    const when = NOW - 5e6, things = put(put({}, `${BUY}b`, { g: 'swing', p: 60 }, when), `${BUY}a`, { g: 'swing', p: 60 }, when - 9e6);
    const p = collection(mine([], { things }), NOW).find((x) => x.id === 'swing')!;
    expect(p).toMatchObject({ have: true, at: when - 9e6, n: 2, go: 'place' });
  });
  test('places and animals carry the day of their round', () => {
    const log = Array.from({ length: 12 }, (_, i) => at(`2026-06-${String(i + 1).padStart(2, '0')}T10:00`)), all = collection(mine(log), NOW);
    expect(all.find((p) => p.id === 'house')).toMatchObject({ have: true, at: log[4]!.at });
    expect(all.find((p) => p.id === 'lighthouse')).toMatchObject({ have: false });
    // Two rounds from before the log began: the fifth is the third that was written down.
    expect(collection({ ...mine(log), rounds: 14 }, NOW).find((p) => p.id === 'house')!.at).toBe(log[2]!.at);
  });
  test('a favourite is kept, found again, and stands in the museum', () => {
    const save = mine([at('2026-06-02T07:10'), at('2026-06-02T20:30')]), things = favour(save.things, { chapter: 'flies', id: 'dawn' }, true, NOW), all = collection({ ...save, things }, NOW);
    expect(leaf(all, { show: 'fav' }).map((p) => p.id)).toEqual(['dawn']);
    expect(onShow(all)[0]!.id).toBe('dawn');
    expect(onShow(all).length).toBe(3);
    expect(leaf(collection({ ...save, things: favour(things, { chapter: 'flies', id: 'dawn' }, false, NOW + 1) }, NOW), { show: 'fav' })).toEqual([]);
  });
  test('search looks at every page, and the order can change', () => {
    const all = collection(mine([at('2026-06-02T07:10'), at('2026-06-02T20:30')]), NOW);
    expect(leaf(all, { chapter: 'sea', words: 'พระจันทร์' }).map((p) => p.id)).toEqual(expect.arrayContaining(['moon', 'moonlamp']));
    expect(leaf(all, { words: 'สตรอว์เบอร์รี' }).length).toBeGreaterThan(1);
    const flies = leaf(all, { chapter: 'flies', order: 'new' });
    expect(flies[0]!.have).toBe(true); expect(flies.at(-1)!.have).toBe(false);
    expect(leaf(all, { chapter: 'flies', show: 'lack' }).every((p) => !p.have)).toBe(true);
  });
});
