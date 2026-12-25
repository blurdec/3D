/*
 * The island has weather of its own. Nobody is asked where they are: it follows from the date alone, so every
 * device of one person shows the same sky. The chances are in seasons.json. No page and no Three.js here.
 */
import config from './seasons.json';
import { get, put, type Things } from './things';

export const KINDS = { sunny: 'แดด', cloudy: 'เมฆ', rainy: 'ฝน', snowy: 'หิมะ' } as const;
export type Kind = keyof typeof KINDS;
/** Each from 0 to 1. */
export interface Air { cloud: number; rain: number; snow: number; /** A rainbow. */ bow: number }
/** Chances in a hundred of cloud, rain and snow. */
export type Odds = readonly number[];

/** Hours that one kind of weather lasts, and minutes it takes to turn into the next. */
const SPAN = 3, TURNS = 20, MINUTE = 60_000;
const AIR: Record<Kind, Air> = { sunny: { cloud: 0, rain: 0, snow: 0, bow: 0 }, cloudy: { cloud: 0.7, rain: 0, snow: 0, bow: 0 }, rainy: { cloud: 0.9, rain: 1, snow: 0, bow: 0 }, snowy: { cloud: 0.55, rain: 0, snow: 1, bow: 0 } };
/** The same number for the same span, evenly spread from 0 to 1. */
function chance(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; x = Math.imul(x, 0x27d4eb2f);
  return ((x ^ (x >>> 15)) >>> 0) / 2 ** 32;
}
/** Counted in local time, so a new span begins on the clock. */
const spanOf = (d: Date): number => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000) * (24 / SPAN) + Math.floor(d.getHours() / SPAN);
export const usual = (month: number): Odds => config.weather.months[month]!;
export function kindAt(now: number, odds?: Odds): Kind {
  const d = new Date(now), [cloudy = 0, rainy = 0, snowy = 0] = odds ?? usual(d.getMonth()), roll = chance(spanOf(d)) * 100;
  return roll < rainy ? 'rainy' : roll < rainy + snowy ? 'snowy' : roll < rainy + snowy + cloudy ? 'cloudy' : 'sunny';
}
/** What the sky is most of a day, between six in the morning and nine at night. */
export function dayKind(day: Date, odds: (at: number) => Odds | undefined = () => undefined, choice?: Kind): Kind {
  if (choice) return choice;
  const n = new Map<Kind, number>();
  for (const h of [6, 9, 12, 15, 18]) { const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, 30).getTime(), k = kindAt(at, odds(at)); n.set(k, (n.get(k) ?? 0) + 1); }
  return [...n].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}
const ease = (t: number): number => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
/** The sky at this moment. `odds` says the chances on a day, `choice` keeps one kind for good. */
export function airAt(now: number, odds: (at: number) => Odds | undefined = () => undefined, choice?: Kind): Air {
  if (choice) return AIR[choice];
  const d = new Date(now), into = (d.getHours() % SPAN) * 60 + d.getMinutes() + d.getSeconds() / 60, before = now - (into + 1) * MINUTE;
  const is = kindAt(now, odds(now)), was = kindAt(before, odds(before)), a = AIR[was], b = AIR[is], t = ease(into / TURNS), mix = (x: number, y: number): number => x + (y - x) * t;
  // A rainbow stands for a while after the rain has gone.
  const bow = was === 'rainy' && is === 'sunny' ? ease((into - TURNS * 0.5) / 12) * (1 - ease((into - 50) / 25)) : 0;
  return { cloud: mix(a.cloud, b.cloud), rain: mix(a.rain, b.rain), snow: mix(a.snow, b.snow), bow };
}

const NAME = 'town:sky';
export const isKind = (v: unknown): v is Kind => typeof v === 'string' && Object.hasOwn(KINDS, v);
/** The sky someone keeps, or nothing when the island decides. */
export const skyOf = (all: Things): Kind | undefined => { const v = get(all, NAME); return isKind(v) ? v : undefined; };
export const keepSky = (all: Things, k: Kind | undefined, now: number): Things => put(all, NAME, k ?? null, now);
