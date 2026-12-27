/*
 * The bookshelf: what someone wants to read, is reading, and has read. A book is work like a job is, so a round
 * can be spent on it and its hours come from the rounds. `log` is the page someone was on at the end of a day.
 *   book:<id>   { n, a?, c?, p?, q?, at, b?, f?, r?, m?, l?, g? }
 *   goal:books  how many to finish this year
 * No page of the app here.
 */
import { count, jobOf } from './jobs';
import type { Entry } from './save';
import { dayKey } from './stats';
import { fits, get, put, under, type Things } from './things';

export interface Book {
  id: string; name: string; by: string; /** Which of the covers it has. */ tone: number;
  /** How many pages, or 0 when nobody counted. */ pages: number; page: number;
  made: number; /** When reading began and ended, or 0. */ began: number; done: number;
  /** 1–5, or 0. */ stars: number; note: string;
  /** Day by number, and the page then. */ log: readonly (readonly [day: number, page: number])[];
  gone: boolean;
}
export const MOST = { name: 100, by: 60, note: 600, pages: 9999, log: 150, goal: 365 } as const;
export const TONES = ['#e58a94', '#7fa9d6', '#e0b04c', '#7dbd9f', '#a78fd6', '#e59a6c', '#6f86b8', '#c98aa8'] as const;
export const STANDS = { now: 'กำลังอ่าน', wish: 'อยากอ่าน', done: 'อ่านจบแล้ว' } as const;
export type Stand = keyof typeof STANDS;
const BOOK = 'book:';

type Loose = Record<string, unknown>;
const text = (v: unknown, most: number): string => (typeof v === 'string' ? v.slice(0, most).trim() : '');
const whole = (v: unknown, max: number): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : 0);
export function readBook(id: string, v: unknown): Book | undefined {
  const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Loose, name = text(o.n, MOST.name);
  if (!name || !id || id.length > 12) return undefined;
  const pages = whole(o.p, MOST.pages);
  return {
    id, name, by: text(o.a, MOST.by), tone: whole(o.c, TONES.length - 1), pages, page: Math.min(whole(o.q, MOST.pages), pages || MOST.pages), made: whole(o.at, Number.MAX_SAFE_INTEGER), began: whole(o.b, Number.MAX_SAFE_INTEGER), done: whole(o.f, Number.MAX_SAFE_INTEGER), stars: whole(o.r, 5), note: text(o.m, MOST.note),
    log: (Array.isArray(o.l) ? o.l : []).flatMap((x: unknown) => (Array.isArray(x) && Number.isInteger(x[0]) && Number.isInteger(x[1]) && x[1] >= 0 && x[1] <= MOST.pages ? [[x[0] as number, x[1] as number] as const] : [])).slice(-MOST.log), gone: o.g === 1,
  };
}
const write = (b: Book): Loose => (b.gone ? { n: b.name, g: 1 } : { n: b.name, at: b.made, ...(b.by && { a: b.by }), ...(b.tone && { c: b.tone }), ...(b.pages && { p: b.pages }), ...(b.page && { q: b.page }), ...(b.began && { b: b.began }), ...(b.done && { f: b.done }), ...(b.stars && { r: b.stars }), ...(b.note && { m: b.note }), ...(b.log.length && { l: b.log }) });
const known = new WeakMap<Things, readonly Book[]>();
const every = (all: Things): readonly Book[] => { let list = known.get(all); if (!list) known.set(all, list = under(all, BOOK).flatMap(([id, v]) => readBook(id, v) ?? []).sort((a, b) => a.made - b.made || a.id.localeCompare(b.id))); return list; };
export const booksOf = (all: Things): Book[] => every(all).filter((b) => !b.gone);
export const bookOf = (all: Things, id: string): Book | undefined => (id ? every(all).find((b) => b.id === id) : undefined);
export const newBook = (id: string, name: string, tone: number, now: number): Book => ({ id, name: name.trim().slice(0, MOST.name), by: '', tone: tone % TONES.length, pages: 0, page: 0, made: now, began: 0, done: 0, stars: 0, note: '', log: [], gone: false });
export function keepBook(all: Things, book: Book, now: number): Things {
  let b = book;
  while (!fits(BOOK + b.id, write(b)) && b.log.length) b = { ...b, log: b.log.slice(20) };
  return fits(BOOK + b.id, write(b)) ? put(all, BOOK + b.id, write(b), now) : all;
}
/** Take a book off the shelf. Its name stays when a round was spent on it. */
export const dropBook = (all: Things, b: Book, log: readonly Entry[], now: number): Things => put(all, BOOK + b.id, log.some((e) => e.job === b.id) ? write({ ...b, gone: true }) : null, now);

