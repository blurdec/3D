/* Accounts, saving and public cards. Everything else on the site is a plain file. */
import { line, NAME_LONG, readCard, type Shown } from '../src/card';
import { verify } from './google';

interface User { id: string; created: number; name: string; card: string; prefs: string; saved: number; island: string | null; island_rounds: number; rev: number; slug: string | null }
interface Env { ASSETS: Fetcher; DB: D1Database; GOOGLE_CLIENT_ID: string; GOOGLE_KEYS: string }

const COOKIE = '__Host-session', DAY = 86_400_000, STAY = 90 * DAY, BIG = 1_500_000;
/** Rounds taken and given in one call. A longer history goes in several. */
const PAGE = 3000;

/** An answer that is not the usual one. */
class Refused extends Error { constructor(readonly status: number, readonly why: string) { super(why); } }
const json = (data: unknown, init?: ResponseInit): Response => {
  const r = Response.json(data, init);
  r.headers.set('Cache-Control', 'no-store'); r.headers.set('X-Content-Type-Options', 'nosniff');
  return r;
};

const hex = (b: ArrayBuffer | Uint8Array): string => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const random = (n: number): string => hex(crypto.getRandomValues(new Uint8Array(n)));
const hash = async (s: string): Promise<string> => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
/** 11 letters and digits, about 65 bits: a link nobody finds by trying. */
const slug = (): string => { const set = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; return Array.from(crypto.getRandomValues(new Uint32Array(11)), (n) => set[n % set.length]).join(''); };

const tokenOf = (request: Request): string | undefined => request.headers.get('Cookie')?.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
const cookie = (token: string, seconds: number): string => `${COOKIE}=${token}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`;

type Loose = Record<string, unknown>;
/** The body of a call. Only our own pages may make one, so another site cannot act for someone signed in. */
async function bodyOf(request: Request): Promise<Loose> {
  if (request.headers.get('Origin') !== new URL(request.url).origin) throw new Refused(403, 'origin');
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw new Refused(415, 'type');
  if (Number(request.headers.get('Content-Length') ?? 0) > BIG) throw new Refused(413, 'size');
  // The length can be left out or be a lie, so count while reading.
  const parts: Uint8Array[] = []; let size = 0;
  for await (const part of request.body ?? []) { size += part.length; if (size > BIG) throw new Refused(413, 'size'); parts.push(part); }
  let v: unknown;
  try { v = JSON.parse(await new Blob(parts).text()); } catch { throw new Refused(400, 'json'); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Refused(400, 'json');
  return v as Loose;
}

async function userOf(request: Request, env: Env): Promise<{ user: User; hash: string; renew: string | undefined }> {
  const token = tokenOf(request);
  if (!token || token.length > 100) throw new Refused(401, 'signed out');
  const h = await hash(token), now = Date.now();
  const row = await env.DB.prepare('SELECT u.*, s.expires FROM sessions s JOIN users u ON u.id = s.user WHERE s.hash = ? AND s.expires > ?').bind(h, now).first<User & { expires: number }>();
  if (!row) throw new Refused(401, 'signed out');
  // Someone who keeps coming back stays signed in.
  let renew: string | undefined;
  if (row.expires - now < STAY / 2) { await env.DB.prepare('UPDATE sessions SET expires = ? WHERE hash = ?').bind(now + STAY, h).run(); renew = cookie(token, STAY / 1000); }
  return { user: row, hash: h, renew };
}

/** What the browser is told about its own account. */
const view = (u: User) => ({ id: u.id, created: u.created, name: u.name, card: readCard(JSON.parse(u.card)), slug: u.slug });

async function login(request: Request, env: Env): Promise<Response> {
  if (!env.GOOGLE_CLIENT_ID) throw new Refused(503, 'closed');
  const who = await verify((await bodyOf(request)).credential, env.GOOGLE_CLIENT_ID, env.GOOGLE_KEYS);
  if (!who) throw new Refused(401, 'token');
  const now = Date.now(), find = env.DB.prepare('SELECT u.* FROM identities i JOIN users u ON u.id = i.user WHERE i.provider = ? AND i.subject = ?').bind('google', who.subject);
  let user = await find.first<User>();
  const fresh = !user;
  if (!user) {
    const id = random(12);
    // Two tabs may sign in for the first time together: the second one finds the first one's account.
    try {
      await env.DB.batch([
        env.DB.prepare('INSERT INTO users (id, created, name) VALUES (?, ?, ?)').bind(id, now, line(who.name, NAME_LONG) || 'ชาวเกาะ'),
        env.DB.prepare('INSERT INTO identities (provider, subject, user) VALUES (?, ?, ?)').bind('google', who.subject, id),
      ]);
    } catch (e) { if (!String(e).includes('UNIQUE')) throw e; }
    user = await find.first<User>();
    if (!user) throw new Error('no user after signing in');
  }
  const token = random(32);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user = ? AND expires <= ?').bind(user.id, now),
    env.DB.prepare('INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)').bind(await hash(token), user.id, now + STAY),
  ]);
  return json({ user: view(user), fresh }, { headers: { 'Set-Cookie': cookie(token, STAY / 1000) } });
}

