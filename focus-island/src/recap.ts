/* What a month, a year or the whole time added up to. Everything is counted from the rounds and from what was written down. No page here. */
import { booksOf, pagesOn, type Book } from './books';
import type { Species } from './card';
import { finished } from './jobs';
import { broughtBy, UNLOCKS, type Kind, type Unlock } from './island';
import { FOLK, together } from './pal';
import type { Entry, Save } from './save';
import { back, bySubject, dayKey, daysOf, month, total, week, within, type Dated, type Days } from './stats';
import { under } from './things';

/** The parts of a day, by the hour a round ended. */
export const HOURS = [['เช้า', 4, 11], ['บ่าย', 11, 17], ['เย็น', 17, 21], ['ดึก', 21, 28]] as const;
/** The part of the day most minutes were in, or nothing when no hour is known. */
export function favourite(log: readonly Entry[]): (typeof HOURS)[number][0] | undefined {
  const sum = HOURS.map(() => 0);
  for (const e of log) { if (e.vague) continue; const h = new Date(e.at - (e.min / 2) * 60_000).getHours(), x = h < 4 ? h + 24 : h; sum[HOURS.findIndex(([, a, b]) => x >= a && x < b)]! += e.min; }
  const most = Math.max(...sum);
  return most > 0 ? HOURS[sum.indexOf(most)]![0] : undefined;
}

/** The twelve months of a year, this one or one some years back. */
export function year(days: Days, now: number, years = 0): Dated[][] {
  const d = new Date(now), y = d.getFullYear() - years;
  return Array.from({ length: 12 }, (_, m) => month(days, new Date(y, m, 15, 12).getTime()));
}


/** Six calendar months, counted back from the current half of the year. */
export interface Term { start: number; months: number }
export function semester(days: Days, now: number, ago = 0, term?: Term): Dated[][] {
  const d = new Date(now), first = (term ? term.start : Math.floor(d.getMonth() / 6) * 6) - ago * 6;
  return Array.from({ length: term?.months ?? 6 }, (_, i) => month(days, new Date(d.getFullYear(), first + i, 15, 12).getTime()));
}

export type Opened = Unlock & { /** Nothing when it came before rounds were written down one by one. */ on?: number };
/** When each part of the island was opened. */
export function growth({ rounds, log }: Pick<Save, 'rounds' | 'log'>): Opened[] {
  const before = rounds - log.length;
  return UNLOCKS.filter((u) => u.at <= rounds).map((u) => { const e = log[u.at - before - 1]; return { ...u, ...(e && { on: e.at }) }; });
}

export interface Recap {
  span: 'week' | 'month' | 'semester' | 'year'; from: Date; to: Date; days: Dated[];
  minutes: number; rounds: number; /** Days with a round. */ read: number; /** Minutes of a usual round. */ usual: number;
  best?: Dated; hours: string | undefined; subjects: { sub: string; minutes: number }[];
  jobs: number; books: Book[]; pages: number; unlocks: Opened[]; plants: [Kind, number][]; goals: number; pals: [Species, number][];
  /** Minutes more than the month or year before, or 0. Less is never mentioned. */ more: number;
}
/** One month or one year, `back` of them ago. */
export function recap(save: Save, span: Recap['span'], ago: number, now: number, term?: Term): Recap {
  const { log, things } = save, all = daysOf(log);
  const pick = (n: number): Dated[] => {
    if (span === 'week') return week(all, now, n);
    if (span === 'month') return month(all, now, n);
    return (span === 'semester' ? semester(all, now, n, term) : year(all, now, n)).flat();
  };
  const days = pick(ago), from = days[0]!.date, to = days.at(-1)!.date, some = within(log, from, to), sum = total(days), was = total(pick(ago + 1)).minutes, on = days.filter((d) => d.rounds), a = dayKey(from.getTime()), b = dayKey(to.getTime()), inside = (t: number): boolean => { const k = dayKey(t); return k >= a && k <= b; };
  const plants = new Map<Kind, number>(), first = log.indexOf(some[0]!), offset = save.rounds - log.length;
  some.forEach((_, i) => { const k = broughtBy(save, offset + first + i); plants.set(k, (plants.get(k) ?? 0) + 1); });
  const since = save.pals.since.filter(([t]) => t <= (some[0]?.at ?? 0)).at(-1), shared = together({ ...save.pals, since: since ? [since, ...save.pals.since.filter(([t]) => t > since[0])] : save.pals.since }, some);
  return {
    span, from, to, days, minutes: sum.minutes, rounds: sum.rounds, read: on.length, usual: sum.rounds ? sum.minutes / sum.rounds : 0,
    ...(on.length && { best: on.reduce((x, d) => (d.minutes > x.minutes ? d : x)) }), hours: favourite(some), subjects: bySubject(some),
    jobs: finished(things, a, b), books: booksOf(things).filter((k) => k.done && inside(k.done)), pages: days.reduce((n, d) => n + pagesOn(things, dayKey(d.date.getTime())), 0),
    unlocks: growth(save).filter((u) => u.on !== undefined && inside(u.on)), plants: [...plants].sort((x, y) => y[1] - x[1]),
    goals: under(things, 'won:day:').filter(([d]) => d >= a && d <= b).length, pals: FOLK.map((k): [Species, number] => [k, shared[k]]).filter(([, m]) => m > 0).sort((x, y) => y[1] - x[1]),
    more: was > 0 ? Math.max(0, sum.minutes - was) : 0,
  };
}

export interface Records {
  minutes: number; rounds: number; days: number; since: number; usual: number;
  day: Dated; week: { from: Date; minutes: number }; run: { days: number; to: Date }; round: Entry; hours: string | undefined;
  jobs: number; books: number; goals: { day: number; week: number }; pals: Record<Species, number>;
}
/** The bests of the whole time. Nothing before the first round. */
export function records(save: Save): Records | undefined {
  const { log, things } = save;
  if (!log.length) return undefined;
  const days = daysOf(log), keys = Object.keys(days).sort(), at = (k: string): Date => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8), 12), dated = keys.map((k): Dated => ({ date: at(k), ...days[k]! })), sum = total(dated);
  const weeks = new Map<string, number>();
  let run = 0, most = { days: 0, to: dated[0]!.date };
  dated.forEach((d, i) => {
    const monday = back(d.date.getTime(), (d.date.getDay() + 6) % 7), k = dayKey(monday.getTime());
    weeks.set(k, (weeks.get(k) ?? 0) + d.minutes);
    run = i && dayKey(back(d.date.getTime(), 1).getTime()) === keys[i - 1] ? run + 1 : 1;
    if (run > most.days) most = { days: run, to: d.date };
  });
  const [week, best] = [...weeks].reduce((a, w) => (w[1] > a[1] ? w : a));
  return {
    minutes: sum.minutes, rounds: save.rounds, days: keys.length, since: log[0]!.at, usual: sum.minutes / sum.rounds,
    day: dated.reduce((a, d) => (d.minutes > a.minutes ? d : a)), week: { from: at(week), minutes: best }, run: most, round: log.reduce((a, e) => (e.min > a.min ? e : a)), hours: favourite(log),
    jobs: finished(things, '0000-01-01', '9999-12-31'), books: booksOf(things).filter((b) => b.done).length, goals: { day: under(things, 'won:day:').length, week: under(things, 'won:week:').length }, pals: together(save.pals, log),
  };
}
