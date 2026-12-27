/*
 * The round in progress. A running round is only the moment it ends, so switching tabs, sleeping
 * or refreshing cannot make it drift: the time left is always worked out from the clock.
 */

export type Phase = 'focus' | 'short' | 'long';

export interface Timer {
  phase: Phase;
  status: 'idle' | 'running' | 'paused';
  /** Minutes this round counts for in the statistics. */
  minutes: number;
  /** How long the round lasts, ms. */
  length: number;
  /** When a running round ends, epoch ms. While idle: when the last one ended. */
  endsAt: number;
  /** Time left while on hold, ms. */
  held: number;
  /** Focus rounds finished since the last long break, 0–4. */
  cycle: number;
  /** Counting up: it ends when someone says so, or after `LONGEST`. */
  up?: true;
  /** Counting down once: no break follows, and it is not one of the four. */
  solo?: true;
}

export const CYCLE = 4;
/** Minutes a round that counts up may last, and the least that counts as a round. */
export const LONGEST = 180, LEAST = 5;
const STALE_BREAK = 60 * 60_000;

export const fresh = (): Timer => ({ phase: 'focus', status: 'idle', minutes: 0, length: 0, endsAt: 0, held: 0, cycle: 0 });

export function begin({ up: _, solo: __, ...t }: Timer, minutes: number, length: number, now: number, way: 'up' | 'solo' | '' = ''): Timer {
  return { ...t, status: 'running', minutes, length, endsAt: now + length, held: 0, ...(way && { [way]: true as const }) };
}

export const hold = (t: Timer, now: number): Timer => ({ ...t, status: 'paused', held: left(t, now) });
export const resume = (t: Timer, now: number): Timer => ({ ...t, status: 'running', endsAt: now + t.held, held: 0 });

export const left = (t: Timer, now: number): number =>
  t.status === 'paused' ? t.held : Math.min(t.length, Math.max(0, t.endsAt - now));

/** How much of the round is behind you, ms. */
export const passed = (t: Timer, now: number): number => (t.status === 'idle' ? 0 : t.length - left(t, now));

/** 0 at the start of the round, 1 at its end. */
export const progress = (t: Timer, now: number): number =>
  t.status === 'idle' || !t.length ? 0 : 1 - left(t, now) / t.length;

/** A round that counted up, ended now: what it was worth, or nothing when it was too short. `minute` is how long a minute lasts. */
export function wrap(t: Timer, now: number, minute: number): Timer | undefined {
  const minutes = Math.min(LONGEST, Math.floor(passed(t, now) / minute));
  return minutes >= LEAST ? { ...t, minutes, length: minutes * minute, endsAt: now, held: 0 } : undefined;
}

export const due = (t: Timer, now: number): boolean => t.status === 'running' && now >= t.endsAt;

export function finish({ up: _, solo, ...t }: Timer): Timer {
  if (t.phase !== 'focus' || solo) return drop(t);
  const cycle = t.cycle + 1;
  return { ...t, status: 'idle', phase: cycle >= CYCLE ? 'long' : 'short', cycle };
}

/** Give up a focus round, or skip a break. Either way focus comes next. */
export const drop = ({ up: _, solo: __, ...t }: Timer): Timer =>
  ({ ...t, phase: 'focus', status: 'idle', held: 0, cycle: t.phase === 'long' ? 0 : t.cycle });

/** A break that was never started has happened anyway once an hour has gone by. */
export const settle = (t: Timer, now: number): Timer =>
  t.phase !== 'focus' && t.status === 'idle' && now - t.endsAt > STALE_BREAK ? drop(t) : t;
