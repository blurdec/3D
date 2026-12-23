import type { Day } from './save';

/** The local date of a moment, like 2026-12-23. */
export function dayKey(ms: number): string {
  const d = new Date(ms), two = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Count one finished focus round on the day it ended. */
export function log(days: Record<string, Day>, ended: number, minutes: number): Record<string, Day> {
  const key = dayKey(ended), was = days[key] ?? { minutes: 0, rounds: 0 };
  return { ...days, [key]: { minutes: was.minutes + minutes, rounds: was.rounds + 1 } };
}

const back = (now: number, n: number): Date => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 12); };

/** Days in a row with at least one round. Today counts once it has one, and does not break the row before it ends. */
export function streak(days: Record<string, Day>, now: number): number {
  const did = (n: number): boolean => (days[dayKey(back(now, n).getTime())]?.rounds ?? 0) > 0;
  let n = did(0) ? 0 : 1, count = 0;
  while (did(n)) { n++; count++; }
  return count;
}

export interface WeekDay extends Day { date: Date }
/** Today and the six days before it, oldest first. */
export const week = (days: Record<string, Day>, now: number): WeekDay[] =>
  [6, 5, 4, 3, 2, 1, 0].map((n) => { const date = back(now, n); return { date, ...(days[dayKey(date.getTime())] ?? { minutes: 0, rounds: 0 }) }; });

/** Top of the chart, in minutes: a round number that halves into another. */
export const scale = (most: number): number => [60, 120, 180, 240, 360, 480, 600, 720, 960].find((t) => most <= t) ?? 1440;
