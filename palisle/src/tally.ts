/* What is counted about how the site is used. Only these names exist, and only how often each happened on a day is kept.
 * The browser remembers by itself what it has said today, so the server never needs to know who is asking. No page here. */

/** Windows and places worth knowing about. The name is the id of the window in the page. */
export const USES = ['stats', 'plan', 'diary', 'sounds', 'times', 'subjects', 'shop', 'closet', 'garden', 'build', 'photo', 'places', 'pal', 'letters', 'feast', 'me', 'group', 'friends', 'collect', 'passport', 'paper', 'capsule', 'moving', 'album', 'recap', 'board', 'road', 'help', 'tell', 'bell', 'prefs', 'wait', 'trials', 'daily', 'club'] as const;
export type Use = (typeof USES)[number];
export const isUse = (v: string): v is Use => (USES as readonly string[]).includes(v);

export const DEVICES = ['phone', 'tablet', 'computer'] as const;
export type Kind = (typeof DEVICES)[number];
/** How long until the page could be used, in seconds. */
export const WAITS = { quick: 2, fair: 4, slow: 8, long: Infinity } as const;
export type Wait = keyof typeof WAITS;
export const waitOf = (seconds: number): Wait => (Object.keys(WAITS) as Wait[]).find((w) => seconds < WAITS[w]) ?? 'long';

/** Said once by a browser: on its first day, and each day, week and month it comes. */
export const ONCE = ['new', 'day', 'week', 'month', 'focus', 'app', 'oops', 'tour:begin', 'tour:done', 'tour:skip'] as const;
/** Each time it happens. Minutes come as a number. */
export const EACH = ['round:begin', 'round:done', 'round:min'] as const;
export const NAMES: ReadonlySet<string> = new Set([...ONCE, ...EACH, ...DEVICES.map((d) => `dev:${d}`), ...Object.keys(WAITS).map((w) => `load:${w}`), ...USES.map((u) => `use:${u}`)]);
/** The most one message can add to one name. */
export const MOST = (name: string): number => (name === 'round:min' ? 720 : EACH.includes(name as never) ? 20 : 1);

export type Counts = Readonly<Record<string, number>>;
/** Takes what is right and leaves out the rest, whoever sent it. */
export function readCounts(v: unknown): [string, number][] {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return [];
  return Object.entries(v).slice(0, 80).flatMap(([name, n]): [string, number][] => (NAMES.has(name) && typeof n === 'number' && Number.isInteger(n) && n > 0 ? [[name, Math.min(n, MOST(name))]] : []));
}

/** The Monday of a day's week, as a name for the week. */
export function weekOf(day: string): string { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); }

/** What this browser has said already. It stays in the browser. */
export interface Said { day: string; week: string; month: string; names: string[] }
export const NOBODY: Said = { day: '', week: '', month: '', names: [] };
export function readSaid(v: unknown): Said {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, text = (x: unknown): string => (typeof x === 'string' ? x.slice(0, 10) : '');
  return { day: text(o.day), week: text(o.week), month: text(o.month), names: Array.isArray(o.names) ? o.names.filter((n): n is string => NAMES.has(n as string)) : [] };
}
/** Someone comes: what there is to say for the first time, and what to remember. `met` is whether this browser was here before we counted. */
export function arrive(was: Said, day: string, met: boolean): { say: string[]; said: Said } {
  if (was.day === day) return { say: [], said: was };
  const week = weekOf(day), month = day.slice(0, 7), say = ['day', ...(was.week === week ? [] : ['week']), ...(was.month === month ? [] : ['month']), ...(was.day || met ? [] : ['new'])];
  return { say, said: { day, week, month, names: [] } };
}
/** True the first time today. */
export const first = (said: Said, name: string): boolean => !said.names.includes(name);

/* ---- for the office ---- */
export interface Row { day: string; name: string; n: number }
export interface Sums {
  /** People on each day, oldest first, and of those how many started the clock. */ days: { day: string; n: number; fresh: number; focus: number; done: number; min: number }[];
  /** How many started the clock today. */ focused: number;
  today: number; week: number; month: number; fresh: number; back: number;
  tour: { begin: number; done: number; skip: number };
  rounds: { begin: number; done: number; min: number };
  uses: [Use, number][]; devices: [Kind, number][]; loads: [Wait, number][];
  app: number; /** Visits on which something went wrong. */ oops: number; visits: number;
}
/** Everything the office shows, from the rows of the last 30 days. `all` are those days, oldest first. */
export function sums(rows: readonly Row[], all: readonly string[]): Sums {
  const total = new Map<string, number>(), by = new Map<string, number>(), inside = new Set(all), now = all.at(-1)!;
  for (const r of rows) if (inside.has(r.day)) { total.set(r.name, (total.get(r.name) ?? 0) + r.n); by.set(`${r.day} ${r.name}`, r.n); }
  const get = (name: string): number => total.get(name) ?? 0, on = (day: string, name: string): number => by.get(`${day} ${name}`) ?? 0;
  const within = (name: string, from: string): number => all.reduce((n, d) => (d >= from ? n + on(d, name) : n), 0);
  const list = <K extends string>(names: readonly K[], prefix: string): [K, number][] => names.map((k) => [k, get(`${prefix}:${k}`)]);
  const visits = get('day'), fresh = get('new');
  return {
    days: all.map((day) => ({ day, n: on(day, 'day'), fresh: on(day, 'new'), focus: on(day, 'focus'), done: on(day, 'round:done'), min: on(day, 'round:min') })),
    focused: on(now, 'focus'),
    today: on(now, 'day'), week: within('week', weekOf(now)), month: within('month', `${now.slice(0, 7)}-01`), fresh, back: Math.max(0, visits - fresh),
    tour: { begin: get('tour:begin'), done: get('tour:done'), skip: get('tour:skip') },
    rounds: { begin: get('round:begin'), done: get('round:done'), min: get('round:min') },
    uses: list(USES, 'use').filter(([, n]) => n).sort((a, b) => b[1] - a[1]), devices: list(DEVICES, 'dev'), loads: list(Object.keys(WAITS) as Wait[], 'load'),
    app: get('app'), oops: get('oops'), visits,
  };
}
/** A share in whole percent, or nothing when there is nothing to share. */
export const share = (part: number, of: number): number | undefined => (of > 0 ? Math.round((100 * Math.min(part, of)) / of) : undefined);
