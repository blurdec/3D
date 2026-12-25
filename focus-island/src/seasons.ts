/*
 * Festivals. When each one is, what it gives and what it puts on the island is all in seasons.json, so a date can
 * change without touching any code. Minutes someone focused while a festival was on earn its gifts, one after another,
 * and the same things are in the shop all year: nobody has to come on a certain day. What was earned is kept as
 * `got:<festival><year>:<good>`, and stays whatever the file says later. No page and no Three.js here.
 */
import { lastTime } from './temper';
import config from './seasons.json';
import { isCloth, type ClothId } from './clothes';
import { good$, isGood, stands, type GoodId } from './goods';
import type { Save } from './save';
import { get, put, under, type Things } from './things';
import type { Site } from './site';
import { english, inTongue } from './tongue';
import type { Odds } from './weather';

export interface Festival {
  on: boolean;
  /** The first and the last day, as month and day. Or the days of each year it is known for. Or how many days from a birthday. */
  from?: string; to?: string; dates?: Readonly<Record<string, readonly string[]>>; days?: number;
  name: string; say: string;
  gifts: readonly GoodId[]; hat: ClothId; show: readonly GoodId[];
  falls?: 'heart' | 'petal' | 'leaf' | 'paper'; tones?: readonly string[];
  night?: 'bats' | 'lanterns' | 'fireworks';
  weather?: Odds;
}
export type FestId = keyof typeof config.festivals;
const FILE = inTongue(config.festivals) as unknown as Readonly<Record<FestId, Festival>>;
/** The ones in the file, as the office left them, and after them the ones the office made. */
export const FESTIVALS: Record<FestId, Festival> = { ...FILE };
export const FEST_IDS = Object.keys(FILE) as FestId[];
/** Takes over what the office changed. One it made and took away again stays until the page is opened anew, but is off. */
export function tune({ moved, made }: Site): void {
  for (const id of FEST_IDS) FESTIVALS[id] = FILE[id] ? { ...FILE[id], ...moved[id], ...(FILE[id].dates && { dates: { ...FILE[id].dates, ...moved[id]?.dates } }) } : { ...FESTIVALS[id], on: false };
  for (const m of made) {
    const id = m.id as FestId, { title: name, body: say } = (english && m.en) || m, like = Object.values(FILE).find((f) => m.falls && f.falls === m.falls);
    FESTIVALS[id] = { on: m.on, dates: { [m.from.slice(0, 4)]: [m.from.slice(5), m.to.slice(5)] }, name, say, gifts: m.gifts as GoodId[], hat: m.hat as ClothId, show: (m.gifts as GoodId[]).filter(stands).slice(0, 4), ...(like && { falls: like.falls!, tones: like.tones! }) };
    if (!FEST_IDS.includes(id)) FEST_IDS.push(id);
  }
}
/** One festival in one year. `to` is the midnight after its last day. */
export interface Fest { id: FestId; year: number; from: number; to: number }

const DAY = 86_400_000;
const midnight = (year: number, day: string, more = 0): number => { const [m, d] = day.split('-').map(Number); return new Date(year, m! - 1, d! + more).getTime(); };
/** This festival in the year it begins in. Nothing when it is off, or when nobody knows its day yet. */
function inYear(id: FestId, year: number, born?: string): Fest | undefined {
  const f = FESTIVALS[id];
  if (!f.on) return undefined;
  if (f.days) { if (!born) return undefined; const at = new Date(lastTime(born, new Date(year, 11, 31, 23).getTime())); return { id, year, from: midnight(year, `${at.getMonth() + 1}-${at.getDate()}`), to: midnight(year, `${at.getMonth() + 1}-${at.getDate()}`, f.days) }; }
  const [from, to] = f.dates ? f.dates[year] ?? [] : [f.from, f.to];
  return from && to ? { id, year, from: midnight(year, from), to: midnight(to < from ? year + 1 : year, to, 1) } : undefined;
}
/** Every festival of the year before, this year and the next, by the day it begins. */
export function calendar(now: number, born?: string): Fest[] {
  const y = new Date(now).getFullYear();
  return [y - 1, y, y + 1].flatMap((year) => FEST_IDS.flatMap((id) => inYear(id, year, born) ?? [])).sort((a, b) => a.from - b.from);
}
/** What is on right now. A birthday comes first, then whatever comes first in the file. */
export const current = (now: number, born?: string): Fest[] => calendar(now, born).filter((f) => f.from <= now && now < f.to).sort((a, b) => FEST_IDS.indexOf(a.id) - FEST_IDS.indexOf(b.id));
/** The next ones, soonest first. */
export const coming = (now: number, born: string | undefined, n: number): Fest[] => calendar(now, born).filter((f) => f.from > now).slice(0, n);
/** Days until it is over, today included. */
export const daysLeft = (f: Fest, now: number): number => Math.max(1, Math.round((f.to - new Date(now).setHours(0, 0, 0, 0)) / DAY));
/** The chances of each weather on a day. A festival may want its own. */
export const oddsFor = (born?: string) => (at: number): Odds | undefined => current(at, born).map((f) => FESTIVALS[f.id].weather).find((w) => w);

