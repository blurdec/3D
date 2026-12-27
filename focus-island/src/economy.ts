/*
 * Shells. What someone has earned is never stored: it follows from the rounds they finished, so nobody can
 * write themselves a balance, and a round that arrives twice pays once. Only purchases are stored, each
 * once and for good. The page and the server run this same file; the server's answer is the one that counts.
 */
import type { Source } from './club';
import config from './economy.json';
import type { GoodId } from './goods';
import { costs, live, takes, type Site } from './site';
import type { Things } from './things';

export interface Rates { minute: number; /** Once for every account, when it is taken out of the notification box. */ hello: number; longest: number; day: number; goal: { day: number; week: number }; least: { day: number; week: number }; milestones: Readonly<Record<string, number>>; /** Stamps that pay: hours read in all, and days with a round, which need not be in a row. */ hours: Readonly<Record<string, number>>; days: Readonly<Record<string, number>>; /** Coming by day after day: a card of 28 days, an ordinary day in each of its weeks, and the days that pay more. Nothing before `from` counts. */ visit: { from: string; card: number; weeks: readonly number[]; big: Readonly<Record<string, number>> } }
export const RATES: Rates = config.rates;
const PRICES: Readonly<Record<string, number>> = config.prices;
/** Nothing when it is not for sale. */
export const priceOf = (g: GoodId): number | undefined => costs(live.site, g);
/** Everything that has a price, in the order of the shelves. What has been sold once must keep its line here. */
export const FOR_SALE = Object.keys(PRICES) as GoodId[];

/** One finished round, as the server keeps it. `day` is the local date where it was done. */
export interface Round { at: number; day: string; min: number; vague?: boolean }
/** Goals that were reached: `day:2026-12-24` or `week:2026-12-21` (a Monday), and how many minutes the goal was. */
export type Won = readonly (readonly [name: string, goal: unknown])[];
export interface Line { at: number; what: 'round' | 'day' | 'week' | 'milestone' | 'hours' | 'days' | 'visit' | 'hello' | 'buy' | 'gift' | 'club'; shells: number; /** Rounds for a milestone, how many hours or days, or how many days in a row. */ n?: number; good?: GoodId; /** What Shell Club paid for. */ of?: Source }

const MINUTE = 60_000, DAY = 86_400_000;
const from = (day: string): number => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
const plus = (day: string, n: number): string => new Date(from(day) + n * DAY).toISOString().slice(0, 10);

/**
 * Everything earned, oldest first. A minute counts once even when two rounds cover it, a day has only so many
 * minutes, and nothing in the future counts. `loose` leaves the first of these out, for five-second test rounds.
 */
export function income(rounds: readonly Round[], won: Won, now: number, rates: Rates = RATES, loose = false): Line[] {
  const out: Line[] = [], days = new Map<string, { min: number; at: number }>();
  const marks = Object.entries(rates.hours).map(([h, pay]) => [Number(h), pay] as const).sort((a, b) => a[0] - b[0]), seen = new Set<string>();
  let last = -Infinity, n = 0, all = 0, k = 0;
  for (const r of [...rounds].sort((a, b) => a.at - b.at)) {
    if (r.at > now + 10 * MINUTE) continue;
    // Half a minute of grace: rounds are kept in whole minutes.
    const gap = r.vague || loose ? Infinity : Math.floor((r.at - last) / MINUTE + 0.5), d = days.get(r.day) ?? { min: 0, at: 0 };
    const min = Math.max(0, Math.floor(Math.min(r.min, rates.longest, gap, rates.day - d.min)));
    last = Math.max(last, r.at); days.set(r.day, { min: d.min + min, at: r.at });
    if (min) out.push({ at: r.at, what: 'round', shells: min * rates.minute });
    if (min || r.vague) { const bonus = rates.milestones[String(++n)]; if (bonus) out.push({ at: r.at, what: 'milestone', shells: bonus, n }); }
    if ((min || r.vague) && !seen.has(r.day)) { seen.add(r.day); const pay = rates.days[String(seen.size)]; if (pay) out.push({ at: r.at, what: 'days', shells: pay, n: seen.size }); }
    for (all += min; k < marks.length && all >= marks[k]![0] * 60; k++) out.push({ at: r.at, what: 'hours', shells: marks[k]![1], n: marks[k]![0] });
  }
  for (const [name, goal] of won) {
    const m = /^(day|week):(\d{4}-\d\d-\d\d)$/.exec(name), span = m?.[1] as 'day' | 'week' | undefined, day = m?.[2];
    if (!span || !day || typeof goal !== 'number' || goal < rates.least[span] || Number.isNaN(from(day)) || (span === 'week' && new Date(from(day)).getUTCDay() !== 1)) continue;
    const list = Array.from({ length: span === 'day' ? 1 : 7 }, (_, i) => days.get(plus(day, i))).filter((d) => d !== undefined);
    if (list.reduce((s, d) => s + d.min, 0) >= goal) out.push({ at: Math.max(...list.map((d) => d.at)), what: span, shells: rates.goal[span] });
  }
  return out.sort((a, b) => a.at - b.at);
}
export const dayAfter = plus;
/** What the nth day in a row pays. After the last day of a card a new card begins. */
export const visitPay = (n: number, { visit: v }: Rates = RATES): number => { const on = ((n - 1) % v.card) + 1; return v.big[String(on)] ?? v.weeks[Math.floor((on - 1) / 7)] ?? 0; };
/** Shells for coming by, a line for each day. A day counts once, not before it has begun somewhere on earth, and a gap begins a new card. */
export function visits(came: readonly (readonly [day: string, at: number])[], now: number, rates: Rates = RATES): Line[] {
  const days = new Map(came.filter(([d]) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(from(d)) && plus(d, 0) === d && d >= rates.visit.from && from(d) <= now + 14 * 60 * MINUTE));
  let n = 0, last = '';
  return [...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([d, at]) => { n = last && plus(last, 1) === d ? n + 1 : 1; last = d; return { at, what: 'visit' as const, shells: visitPay(n, rates), n }; });
}
export const sum = (lines: readonly Line[]): number => lines.reduce((s, l) => s + l.shells, 0);

/** A receipt. `p` is what was paid, so an old purchase keeps its price. */
export interface Bought { g: GoodId; p: number }
export const readBought = (v: unknown): Bought | undefined => { const b = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>; return typeof b.g === 'string' && Object.hasOwn(PRICES, b.g) && typeof b.p === 'number' && Number.isInteger(b.p) && b.p >= 0 ? { g: b.g as GoodId, p: b.p } : undefined; };
/** A receipt the server can take now: a thing that is for sale, at the price it has there. */
export const fair = (v: unknown, site: Site = live.site, now = Date.now()): Bought | undefined => { const b = readBought(v); return b && takes(site, b.g, b.p, now) && Object.keys(v as object).length === 2 ? b : undefined; };
export const BUY = 'buy:', WON = 'won:', CAME = 'came:';
/** The welcome present was taken. One name for one account, so it pays once however often it is sent, and what is written there does not matter. */
export const HELLO = 'hello:shells';
export const hello = (at: number): Line => ({ at, what: 'hello', shells: RATES.hello });
export const receipts = (all: Things): (Bought & { id: string; at: number })[] => Object.entries(all).flatMap(([k, x]) => { const b = k.startsWith(BUY) ? readBought(x.v) : undefined; return b ? [{ ...b, id: k.slice(BUY.length), at: x.t }] : []; });
