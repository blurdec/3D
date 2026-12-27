/* The office behind the site. Every call asks the database again whether this person may do that. */
import { line } from '../src/card';
import { after, BLANK, changes, readSite, type Site } from '../src/site';
import { browserOf } from '../src/device';
import { isRole, may, type Right } from '../src/roles';
import { file, inbox, pictureOf } from './feedback';
import { incident } from './health';
import { clubOffice } from './club-office';
import { tend, tended } from './ideas';
import { atlas, forget } from './web';
import { pagesOf, write } from './pages';
import { cases, judge, type Case } from './friends';
import { numbers } from './tally';
import { beforeOf, waitingDrop, waitingList } from './waiting';
import { bodyOf, DAY, hash, json, Refused, whole, type Env, type User } from './http';

const PEOPLE = 30, BOOK = 60, FAULTS = 300, KEPT = 30 * DAY;

export async function siteOf(env: Env): Promise<{ site: Site; rev: number }> {
  const row = await env.DB.prepare('SELECT value, rev FROM site WHERE id = 1').first<{ value: string; rev: number }>();
  return row ? { site: readSite(JSON.parse(row.value)), rev: row.rev } : { site: BLANK, rev: 0 };
}
/** The part of the site that is closed for now, if this is one. */
export async function open(env: Env, part: Site['off'][number]): Promise<void> { if ((await siteOf(env)).site.off.includes(part)) throw new Refused(503, 'closed'); }

export const note = (db: D1Database, user: User, what: string, detail: unknown): D1PreparedStatement => db.prepare('INSERT INTO audit (at, user, what, detail) VALUES (?, ?, ?, ?)').bind(Date.now(), user.id, what, JSON.stringify(detail));

