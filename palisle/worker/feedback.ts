/*
 * What people tell us, and what we answer. A guest can do this too: each one comes with a secret that only the browser
 * it was sent from has, and the database only knows its fingerprint. We keep no address and nothing about the device
 * that was not in the letter itself.
 */
import { FITS, isStep, isTopic, lines, pictureType, readTold, type Filed, type Sent, type Step, type Word } from '../src/feedback';
import { bodyOf, DAY, hash, Refused, whole, type Env, type Loose, type User } from './http';
import { note } from './office';

/** In a day: from one account, from all guests together, and what the sender may add to one letter. */
const MINE = 12, GUESTS = 150, ADDED = 20;
/** Pictures of something that is over are kept this long, and what guests sent this long after it ended. */
const PICTURES = 90 * DAY, OVER = 365 * DAY;
const PAGE = 30;
const ID = /^[0-9a-f]{24}$/, TICKET = /^[0-9a-f]{32}$/;

interface Row { id: string; at: number; user: string | null; kind: Sent['kind']; title: string; text: string; score: number; page: Sent['page']; email: string; about: string; step: Step; moved: number; looked: number; keeper: string; pictures: number; name?: string | null }
const HAS = '(SELECT COUNT(*) FROM feedback_pictures p WHERE p.feedback = f.id) AS pictures';

async function talkOf(db: D1Database, rows: readonly Row[], desk: boolean): Promise<Map<string, Word[]>> {
  const { results } = await db.prepare(`SELECT t.id, t.feedback, t.at, t.side, t.text, u.name FROM feedback_talk t LEFT JOIN users u ON u.id = t.user WHERE t.feedback IN (SELECT value FROM json_each(?)) ${desk ? '' : "AND t.side != 'desk'"} ORDER BY t.id`)
    .bind(JSON.stringify(rows.map((r) => r.id))).all<Word & { feedback: string; name: string | null }>(), out = new Map<string, Word[]>();
  // The sender talks with the island, not with one of us by name.
  for (const { feedback, name, ...w } of results) out.set(feedback, [...(out.get(feedback) ?? []), { ...w, ...(desk && name && { name }) }]);
  return out;
}
const seen = (r: Row, talk: Word[]): Sent => ({ id: r.id, at: r.at, kind: r.kind, title: r.title, text: r.text, score: r.score, page: r.page, email: r.email, about: r.about, step: r.step, moved: r.moved, fresh: r.moved > r.looked, pictures: r.pictures, talk });

