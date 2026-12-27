/*
 * Coming by every day. Each day the island is opened gets one mark, `came:2026-12-26`, and the shells follow from the
 * marks (economy.ts visits), so a second tab, a second phone or a reload never pays twice. A day that was missed starts
 * the card again from its first day. What was earned stays. No page here.
 */
import { CAME, dayAfter, RATES, visitPay, visits, type Line } from './economy';
import { dayKey } from './stats';
import { put, type Things } from './things';

/** The days someone came, and when. */
export const cameOn = (all: Things): [day: string, at: number][] => Object.entries(all).flatMap(([k, x]): [string, number][] => (k.startsWith(CAME) && x.v !== null ? [[k.slice(CAME.length), x.t]] : []));
/** What coming by has paid. */
export const came = (all: Things, now: number): Line[] => visits(cameOn(all), now);
/** Marks today, once. Nothing when it has its mark. */
export function mark(all: Things, now: number): Things | undefined {
  const name = CAME + dayKey(now);
  return all[name]?.v ? undefined : put(all, name, 1, now);
}

export interface Cell { /** Day on the card, 1 to 28. */ n: number; pay: number; big: boolean; got: boolean; today: boolean }
export interface Streak { /** Days in a row, today included. */ days: number; /** What today paid. */ pay: number; cells: readonly Cell[]; /** The next day that pays more. */ next: { in: number; pay: number } }
/** Where someone is on the card. When today has no mark yet, it shows the days up to yesterday. */
export function streak(all: Things, now: number): Streak {
  const days = new Set(cameOn(all).map(([d]) => d)), today = dayKey(now), here = days.has(today), { card, big } = RATES.visit;
  let n = 0;
  for (let d = here ? today : dayAfter(today, -1); days.has(d) && d >= RATES.visit.from; d = dayAfter(d, -1)) n++;
  // The 28th day stays on its own card for as long as it lasts.
  const on = n ? ((n - 1) % card) + 1 : 0, start = !here && on === card ? 0 : on, isBig = (i: number): boolean => Object.hasOwn(big, String(i));
  const cells = Array.from({ length: card }, (_, i): Cell => ({ n: i + 1, pay: visitPay(i + 1), big: isBig(i + 1), got: i + 1 < start || (!here && i < start), today: here && i + 1 === start }));
  let ahead = 1; while (!isBig(((start + ahead - 1) % card) + 1)) ahead++;
  return { days: n, pay: here ? visitPay(on) : 0, cells, next: { in: ahead, pay: visitPay(((start + ahead - 1) % card) + 1) } };
}
