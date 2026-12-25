import { describe, expect, it } from 'vitest';
import { empty } from '../src/save';
import { put } from '../src/things';
import { goalOf, REACH } from '../src/goals';
import { RANGE } from '../src/save';
import { AIMS, isAim, stepOf, STEPS, wantsDoor, wantsTour } from '../src/tour';

const now = Date.UTC(2026, 11, 25);
describe('the first walk', () => {
  it('takes along whoever has done nothing yet, and picks up where they stopped', () => {
    const s = empty();
    expect(wantsTour(s)).toBe(true);
    const half = { ...s, things: put(s.things, 'tour', 3, now) };
    expect(wantsTour(half)).toBe(true);
    expect(stepOf(half.things)).toBe(3);
  });
  it('never asks anyone twice, nor anyone who was here before', () => {
    const s = empty();
    expect(wantsTour({ ...s, things: put(s.things, 'tour', 'done', now) })).toBe(false);
    expect(wantsTour({ ...s, things: put(s.things, 'town:name', 'เกาะ', now) })).toBe(false);
    expect(wantsTour({ ...s, rounds: 1 })).toBe(false);
    expect(wantsTour({ ...s, rounds: 1, things: put(s.things, 'tour', 2, now) })).toBe(false);
    expect(wantsTour({ ...s, timer: { ...s.timer, status: 'running' } })).toBe(false);
  });
  it('does not trust a step that is not there', () => {
    for (const v of [STEPS.length, -1, 1.5, 'x', null]) expect(stepOf(put({}, 'tour', v as number, now))).toBeUndefined();
  });
  it('is not put off by what the island writes down itself', () => {
    const s = empty(), seen = { ...s, things: put(put(s.things, 'bell:seen', now, now), 'find:cloud', now, now) };
    expect(wantsTour(seen)).toBe(true); expect(wantsDoor(seen, false)).toBe(true);
  });
  it('sets times and a goal that the settings allow', () => {
    for (const a of Object.values(AIMS)) {
      for (const k of ['focus', 'short', 'long'] as const) { expect(a[k]).toBeGreaterThanOrEqual(RANGE[k][0]); expect(a[k]).toBeLessThanOrEqual(RANGE[k][1]); }
      expect(goalOf(put({}, 'goal:day', a.day, now), 'day')).toBe(a.day); expect(a.day % REACH.day[1]).toBe(0);
    }
    expect(isAim('exam')).toBe(true); for (const v of ['toString', '', 1, undefined]) expect(isAim(v)).toBe(false);
  });
});

describe('the page at the door', () => {
  it('is for whoever is not signed in and has not begun', () => {
    const s = empty();
    expect(wantsDoor(s, false)).toBe(true);
    expect(wantsDoor(s, true)).toBe(false);
    expect(wantsDoor({ ...s, things: put(s.things, 'tour', 0, now) }, false)).toBe(false);
    expect(wantsDoor({ ...s, things: put(s.things, 'tour', 'done', now) }, false)).toBe(false);
    expect(wantsDoor({ ...s, rounds: 3 }, false)).toBe(false);
  });
});