const whole = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/**
 * Take what this browser has that we do not, and give back the opposite. A round is named by the
 * moment it ended, so sending one twice changes nothing.
 */
async function sync(request: Request, env: Env, user: User): Promise<unknown> {
  const b = await bodyOf(request), now = Date.now(), db = env.DB, work: D1PreparedStatement[] = [];
  const rounds = Array.isArray(b.rounds) ? b.rounds : [];
  if (rounds.length > PAGE) throw new Refused(413, 'rounds');
  const good = rounds.filter((r): r is [number, string, number, string, number] => Array.isArray(r) && whole(r[0], 1.5e12, now + DAY) && typeof r[1] === 'string' && /^\d{4}-\d\d-\d\d$/.test(r[1]) && whole(r[2], 0, 1440) && typeof r[3] === 'string' && r[3].length <= 12 && (r[4] === 0 || r[4] === 1));
  if (good.length) work.push(db.prepare("INSERT OR IGNORE INTO rounds (user, at, day, min, sub, vague) SELECT ?1, value->>0, value->>1, value->>2, value->>3, value->>4 FROM json_each(?2)").bind(user.id, JSON.stringify(good)));
  const isle = b.island as { rounds?: unknown } | undefined;
  if (isle && typeof isle === 'object' && whole(isle.rounds, 0, 1e6)) {
    const text = JSON.stringify(isle);
    if (text.length < 400_000) work.push(db.prepare('UPDATE users SET island = ?1, island_rounds = ?2, rev = rev + 1 WHERE id = ?3 AND island_rounds < ?2').bind(text, isle.rounds, user.id));
  }
  // Settings are only taken from someone who has seen the ones we hold. Anyone else gets ours back and joins the two.
  if (b.prefs && typeof b.prefs === 'object' && whole(b.saved, 0, Number.MAX_SAFE_INTEGER)) {
    const text = JSON.stringify(b.prefs);
    if (text.length < 20_000) work.push(db.prepare('UPDATE users SET prefs = ?1, saved = saved + 1 WHERE id = ?2 AND saved = ?3').bind(text, user.id, b.saved));
  }
  const cursor = whole(b.cursor, 0, Number.MAX_SAFE_INTEGER) ? b.cursor : 0;
  const out = await db.batch([...work,
    db.prepare('SELECT id, at, min, sub, vague FROM rounds WHERE user = ? AND id > ? ORDER BY id LIMIT ?').bind(user.id, cursor, PAGE),
    db.prepare('SELECT * FROM users WHERE id = ?').bind(user.id),
  ]);
  const list = out.at(-2)!.results as { id: number; at: number; min: number; sub: string; vague: number }[], u = out.at(-1)!.results[0] as unknown as User | undefined;
  if (!u) throw new Refused(401, 'signed out');
  return {
    user: view(u), rounds: list.map((r) => [r.at, r.min, r.sub, r.vague]), cursor: list.at(-1)?.id ?? cursor, more: list.length === PAGE,
    isle: u.island_rounds, rev: u.rev, ...(u.island && u.rev !== b.rev && { island: JSON.parse(u.island) as unknown }),
    saved: u.saved, ...(u.saved !== b.saved && { prefs: JSON.parse(u.prefs) as unknown }),
  };
}

