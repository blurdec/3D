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
