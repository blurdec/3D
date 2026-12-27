/* The desk of Shell Club: codes, letters with presents, and the book of what was given. Only an owner comes this far
 * (office.ts asks first), and everything that gives something away is written in the book of the office too. */
import { line } from '../src/card';
import { codeOf, dayOf, isArt, isBadge, isGivable, LONG, opened, SOURCES } from '../src/club';
import { FOR } from './club';
import { bodyOf, DAY, random, Refused, whole, type Env, type Loose, type User } from './http';
import { note, siteOf } from './office';
import { earnings, SPENT } from './shop';

const KINDS = ['all', 'ids', 'new', 'old', 'beta', 'group'] as const, LINES = 200;
interface Crowd { kind: (typeof KINDS)[number]; a: number; b: number; ids: string[] }
function crowd(v: unknown): Crowd {
  const o = (v && typeof v === 'object' ? v : {}) as Loose, kind = KINDS.find((k) => k === o.kind);
  if (!kind) throw new Refused(400, 'kind');
  const ids = kind === 'ids' && Array.isArray(o.ids) ? [...new Set(o.ids.filter((x): x is string => typeof x === 'string' && /^[0-9a-f]{24}$/.test(x)))] : [];
  if (kind === 'ids' && (!ids.length || ids.length > LONG.ids)) throw new Refused(400, 'ids');
  return { kind, a: whole(o.a, 0, 100_000) ? o.a : 0, b: whole(o.b, 0, 3650) ? o.b : 0, ids };
}
/** How many people this is for now, and some of their names. */
async function reach(db: D1Database, c: Crowd, starts: number): Promise<{ n: number; names: string[] }> {
  const from = c.kind === 'ids' ? 'users u WHERE u.id IN (SELECT value FROM json_each(?1))' : `(SELECT '' AS ref, ?1 AS kind, ?2 AS a, ?3 AS b, ?4 AS starts) m, users u WHERE ${FOR}`, on = c.kind === 'ids' ? [JSON.stringify(c.ids)] : [c.kind, c.a, c.b, starts];
  const [n, names] = await db.batch([db.prepare(`SELECT COUNT(*) AS n FROM ${from}`).bind(...on), db.prepare(`SELECT u.name FROM ${from} ORDER BY u.created DESC LIMIT 5`).bind(...on)]);
  return { n: (n!.results[0] as { n: number }).n, names: (names!.results as { name: string }[]).map((x) => x.name) };
}
interface Given { shells: number; goods: string[]; badge: string; starts: number; ends: number }
/** What is given and when. Letters may hold only words, codes never. */
function given(b: Loose, now: number, empty: boolean): Given {
  const goods = Array.isArray(b.goods) ? b.goods.slice(0, LONG.goods).filter(isGivable) : [], badge = isBadge(b.badge) ? b.badge : '';
  if (!whole(b.shells, 0, LONG.give)) throw new Refused(400, 'shells');
  if (!empty && !b.shells && !goods.length && !badge) throw new Refused(400, 'empty');
  if (!whole(b.starts, 1.5e12, now + 400 * DAY) || !whole(b.ends, now, now + 800 * DAY) || b.ends <= b.starts) throw new Refused(400, 'time');
  return { shells: b.shells, goods, badge, starts: b.starts, ends: b.ends };
}
/** Whoever sends has to have seen how many people it is for. A few may have come or gone since. */
async function sure(db: D1Database, c: Crowd, starts: number, said: unknown): Promise<number> {
  const { n } = await reach(db, c, starts);
  if (!whole(said, 0, 1e9) || Math.abs(said - n) > Math.max(3, n / 20)) throw new Refused(409, 'sure');
  return n;
}
const chosen = (db: D1Database, ref: string, c: Crowd): D1PreparedStatement[] => (c.ids.length ? [db.prepare('INSERT OR IGNORE INTO club_to (ref, user) SELECT ?1, id FROM users WHERE id IN (SELECT value FROM json_each(?2))').bind(ref, JSON.stringify(c.ids))] : []);

