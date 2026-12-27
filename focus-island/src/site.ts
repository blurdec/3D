/* What the office can change without a new version of the site: notices, the days of festivals, new festivals, prices,
 * and whether the parts that need the server are open. The files of the site come first and this goes on top of them.
 * The server keeps it (worker/office.ts), every page asks for it (live.ts), and both check it here. No page here. */
import { line } from './card';
import { CLOSED, PARTS, RATE_IDS, rate, readClub, type Club } from './club';
import economy from './economy.json';
import seasons from './seasons.json';
import { isReach, isTrial, type Reach, type Trial } from './trials';

export const SWITCHES = ['login', 'groups', 'friends', 'cards', 'feedback', 'ideas', 'push', 'waiting'] as const;
export type Switch = (typeof SWITCHES)[number];
export interface Words { title: string; body: string }
/** `loud` ones are also said once to everyone, the others only hang in the town hall. */
export interface Notice extends Words { id: string; from: string; to: string; en?: Words; loud?: true }
/** Other days for a festival of the file, as month and day: every year, or in one year. */
export interface Moved { on: boolean; from?: string; to?: string; dates?: Readonly<Record<string, readonly [string, string]>> }
/** A festival that is not in the file. Its days are whole dates, and what it gives has to be something festivals give. */
export interface Made extends Words { id: string; on: boolean; from: string; to: string; en?: Words; gifts: readonly string[]; hat: string; falls?: string }
export interface Site {
  notices: readonly Notice[]; moved: Readonly<Record<string, Moved>>; made: readonly Made[];
  prices: Readonly<Record<string, number>>;
  /** What something cost before, and until when that is still taken: someone may have bought it without a connection. */
  was: Readonly<Record<string, readonly [price: number, until: number]>>;
  off: readonly Switch[];
  /** Who gets the unfinished things. One that is not here is for the people who joined. */
  trials: Readonly<Partial<Record<Trial, Reach>>>;
  /** Shell Club (club.ts). Closed until the owner opens it. */
  club: Club;
}
export const BLANK: Site = { notices: [], moved: {}, made: [], prices: {}, was: {}, off: [], trials: {}, club: CLOSED };
/** The one this page goes by. The server never sets it, and hands its own to whoever needs it. */
export const live: { site: Site } = { site: BLANK };

export const MOST = { notices: 12, made: 12, title: 60, body: 160, gifts: seasons.steps.length, price: 9999, days: 60 } as const;
const PRICES: Readonly<Record<string, number>> = economy.prices, FILE = seasons.festivals as Readonly<Record<string, { gifts: readonly string[]; hat: string; falls?: string; days?: number; dates?: object }>>;
/** Everything a festival gives, the hats among it, and what can come down from the sky. */
export const GIFTS: ReadonlySet<string> = new Set(Object.values(FILE).flatMap((f) => f.gifts)), HATS: ReadonlySet<string> = new Set(Object.values(FILE).map((f) => f.hat)), FALLS: ReadonlySet<string> = new Set(Object.values(FILE).flatMap((f) => f.falls ?? []));
export const GRACE = 7 * 86_400_000;

