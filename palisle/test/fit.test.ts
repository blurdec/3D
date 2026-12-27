import { describe, expect, it } from 'vitest';
import { fitOf, keepFit, PLAIN, pushOut, settle, surface } from '../src/fit';
import { outfit, wear } from '../src/wardrobe';
import { readThings } from '../src/things';
import { empty } from '../src/save';

const none = empty();

describe('a moved piece of clothing', () => {
  it('stays inside the limits of its place, on a step, and snaps home when close', () => {
    expect(settle('head', 'x', 5)).toBe(0.12);
    expect(settle('body', 's', 0.2)).toBe(1);
    expect(settle('head', 'y', 0.0231)).toBe(0.025);
    expect(settle('head', 'x', 0.004)).toBe(0);
    expect(settle('head', 'r', Number.NaN)).toBe(0);
  });
  it('is kept for each animal and each piece by itself, and reset removes it', () => {
    let things = keepFit({}, 'cat', 'cone', { ...PLAIN, y: 0.05 }, 1);
    things = keepFit(things, 'dog', 'cone', { ...PLAIN, s: 1.2 }, 2);
    expect(fitOf(things, 'cat', 'head', 'cone').y).toBe(0.05);
    expect(fitOf(things, 'dog', 'head', 'cone').s).toBe(1.2);
    expect(fitOf(things, 'cat', 'head', 'crown')).toEqual(PLAIN);
    // Another device reads the same.
    expect(fitOf(readThings(JSON.parse(JSON.stringify(things))), 'cat', 'head', 'cone').y).toBe(0.05);
    expect(fitOf(keepFit(things, 'cat', 'cone', { ...PLAIN }, 3), 'cat', 'head', 'cone')).toEqual(PLAIN);
  });
  it('comes with the outfit of whoever wears it', () => {
    let things = wear({ 'buy:1': { v: { g: 'wear_cone', p: 1 }, t: 1 } }, 'cat', 'head', { id: 'cone' }, 2);
    things = keepFit(things, 'cat', 'cone', { ...PLAIN, z: 0.05 }, 3);
    expect(outfit({ ...none, things }, 'cat').head).toEqual({ id: 'cone', f: { ...PLAIN, z: 0.05 } });
  });
});

describe('keeping it out of the body', () => {
  // A flat floor of skin at height 0 that faces up.
  const skin: number[] = [], up: number[] = [];
  for (let x = -10; x <= 10; x++) for (let z = -10; z <= 10; z++) { skin.push(x / 50, 0, z / 50); up.push(0, 1, 0); }
  const body = surface(new Float32Array(skin), new Float32Array(up));
  const cloth = (y: number): Float32Array => new Float32Array([0, y, 0, 0.04, y, 0, 0, y, 0.04, -0.04, y, 0]);
  it('leaves a piece alone that is no deeper than it was made', () => {
    expect(pushOut(body, cloth(0.01), cloth(0.01))).toEqual([0, 0, 0]);
    expect(pushOut(body, cloth(0.01), cloth(0.05))).toEqual([0, 0, 0]);
  });
  it('lifts a piece that was moved into the body', () => {
    const [x, y, z] = pushOut(body, cloth(0.01), cloth(-0.04));
    expect(y).toBeGreaterThan(0.025);
    expect(-0.04 + y).toBeGreaterThan(-0.012);
    expect([x, z]).toEqual([0, 0]);
  });
});
