/* The public pages, the way from old addresses to new ones, and what search engines ask for. */
import articles from '../help/articles.json';
import blog from '../help/blog.json';
import news from '../help/news.json';
import road from '../help/road.json';
import { shelve, type Article } from '../src/help';
import type { Stop, Update } from '../src/road';
import { isPrivate, langOf, type Moved, type Tuned } from '../web/kept';
import { PAGES } from '../web/pages';
import { at, LANGS, SITE, type Lang, type Live, type Post } from '../web/parts';
import { bodyOf, ctxOf, fill, headOf, known, lost, pageOf, postPage, START } from '../web/render';
import { type Env } from './http';
import { every } from './pages';

known((blog as Post[]).map((p) => p.id));
export interface Web extends Live { tuned: ReadonlyMap<string, Tuned>; moved: ReadonlyMap<string, string>; mark: { google: string; bing: string } }
const MINUTE = 60_000;
let had: { at: number; web: Web } | undefined, shell: Promise<string> | undefined;
/** What the office wrote is asked for once a minute, and again right after it wrote something. */
export const forget = (): void => { had = undefined; };
const bangkok = (now: number): string => new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);

export async function webOf(env: Env, now = Date.now()): Promise<Web> {
  if (had && now - had.at < MINUTE) return had.web;
  // The pages of the site can be read even while the database cannot.
  const kept = await every(env.DB).catch((e: unknown) => { console.error('web', e); return undefined; }), of = <T>(kind: string): T[] => (kept?.[kind] ?? []) as T[], today = bangkok(now), open = <T extends { off?: true }>(all: T[]): T[] => all.filter((x) => !x.off);
  const web: Web = {
    help: open(shelve(articles as Article[], of<Article>('help'))), road: open(shelve(road as unknown as Stop[], of<Stop>('road'))),
    news: open(shelve(news as unknown as Update[], of<Update>('news'))).filter((u) => u.day <= today).sort((a, b) => b.day.localeCompare(a.day)),
    posts: open(shelve(blog as Post[], of<Post>('blog'))).filter((p) => p.day <= today).sort((a, b) => b.day.localeCompare(a.day)),
    tuned: new Map(of<Tuned>('seo').map((t) => [t.path, t])), moved: new Map(of<Moved>('move').map((m) => [m.from, m.to])), mark: { google: '', bing: '' },
  };
  if (kept) had = { at: now, web };
  return web;
}

const shellOf = async (request: Request, env: Env): Promise<string> => { const r = await env.ASSETS.fetch(new URL('/shell', request.url)); if (!r.ok) throw new Error(`shell: ${r.status}`); return r.text(); };
const HEAD = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Strict-Transport-Security': 'max-age=31536000', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()', 'Content-Security-Policy': "frame-ancestors 'none'" };
/** `no-transform` keeps Cloudflare's visitor counter out (public/_headers says why). */
const FRESH = 'public, max-age=60, stale-while-revalidate=600, no-transform';
const answer = (body: string, type: string, status = 200, cache = FRESH, more: Record<string, string> = {}): Response => new Response(body, { status, headers: { ...HEAD, 'Content-Type': type, 'Cache-Control': cache, ...more } });
const send = (to: string, status: 301 | 302, more: Record<string, string> = {}): Response => new Response(null, { status, headers: { ...HEAD, Location: to, 'Cache-Control': status === 301 ? 'public, max-age=3600' : 'no-store', ...more } });

/** Old addresses of this site. They stay for good. */
const OLD: Readonly<Record<string, string>> = { '/index.html': '/', '/play.html': '/play', '/privacy-en': '/en/privacy', '/terms-en': '/en/terms', '/rules-en': '/en/rules', '/th': '/', '/home': '/' };
/** Addresses that open a window of the game. What is in it belongs to whoever is signed in, and the server asks for that itself. */
const INTO: Readonly<Record<string, string>> = { '/account': 'me', '/settings': 'prefs', '/inventory': 'bag', '/friends': 'friends' };
/** Words after ? that belong to the game, from links sent while it was still the first page. */
const GAME = ['friend', 'join', 'debug', 'tour', 'open', 'timer', 'to'];
const OLDHOST = 'focus-island.blurdec.workers.dev';

