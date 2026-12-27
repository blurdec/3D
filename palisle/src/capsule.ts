/*
 * Notes to oneself that stay shut until a day comes, kept as `jar:<id>` { m, at, to, seen? }.
 * No page here.
 */
import { dayKey } from './stats';
import { get, put, under, type Things } from './things';

export const JAR = { text: 1200, count: 60, /** Years ahead at most. */ years: 10 } as const;
export interface Jar { id: string; text: string; /** When it was closed. */ at: number; /** The local day it opens. */ to: string; /** When it was read. */ seen?: number }
const NAME = 'jar:', DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export function readJar(id: string, v: unknown): Jar | undefined {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return typeof o.m === 'string' && o.m && typeof o.at === 'number' && typeof o.to === 'string' && DAY.test(o.to) ? { id, text: o.m.slice(0, JAR.text), at: o.at, to: o.to, ...(typeof o.seen === 'number' && { seen: o.seen }) } : undefined;
}
/** All of them, the one that opens soonest first. */
export const jars = (all: Things): Jar[] => under(all, NAME).flatMap(([id, v]) => readJar(id, v) ?? []).sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : a.at - b.at));
export const ripe = (j: Jar, now: number): boolean => j.to <= dayKey(now);
/** Ready, and nobody has looked yet. */
export const waiting = (all: Things, now: number): Jar[] => jars(all).filter((j) => !j.seen && ripe(j, now));

const date = (y: number, m: number, d: number): string => dayKey(new Date(y, m, d, 12).getTime());
/** The first and the last day someone may choose. */
export const reach = (now: number): readonly [string, string] => { const d = new Date(now); return [date(d.getFullYear(), d.getMonth(), d.getDate() + 1), date(d.getFullYear() + JAR.years, d.getMonth(), d.getDate())]; };
/** Some months ahead, on the last day of the month when that one is shorter. */
export function ahead(now: number, months: number): string { const d = new Date(now), y = d.getFullYear(), m = d.getMonth() + months; return date(y, m, Math.min(d.getDate(), new Date(y, m + 1, 0).getDate())); }

/** Close one. Nothing when it has no words, the day is not one that can be chosen, or there are too many. */
export function bury(all: Things, id: string, text: string, to: string, now: number): Things | undefined {
  const m = text.trim().slice(0, JAR.text), [first, last] = reach(now);
  return m && DAY.test(to) && to >= first && to <= last && jars(all).length < JAR.count ? put(all, NAME + id, { m, at: now, to }, now) : undefined;
}
/** Look inside. It stays shut before its day. */
export function unseal(all: Things, id: string, now: number): Things | undefined {
  const j = readJar(id, get(all, NAME + id));
  return j && ripe(j, now) ? (j.seen ? all : put(all, NAME + id, { m: j.text, at: j.at, to: j.to, seen: now }, now)) : undefined;
}
export const toss = (all: Things, id: string, now: number): Things => put(all, NAME + id, null, now);
export const untoss = (all: Things, j: Jar, now: number): Things => put(all, NAME + j.id, { m: j.text, at: j.at, to: j.to, ...(j.seen && { seen: j.seen }) }, now);
