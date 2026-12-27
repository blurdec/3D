/*
 * Shell Club: what it gives and for what. The server decides and pays (worker/club.ts), and writes every payment down
 * once. A page only shows it. What was given travels with the account as `pay:<source>:<ref>`, which a browser may read
 * and never write. All of it is closed until the owner opens it in the office, and every number can be changed there.
 * No page and no server here.
 */
import { line } from './card';
import economy from './economy.json';
import { under, type Things } from './things';

export const PARTS = ['codes', 'mail', 'sea', 'pal', 'day', 'week', 'once', 'fest'] as const;
export type ClubPart = (typeof PARTS)[number];
export const SOURCES = ['day', 'week', 'sea', 'pal', 'once', 'fest', 'code', 'mail'] as const;
export type Source = (typeof SOURCES)[number];
export const PAY = 'pay:';

/** Every number, with the least and the most the office may make of it. */
const RATES = {
  /** The most the small things of one day pay together: the board, the beach and the companion. Focusing has no such limit. */
  cap: [70, 0, 500],
  seaLeast: [3, 1, 5], seaMost: [5, 1, 5], seaLow: [1, 1, 10], seaHigh: [3, 1, 10],
  palDay: [2, 1, 10], palLeast: [20, 10, 180], palLow: [5, 1, 50], palHigh: [15, 1, 50], palLuck: [8, 0, 100], palBorn: [30, 0, 200],
  f25: [10, 1, 100], f50: [15, 1, 100], r2: [10, 1, 100], sub: [5, 1, 100], task: [5, 1, 100], cards: [5, 1, 100], cardsNeed: [5, 1, 50], friend: [10, 1, 100], dayAll: [15, 0, 100],
  hours: [60, 1, 300], hoursNeed: [5, 1, 60], rounds: [50, 1, 300], roundsNeed: [10, 1, 100], days: [50, 1, 300], daysNeed: [5, 1, 7], tasks: [50, 1, 300], tasksNeed: [5, 1, 50], lessons: [50, 1, 300], lessonsNeed: [20, 1, 200],
  tour: [20, 1, 300], names: [20, 1, 300], pals: [20, 1, 300], together: [30, 1, 300], plant: [10, 1, 300], decor: [20, 1, 300], goods10: [20, 1, 300], goods50: [60, 1, 500], d30: [30, 1, 300], d100: [50, 1, 500], year: [100, 1, 1000],
} as const satisfies Record<string, readonly [is: number, least: number, most: number]>;
export type Rate = keyof typeof RATES;
export const RATE_IDS = Object.keys(RATES) as Rate[];
export const rangeOf = (r: Rate): readonly [is: number, least: number, most: number] => RATES[r];

/** What one job of an event counts, from its first day to its last. */
export const COUNTS = ['min', 'rounds', 'days', 'tasks', 'cards', 'friend'] as const;
export type Count = (typeof COUNTS)[number];
export interface Aim { what: Count; need: number; pay: number }
export interface Words { title: string; body: string }
/** An event the office made. Its days are days in Bangkok, both included. */
export interface Event extends Words { id: string; on: boolean; from: string; to: string; en?: Words; aims: readonly Aim[]; /** For all of them. */ pay: number; good: string; badge: string }
export interface Club { on: readonly ClubPart[]; rates: Readonly<Partial<Record<Rate, number>>>; events: readonly Event[] }
export const CLOSED: Club = { on: [], rates: {}, events: [] };
export const LONG = { title: 60, body: 200, text: 600, name: 60, events: 20, days: 62, aims: 4, goods: 5, give: 2000, codes: 200, ids: 200 } as const;

export const BADGES = {
  week: { name: 'ดาวประจำสัปดาห์', say: 'ทำความท้าทายครบทั้งสัปดาห์', art: 'reading' },
  fest: { name: 'ผู้ร่วมเทศกาล', say: 'ทำภารกิจเทศกาลครบทุกข้อ', art: 'present' },
  year: { name: 'ครบรอบบนเกาะ', say: 'อยู่ด้วยกันมาครบปี', art: 'years' },
  beta: { name: 'นักทดลองรุ่นแรก', say: 'ช่วยลองของใหม่ก่อนใคร', art: 'flask' },
  thanks: { name: 'ขอบคุณจากใจ', say: 'ของขวัญพิเศษจากทีมเกาะ', art: 'mail' },
} as const satisfies Record<string, { name: string; say: string; art: string }>;
export type Badge = keyof typeof BADGES;
export const isBadge = (v: unknown): v is Badge => typeof v === 'string' && Object.hasOwn(BADGES, v);
/** Everything the shop has can be given, but not land and buildings: those need a place of their own. */
const PRICES: Readonly<Record<string, number>> = economy.prices, HOUSES = new Set(['townhall', 'dresser', 'joiner', 'mailhouse', 'camerahouse', 'museumhouse']);
export const isGivable = (v: unknown): v is string => typeof v === 'string' && Object.hasOwn(PRICES, v) && !v.startsWith('land_') && !HOUSES.has(v);
export const GIVABLE: readonly string[] = Object.keys(PRICES).filter(isGivable);
/** Small things for a full week, another one each week, and what a companion may find. */
export const WEEK_GOODS = ['starlamp', 'tub', 'jars', 'hedge', 'toro', 'picket', 'planter', 'sunflowers'] as const, FOUND = ['hedge', 'picket', 'tub', 'jars', 'starlamp'] as const, STICKERS = ['sticker_animals', 'sticker_garden', 'sticker_sweets', 'sticker_study', 'sticker_island'] as const;