async function limit(env: Env, request: Request, what: string): Promise<void> {
  if (!(await env.DOOR.limit({ key: `${what} ${request.headers.get('CF-Connecting-IP') ?? 'local'}` })).success) throw new Refused(429, 'slow down');
}
function pictures(v: unknown): { type: string; data: Uint8Array }[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > FITS.pictures) throw new Refused(400, 'pictures');
  return v.map((p) => {
    if (typeof p !== 'string' || p.length > FITS.picture * 1.4) throw new Refused(413, 'pictures');
    let data: Uint8Array;
    try { data = Uint8Array.from(atob(p), (c) => c.charCodeAt(0)); } catch { throw new Refused(400, 'pictures'); }
    const type = pictureType(data);
    if (!type || data.length > FITS.picture) throw new Refused(400, 'pictures');
    return { type, data };
  });
}
export async function pictureOf(db: D1Database, id: string, n: number): Promise<Response> {
  const p = await db.prepare('SELECT type, data FROM feedback_pictures WHERE feedback = ? AND n = ?').bind(id, n).first<{ type: string; data: number[] | ArrayBuffer }>();
  if (!p) throw new Refused(404, 'picture');
  return new Response(new Uint8Array(p.data), { headers: { 'Content-Type': p.type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
}

/** For whoever sent something. `user` is nobody for a guest. */
export async function feedback(request: Request, env: Env, call: string, user: User | undefined): Promise<unknown> {
  const db = env.DB, now = Date.now(), b = await bodyOf(request);
  /** One they may see: it is on their account, or their browser has its secret. */
  const mine = async (): Promise<Row> => {
    if (typeof b.id !== 'string' || !ID.test(b.id)) throw new Refused(404, 'gone');
    const row = await db.prepare(`SELECT f.*, ${HAS} FROM feedback f WHERE f.id = ?`).bind(b.id).first<Row & { ticket: string }>(), secret = typeof b.ticket === 'string' && TICKET.test(b.ticket) ? await hash(b.ticket) : undefined;
    if (!row || !((user && row.user === user.id) || (secret && row.ticket === secret))) throw new Refused(404, 'gone');
    return row;
  };
  const one = async (id: string): Promise<Sent> => { const row = (await db.prepare(`SELECT f.*, ${HAS} FROM feedback f WHERE f.id = ?`).bind(id).first<Row>())!; return seen(row, (await talkOf(db, [row], false)).get(id) ?? []); };

  if (call === 'POST /feedback/mine') {
    const tickets = (Array.isArray(b.tickets) ? b.tickets : []).filter((t): t is string => typeof t === 'string' && TICKET.test(t)).slice(0, FITS.mine);
    if (!tickets.length && !user) return { sent: [] };
    const { results } = await db.prepare(`SELECT f.*, ${HAS} FROM feedback f WHERE f.ticket IN (SELECT value FROM json_each(?1)) OR f.user = ?2 ORDER BY f.at DESC LIMIT ?3`).bind(JSON.stringify(await Promise.all(tickets.map(hash))), user?.id ?? '', FITS.mine).all<Row>(), talk = await talkOf(db, results, false);
    return { sent: results.map((r) => seen(r, talk.get(r.id) ?? [])) };
  }
  if (call === 'POST /feedback/send') {
    await limit(env, request, 'feedback');
    const told = readTold(b), art = pictures(b.pictures), who = user && b.quiet !== true ? user.id : null, ticket = typeof b.ticket === 'string' && TICKET.test(b.ticket) ? b.ticket : undefined;
    if (typeof told === 'string') throw new Refused(400, told);
    if (!ticket) throw new Refused(400, 'ticket');
    const key = await hash(ticket), day = now - DAY;
    // Sent twice because the first answer got lost: it is here already.
    const twin = await db.prepare('SELECT id FROM feedback WHERE ticket = ?').bind(key).first<{ id: string }>();
    if (twin) return { sent: await one(twin.id) };
    const many = (await db.prepare(who ? 'SELECT COUNT(*) AS n FROM feedback WHERE user = ? AND at > ?' : "SELECT COUNT(*) AS n FROM feedback WHERE user IS NULL AND ? = '' AND at > ?").bind(who ?? '', day).first<{ n: number }>())!.n;
    if (many >= (who ? MINE : GUESTS)) throw new Refused(429, who ? 'enough' : 'full');
    const id = key.slice(0, 24);
    await db.batch([
      db.prepare("DELETE FROM feedback_pictures WHERE feedback IN (SELECT id FROM feedback WHERE step IN ('done', 'shut') AND moved < ?)").bind(now - PICTURES),
      db.prepare("DELETE FROM feedback WHERE user IS NULL AND step IN ('done', 'shut') AND moved < ?").bind(now - OVER),
      db.prepare('INSERT INTO feedback (id, at, user, ticket, kind, title, text, score, page, email, about, looked) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?2)').bind(id, now, who, key, told.topic, told.title, told.text, told.score, told.page, told.email, told.about),
      ...art.map((p, n) => db.prepare('INSERT INTO feedback_pictures (feedback, n, type, data) VALUES (?, ?, ?, ?)').bind(id, n, p.type, p.data)),
    ]);
    return { sent: await one(id) };
  }
  if (call === 'POST /feedback/picture') { const row = await mine(); return pictureOf(db, row.id, whole(b.n, 0, FITS.pictures) ? b.n : 0); }
  if (call === 'POST /feedback/seen') { const row = await mine(); await db.prepare('UPDATE feedback SET looked = ? WHERE id = ?').bind(now, row.id).run(); return {}; }
  if (call === 'POST /feedback/gone') { const row = await mine(); await db.prepare('DELETE FROM feedback WHERE id = ?').bind(row.id).run(); return {}; }
  if (call === 'POST /feedback/say') {
    await limit(env, request, 'feedback');
    const row = await mine(), text = lines(b.text, FITS.say);
    if (!text) throw new Refused(400, 'text');
    // Something that is closed for good starts a new letter instead.
    if (row.step === 'shut') throw new Refused(409, 'shut');
    const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM feedback_talk WHERE feedback = ? AND side = 'them' AND at > ?").bind(row.id, now - DAY).first<{ n: number }>())!;
    if (n >= ADDED) throw new Refused(429, 'enough');
    await db.batch([
      db.prepare("INSERT INTO feedback_talk (feedback, at, side, text) VALUES (?, ?, 'them', ?)").bind(row.id, now, text),
      // An answer to something that was done puts it back on the desk.
      db.prepare("UPDATE feedback SET looked = ?, step = CASE step WHEN 'done' THEN 'look' ELSE step END WHERE id = ?").bind(now, row.id),
    ]);
    return { sent: await one(row.id) };
  }
  throw new Refused(404, 'path');
}

/** For the desk. The office has asked already whether this person may. */
export async function inbox(db: D1Database, url: URL): Promise<unknown> {
  const get = (k: string): string => url.searchParams.get(k) ?? '', step = get('step'), kind = get('kind'), q = lines(get('q'), 60), from = Number(get('from') || 0), keeper = get('keeper');
  const [list, count] = await db.batch([
    db.prepare(`SELECT f.*, u.name, ${HAS} FROM feedback f LEFT JOIN users u ON u.id = f.user
      WHERE (?1 = '' OR f.step = ?1 OR (?1 = 'open' AND f.step NOT IN ('done', 'shut'))) AND (?2 = '' OR f.kind = ?2) AND (?3 = '' OR f.title LIKE ?4 ESCAPE '\\' OR f.text LIKE ?4 ESCAPE '\\') AND (?5 = '' OR f.keeper = ?5)
      ORDER BY f.at DESC, f.id LIMIT ?6 OFFSET ?7`).bind(isStep(step) || step === 'open' ? step : '', isTopic(kind) ? kind : '', q, `%${q.replace(/[\\%_]/g, '\\$&')}%`, ID.test(keeper) ? keeper : '', PAGE + 1, whole(from, 0, 1e6) ? from : 0),
    db.prepare('SELECT step, COUNT(*) AS n FROM feedback GROUP BY step'),
  ]);
  const rows = (list!.results as unknown as Row[]).slice(0, PAGE), talk = await talkOf(db, rows, true);
  return {
    letters: rows.map((r): Filed => { const { fresh: _, ...s } = seen(r, talk.get(r.id) ?? []); return { ...s, name: r.name ?? null, user: r.user, keeper: r.keeper }; }),
    more: list!.results.length > PAGE, steps: Object.fromEntries((count!.results as { step: string; n: number }[]).map((c) => [c.step, c.n])),
  };
}
export async function file(db: D1Database, user: User, b: Loose, now: number): Promise<unknown> {
  const row = typeof b.id === 'string' && ID.test(b.id) ? await db.prepare('SELECT id, kind, step FROM feedback WHERE id = ?').bind(b.id).first<Row>() : null;
  if (!row) throw new Refused(404, 'letter');
  const text = lines(b.text, FITS.say), log = (what: string, ...more: string[]): D1PreparedStatement => note(db, user, 'letter', [row.id, row.kind, what, ...more]);
  if (b.do === 'step') {
    if (!isStep(b.step)) throw new Refused(400, 'step');
    if (b.step === row.step) return {};
    await db.batch([db.prepare('UPDATE feedback SET step = ?, moved = ? WHERE id = ?').bind(b.step, now, row.id), log('step', b.step)]);
  } else if (b.do === 'say') {
    if (!text) throw new Refused(400, 'text');
    await db.batch([db.prepare("INSERT INTO feedback_talk (feedback, at, side, user, text) VALUES (?, ?, 'us', ?, ?)").bind(row.id, now, user.id, text), db.prepare("UPDATE feedback SET moved = ?, step = CASE step WHEN 'got' THEN 'look' ELSE step END WHERE id = ?").bind(now, row.id), log('say')]);
  } else if (b.do === 'note') {
    if (!text) throw new Refused(400, 'text');
    await db.prepare("INSERT INTO feedback_talk (feedback, at, side, user, text) VALUES (?, ?, 'desk', ?, ?)").bind(row.id, now, user.id, text).run();
  } else if (b.do === 'keep') {
    const who = b.who === '' ? '' : typeof b.who === 'string' ? (await db.prepare("SELECT id FROM users WHERE id = ? AND role IN ('mod', 'owner')").bind(b.who).first<{ id: string }>())?.id : undefined;
    if (who === undefined) throw new Refused(404, 'person');
    await db.batch([db.prepare('UPDATE feedback SET keeper = ? WHERE id = ?').bind(who, row.id), log('keep', who)]);
  } else if (b.do === 'drop') await db.batch([db.prepare('DELETE FROM feedback WHERE id = ?').bind(row.id), log('drop')]);
  else throw new Refused(400, 'do');
  return {};
}
