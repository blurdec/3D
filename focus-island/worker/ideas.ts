/*
 * The idea board. Everyone may read it. Writing on it and wanting something takes an account, so each person counts
 * once. A name is only on it when the writer said so, and what people tell us in private (feedback.ts) never comes here.
 */
import { lines } from '../src/feedback';
import { isWhy } from '../src/friends';
import { isAbout, isPrivate, isSort, isStep, readIdea, ROOM, type Idea, type Sort, type Tended, type Word } from '../src/ideas';
import { line } from '../src/card';
import { bodyOf, DAY, random, Refused, whole, type Env, type Loose, type User } from './http';
import { note } from './office';

/** In a day, from one account. */
const IDEAS = 5, WORDS = 30;
const ID = /^[a-z0-9]{12,24}$/;
const idOf = (v: unknown): string => { if (typeof v !== 'string' || !ID.test(v)) throw new Refused(404, 'gone'); return v; };

interface Row { id: string; at: number; user: string; kind: Idea['kind']; title: string; text: string; votes: number; words: number; step: Idea['step']; moved: number; name: string | null; named: number; pinned: number; same: string; want: number; seen: number | null; muted?: number }
/** `?1` is whoever is looking, or ''. */
const COLUMNS = `i.*, u.name, (SELECT COUNT(*) FROM idea_words w WHERE w.idea = i.id) AS words,
  EXISTS (SELECT 1 FROM idea_votes v WHERE v.idea = i.id AND v.user = ?1) AS want, (SELECT seen FROM idea_follows f WHERE f.idea = i.id AND f.user = ?1) AS seen`;
const FROM = 'FROM ideas i JOIN users u ON u.id = i.user';
const shown = (r: Row, me: string): Idea => ({
  id: r.id, at: r.at, kind: r.kind, title: r.title, text: r.text, votes: r.votes, words: r.words, step: r.step, moved: r.moved,
  ...(r.named && r.name && { name: r.name }), ...(r.pinned && { pinned: true as const }), ...(r.user === me && { own: true as const }), ...(r.want && { want: true as const }),
  ...(r.seen !== null && { follow: true as const }), ...(r.seen !== null && r.moved > r.seen && { fresh: true as const }), ...(r.same && { same: r.same }),
});
const ORDER: Record<Sort, string> = { top: 'i.votes DESC, i.at DESC', new: 'i.at DESC', moved: 'i.moved DESC' };
const like = (q: string): string => `%${q.replace(/[\\%_]/g, '\\$&')}%`;

async function listOf(db: D1Database, me: string, url: URL, columns = COLUMNS): Promise<{ rows: Row[]; more: boolean }> {
  const get = (k: string): string => url.searchParams.get(k) ?? '', step = get('step'), kind = get('kind'), sort = get('sort'), q = lines(get('q'), 60), from = Number(get('from') || 0);
  const { results } = await db.prepare(`SELECT ${columns} ${FROM} WHERE i.same = '' AND (?2 = '' OR i.step = ?2 OR (?2 = 'on' AND i.step NOT IN ('done', 'shut'))) AND (?3 = '' OR i.kind = ?3)
    AND (?4 = '' OR i.title LIKE ?5 ESCAPE '\\' OR i.text LIKE ?5 ESCAPE '\\') ORDER BY i.pinned DESC, ${ORDER[isSort(sort) ? sort : 'top']}, i.id LIMIT ?6 OFFSET ?7`)
    .bind(me, isStep(step) || step === 'on' ? step : '', isAbout(kind) ? kind : '', q, like(q), ROOM.page + 1, whole(from, 0, 1e5) ? from : 0).all<Row>();
  return { rows: results.slice(0, ROOM.page), more: results.length > ROOM.page };
}
async function wordsOf(db: D1Database, ids: readonly string[], me: string, all = false): Promise<Map<string, Word[]>> {
  const { results } = await db.prepare('SELECT w.*, u.name FROM idea_words w JOIN users u ON u.id = w.user WHERE w.idea IN (SELECT value FROM json_each(?)) ORDER BY w.id LIMIT ?').bind(JSON.stringify(ids), ROOM.words * 5)
    .all<{ id: number; idea: string; at: number; user: string; team: number; named: number; text: string; name: string }>(), out = new Map<string, Word[]>();
  // The team speaks with one voice, also to those who know who it was.
  for (const w of results) out.set(w.idea, [...(out.get(w.idea) ?? []), { id: w.id, at: w.at, text: w.text, ...(w.team ? { team: true as const } : w.user === me && { own: true as const }), ...((all || (w.named && !w.team)) && { name: w.name }) }]);
  return out;
}