type Loose = Record<string, unknown>;
const bag = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : {});
const list = (v: unknown, most: number): Loose[] => (Array.isArray(v) ? v.slice(0, most).map(bag) : []);
const num = (v: unknown, most: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= most;
const at = (day: string): number => { const t = Date.parse(`${day}T00:00:00Z`); return Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== day ? NaN : t; };
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(at(v));
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d\d-\d\d$/.test(v) && !Number.isNaN(at(`2027-${v}`));
/** Both of the two texts, or nothing. */
const words = (v: unknown): Words | undefined => { const o = bag(v), title = line(o.title, MOST.title), body = line(o.body, MOST.body); return title && body ? { title, body } : undefined; };
const span = (o: Loose, most: number): { from: string; to: string } | undefined => (isDate(o.from) && isDate(o.to) && o.from <= o.to && at(o.to) - at(o.from) < most * 86_400_000 ? { from: o.from, to: o.to } : undefined);
const unique = <T extends { id: string }>(all: T[]): T[] => all.filter((x, i) => all.findIndex((y) => y.id === x.id) === i);

/** Takes what is right and leaves out the rest, whoever sent it. */
export function readSite(v: unknown): Site {
  const o = bag(v), prices = Object.fromEntries(Object.entries(bag(o.prices)).filter((x): x is [string, number] => Object.hasOwn(PRICES, x[0]) && num(x[1], MOST.price) && x[1] !== PRICES[x[0]]));
  return {
    notices: unique(list(o.notices, MOST.notices).flatMap((n): Notice[] => {
      const w = words(n), s = span(n, 400), en = words(n.en);
      return w && s && typeof n.id === 'string' && /^[a-z0-9]{4,12}$/.test(n.id) ? [{ id: n.id, ...s, ...w, ...(en && { en }), ...(n.loud === true && { loud: true as const }) }] : [];
    })),
    moved: Object.fromEntries(Object.entries(bag(o.moved)).flatMap(([id, x]): [string, Moved][] => {
      if (!Object.hasOwn(FILE, id)) return [];
      const m = bag(x), { days, dates: own } = FILE[id]!, on = m.on !== false;
      const dates = own ? Object.fromEntries(Object.entries(bag(m.dates)).filter((d): d is [string, [string, string]] => /^20\d\d$/.test(d[0]) && Array.isArray(d[1]) && d[1].length === 2 && d[1].every(isDay)).slice(0, 10)) : {};
      const out: Moved = { on, ...(!days && !own && isDay(m.from) && isDay(m.to) && { from: m.from, to: m.to }), ...(Object.keys(dates).length && { dates }) };
      return on && Object.keys(out).length === 1 ? [] : [[id, out]];
    })),
    made: unique(list(o.made, MOST.made).flatMap((n): Made[] => {
      const w = words(n), s = span(n, MOST.days), en = words(n.en), gifts = Array.isArray(n.gifts) ? [...new Set(n.gifts.filter((g): g is string => GIFTS.has(g as string)))].slice(0, MOST.gifts) : [];
      // Its name goes in front of a year (seasons.ts), so it is letters only.
      return w && s && gifts.length && HATS.has(n.hat as string) && typeof n.id === 'string' && /^x[a-z]{5}$/.test(n.id) ? [{ id: n.id, on: n.on !== false, ...s, ...w, ...(en && { en }), gifts, hat: n.hat as string, ...(FALLS.has(n.falls as string) && { falls: n.falls as string }) }] : [];
    })),
    prices,
    was: Object.fromEntries(Object.entries(bag(o.was)).filter((x): x is [string, [number, number]] => Object.hasOwn(PRICES, x[0]) && Array.isArray(x[1]) && x[1].length === 2 && num(x[1][0], MOST.price) && num(x[1][1], Number.MAX_SAFE_INTEGER))),
    off: SWITCHES.filter((s) => Array.isArray(o.off) && o.off.includes(s)),
    trials: Object.fromEntries(Object.entries(bag(o.trials)).filter((x): x is [Trial, Reach] => isTrial(x[0]) && isReach(x[1]) && x[1] !== 'test')),
    club: readClub(o.club),
  };
}

export const costs = (site: Site, good: string): number | undefined => (Object.hasOwn(PRICES, good) ? site.prices[good] ?? PRICES[good] : undefined);
/** Is this what it costs, or what it did until a few days ago? */
export const takes = (site: Site, good: string, price: number, now: number): boolean => { const was = site.was[good]; return costs(site, good) === price || (!!was && was[0] === price && now < was[1]); };
/** The next one, with the old prices written down. */
export function after(old: Site, next: Site, now: number): Site {
  const was = Object.fromEntries(Object.keys(PRICES).flatMap((g): [string, readonly [number, number]][] => {
    const before = costs(old, g)!, w = old.was[g];
    if (before !== costs(next, g)) return [[g, [before, now + GRACE]]];
    return w && w[1] > now ? [[g, w]] : [];
  }));
  return { ...next, was };
}

/** What someone changed, for the book of the office. */
export type Change = readonly [what: 'notice' | 'fest' | 'price' | 'switch' | 'trial' | 'club' | 'rate' | 'event', name: string, before: string, after: string];
export function changes(a: Site, b: Site): Change[] {
  const out: Change[] = [], both = (x: object, y: object): string[] => [...new Set([...Object.keys(x), ...Object.keys(y)])];
  const by = (all: readonly (Notice | Made)[]): Record<string, Notice | Made> => Object.fromEntries(all.map((n) => [n.id, n]));
  const pair = (what: 'notice' | 'fest', x: Record<string, object>, y: Record<string, object>, name: (id: string) => string): void => { for (const id of both(x, y)) { const p = x[id] ? JSON.stringify(x[id]) : '', q = y[id] ? JSON.stringify(y[id]) : ''; if (p !== q) out.push([what, name(id), p, q]); } };
  const called = (x: Record<string, Notice | Made>, y: Record<string, Notice | Made>) => (id: string): string => (y[id] ?? x[id])!.title;
  const n = [by(a.notices), by(b.notices)] as const, m = [by(a.made), by(b.made)] as const;
  pair('notice', n[0], n[1], called(n[0], n[1])); pair('fest', m[0], m[1], called(m[0], m[1])); pair('fest', a.moved, b.moved, (id) => id);
  for (const g of both(a.prices, b.prices)) if (costs(a, g) !== costs(b, g)) out.push(['price', g, String(costs(a, g)), String(costs(b, g))]);
  for (const s of SWITCHES) if (a.off.includes(s) !== b.off.includes(s)) out.push(['switch', s, a.off.includes(s) ? 'off' : 'on', b.off.includes(s) ? 'off' : 'on']);
  for (const t of both(a.trials, b.trials)) if (a.trials[t as Trial] !== b.trials[t as Trial]) out.push(['trial', t, a.trials[t as Trial] ?? 'test', b.trials[t as Trial] ?? 'test']);
  for (const p of PARTS) if (a.club.on.includes(p) !== b.club.on.includes(p)) out.push(['club', p, a.club.on.includes(p) ? 'on' : 'off', b.club.on.includes(p) ? 'on' : 'off']);
  for (const r of RATE_IDS) if (rate(a.club, r) !== rate(b.club, r)) out.push(['rate', r, String(rate(a.club, r)), String(rate(b.club, r))]);
  const v = [a, b].map((s) => Object.fromEntries(s.club.events.map((e) => [e.id, e]))) as [Record<string, Club['events'][number]>, Record<string, Club['events'][number]>];
  for (const id of both(...v)) { const x = v[0][id], y = v[1][id], p = x ? JSON.stringify(x) : '', q = y ? JSON.stringify(y) : ''; if (p !== q) out.push(['event', (y ?? x)!.title, p, q]); }
  return out;
}
/** What was put up for today, the newest first. */
export const posted = (site: Site, today: string): readonly Notice[] => site.notices.filter((n) => n.from <= today && today <= n.to);