async function api(request: Request, env: Env, path: string): Promise<Response> {
  const call = `${request.method} ${path}`;
  if (call === 'POST /login') return login(request, env);
  if (call === 'GET /me') {
    // A visitor who is not signed in is no error, so the page can ask this first.
    const found = await userOf(request, env).catch((e: unknown) => { if (e instanceof Refused && e.status === 401) return undefined; throw e; });
    return json({ google: env.GOOGLE_CLIENT_ID, user: found ? view(found.user) : null }, found?.renew ? { headers: { 'Set-Cookie': found.renew } } : {});
  }
  if (!['PUT /me', 'DELETE /me', 'POST /sync', 'POST /share', 'POST /logout'].includes(call)) throw new Refused(404, 'path');
  const { user, hash: session, renew } = await userOf(request, env), db = env.DB;
  let answer: unknown = {}, set = renew;
  if (call === 'POST /sync') answer = await sync(request, env, user);
  else {
    const b = await bodyOf(request);
    if (call === 'PUT /me') {
      const name = line(b.name, NAME_LONG) || user.name, card = JSON.stringify(readCard(b.card));
      await db.prepare('UPDATE users SET name = ?, card = ? WHERE id = ?').bind(name, card, user.id).run();
      answer = { user: view({ ...user, name, card }) };
    } else if (call === 'POST /share') {
      // Turning it off and on again gives a new link, so the old one stays dead.
      const next = b.on === true ? (user.slug ?? slug()) : null;
      await db.prepare('UPDATE users SET slug = ? WHERE id = ?').bind(next, user.id).run();
      answer = { user: view({ ...user, slug: next }) };
    } else if (call === 'POST /logout') {
      await db.prepare('DELETE FROM sessions WHERE hash = ?').bind(session).run();
      set = cookie('', 0);
    } else {
      await db.batch(['DELETE FROM rounds WHERE user = ?', 'DELETE FROM sessions WHERE user = ?', 'DELETE FROM identities WHERE user = ?', 'DELETE FROM users WHERE id = ?'].map((q) => db.prepare(q).bind(user.id)));
      set = cookie('', 0);
    }
  }
  return json(answer, set ? { headers: { 'Set-Cookie': set } } : {});
}

/** A shared card. The page is a file; the person's data is put into it here. */
async function card(request: Request, env: Env, end: string): Promise<Response> {
  const u = /^[A-Za-z0-9]{11}$/.test(end) ? await env.DB.prepare('SELECT * FROM users WHERE slug = ?').bind(end).first<User>() : null;
  let shown: Shown | null = null;
  if (u) {
    const { results } = await env.DB.prepare('SELECT day, SUM(min) AS min, COUNT(*) AS n FROM rounds WHERE user = ? GROUP BY day').bind(u.id).all<{ day: string; min: number; n: number }>();
    shown = { name: u.name, card: readCard(JSON.parse(u.card)), created: u.created, rounds: Math.max(u.island_rounds, results.reduce((s, r) => s + r.n, 0)), days: Object.fromEntries(results.map((r) => [r.day, [r.min, r.n] as const])) };
  }
  const page = await env.ASSETS.fetch(new URL('/card', request.url)), title = shown ? `บัตรชาวเกาะของ ${shown.name}` : 'ไม่พบบัตรนี้';
  if (!page.ok) throw new Error(`card page: ${page.status}`);
  const out = new HTMLRewriter()
    .on('title', { element: (e) => { e.setInnerContent(`${title} · Focus Island`); } })
    .on('meta[property="og:title"]', { element: (e) => { e.setAttribute('content', title); } })
    .on('meta[property="og:image"]', { element: (e) => { e.setAttribute('content', new URL(e.getAttribute('content')!, request.url).href); } })
    // "<" is written as an escape, so no name can end the script early.
    .on('#shown', { element: (e) => { e.setInnerContent(JSON.stringify(shown).replace(/</g, '\\u003c'), { html: true }); } })
    .transform(new Response(page.body, { status: shown ? 200 : 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  for (const [k, v] of Object.entries({
    'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  })) out.headers.set(k, v);
  return out;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname.startsWith('/api/')) return await api(request, env, pathname.slice(4));
      if (pathname.startsWith('/c/')) return await card(request, env, pathname.slice(3));
      // Only files that do not exist get here. _headers lets browsers keep everything under /assets for a year, and a
      // file that is missing for a moment, while a new version spreads, must not be remembered as missing.
      const r = await env.ASSETS.fetch(request);
      return r.status === 404 ? new Response(r.body, { status: 404, headers: { 'Cache-Control': 'no-store' } }) : r;
    } catch (e) {
      if (e instanceof Refused) return json({ error: e.why }, { status: e.status });
      console.error(e);
      return json({ error: 'server' }, { status: 500 });
    }
  },
} satisfies ExportedHandler<Env>;