export async function ideas(request: Request, env: Env, call: string, user: User | undefined): Promise<unknown> {
  const db = env.DB, me = user?.id ?? '', now = Date.now(), url = new URL(request.url);
  /** One idea and everything said about it. What was put together with another leads there. */
  const one = async (id: string): Promise<{ idea: Idea; talk: Word[] }> => {
    const find = (x: string): Promise<Row | null> => db.prepare(`SELECT ${COLUMNS} ${FROM} WHERE i.id = ?2`).bind(me, x).first<Row>();
    let row = await find(id);
    if (row?.same) row = await find(row.same);
    if (!row) throw new Refused(404, 'gone');
    return { idea: shown(row, me), talk: (await wordsOf(db, [row.id], me)).get(row.id) ?? [] };
  };
  if (call === 'GET /ideas') { const { rows, more } = await listOf(db, me, url); return { ideas: rows.map((r) => shown(r, me)), more }; }
  if (call === 'GET /ideas/one') return one(idOf(url.searchParams.get('id')));
  if (call === 'GET /ideas/near') {
    // Every word that is in a title counts, a long one twice, so an idea that is there already is found before it is written again.
    const all = [...new Set(lines(url.searchParams.get('q'), 120).split(' ').filter((w) => w.length > 2))].slice(0, 6);
    if (!all.length) return { ideas: [] };
    const { results } = await db.prepare(`SELECT ${COLUMNS}, ${all.map((w, n) => `(i.title LIKE ?${n + 3} ESCAPE '\\') * ${w.length > 5 ? 2 : 1}`).join(' + ')} AS near ${FROM} WHERE i.same = '' AND i.kind <> 'team' AND near >= ?2 ORDER BY near DESC, i.votes DESC LIMIT 3`)
      .bind(me, all.length > 2 ? 2 : 1, ...all.map(like)).all<Row>();
    return { ideas: results.map((r) => shown(r, me)) };
  }

  if (!user) throw new Refused(401, 'signed out');
  if (call === 'GET /ideas/mine') {
    const { results } = await db.prepare(`SELECT ${COLUMNS} ${FROM} WHERE i.same = '' AND i.id IN (SELECT idea FROM idea_follows WHERE user = ?1) ORDER BY i.moved DESC LIMIT 60`).bind(me).all<Row>();
    return { ideas: results.map((r) => shown(r, me)) };
  }
  const b = await bodyOf(request);
  if (call === 'POST /ideas/seen') { await db.prepare('UPDATE idea_follows SET seen = ? WHERE idea = ? AND user = ?').bind(now, idOf(b.id), me).run(); return {}; }
  if (call === 'POST /ideas/erase') {
    // Only their own: the whole idea, or one thing they said.
    const { meta } = await (whole(b.word, 1, Number.MAX_SAFE_INTEGER) ? db.prepare('DELETE FROM idea_words WHERE id = ? AND user = ? AND team = 0').bind(b.word, me) : db.prepare('DELETE FROM ideas WHERE id = ? AND user = ?').bind(idOf(b.id), me)).run();
    if (!meta.changes) throw new Refused(404, 'gone');
    return {};
  }
  if (!(await env.DOOR.limit({ key: `ideas ${me}` })).success) throw new Refused(429, 'slow down');
  /** Up, in its own place, and not ours. */
  const open = "EXISTS (SELECT 1 FROM ideas WHERE id = ?1 AND same = '' AND kind <> 'team')";
  const follow = (id: string): D1PreparedStatement => db.prepare(`INSERT INTO idea_follows (idea, user, seen) SELECT ?1, ?2, ?3 WHERE ${open} ON CONFLICT (idea, user) DO UPDATE SET seen = excluded.seen`).bind(id, me, now);
  if (call === 'POST /ideas/want') {
    const id = idOf(b.id);
    if (b.on === false) await db.prepare('DELETE FROM idea_votes WHERE idea = ? AND user = ?').bind(id, me).run();
    // Whoever wants something also hears what becomes of it.
    else await db.batch([db.prepare(`INSERT INTO idea_votes (idea, user, at) SELECT ?1, ?2, ?3 WHERE ${open} AND (SELECT step FROM ideas WHERE id = ?1) NOT IN ('done', 'shut') ON CONFLICT DO NOTHING`).bind(id, me, now), follow(id)]);
    return one(id);
  }
  if (call === 'POST /ideas/follow') { const id = idOf(b.id); await (b.on === false ? db.prepare('DELETE FROM idea_follows WHERE idea = ? AND user = ?').bind(id, me) : follow(id)).run(); return one(id); }
  if (call === 'POST /ideas/report') {
    const word = whole(b.word, 1, Number.MAX_SAFE_INTEGER);
    if (!isWhy(b.why)) throw new Refused(400, 'report');
    const found = await (word ? db.prepare('SELECT user, text FROM idea_words WHERE id = ? AND user <> ? AND team = 0').bind(b.word, me) : db.prepare("SELECT user, title || char(10) || text AS text FROM ideas WHERE id = ? AND user <> ? AND kind <> 'team'").bind(idOf(b.id), me)).first<{ user: string; text: string }>();
    if (!found) throw new Refused(404, 'gone');
    await db.prepare('INSERT OR IGNORE INTO reports (at, user, about, kind, ref, why, text) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(now, me, found.user, word ? 'word' : 'idea', String(word ? b.word : b.id), b.why, found.text).run();
    return {};
  }

  // From here on it is writing for everyone to read.
  if ((await db.prepare('SELECT muted FROM hosts WHERE user = ?').bind(me).first<{ muted: number }>())?.muted) throw new Refused(403, 'muted');
  if (call === 'POST /ideas/send') {
    const put = readIdea(b), id = idOf(b.id);
    if (typeof put === 'string') throw new Refused(400, put);
    const { n } = (await db.prepare('SELECT COUNT(*) AS n FROM ideas WHERE user = ? AND at > ?').bind(me, now - DAY).first<{ n: number }>())!;
    // Sent twice because the first answer got lost: it is up already.
    const twin = await db.prepare('SELECT user FROM ideas WHERE id = ?').bind(id).first<{ user: string }>();
    if (twin) { if (twin.user !== me) throw new Refused(409, 'again'); return one(id); }
    if (n >= IDEAS) throw new Refused(429, 'enough');
    await db.batch([
      db.prepare('INSERT INTO ideas (id, at, user, kind, title, text, named, moved) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?2)').bind(id, now, me, put.kind, put.title, put.text, Number(put.named)),
      db.prepare('INSERT INTO idea_votes (idea, user, at) VALUES (?, ?, ?)').bind(id, me, now), follow(id),
    ]);
    return one(id);
  }
  if (call === 'POST /ideas/say') {
    const id = idOf(b.id), text = lines(b.text, ROOM.say);
    if (text.length < 2) throw new Refused(400, 'text');
    if (isPrivate(text)) throw new Refused(400, 'private');
    const { n, words } = (await db.prepare('SELECT (SELECT COUNT(*) FROM idea_words WHERE user = ?1 AND at > ?2) AS n, (SELECT COUNT(*) FROM idea_words WHERE idea = ?3) AS words').bind(me, now - DAY, id).first<{ n: number; words: number }>())!;
    if (n >= WORDS) throw new Refused(429, 'enough');
    if (words >= ROOM.words) throw new Refused(409, 'full');
    const [said] = await db.batch([db.prepare(`INSERT INTO idea_words (idea, user, at, named, text) SELECT ?1, ?2, ?3, ?4, ?5 WHERE ${open}`).bind(id, me, now, Number(b.named === true), text), follow(id)]);
    if (!said!.meta.changes) throw new Refused(404, 'gone');
    return one(id);
  }
  throw new Refused(404, 'path');
}

/* ---- for the office, which has asked already whether this person may ---- */
export async function tended(db: D1Database, user: User, url: URL): Promise<{ ideas: Tended[]; more: boolean; steps: Record<string, number> }> {
  const [{ rows, more }, count] = await Promise.all([
    listOf(db, user.id, url, `${COLUMNS}, COALESCE((SELECT muted FROM hosts h WHERE h.user = i.user), 0) AS muted`),
    db.prepare("SELECT step, COUNT(*) AS n FROM ideas WHERE same = '' AND kind <> 'team' GROUP BY step").all<{ step: string; n: number }>(),
  ]), talk = await wordsOf(db, rows.map((r) => r.id), user.id, true);
  return { ideas: rows.map((r) => ({ ...shown(r, user.id), who: r.name ?? '', muted: !!r.muted, talk: talk.get(r.id) ?? [] })), more, steps: Object.fromEntries(count.results.map((c) => [c.step, c.n])) };
}
export async function tend(db: D1Database, user: User, b: Loose, now: number): Promise<unknown> {
  if (b.do === 'post') {
    const title = line(b.title, ROOM.title), text = lines(b.text, ROOM.text), id = random(8);
    if (!title || !text) throw new Refused(400, 'text');
    await db.batch([db.prepare("INSERT INTO ideas (id, at, user, kind, title, text, moved, pinned) VALUES (?1, ?2, ?3, 'team', ?4, ?5, ?2, 1)").bind(id, now, user.id, title, text), note(db, user, 'idea', [id, 'post', title])]);
    return { id };
  }
  const row = await db.prepare('SELECT * FROM ideas WHERE id = ?').bind(idOf(b.id)).first<Row>();
  if (!row) throw new Refused(404, 'gone');
  const log = (...more: string[]): D1PreparedStatement => note(db, user, 'idea', [row.id, String(b.do), b.do === 'drop' ? '' : row.title, ...more]), run = (sql: string, ...v: unknown[]): D1PreparedStatement => db.prepare(sql).bind(...v);
  if (b.do === 'step') {
    if (!isStep(b.step)) throw new Refused(400, 'step');
    if (b.step !== row.step) await db.batch([run('UPDATE ideas SET step = ?, moved = ? WHERE id = ?', b.step, now, row.id), log(b.step)]);
  } else if (b.do === 'say') {
    const text = lines(b.text, ROOM.say);
    if (!text) throw new Refused(400, 'text');
    await db.batch([run('INSERT INTO idea_words (idea, user, at, team, text) VALUES (?, ?, ?, 1, ?)', row.id, user.id, now, text), run('UPDATE ideas SET moved = ? WHERE id = ?', now, row.id), log()]);
  } else if (b.do === 'pin') await db.batch([run('UPDATE ideas SET pinned = ? WHERE id = ?', Number(b.on === true), row.id), log(b.on === true ? 'on' : 'off')]);
  else if (b.do === 'join') {
    const to = await run("SELECT id, title FROM ideas WHERE id = ? AND id <> ? AND same = '' AND kind <> 'team'", idOf(b.to), row.id).first<{ id: string; title: string }>();
    if (!to || row.same || row.kind === 'team') throw new Refused(409, 'join');
    await db.batch([
      run('INSERT OR IGNORE INTO idea_votes (idea, user, at) SELECT ?1, user, at FROM idea_votes WHERE idea = ?2', to.id, row.id),
      // Those who followed the one hear that it went on here.
      run('INSERT OR IGNORE INTO idea_follows (idea, user, seen) SELECT ?1, user, 0 FROM idea_follows WHERE idea = ?2', to.id, row.id),
      run('UPDATE idea_words SET idea = ?1 WHERE idea = ?2', to.id, row.id), run('DELETE FROM idea_votes WHERE idea = ?', row.id), run('DELETE FROM idea_follows WHERE idea = ?', row.id),
      run('UPDATE ideas SET same = ?1, pinned = 0 WHERE id = ?2 OR same = ?2', to.id, row.id), log(to.title),
    ]);
  } else if (b.do === 'drop') await db.batch([run('DELETE FROM ideas WHERE id = ?', row.id), log()]);
  else if (b.do === 'wipe') { if (!whole(b.word, 1, Number.MAX_SAFE_INTEGER)) throw new Refused(400, 'word'); await db.batch([run('DELETE FROM idea_words WHERE id = ? AND idea = ?', b.word, row.id), log()]); }
  else throw new Refused(400, 'do');
  return {};
}
