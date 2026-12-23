import { describe, expect, it } from 'vitest';
import { begin, drop, due, finish, fresh, hold, left, progress, resume, settle, type Timer } from '../src/timer';

const MIN = 60_000, T0 = 1_800_000_000_000;
const running = (from: Timer = fresh()): Timer => begin(from, 25, 25 * MIN, T0);

describe('time left comes from timestamps', () => {
  it('counts down by the clock, not by ticks', () => {
    const t = running();
    expect(left(t, T0)).toBe(25 * MIN);
    expect(left(t, T0 + 10 * MIN)).toBe(15 * MIN);
    expect(progress(t, T0 + 10 * MIN)).toBeCloseTo(0.4);
  });
  it('is unchanged after a trip through JSON, as on a refresh', () => {
    const t = JSON.parse(JSON.stringify(running())) as Timer;
    expect(left(t, T0 + 7 * MIN)).toBe(18 * MIN);
  });
  it('never leaves the range, even if the system clock moves', () => {
    expect(left(running(), T0 - 60 * MIN)).toBe(25 * MIN);
    expect(left(running(), T0 + 60 * MIN)).toBe(0);
  });
  it('keeps the time left while on hold', () => {
    const t = hold(running(), T0 + 5 * MIN);
    expect(left(t, T0 + 90 * MIN)).toBe(20 * MIN);
    expect(left(resume(t, T0 + 90 * MIN), T0 + 91 * MIN)).toBe(19 * MIN);
  });
});

describe('rounds', () => {
  it('is due only when running and past the end', () => {
    expect(due(running(), T0 + 25 * MIN - 1)).toBe(false);
    expect(due(running(), T0 + 25 * MIN)).toBe(true);
    expect(due(hold(running(), T0), T0 + 99 * MIN)).toBe(false);
    expect(due(fresh(), T0)).toBe(false);
  });
  it('gives three short breaks, then a long one, then starts over', () => {
    let t = fresh();
    const breaks: string[] = [];
    for (let i = 0; i < 8; i++) {
      t = finish(running(t)); breaks.push(t.phase);
      t = finish(begin(t, 5, 5 * MIN, T0));
      expect(t.phase).toBe('focus');
    }
    expect(breaks).toEqual(['short', 'short', 'short', 'long', 'short', 'short', 'short', 'long']);
  });
  it('dropping a focus round keeps the rounds already done', () => {
    const second = running(finish(begin(finish(running()), 5, 5 * MIN, T0)));
    expect(drop(second)).toMatchObject({ phase: 'focus', status: 'idle', cycle: 1 });
  });
  it('dropping a break goes on to focus, and a long one restarts the four', () => {
    expect(drop(finish(running()))).toMatchObject({ phase: 'focus', status: 'idle', cycle: 1 });
    expect(drop({ ...fresh(), phase: 'long', cycle: 4 })).toMatchObject({ phase: 'focus', cycle: 0 });
  });
  it('a break nobody started is over once you come back much later', () => {
    const rest = finish(running());
    expect(settle(rest, T0 + 30 * MIN).phase).toBe('short');
    expect(settle(rest, T0 + 120 * MIN).phase).toBe('focus');
  });
});