export async function clubOffice(request: Request, env: Env, call: string, user: User, url: URL): Promise<unknown> {
  const db = env.DB, now = Date.now();
  if (call === 'GET /office/club') {
    const [codes, mail, days, sums] = await db.batch([
      db.prepare('SELECT c.lot, MIN(c.code) AS code, COUNT(*) AS codes, c.name, c.shells, c.goods, c.badge, c.starts, c.ends, SUM(c.most) AS most, SUM(c.used) AS used, c.each_ AS each, c.kind, c.a, c.b, MIN(c.off) AS off, c.made, (SELECT name FROM users u WHERE u.id = c.giver) AS giver FROM club_codes c GROUP BY c.lot ORDER BY c.made DESC LIMIT 100'),
      db.prepare("SELECT m.*, (SELECT name FROM users u WHERE u.id = m.giver) AS giver, (SELECT COUNT(*) FROM club_read r WHERE r.mail = m.id) AS read, (SELECT COUNT(*) FROM club_pays p WHERE p.source = 'mail' AND p.ref = m.id) AS got FROM club_mail m ORDER BY m.made DESC LIMIT 100"),
      db.prepare('SELECT day, SUM(shells) AS shells, COUNT(DISTINCT user) AS who FROM club_pays WHERE at > ? GROUP BY day ORDER BY day').bind(now - 14 * DAY),
      db.prepare('SELECT source, SUM(shells) AS shells, COUNT(*) AS n, COUNT(DISTINCT user) AS who FROM club_pays GROUP BY source ORDER BY 2 DESC'),
    ]);
    return { codes: codes!.results, mail: mail!.results, days: days!.results, sums: sums!.results, day: dayOf(now) };
  }
  if (call === 'GET /office/club/codes') return { codes: (await db.prepare('SELECT code, most, used FROM club_codes WHERE lot = ? ORDER BY code').bind(url.searchParams.get('lot') ?? '').all()).results };
  if (call === 'GET /office/club/book') {
    const before = Number(url.searchParams.get('before') ?? Number.MAX_SAFE_INTEGER), who = url.searchParams.get('user') ?? '', source = SOURCES.find((s) => s === url.searchParams.get('source')) ?? '';
    const { results } = await db.prepare(`SELECT p.id, p.at, p.day, p.user, u.name, p.source, p.ref, p.key, p.shells, p.goods, p.badge,
        CASE p.source WHEN 'mail' THEN (SELECT m.title || ' · ' || COALESCE((SELECT g.name FROM users g WHERE g.id = m.giver), '') FROM club_mail m WHERE m.id = p.ref) WHEN 'code' THEN (SELECT c.name || ' · ' || COALESCE((SELECT g.name FROM users g WHERE g.id = c.giver), '') FROM club_codes c WHERE c.lot = p.ref LIMIT 1) END AS giver
      FROM club_pays p JOIN users u ON u.id = p.user WHERE p.id < ?1 AND (?2 = '' OR p.user = ?2) AND (?3 = '' OR p.source = ?3) ORDER BY p.id DESC LIMIT ?4`).bind(whole(before, 1, Number.MAX_SAFE_INTEGER) ? before : Number.MAX_SAFE_INTEGER, who, source, LINES + 1).all();
    return { lines: results.slice(0, LINES), more: results.length > LINES };
  }
  if (call === 'GET /office/club/person') {
    const who = await db.prepare('SELECT id, name, created FROM users WHERE id = ?').bind(url.searchParams.get('id') ?? '').first<{ id: string; name: string; created: number }>();
    if (!who) throw new Refused(404, 'person');
    const earned = await earnings(db, who.id), rest = (await db.prepare(`SELECT ${SPENT} AS spent, (SELECT COALESCE(SUM(shells), 0) FROM club_pays WHERE user = ?1) AS club`).bind(who.id).first<{ spent: number; club: number }>())!;
    return { ...who, earned, ...rest, left: Math.max(0, earned - rest.spent) };
  }

  const b = await bodyOf(request);
  if (call === 'POST /office/club/count') { const c = crowd(b.for); return reach(db, c, whole(b.starts, 1.5e12, now + 400 * DAY) ? b.starts : now); }
  if (call === 'POST /office/club/code') {
    if (!opened((await siteOf(env)).site.club, 'codes')) throw new Refused(503, 'closed');
    const c = crowd(b.for), g = given(b, now, false), name = line(b.name, LONG.name), own = codeOf(b.code), count = own ? 1 : whole(b.count, 1, LONG.codes) ? b.count : 0;
    if (!name) throw new Refused(400, 'name');
    if (!count || (b.code && own.length < 4)) throw new Refused(400, 'code');
    if (!whole(b.most, 1, 1e6) || !whole(b.each, 1, 100)) throw new Refused(400, 'most');
    if (own && (await db.prepare('SELECT 1 FROM club_codes WHERE code = ?').bind(own).first())) throw new Refused(409, 'taken');
    const n = await sure(db, c, g.starts, b.sure), set = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', lot = random(6), codes = own ? [own] : Array.from({ length: count }, () => Array.from(crypto.getRandomValues(new Uint32Array(12)), (x) => set[x % set.length]).join(''));
    const done = await db.batch([
      db.prepare(`INSERT INTO club_codes (code, lot, name, shells, goods, badge, starts, ends, most, each_, kind, a, b, made, giver) SELECT value, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15 FROM json_each(?1) WHERE true ON CONFLICT DO NOTHING`)
        .bind(JSON.stringify(codes), lot, name, g.shells, JSON.stringify(g.goods), g.badge, g.starts, g.ends, b.most, b.each, c.kind, c.a, c.b, now, user.id),
      ...chosen(db, lot, c), note(db, user, 'club', ['code', name, g.shells, g.goods, codes.length, c.kind, n]),
    ]);
    if (!done[0]!.meta.changes) throw new Refused(409, 'taken');
    return { lot, codes };
  }
  if (call === 'POST /office/club/mail') {
    if (!opened((await siteOf(env)).site.club, 'mail')) throw new Refused(503, 'closed');
    const c = crowd(b.for), g = given(b, now, true), en = (b.en && typeof b.en === 'object' ? b.en : {}) as Loose, title = line(b.title, LONG.title), text = letter(b.body), id = typeof b.id === 'string' && /^[a-z0-9]{12}$/.test(b.id) ? b.id : '';
    if (!title || !text) throw new Refused(400, 'words');
    // The page names the letter, so pressing twice sends one.
    if (!id) throw new Refused(400, 'id');
    if (await db.prepare('SELECT 1 FROM club_mail WHERE id = ?').bind(id).first()) return { id };
    const n = await sure(db, c, g.starts, b.sure), title2 = line(en.title, LONG.title), text2 = letter(en.body), both = title2 && text2;
    try {
      await db.batch([
        db.prepare('INSERT INTO club_mail (id, title, text, title_en, text_en, art, shells, goods, badge, starts, ends, kind, a, b, made, giver) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(id, title, text, both ? title2 : '', both ? text2 : '', isArt(b.art) ? b.art : 'letter', g.shells, JSON.stringify(g.goods), g.badge, g.starts, g.ends, c.kind, c.a, c.b, now, user.id),
        ...chosen(db, id, c), note(db, user, 'club', ['mail', title, g.shells, g.goods, 1, c.kind, n]),
      ]);
    } catch (e) { if (!String(e).includes('UNIQUE')) throw e; }
    return { id };
  }
  if (call === 'POST /office/club/stop') {
    // Nothing is taken back from those who have it. It only stops, and can go on.
    const off = Number(b.off !== false), ref = typeof b.id === 'string' ? b.id : '', mail = b.what === 'mail';
    const row = await db.prepare(mail ? 'UPDATE club_mail SET off = ? WHERE id = ? RETURNING title AS name' : 'UPDATE club_codes SET off = ? WHERE lot = ? RETURNING name').bind(off, ref).first<{ name: string }>();
    if (!row) throw new Refused(404, 'gone');
    await note(db, user, 'club', [off ? 'stop' : 'go', row.name, 0, [], 1, mail ? 'mail' : 'code', 0]).run();
    return {};
  }
  throw new Refused(404, 'path');
}
/** Several lines, but nothing invisible. */
const letter = (v: unknown): string => (typeof v === 'string' ? v.split(/\r?\n/).map((x) => line(x, LONG.text)).join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, LONG.text) : '');
