/* How much someone wants to read. Reaching a goal is celebrated; missing one is never mentioned. */
import type { Day } from './save';
import { back, dayKey } from './stats';
import { get, type Things } from './things';

export const SPANS = { day: 'วันนี้', week: 'สัปดาห์นี้', month: 'เดือนนี้' } as const;
export type Span = keyof typeof SPANS;
/** The most minutes that make sense, and how far one step goes. */
export const REACH: Record<Span, readonly [most: number, step: number]> = { day: [720, 30], week: [5040, 60], month: [21_600, 300] };

/** Minutes wanted, or 0 for no goal. */
export function goalOf(things: Things, span: Span): number { const v = (span==='week' ? get(things, weekGoalKey()) : undefined) ?? get(things, `goal:${span}`); return typeof v === 'number' && Number.isFinite(v) ? Math.min(REACH[span][0], Math.max(0, Math.round(v))) : 0; }
export const weekGoalKey = (now = Date.now()): string => `goal:week:${daysIn('week',now).at(-1)}`;
/** The days that count: today, since Monday, or since the first. */
export function daysIn(span: Span, now: number): string[] {
  const d = new Date(now), n = span === 'day' ? 1 : span === 'week' ? ((d.getDay() + 6) % 7) + 1 : d.getDate();
  return Array.from({ length: n }, (_, i) => dayKey(back(now, i).getTime()));
}
export const doneIn = (days: Readonly<Record<string, Day>>, span: Span, now: number): number => daysIn(span, now).reduce((sum, k) => sum + (days[k]?.minutes ?? 0), 0);
/** The goals that this one round reached. */
export function reached(things: Things, days: Readonly<Record<string, Day>>, minutes: number, now: number): Span[] {
  return (Object.keys(SPANS) as Span[]).filter((s) => { const goal = goalOf(things, s), done = doneIn(days, s, now); return goal > 0 && done >= goal && done - minutes < goal; });
}