/** Every address the site wants found, with both languages of each. */
export function mapOf(web: Web): { path: string; lang: Lang; day: string; both: boolean }[] {
  const pages = [...PAGES, ...web.posts.map((p) => postPage(p, web))];
  return pages.flatMap((p) => LANGS.filter((l) => !p.only || p.only === l).filter((l) => !web.tuned.get(at(p.path, l))?.hide).map((lang) => ({ path: at(p.path, lang), lang, day: p.path === '/updates' ? web.news[0]?.day ?? START : p.path === '/blog' ? web.posts.reduce((d, x) => (x.upd > d ? x.upd : d), START) : p.day ?? START, both: !p.only })));
}
const sitemap = (web: Web): string => {
  const all = mapOf(web), listed = new Set(all.map((x) => x.path));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${all.map(({ path, day, both }) => { const [, base] = langOf(path), pair = both && LANGS.every((l) => listed.has(at(base, l))); return `<url><loc>${SITE}${path}</loc><lastmod>${day}</lastmod>${pair ? LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${at(base, l)}"/>`).join('') + `<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${at(base, 'en')}"/>` : ''}</url>`; }).join('\n')}\n</urlset>\n`;
};
/** The game says noindex itself, so it has to stay open here, or nobody would read that. */
const ROBOTS = `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`;

/** Answers for one of the public addresses, or nothing if it is a file. */
export async function web(request: Request, env: Env): Promise<Response | undefined> {
  const url = new URL(request.url), { search } = url; let { pathname: path } = url;
  if (request.method !== 'GET' && request.method !== 'HEAD') return undefined;
  if (path === '/robots.txt') return answer(ROBOTS, 'text/plain; charset=utf-8', 200, 'public, max-age=3600');
  if (path === '/sitemap.xml') return answer(sitemap(await webOf(env)), 'application/xml; charset=utf-8', 200, 'public, max-age=600');
  if (path.startsWith('/assets/')) return undefined;
  // One address for each page: no slash at the end, no capitals, nothing old.
  const tidy = path.length > 1 ? path.replace(/\/+$/, '').replace(/\/{2,}/g, '/') || '/' : path;
  if (tidy !== path) return send(`${tidy}${search}`, 301);
  if (Object.hasOwn(OLD, path)) return send(`${OLD[path]!}${search}`, 301);
  if (Object.hasOwn(INTO, path)) return send(`/play?open=${INTO[path]!}`, 302, { 'X-Robots-Tag': 'noindex' });
  if (path === '/admin') return send('/office', 302, { 'X-Robots-Tag': 'noindex' });
  if ((path === '/' || path === '/en') && GAME.some((k) => url.searchParams.has(k))) return send(`/play${search}`, 302);
  if (/\.html$/.test(path) && !isPrivate(path)) return send(`${path.slice(0, -5)}${search}`, 301);
  if (path !== '/shell' && (isPrivate(path) || /\.[a-z0-9]{2,12}$/i.test(path))) return undefined;
  // The first page of the old address stays, because islands that were begun there are still in that browser (src/move.ts).
  if (url.hostname === OLDHOST && path !== '/' && path !== '/en') return send(`${SITE}${path}${search}`, 301);

  const all = await webOf(env), lower = path.toLowerCase(), to = all.moved.get(lower);
  if (to) return send(to, 301);
  if (lower !== path && pageOf(langOf(lower)[1], all)) return send(`${lower}${search}`, 301);
  const [lang, base] = langOf(path), page = path === '/shell' ? undefined : pageOf(base, all), c = ctxOf(lang, all);
  const text = await (import.meta.env.DEV ? shellOf(request, env) : (shell ??= shellOf(request, env).catch((e: unknown) => { shell = undefined; throw e; })));
  if (!page) { const none = lost(c); return answer(fill(text, lang, none.head, none.body), 'text/html; charset=utf-8', 404, 'no-store'); }
  // Written in Thai only: the English address has nothing of its own to show.
  if (page.only && page.only !== lang) return send(at(base, page.only), 302);
  const tuned = all.tuned.get(path);
  return answer(fill(text, lang, headOf(page, c, tuned, all.mark), bodyOf(page, c)), 'text/html; charset=utf-8', 200, FRESH, { 'Content-Language': lang, ...(tuned?.hide && { 'X-Robots-Tag': 'noindex' }) });
}
