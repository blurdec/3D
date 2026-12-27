import { describe, expect, it } from 'vitest';
import { memories, bondOf, choose, companion, LEVELS, nameOfPal, neighbours, nobody, readPals, sizeOf, together, wearing, type Pals } from '../src/pal';
import { parse } from '../src/save';

const at = (n: number): number => 1_700_000_000_000 + n * 1000, log = (...ns: number[]) => ns.map((n) => ({ at: at(n), min: 25 }));

describe('the companion', () => {
  it('is the cat until someone is chosen, and the other five are neighbours', () => {
    expect(companion(nobody())).toBe('cat');
    expect(nameOfPal(nobody())).toBe('มะลิ');
    expect(neighbours(nobody())).toEqual(['dog', 'rabbit', 'bear', 'fox', 'panda']);
    expect(neighbours({ ...nobody(), since: [[1, 'fox']] })).not.toContain('fox');
  });
  it('gets the minutes of the rounds done with it, and keeps them after a change', () => {
    const p: Pals = { ...nobody(), since: [[at(10), 'fox'], [at(20), 'cat'], [at(30), 'fox']] };
    const all = together(p, log(1, 5, 12, 22, 31, 40));
    expect([all.cat, all.fox, all.dog]).toEqual([75, 75, 0]);
  });
  it('changing back and forth without a round leaves no trail', () => {
    let p = choose(nobody(), 'dog', at(5), at(1));
    p = choose(p, 'bear', at(6), at(1)); p = choose(p, 'cat', at(7), at(1));
    expect(p.since).toEqual([]);
    p = choose(p, 'dog', at(8), at(1));
    expect(companion(choose(p, 'bear', at(20), at(10)))).toBe('bear');
    expect(choose(p, 'bear', at(20), at(10)).since).toHaveLength(2);
  });
  it('a round finished in the same moment still belongs to the one before', () => {
    const p = choose(nobody(), 'dog', at(5), at(5));
    expect(together(p, log(5))).toMatchObject({ cat: 25, dog: 0 });
  });
});

describe('the bond', () => {
  it('opens each level at its minutes, with what comes with it', () => {
    expect(bondOf(0)).toMatchObject({ level: 0, gifts: [], togo: 60, share: 0 });
    expect(bondOf(59).level).toBe(0);
    for (const [i, l] of LEVELS.entries()) expect(bondOf(l.min).level).toBe(i);
    expect(bondOf(1500).gifts).toEqual(['scarf', 'bag', 'hat', 'glasses']);
    expect(bondOf(99_999)).toMatchObject({ togo: undefined, share: 1 });
  });
  it('makes it grow, never shrink', () => {
    let was = 0;
    for (let m = 0; m <= 4000; m += 20) { const s = sizeOf(bondOf(m)); expect(s).toBeGreaterThanOrEqual(was); was = s; }
    expect(was).toBeLessThan(1.1);
  });
  it('wears what was picked if it has that, or else the newest', () => {
    const p = (w?: 'hat' | ''): Pals => ({ ...nobody(), wears: w === undefined ? {} : { cat: w } });
    expect(wearing(p(), 'cat', [])).toBeUndefined();
    expect(wearing(p(), 'cat', ['scarf', 'bag'])).toBe('bag');
    expect(wearing(p('hat'), 'cat', ['scarf'])).toBe('scarf');
    expect(wearing(p('hat'), 'cat', ['scarf', 'bag', 'hat', 'glasses'])).toBe('hat');
    expect(wearing(p(''), 'cat', ['scarf'])).toBeUndefined();
  });
});

describe('reading what was stored', () => {
  it('drops everything that cannot be', () => {
    expect(readPals({ since: [[5, 'fox'], [2, 'dog'], ['x', 'cat'], [3, 'dragon'], null], names: { fox: '  จี๊ด\n', dragon: 'x', cat: '' }, wears: { fox: 'hat', cat: 'crown', dog: '' } }))
      .toEqual({ since: [[2, 'dog'], [5, 'fox']], names: { fox: 'จี๊ด' }, wears: { fox: 'hat', dog: '' } });
    for (const v of [null, 5, [], 'x', { since: 'x', names: [], wears: 3 }]) expect(readPals(v)).toEqual(nobody());
  });
  it('a save from before there were companions keeps everything and gets the cat', () => {
    const old = parse(JSON.stringify({ seed: 7, rounds: 41, items: [{ kind: 'pine', x: 1, z: 2, turn: 0, size: 1, tone: 0, grown: 0 }], log: [{ at: at(1), min: 25, sub: '' }], settings: { focus: 30 }, task: 'การบ้าน' }));
    expect(old).toMatchObject({ seed: 7, rounds: 41, task: 'การบ้าน', near: true, pals: nobody() });
    expect([old.items.length, old.log.length, old.settings.focus]).toEqual([1, 1, 30]);
  });
});

it('the journal finds each companion’s first record and only the rounds they shared', () => {
  const pals = { since: [[20, 'fox'], [30, 'cat']] as const, names: {}, wears: {} };
  const log = [{ at: 10, min: 25 }, { at: 25, min: 30 }, { at: 30, min: 5 }];
  expect(memories(pals, log, 'fox')).toEqual({ first: 20, rounds: [{ at: 25, min: 30 }] });
  expect(memories(pals, log, 'cat')).toEqual({ first: 10, rounds: [log[0], log[2]] });
  expect(memories(pals, log, 'rabbit')).toEqual({ rounds: [] });
});