export const standOf = (b: Book): Stand => (b.done ? 'done' : b.began ? 'now' : 'wish');
/** Now on this page. The last page ends the book. */
export function turnTo(b: Book, page: number, now: number): Book {
  const to = Math.min(b.pages || MOST.pages, Math.max(0, Math.round(page))), day = count(dayKey(now)), log = [...b.log.filter(([d]) => d < day), [day, to] as const].slice(-MOST.log);
  return { ...b, page: to, began: b.began || now, log, done: b.pages > 0 && to >= b.pages ? b.done || now : 0 };
}
export const start = (b: Book, now: number): Book => ({ ...b, began: b.began || now, done: 0 });
export const close = (b: Book, now: number): Book => { const at = b.pages ? turnTo(b, b.pages, now) : b; return { ...at, began: b.began || now, done: now }; };
/** Back among what is being read. Someone who had closed it on the last page still is on that page. */
export const reopen = (b: Book): Book => ({ ...b, done: 0, began: b.began || b.made });
/** When the number of pages is put right, the page someone is on may no longer exist. */
export const resize = (b: Book, pages: number): Book => { const n = Math.min(MOST.pages, Math.max(0, Math.round(pages) || 0)); return { ...b, pages: n, page: n ? Math.min(b.page, n) : b.page }; };

/** Pages turned on each of these days, over all books. */
export function pagesOn(all: Things, day: string): number {
  const n = count(day);
  return booksOf(all).reduce((s, b) => { const i = b.log.findIndex(([d]) => d === n); return i < 0 ? s : s + Math.max(0, b.log[i]![1] - (b.log[i - 1]?.[1] ?? 0)); }, 0);
}
/** How many pages a day it has been lately, and in how many days it ends like that. Not before there are two days to go by. */
export function pace(b: Book, now: number): { pages: number; days: number } | undefined {
  const today = count(dayKey(now)), first = b.log.findIndex(([d]) => d > today - 14);
  if (first < 0) return undefined;
  const from = b.log[first - 1], since = from ? Math.max(from[0], today - 14) : b.log[first]![0] - 1, read = b.page - (from?.[1] ?? 0), days = today - since;
  if (days < 2 || read < 1) return undefined;
  const pages = Math.max(1, Math.round(read / days));
  return { pages, days: b.pages > b.page ? Math.ceil((b.pages - b.page) / (read / days)) : 0 };
}
export const goalBooks = (all: Things): number => Math.min(MOST.goal, whole(get(all, 'goal:books'), Number.MAX_SAFE_INTEGER));
export const setGoal = (all: Things, n: number, now: number): Things => put(all, 'goal:books', n > 0 ? Math.min(MOST.goal, Math.round(n)) : null, now);
/** Finished in that year. */
export const readIn = (all: Things, year: number): Book[] => booksOf(all).filter((b) => b.done > 0 && new Date(b.done).getFullYear() === year);

/** Whatever a round can be spent on. */
export const workOf = (all: Things, id: string): { id: string; name: string; sub: string; book: boolean } | undefined => {
  const j = jobOf(all, id), b = j ? undefined : bookOf(all, id);
  return j ? { id, name: j.name, sub: j.sub, book: false } : b && { id, name: b.name, sub: '', book: true };
};
