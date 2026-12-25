import { describe, expect, it } from 'vitest';
import { empty } from '../src/save';
import { put } from '../src/things';
import { stepOf, STEPS, wantsTour } from '../src/tour';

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
});
