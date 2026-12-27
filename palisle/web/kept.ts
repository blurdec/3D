/* What the office keeps about the public pages, and how each is checked before it is stored. The office and the Worker read this file. */
import { line } from '../src/card';
import { lines } from '../src/feedback';
import { TAGS, type Head, type Lang, type Post, type Tag } from './parts';

/** Search engines cut longer ones off. The office says so, and still lets them through up to `most`. */
export const FIT = { title: 65, desc: 160, most: 200, body: 12_000 } as const;
const loose = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
const isDay = (v: unknown): v is string => typeof v === 'string' && /^20\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
/** Only pictures that lie in public/i. */
export const COVERS = ['view-morning', 'view-village', 'view-castle', 'view-garden', 'view-lighthouse', 'view-sunset', 'view-sakura', 'view-moon', 'view-snow', 'view-night'] as const;
const PATH = /^\/(?:[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*)?$/;
export const isPath = (v: unknown): v is string => typeof v === 'string' && v.length <= 80 && PATH.test(v);

const words = (v: unknown): (Head & { body: string }) | undefined => { const o = loose(v), title = line(o.title, FIT.most), desc = line(o.desc, FIT.most), body = lines(o.body, FIT.body); return title && desc && body ? { title, desc, body } : undefined; };
export function readPost(v: unknown): Post | undefined {
  const o = loose(v), th = words(o.th), en = words(o.en), by = line(o.by, 40);
  if (typeof o.id !== 'string' || !/^[a-z0-9][a-z0-9-]{2,59}$/.test(o.id) || typeof o.tag !== 'string' || !Object.hasOwn(TAGS, o.tag) || !isDay(o.day) || !th) return undefined;
  return { id: o.id, tag: o.tag as Tag, day: o.day, upd: isDay(o.upd) && o.upd > o.day ? o.upd : o.day, cover: COVERS.find((c) => c === o.cover) ?? COVERS[0], ...(by && { by }), th, ...(en && { en }), ...(o.off === true && { off: true as const }) };
}

/** What one address says to search engines instead of what the site was built with. `id` is the address without its slashes. */
export interface Tuned { id: string; path: string; title?: string; desc?: string; hide?: true; off?: true }
export const idOf = (path: string): string => path.slice(1).replaceAll('/', '.') || 'home';
export function readTuned(v: unknown): Tuned | undefined {
  const o = loose(v), title = line(o.title, FIT.most), desc = line(o.desc, FIT.most);
  if (!isPath(o.path) || o.id !== idOf(o.path) || !(title || desc || o.hide === true)) return undefined;
  return { id: o.id, path: o.path, ...(title && { title }), ...(desc && { desc }), ...(o.hide === true && { hide: true as const }) };
}
/** An address that is gone, and where it went. It never leads away from this site. */
export interface Moved { id: string; from: string; to: string; off?: true }
export function readMoved(v: unknown): Moved | undefined {
  const o = loose(v);
  return isPath(o.from) && isPath(o.to) && o.from !== o.to && o.from !== '/' && o.id === idOf(o.from) ? { id: o.id, from: o.from, to: o.to } : undefined;
}
/** What proves to Google and Bing that the site is ours. Both hand it out as a whole tag, so that can be pasted too. */
export interface Mark { id: string; google: string; bing: string; off?: true }
export function readMark(v: unknown): Mark | undefined {
  const o = loose(v), of = (x: unknown, fits: RegExp): string | undefined => { const s = String(x ?? '').trim(), t = /content=["']([^"']*)["']/i.exec(s)?.[1] ?? s; return !t || fits.test(t) ? t : undefined; }, google = of(o.google, /^[\w-]{20,100}$/), bing = of(o.bing, /^[0-9A-F]{32}$/i);
  return o.id === 'site' && google !== undefined && bing !== undefined && (google || bing) ? { id: 'site', google, bing } : undefined;
}
/** Parts of the site that are never written over and never shown to search engines. */
export const PRIVATE = ['/play', '/office', '/api', '/c', '/card', '/shell', '/status', '/assets', '/i', '/og', '/f', '/g'] as const;
export const isPrivate = (path: string): boolean => PRIVATE.some((p) => path === p || path.startsWith(`${p}/`));
export const langOf = (path: string): [Lang, string] => (path === '/en' ? ['en', '/'] : path.startsWith('/en/') ? ['en', path.slice(3)] : ['th', path]);
