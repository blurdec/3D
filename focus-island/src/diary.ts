/*
 * The diary: a page for every day, with a mood, some words and stickers, and a line for each finished round.
 *   day:<date>  { m: 1–5, t, s: [[sticker, x, y, turn]…] }
 *   note:<at>   what someone wrote about the round that ended then
 * Nothing here is ever asked for. No page of the app here.
 */
import { isSticker, type StickerId } from './paper';
import { dayKey } from './stats';
import { fits, get, put, under, type Things } from './things';
import type { Entry } from './save';

/** Best first, the way they stand in a row. The number that is kept is the place + 1. */
export const MOODS = ['ดีใจสุดๆ', 'สบายใจ', 'เรื่อยๆ', 'เหนื่อย', 'ไม่ไหวแล้ว'] as const;
export const PAGE = { text: 1500, stickers: 24, note: 200, /** How far down a sticker may go, in hundredths of the width. */ low: 400 } as const;
/** A sticker on the page: its middle in hundredths of the width, both ways, and how far it is turned. */
export interface Stuck { s: StickerId; x: number; y: number; r: number }
export interface Leaf { /** 0 is none. */ mood: number; text: string; stuck: readonly Stuck[] }
export const EMPTY: Leaf = { mood: 0, text: '', stuck: [] };
const DAY = 'day:', NOTE = 'note:', DATE = /^\d{4}-\d\d-\d\d$/;

const between = (v: unknown, min: number, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : undefined);
function readStuck(v: unknown): Stuck[] {
  if (!Array.isArray(v) || !isSticker(v[0])) return [];
  const x = between(v[1], 0, 100), y = between(v[2], 0, PAGE.low), r = between(v[3], -180, 180);
  return x === undefined || y === undefined ? [] : [{ s: v[0], x, y, r: r ?? 0 }];
}
export function readLeaf(v: unknown): Leaf {
  const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  return { mood: typeof o.m === 'number' && Number.isInteger(o.m) && o.m >= 1 && o.m <= MOODS.length ? o.m : 0, text: typeof o.t === 'string' ? o.t.slice(0, PAGE.text) : '', stuck: Array.isArray(o.s) ? o.s.flatMap(readStuck).slice(0, PAGE.stickers) : [] };
}
export const leafOf = (all: Things, day: string): Leaf => readLeaf(get(all, DAY + day));
const blank = (l: Leaf): boolean => !l.mood && !l.text.trim() && !l.stuck.length;
/** Write a page. One with nothing on it is taken out. */
export function keepLeaf(all: Things, day: string, leaf: Leaf, now: number): Things {
  if (!DATE.test(day)) return all;
  if (blank(leaf)) return get(all, DAY + day) ? put(all, DAY + day, null, now) : all;
  let text = leaf.text.slice(0, PAGE.text);
  const write = (): unknown => ({ ...(leaf.mood && { m: leaf.mood }), ...(text.trim() && { t: text }), ...(leaf.stuck.length && { s: leaf.stuck.slice(0, PAGE.stickers).map((s) => [s.s, Math.round(s.x), Math.round(s.y), Math.round(s.r)]) }) });
  // Signs that need more room than they look, such as a page full of quotes, make it shorter.
  while (!fits(DAY + day, write()) && text) text = text.slice(0, -50);
  return put(all, DAY + day, write(), now);
}
const known = new WeakMap<Things, ReadonlyMap<string, Leaf>>();
/** Every page that has something on it, by date. */
export function leaves(all: Things): ReadonlyMap<string, Leaf> {
  let m = known.get(all);
  if (!m) known.set(all, m = new Map(under(all, DAY).flatMap(([day, v]) => { const l = readLeaf(v); return DATE.test(day) && !blank(l) ? [[day, l] as const] : []; })));
  return m;
}

export const noteOf = (all: Things, at: number): string => { const v = get(all, `${NOTE}${at}`); return typeof v === 'string' ? v.slice(0, PAGE.note) : ''; };
export function keepNote(all: Things, at: number, text: string, now: number): Things {
  const name = `${NOTE}${at}`, words = text.trim().slice(0, PAGE.note);
  return words ? put(all, name, words, now) : get(all, name) === undefined ? all : put(all, name, null, now);
}
/** The rounds of one day, in the order they were done. */
export const roundsOn = (log: readonly Entry[], day: string): Entry[] => log.filter((e) => dayKey(e.at) === day).sort((a, b) => a.at - b.at);