const GOT = 'got:';
/** Can this be a gift at all? Whatever was earned once stays, even when a festival gives something else later. */
export const festive = (g: GoodId): boolean => { const { shelf } = good$(g); return shelf === 'feast' || (shelf === 'wear' && !!CAPS.has(g)); };
const CAPS: ReadonlySet<GoodId> = new Set(FEST_IDS.map((id) => `wear_${FESTIVALS[id].hat}` as GoodId));
export interface Got { fest: string; year: number; good: GoodId; at: number }
/** Every gift of every festival, oldest first. */
export const gotten = (all: Things): Got[] => under(all, GOT).flatMap(([name, v]): Got[] => {
  const m = /^([a-z]+)(\d{4}):([a-z_]+)$/.exec(name), at = (v as { at?: unknown }).at;
  return m && isGood(m[3]) && festive(m[3]) && typeof at === 'number' ? [{ fest: m[1]!, year: Number(m[2]), good: m[3], at }] : [];
}).sort((a, b) => a.at - b.at);
const nameOf = (f: Fest, g: GoodId): string => `${GOT}${f.id}${f.year}:${g}`;

export interface Gift { good: GoodId; /** Minutes it takes. */ need: number; /** When it was earned. */ at?: number }
/** How far someone has come in a festival. */
export function path(f: Fest, { log, things }: Pick<Save, 'log' | 'things'>): { minutes: number; gifts: Gift[] } {
  const mine = log.filter((e) => e.at >= f.from && e.at < f.to);
  return {
    minutes: mine.reduce((n, e) => n + e.min, 0),
    gifts: FESTIVALS[f.id].gifts.map((good, i): Gift => {
      const need = config.steps[i]!, kept = (get(things, nameOf(f, good)) as { at?: unknown } | undefined)?.at;
      let n = 0;
      const at = typeof kept === 'number' ? kept : mine.find((e) => (n += e.min) >= need)?.at;
      return { good, need, ...(at !== undefined && { at }) };
    }),
  };
}
/** Write down the gifts that were earned and are not kept yet. Rounds from another device may arrive after the festival. */
export function collect(save: Pick<Save, 'log' | 'things'>, now: number, born?: string): { things: Things; got: { fest: Fest; good: GoodId }[] } | undefined {
  const got = calendar(now, born).filter((f) => f.from <= now && f.to > now - 60 * DAY).flatMap((fest) => path(fest, save).gifts.flatMap(({ good, at }) => (at !== undefined && get(save.things, nameOf(fest, good)) === undefined ? [{ fest, good, at }] : [])));
  return got.length ? { things: got.reduce((all, { fest, good, at }) => put(all, nameOf(fest, good), { at }, now), save.things), got } : undefined;
}

/* Someone may not want any of it on the island. */
const OFF = 'town:fest', SEEN = 'fest:seen';
export const decorates = (all: Things): boolean => get(all, OFF) !== 0;
export const decorate = (all: Things, on: boolean, now: number): Things => put(all, OFF, on ? null : 0, now);
/** Said hello to a festival already? */
export const greeted = (all: Things, f: Fest): boolean => get(all, SEEN) === `${f.id}${f.year}`;
export const greet = (all: Things, f: Fest, now: number): Things => put(all, SEEN, `${f.id}${f.year}`, now);
/** What a neighbour puts on, when nobody chose anything else for it. */
export const capOf = (f: Fest | undefined): ClothId | undefined => { const h = f && FESTIVALS[f.id].hat; return isCloth(h) ? h : undefined; };
