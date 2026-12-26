import { describe, expect, test } from 'vitest';
import { placed, sites } from '../src/build';
import { fresh, go, layOut, lines, planAt, savePlan, step, writeAway, writeLook, writeMove, writePut, writeSwap, writeTheme } from '../src/edit';
import { put, type Things } from '../src/things';
import { LOTS } from '../src/world/layout';

const have = (g: string, n: number, all: Things = {}): Things => Array.from({ length: n }).reduce<Things>((t, _, i) => put(t, `buy:${g}${i}`, { g, p: 1 }, 1), all);
const at = (id: string, x: number, g = 'tub', c?: 'mint') => ({ id, g: g as 'tub', x, z: 1, r: 2, ...(c && { c }) });

describe('one step', () => {
  test('can be taken back and done again', () => {
    const all = have('tub', 2), s = step(all, [writePut(at('a', 1), false)])!, after = go(all, s, 5), back = go(after, s, 6, true);
    expect(placed(after).length).toBe(1);
    expect(placed(back).length).toBe(0);
    expect(placed(go(back, s, 7))).toEqual(placed(after));
  });
  test('that changes nothing is no step', () => {
    const all = go(have('tub', 1), step(have('tub', 1), [writePut(at('a', 1), false)])!, 1);
    expect(step(all, [writePut(at('a', 1), false)])).toBeUndefined();
    expect(step(all, [writeAway('zzz', false), writeMove(3, 'home', false), writeLook(2, {}, false), writeTheme('spring', false)])).toBeUndefined();
  });
  test('names of things that were put away are used again', () => {
    let all: Things = have('tub', 1);
    for (let i = 0; i < 20; i++) { const id = fresh(all, false); all = go(all, step(all, [writePut(at(id, i), false)])!, i * 2); all = go(all, step(all, [writeAway(id, false)])!, i * 2 + 1); }
    expect(Object.keys(all).filter((k) => k.startsWith('put:')).length).toBe(1);
  });
  test('swapping twice brings both home', () => {
    const [a, b] = LOTS.flatMap((l, i) => (l.nook ? [] : [i])) as [number, number], once = go({}, step({}, writeSwap(a, b, sites({}), false))!, 1);
    expect([sites(once)(a), sites(once)(b)]).toEqual([b, a]);
    const twice = go(once, step(once, writeSwap(a, b, sites(once), false))!, 2);
    expect([sites(twice)(a), sites(twice)(b)]).toEqual([a, b]);
    expect(twice[`site:${a}`]!.v).toBeNull();
  });
});

describe('a whole arrangement', () => {
  let real = have('cake', 1, have('tub', 3));
  for (const w of [writePut(at('a', 1, 'tub', 'mint'), false), writePut(at('b', 2.5), false), writePut(at('c', -7, 'cake'), false), writeMove(0, { x: 3, z: 4.5, r: 7 }, false), writeMove(4, 'away', false), writeLook(3, { c: 'pink', w: 'cream', r: 2 }, false), writeLook(5, { w: 'blue' }, false)]) real = go(real, step(real, [w])!, 3);
  const seen = (all: Things, dream = false) => placed(all, dream).map(({ g, x, z, r, c }) => [g, x, z, r, c]).sort();
  test('goes to the dream island and back', () => {
    const dream = go(real, layOut(real, lines(real, false), true)!, 9);
    expect(seen(dream, true)).toEqual(seen(real));
    expect(lines(dream, true).sort()).toEqual(lines(real, false).sort());
    expect(seen(dream)).toEqual(seen(real));
  });
  test('puts down only what is owned', () => {
    const wish = Array.from({ length: 9 }, (_, i) => `p tub ${i * 2} 4 0`).concat('p swing 1 1 1');
    expect(placed(go(real, layOut(real, wish, false)!, 9)).length).toBe(3);
    expect(placed(go(real, layOut(real, wish, true)!, 9), true).length).toBe(10);
  });
  test('is saved, read, and laid out again after everything moved', () => {
    const kept = savePlan(real, 1, false, 100), plan = planAt(kept, 1)!;
    expect(plan.count).toBe(3);
    const bare = go(kept, layOut(kept, [], false)!, 101);
    expect(placed(bare)).toEqual([]);
    expect(seen(go(bare, layOut(bare, plan.lines, false)!, 102))).toEqual(seen(real));
    expect(planAt(kept, 0)).toBeUndefined();
  });
  test('a very long one is cut into parts, and mixed parts are not trusted', () => {
    let all: Things = {};
    for (let i = 0; i < 400; i++) all = put(all, `dream:put:n${i}`, { g: 'sunflowers', x: (i % 40) - 20, z: Math.floor(i / 40) * 1.5, r: 3, c: 'mint' }, 1);
    const kept = savePlan(all, 2, true, 5), other = savePlan(all, 2, true, 6);
    expect(planAt(kept, 2)!.lines.length).toBe(400);
    expect(Object.keys(kept).filter((k) => k.startsWith('plan:2:')).length).toBeGreaterThan(1);
    expect(planAt({ ...kept, 'plan:2:1': other['plan:2:1']! }, 2)).toBeUndefined();
    const short = savePlan({ ...kept, ...real }, 2, false, 7);
    expect(planAt(short, 2)!.count).toBe(3);
  });
  test('nonsense lines do nothing', () => expect(layOut({}, ['', 'p', 'p tub a b c', 'x 1 2', 'm -1 2 3 4', 't nope', 's 0 x'], true)).toBeUndefined());
});