export async function office(request: Request, env: Env, call: string, user: User): Promise<unknown> {
  const db = env.DB, now = Date.now(), url = new URL(request.url), { role } = user;
  const only = (right: Right): void => { if (!may(role, right)) throw new Refused(403, 'role'); };
  if (!isRole(role)) throw new Refused(403, 'role');

  if (call === 'GET /office') {
    const since = new Date(now - 13 * DAY).toISOString().slice(0, 10), week = now - 7 * DAY;
    const care = may(role, 'care'), voice = may(role, 'voice');
    const [people, days, circles, faults, book, reports, staff, letters] = await db.batch([
      db.prepare('SELECT COUNT(*) AS every, COALESCE(SUM(created > ?1), 0) AS fresh, (SELECT COUNT(DISTINCT user) FROM rounds WHERE day >= ?2 AND at > ?1) AS active FROM users').bind(week, new Date(week - DAY).toISOString().slice(0, 10)),
      db.prepare('SELECT day, COUNT(*) AS n, SUM(min) AS min, COUNT(DISTINCT user) AS who FROM rounds WHERE day >= ? GROUP BY day ORDER BY day').bind(since),
      db.prepare('SELECT (SELECT COUNT(*) FROM circles) AS every, (SELECT COUNT(*) FROM mates WHERE seen > ?) AS active').bind(week),
      db.prepare('SELECT * FROM faults ORDER BY last DESC LIMIT 40'),
      db.prepare('SELECT a.id, a.at, a.what, a.detail, u.name FROM audit a LEFT JOIN users u ON u.id = a.user ORDER BY a.id DESC LIMIT ?').bind(BOOK),
      cases(db),
      db.prepare("SELECT id, name, role FROM users WHERE role IN ('mod', 'owner') ORDER BY name LIMIT 60"),
      db.prepare("SELECT COUNT(*) AS n FROM feedback WHERE step = 'got'"),
    ]);
    // Only what this role works with leaves the server.
    return {
      me: { id: user.id, name: user.name, role }, ...(await siteOf(env)),
      ...(care && { numbers: { people: people!.results[0], days: days!.results, groups: circles!.results[0] }, faults: faults!.results }),
      ...(voice && { reports: reports!.results as unknown as Case[], staff: staff!.results, letters: (letters!.results[0] as { n: number }).n }),
      ...(may(role, 'book') && { book: (book!.results as { detail: string }[]).map((b) => ({ ...b, detail: JSON.parse(b.detail || 'null') as unknown })) }),
    };
  }
  if (call === 'GET /office/numbers') { only('care'); return numbers(db); }
  if (call === 'GET /office/letters') { only('voice'); return inbox(db, url); }
  if (call === 'GET /office/picture') { only('voice'); const n = Number(url.searchParams.get('n')); return pictureOf(db, url.searchParams.get('id') ?? '', whole(n, 0, 9) ? n : 0); }
  if (call === 'GET /office/ideas') { only('voice'); return tended(db, user, url); }
  if (call === 'GET /office/pages') { only('site'); return { pages: await pagesOf(db, url.searchParams.get('kind')) }; }
  if (call === 'GET /office/seo') { only('site'); return atlas(env); }
  if (call === 'GET /office/people') {
    only('people');
    const q = line(url.searchParams.get('q'), 40), from = Number(url.searchParams.get('from') ?? 0);
    const { results } = await db.prepare(`SELECT u.id, u.name, u.created, u.role, u.slug IS NOT NULL AS shared, COALESCE((SELECT muted FROM hosts h WHERE h.user = u.id), 0) AS muted, (SELECT COUNT(*) FROM sessions s WHERE s.user = u.id AND s.expires > ?1) AS open,
      (SELECT COUNT(*) FROM rounds r WHERE r.user = u.id) AS rounds, (SELECT COALESCE(SUM(min), 0) FROM rounds r WHERE r.user = u.id) AS min, (SELECT MAX(at) FROM rounds r WHERE r.user = u.id) AS last
      FROM users u WHERE u.name LIKE ?2 ESCAPE '\\' ORDER BY (u.role = '') , u.created DESC, u.id LIMIT ?3 OFFSET ?4`).bind(now, `%${q.replace(/[\\%_]/g, '\\$&')}%`, PEOPLE + 1, whole(from, 0, 1e6) ? from : 0).all();
    return { people: results.slice(0, PEOPLE), more: results.length > PEOPLE };
  }

  if (/^\w+ \/office\/club(\/|$)/.test(call)) { only('gifts'); return clubOffice(request, env, call, user, url); }
  if (call === 'GET /office/waiting') { only('people'); return waitingList(db, beforeOf(url.searchParams.get('before'))); }

  const b = await bodyOf(request);
  if (call === 'POST /office/waiting') { only('people'); return waitingDrop(db, user, b.email); }
  if (call === 'POST /office/letter') { only('voice'); return file(db, user, b, now); }
  if (call === 'POST /office/idea') { only('voice'); return tend(db, user, b, now); }
  if (call === 'PUT /office/site') {
    only('site');
    const old = await siteOf(env);
    if (b.rev !== old.rev) throw new Refused(409, 'changed');
    const sent = readSite(b.site), site = after(old.site, may(role, 'gifts') ? sent : { ...sent, club: old.site.club }, now), done = changes(old.site, site);
    if (!done.length) return old;
    const text = JSON.stringify(site);
    // Two people may save together. Only the one whose copy is the newest gets through, and only that one is written in the book.
    const [saved] = await db.batch([
      old.rev ? db.prepare('UPDATE site SET value = ?, rev = rev + 1 WHERE id = 1 AND rev = ?').bind(text, old.rev) : db.prepare('INSERT INTO site (id, value, rev) VALUES (1, ?, 1) ON CONFLICT DO NOTHING').bind(text),
      db.prepare("INSERT INTO audit (at, user, what, detail) SELECT ?, ?, 'site', ? WHERE changes() = 1").bind(now, user.id, JSON.stringify(done)),
    ]);
    if (!saved!.meta.changes) throw new Refused(409, 'changed');
    return { site, rev: old.rev + 1 };
  }
  if (call === 'POST /office/incident') { only('care'); return incident(db, user, b); }
  if (call === 'PUT /office/page') { only('site'); const kept = await write(db, user, b, now); forget(); return kept; }
  if (call === 'POST /office/fixed') {
    only('care');
    if (typeof b.id !== 'string') throw new Refused(400, 'id');
    const gone = await db.prepare('DELETE FROM faults WHERE id = ? RETURNING text').bind(b.id).first<{ text: string }>();
    if (gone) await note(db, user, 'fixed', gone.text).run();
    return {};
  }
  if (call === 'POST /office/report') {
    only('voice');
    const verdict = (['fine', 'drop', 'mute'] as const).find((v) => v === b.do);
    if (!verdict || !whole(b.id, 1, Number.MAX_SAFE_INTEGER)) throw new Refused(400, 'do');
    const done = await judge(db, b.id, verdict, now);
    if (done) await note(db, user, 'report', [done.about, done.kind, verdict]).run();
    return {};
  }
  if (call === 'POST /office/person') {
    only('people');
    const who = typeof b.id === 'string' ? await db.prepare('SELECT * FROM users WHERE id = ?').bind(b.id).first<User>() : null;
    if (!who) throw new Refused(404, 'person');
    if (b.do === 'unshare') await db.batch([db.prepare('UPDATE users SET slug = NULL, shown = 0 WHERE id = ?').bind(who.id), note(db, user, 'unshare', who.id)]);
    else if (b.do === 'signout') await db.batch([db.prepare('DELETE FROM sessions WHERE user = ?').bind(who.id), note(db, user, 'signout', who.id)]);
    else if (b.do === 'unmute') await db.batch([db.prepare('UPDATE hosts SET muted = 0 WHERE user = ?').bind(who.id), note(db, user, 'unmute', who.id)]);
    else if (b.do === 'role' && (b.role === '' || isRole(b.role))) {
      // So the office always has an owner.
      if (who.id === user.id) throw new Refused(409, 'self');
      await db.batch([db.prepare('UPDATE users SET role = ? WHERE id = ?').bind(b.role, who.id), note(db, user, 'role', [who.id, who.role, b.role])]);
    } else throw new Refused(400, 'do');
    return {};
  }
  throw new Refused(404, 'path');
}

/** An error on somebody's page. Nothing in it says whose. */
export async function fault(request: Request, env: Env): Promise<unknown> {
  const { success } = await env.DOOR.limit({ key: `fault ${request.headers.get('CF-Connecting-IP') ?? 'local'}` });
  if (!success) throw new Refused(429, 'slow down');
  const b = await bodyOf(request), text = line(b.text, 300), place = line(b.place, 400), browser = browserOf(request.headers.get('User-Agent') ?? ''), now = Date.now();
  if (!text) throw new Refused(400, 'text');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM faults WHERE last < ?').bind(now - KEPT),
    env.DB.prepare('INSERT INTO faults (id, text, place, browser, first, last) SELECT ?1, ?2, ?3, ?4, ?5, ?5 WHERE (SELECT COUNT(*) FROM faults) < ?6 OR EXISTS (SELECT 1 FROM faults WHERE id = ?1) ON CONFLICT (id) DO UPDATE SET last = excluded.last, count = count + 1').bind((await hash(`${text}\n${place}\n${browser}`)).slice(0, 24), text, place, browser, now, FAULTS),
  ]);
  return {};
}
export const site = async (env: Env): Promise<Response> => { const r = json((await siteOf(env)).site); r.headers.set('Cache-Control', 'public, max-age=60'); return r; };