type Loose = Record<string, unknown>;
const bag = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : {});
const whole = (v: unknown, least: number, most: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= least && v <= most;
const real = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && plus(v, 0) === v;
const words = (v: unknown): Words | undefined => { const o = bag(v), title = line(o.title, LONG.title), body = line(o.body, LONG.body); return title && body ? { title, body } : undefined; };

/** Takes what is right and leaves out the rest. */
export function readClub(v: unknown): Club {
  const o = bag(v), seen = new Set<string>();
  return {
    on: PARTS.filter((p) => Array.isArray(o.on) && o.on.includes(p)),
    rates: Object.fromEntries(RATE_IDS.flatMap((r) => { const n = bag(o.rates)[r], [is, least, most] = RATES[r]; return whole(n, least, most) && n !== is ? [[r, n]] : []; })),
    events: (Array.isArray(o.events) ? o.events.slice(0, LONG.events) : []).flatMap((x): Event[] => {
      const e = bag(x), w = words(e), en = words(e.en), kinds = new Set<string>();
      const aims = (Array.isArray(e.aims) ? e.aims.slice(0, LONG.aims) : []).flatMap((y): Aim[] => { const a = bag(y), what = COUNTS.find((c) => c === a.what); if (!what || kinds.has(what) || !whole(a.need, 1, 9999) || !whole(a.pay, 0, 500)) return []; kinds.add(what); return [{ what, need: a.need, pay: a.pay }]; });
      if (!w || !aims.length || typeof e.id !== 'string' || !/^e[a-z0-9]{5}$/.test(e.id) || seen.has(e.id) || !real(e.from) || !real(e.to) || e.from > e.to || plus(e.from, LONG.days) <= e.to) return [];
      seen.add(e.id);
      return [{ id: e.id, on: e.on === true, from: e.from, to: e.to, ...w, ...(en && { en }), aims, pay: whole(e.pay, 0, 1000) ? e.pay : 0, good: isGivable(e.good) ? e.good : '', badge: isBadge(e.badge) ? e.badge : '' }];
    }),
  };
}
export function rate(club: Club, r: Rate): number { return club.rates[r] ?? RATES[r][0]; }
export const opened = (club: Club, part: ClubPart): boolean => club.on.includes(part);

/* The days of the club are days in Bangkok, whatever clock a device has. */
const DAY = 86_400_000, BANGKOK = 7 * 3_600_000;
export const plus = (day: string, n: number): string => { const t = Date.parse(`${day}T00:00:00Z`); return Number.isNaN(t) ? '' : new Date(t + n * DAY).toISOString().slice(0, 10); };
export const dayOf = (at: number): string => new Date(at + BANGKOK).toISOString().slice(0, 10);
/** When a day begins in Bangkok. */
export const dawn = (day: string): number => Date.parse(`${day}T00:00:00Z`) - BANGKOK;
/** The Monday of the week a day is in. */
export const monday = (day: string): string => plus(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

/* What there is to do. */
export const DAILY = ['f25', 'f50', 'r2', 'sub', 'task', 'cards', 'friend'] as const;
export type Daily = (typeof DAILY)[number];
export const WEEKLY = ['hours', 'rounds', 'days', 'tasks', 'lessons'] as const;
export type Weekly = (typeof WEEKLY)[number];
export const ONCE = ['tour', 'names', 'pals', 'together', 'plant', 'decor', 'goods10', 'goods50', 'd30', 'd100'] as const;
export interface Can { /** Has enough cards to go over. */ cards: boolean; /** Has someone to read with. */ friend: boolean; /** Reads fifty minutes on most days. */ long: boolean }
/**
 * Three for a day. The first is about time, and the other two never ask for a part of the island someone does not use:
 * without cards or friends there is something else. `roll` gives a number from 0 up to 1.
 */
export function drawDay(can: Can, roll: () => number): Daily[] {
  const pick = <T>(all: readonly T[]): T => all[Math.min(all.length - 1, Math.floor(roll() * all.length))]!;
  const second: Daily[] = ['r2', ...(can.cards ? ['cards', 'cards'] as const : []), ...(can.friend ? ['friend'] as const : [])];
  return [can.long ? pick(['f50', 'f50', 'f25'] as const) : 'f25', pick(second), pick(['task', 'sub'] as const)];
}
export const drawWeek = (can: Can, roll: () => number): Weekly[] => ['hours', roll() < 0.5 ? 'rounds' : 'days', can.cards && roll() < 0.6 ? 'lessons' : 'tasks'];
export const needOf = (club: Club, what: Daily | Weekly): number => ({ f25: 25, f50: 50, r2: 2, sub: 1, task: 1, cards: rate(club, 'cardsNeed'), friend: 1, hours: rate(club, 'hoursNeed') * 60, rounds: rate(club, 'roundsNeed'), days: rate(club, 'daysNeed'), tasks: rate(club, 'tasksNeed'), lessons: rate(club, 'lessonsNeed') })[what];

/* What the server tells a page. */
export interface Gift { shells: number; goods: readonly string[]; badge: string }
export interface Task { /** `pay:<source>:<ref>` and the part of it. */ source: 'day' | 'week' | 'once' | 'fest'; ref: string; key: string; have: number; need: number; pay: number; good?: string; badge?: string; got?: true }
export interface Fete extends Words { id: string; from: string; to: string; en?: Words; tasks: Task[] }
export type Art = 'letter' | 'gift' | 'shell' | 'island' | 'jar' | 'medal';
export const ARTS = { letter: 'mail', gift: 'present', shell: 'shell', island: 'flag', jar: 'jar', medal: 'years' } as const satisfies Record<Art, string>;
export const isArt = (v: unknown): v is Art => typeof v === 'string' && Object.hasOwn(ARTS, v);
export interface Post extends Gift, Words { id: string; en?: Words; art: Art; at: number; ends: number; read: boolean; got: boolean }
export interface State {
  now: number; day: string; /** When the next day begins. */ next: number; /** When the next week does. */ monday: number;
  cap: { most: number; got: number };
  sea?: { id: number; /** Where along the beach, 0 to 1. */ at: number; /** Known once it was picked. */ shells?: number }[];
  pal?: { /** Presents that wait. */ ready: number; born?: true; /** How many more can come today. */ left: number };
  day3?: Task[]; /** What was finished yesterday and not taken yet. */ late?: Task[]; week3?: Task[]; once?: Task[];
  fests?: Fete[]; soon?: Omit<Fete, 'tasks'>[]; mail?: Post[]; codes?: (Gift & { at: number; name: string })[];
}
/** What waits to be taken. */
export const waiting = (s: State): number => [...(s.day3 ?? []), ...(s.late ?? []), ...(s.week3 ?? []), ...(s.once ?? []), ...(s.fests ?? []).flatMap((f) => f.tasks)].filter((t) => ripe(t)).length + (s.pal ? s.pal.ready + Number(!!s.pal.born) : 0);
export const ripe = (t: Task): boolean => !t.got && t.have >= t.need;
export const posts = (s: State): Post[] => (s.mail ?? []).filter((m) => m.ends > s.now && (!m.read || (!m.got && holds(m))));
export const holds = (g: Gift): boolean => g.shells > 0 || g.goods.length > 0 || !!g.badge;

/* What the save knows about it. */
export interface Paid extends Gift { source: Source; ref: string; key: string; at: number }
/** Everything the club ever gave this island. */
export function paid(all: Things): Paid[] {
  return under(all, PAY).flatMap(([name, v]) => {
    const cut = name.indexOf(':'), source = SOURCES.find((s) => s === name.slice(0, cut)), ref = name.slice(cut + 1), o = bag(v), goods = bag(o.g), badges = bag(o.b), at = all[PAY + name]!.t;
    if (!source) return [];
    return Object.entries(bag(o.p)).flatMap(([key, shells]): Paid[] => (whole(shells, 0, 1e6) ? [{ source, ref, key, at, shells, goods: Array.isArray(goods[key]) ? (goods[key] as unknown[]).filter(isGivable) : [], badge: isBadge(badges[key]) ? badges[key] : '' }] : []));
  });
}
/** Capital letters and digits, however it was typed. */
export const codeOf = (v: unknown): string => (typeof v === 'string' ? v.normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24) : '');
