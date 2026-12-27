import type { Day, Entry } from './save';

/** The local date of a moment, like 2026-12-23. */
export function dayKey(ms: number): string {
  const d = new Date(ms), two = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Write down one finished focus round. The moment it ended names it, so no two share one. */
export function note(log: readonly Entry[], ended: number, min: number, sub: string, job = ''): Entry[] {
  let at = ended;
  while (log.some((e) => e.at === at)) at++;
  return [...log, { at, min, sub, ...(job && { job }) }].sort((a, b) => a.at - b.at);
}

export type Days = Readonly<Record<string, Day>>;
const added = new WeakMap<readonly Entry[], Days>();
/** Minutes and rounds of each local day, counted on the day a round ended. */
export function daysOf(log: readonly Entry[]): Days {
  let days = added.get(log) as Record<string, Day> | undefined;
  if (!days) {
    days = {};
    for (const e of log) { const d = (days[dayKey(e.at)] ??= { minutes: 0, rounds: 0 }); d.minutes += e.min; d.rounds++; }
    added.set(log, days);
  }
  return days;
}

const NONE: Day = { minutes: 0, rounds: 0 };
/** Noon of the day `n` days before a moment. Noon, so a clock change never lands on another date. */
export const back = (now: number, n: number): Date => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 12); };

/** Days in a row with at least one round. Today counts once it has one, and does not break the row before it ends. */
export function streak(days: Days, now: number): number {
  const did = (n: number): boolean => (days[dayKey(back(now, n).getTime())]?.rounds ?? 0) > 0;
  let n = did(0) ? 0 : 1, count = 0;
  while (did(n)) { n++; count++; }
  return count;
}

export interface Dated extends Day { date: Date }
const dated = (days: Days, date: Date): Dated => ({ date, ...(days[dayKey(date.getTime())] ?? NONE) });
/** Seven days, oldest first: the last ends today, and each step back ends a week earlier. */
export const week = (days: Days, now: number, weeks = 0): Dated[] => [6, 5, 4, 3, 2, 1, 0].map((n) => dated(days, back(now, n + weeks * 7)));
/** Every day of this month, or of one some months back. */
export function month(days: Days, now: number, months = 0): Dated[] {
  const d = new Date(now), y = d.getFullYear(), m = d.getMonth() - months;
  return Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => dated(days, new Date(y, m, i + 1, 12)));
}
export const total = (days: readonly Day[]): Day => days.reduce<Day>((s, d) => ({ minutes: s.minutes + d.minutes, rounds: s.rounds + d.rounds }), NONE);

/** How dark a day is on the calendar, 0–4: nothing, under 1 hour, under 2, under 4, and more. */
export const depth = (minutes: number): number => (minutes <= 0 ? 0 : minutes < 60 ? 1 : minutes < 120 ? 2 : minutes < 240 ? 3 : 4);

/** The rounds that ended from one local day through another. */
export const within = (log: readonly Entry[], from: Date, to: Date): Entry[] => {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime(), b = new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1).getTime();
  return log.filter((e) => e.at >= a && e.at < b);
};
/** Minutes for each subject, most first. */
export function bySubject(log: readonly Entry[]): { sub: string; minutes: number }[] {
  const sum = new Map<string, number>();
  for (const e of log) sum.set(e.sub, (sum.get(e.sub) ?? 0) + e.min);
  return [...sum].map(([sub, minutes]) => ({ sub, minutes })).filter((s) => s.minutes > 0).sort((a, b) => b.minutes - a.minutes);
}

export interface Slot { sub: string; /** 0–1 of the ten minutes. */ full: number }
/**
 * A day in steps of ten minutes, 24 × 6. A round is drawn as the minutes right before it ended,
 * so one that was paused looks later than it began. Rounds whose hour is not known are left out.
 */
export function slots(log: readonly Entry[], day: Date): (Slot | undefined)[] {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime(), step = 600_000, out: (Slot | undefined)[] = Array.from({ length: 144 }, () => undefined);
  for (const e of log) {
    if (e.vague) continue;
    const a = e.at - e.min * 60_000 - start, b = e.at - start;
    for (let i = Math.max(0, Math.floor(a / step)); i < 144 && i * step < b; i++) {
      const full = (Math.min(b, (i + 1) * step) - Math.max(a, i * step)) / step, was = out[i];
      out[i] = { sub: was && was.full > full ? was.sub : e.sub, full: Math.min(1, full + (was?.full ?? 0)) };
    }
  }
  return out;
}

/** Top of the chart, in minutes: a round number that halves into another. */
export const scale = (most: number): number => [60, 120, 180, 240, 360, 480, 600, 720, 960].find((t) => most <= t) ?? 1440;

/** 135 → "2 ชม. 15 นาที". */
export function long(minutes: number): string {
  const m = Math.round(minutes), h = Math.floor(m / 60);
  return [h ? `${h.toLocaleString('th-TH')} ชม.` : '', m % 60 || !h ? `${m % 60} นาที##short` : ''].filter(Boolean).join(' ');
}
