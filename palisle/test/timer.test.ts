import { describe, expect, it } from 'vitest';
import { begin, drop, due, finish, fresh, hold, left, LONGEST, passed, progress, resume, settle, type Timer, wrap, LEAST } from '../src/timer';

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

describe('counting up', () => {
  const up = (): Timer => begin(fresh(), LONGEST, LONGEST * MIN, T0, 'up');
  it('counts by the clock, through a pause', () => {
    const t = hold(up(), T0 + 20 * MIN);
    expect(passed(t, T0 + 90 * MIN)).toBe(20 * MIN);
    expect(passed(resume(t, T0 + 90 * MIN), T0 + 95 * MIN)).toBe(25 * MIN);
    expect(passed(fresh(), T0)).toBe(0);
  });
  it('ends by itself in the end, and the next round counts down unless asked again', () => {
    expect(due(up(), T0 + LONGEST * MIN)).toBe(true);
    expect(finish(up()).phase).toBe('short');
    expect(begin(finish(up()), 5, 5 * MIN, T0).up).toBeUndefined();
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

describe('a round that counts up, ended by hand', () => {
  const up = begin(fresh(), LONGEST, LONGEST * MIN, T0, 'up');
  it('is worth the whole minutes that went by', () => {
    const done = wrap(up, T0 + 42.9 * MIN, MIN)!;
    expect(done).toMatchObject({ minutes: 42, length: 42 * MIN, endsAt: T0 + 42.9 * MIN });
    const next = finish(done); expect(next).toMatchObject({ phase: 'short', status: 'idle', cycle: 1 }); expect('up' in next).toBe(false);
  });
  it('does not count the time on hold', () => {
    const held = hold(up, T0 + 10 * MIN);
    expect(wrap(held, T0 + 90 * MIN, MIN)!.minutes).toBe(10);
    expect(wrap(resume(held, T0 + 90 * MIN), T0 + 95 * MIN, MIN)!.minutes).toBe(15);
  });
  it('is no round before the least, and never more than the most', () => {
    expect(wrap(up, T0 + (LEAST - 0.01) * MIN, MIN)).toBeUndefined(); expect(wrap(up, T0 + LEAST * MIN, MIN)!.minutes).toBe(LEAST);
    expect(wrap(up, T0 + 9000 * MIN, MIN)!.minutes).toBe(LONGEST);
  });
});

describe('counting down once', () => {
  const solo = (): Timer => begin({ ...fresh(), cycle: 2 }, 45, 45 * MIN, T0, 'solo');
  it('is followed by no break and is not one of the four', () => { expect(finish(solo())).toEqual({ ...solo(), solo: undefined, status: 'idle', phase: 'focus', cycle: 2 }); expect(finish(solo())).not.toHaveProperty('solo'); });
  it('leaves no trace in the round after it', () => { expect(begin(drop(solo()), 25, 25 * MIN, T0).solo).toBeUndefined(); expect(begin(solo(), 25, 25 * MIN, T0, 'up')).toMatchObject({ up: true }); });
});
