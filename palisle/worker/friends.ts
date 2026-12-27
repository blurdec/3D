/*
 * Friends, visits and the post. Every call asks the database again who may see what: a page only hides
 * what this file would refuse anyway. Someone who was blocked gets the same answers as for a person who is not there.
 */
import { line, NAME_LONG, TOWN_NAME, type Species } from '../src/card';
import economy from '../src/economy.json';
import { GAVE, GIFT, isArt, isWhy, handleOf, KINDS, MOST, OPEN, payment, SHUT, type Friend, type Isle, type Kind, type Mail, type Note, type Person, type Social, type Stranger } from '../src/friends';
import { codeOf, type Doing } from '../src/group';
import { companion, FOLK, LEVELS, readPals, together } from '../src/pal';
import { takes } from '../src/site';
import { since } from '../src/since';
import { code, dateOf, near, tell, type Row } from './groups';
import { bodyOf, DAY, random, Refused, whole, type Env, type Loose, type User } from './http';
import { siteOf } from './office';
import { earnings, SPENT } from './shop';
import { shownOf } from './shown';

interface Host { user: string; code: string; island: number; stats: number; status: number; looked: number; muted: number; handle: string | null; find: number; asks: number }
interface Someone { id: string; name: string; species: string | null }
const WHO = "u.id, u.name, json_extract(u.prefs, '$.pals.since[#-1][1]') AS species";
const person = ({ id, name, species }: Someone): Person => ({ id, name, species: FOLK.find((k) => k === species) ?? 'cat' });
type Known = Someone & { town: string | null; handle: string | null; at?: number };
/** Enough to know who is asking. The island's name is told only by those who show their island or let themselves be found, and by whoever asks. */
const stranger = (p: Known): Stranger => ({ ...person(p), town: p.town ? line(JSON.parse(p.town), TOWN_NAME) : '', ...(p.handle && { handle: p.handle }), ...(p.at && { at: p.at }) });
const TOWN = "(SELECT value FROM things t WHERE t.user = u.id AND t.name = 'town:name' AND t.value <> 'null')";
/** How one person stands to another, as SQL. */
const STANDS = "(SELECT stance FROM bonds WHERE user = ?2 AND other = u.id) AS mine, (SELECT stance FROM bonds WHERE user = u.id AND other = ?2) AS theirs";
const stands = (id: string, me: string, mine: string | null, theirs: string | null): NonNullable<Stranger['is']> => (id === me ? 'me' : mine === 'block' ? 'blocked' : mine && theirs ? 'friend' : mine ? 'sent' : theirs ? 'asks' : '');
/** Do both want it? The two are given as SQL. */
const friends = (a: string, b: string): string => `(EXISTS (SELECT 1 FROM bonds WHERE user = ${a} AND other = ${b} AND stance = 'friend') AND EXISTS (SELECT 1 FROM bonds WHERE user = ${b} AND other = ${a} AND stance = 'friend'))`;
const blocked = (a: string, b: string): string => `EXISTS (SELECT 1 FROM bonds WHERE stance = 'block' AND ((user = ${a} AND other = ${b}) OR (user = ${b} AND other = ${a})))`;
const own = (db: D1Database, user: string): Promise<Host | null> => db.prepare('SELECT * FROM hosts WHERE user = ?').bind(user).first<Host>();
const idOf = (v: unknown): string => (typeof v === 'string' && /^[a-z0-9]{6,32}$/.test(v) ? v : '');

/** Everything the window of friends shows. */
async function social(db: D1Database, user: User, day: string, now: number): Promise<Social> {
  const [mine, people, asks, counts] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT * FROM hosts WHERE user = ?').bind(user.id),
    db.prepare(`SELECT ${WHO}, b.stance, b.at, ${friends('?1', 'u.id')} AS both, h.handle, h.find, h.island, h.stats, h.status, a.doing, a.since, a.until, a.seen,
      (SELECT value FROM things t WHERE t.user = u.id AND t.name = 'town:name') AS town,
      (SELECT json_group_array(json_array(r.day, r.min)) FROM rounds r WHERE h.stats = 1 AND r.user = u.id AND r.at > ?2) AS days
      FROM bonds b JOIN users u ON u.id = b.other LEFT JOIN hosts h ON h.user = u.id LEFT JOIN mates a ON a.user = u.id WHERE b.user = ?1 ORDER BY b.at DESC`).bind(user.id, now - 9 * DAY),
    db.prepare(`SELECT ${WHO}, b.at, ${TOWN} AS town, h.handle FROM bonds b JOIN users u ON u.id = b.user LEFT JOIN hosts h ON h.user = u.id WHERE b.other = ?1 AND b.stance = 'friend' AND NOT EXISTS (SELECT 1 FROM bonds WHERE user = ?1 AND other = b.user) ORDER BY b.at DESC LIMIT ?2`).bind(user.id, MOST.friends),
    db.prepare(`SELECT (SELECT COUNT(*) FROM post WHERE host = ?1 AND opened = 0) AS mail, (SELECT COUNT(*) FROM likes WHERE host = ?1) AS likes,
      (SELECT COUNT(*) FROM notes WHERE host = ?1 AND at > (SELECT looked FROM hosts WHERE user = ?1)) AS notes`).bind(user.id),
  ]);
  const h = mine!.results[0] as unknown as Host | undefined;
  if (!h) return { ...SHUT, code: '', handle: '', friends: [], asks: [], sent: [], blocked: [], mail: 0, likes: 0, notes: 0 };
  type Line = Known & { find: number | null; stance: string; both: number; island: number | null; stats: number | null; status: number | null; doing: Doing | null; since: number; until: number; seen: number; days: string };
  const all = people!.results as unknown as Line[], from = dateOf(Date.parse(day) - 6 * DAY);
  return {
    code: h.code, handle: h.handle ?? '', island: h.island as Social['island'], stats: !!h.stats, status: !!h.status, find: !!h.find, requests: !!h.asks, ...(h.muted && { muted: true as const }),
    friends: all.filter((p) => p.both).map((p): Friend => {
      const isle = (p.island ?? 0) > 0, days = p.stats ? (JSON.parse(p.days) as [string, number][]) : [], add = (l: typeof days): number => l.reduce((n, [, min]) => n + min, 0);
      return {
        ...person(p), isle, town: isle && p.town ? line(JSON.parse(p.town), 24) : '',
        ...(p.status && p.doing && { doing: p.doing, since: p.since, until: p.until, seen: p.seen }),
        ...(p.stats && { today: add(days.filter(([d]) => d === day)), week: add(days.filter(([d]) => d >= from && d <= day)) }),
      };
    }),
    asks: (asks!.results as unknown as Known[]).map(stranger),
    sent: all.filter((p) => p.stance === 'friend' && !p.both).map((p) => stranger(p.find ? p : { ...p, town: null, handle: null })), blocked: all.filter((p) => p.stance === 'block').map(person),
    ...(counts!.results[0] as { mail: number; likes: number; notes: number }),
  };
}

/** The host of this island, if whoever is asking may see it. */
async function door(db: D1Database, viewer: string, find: { id: string } | { code: string }): Promise<{ host: User; friend: boolean }> {
  const by = 'id' in find ? 'h.user' : 'h.code', key = 'id' in find ? find.id : find.code;
  const row = key ? await db.prepare(`SELECT u.*, h.island AS open, h.muted, ${friends('?2', 'u.id')} AS friend, ${blocked('?2', 'u.id')} AS gone FROM hosts h JOIN users u ON u.id = h.user WHERE ${by} = ?1`).bind(key, viewer).first<User & { open: number; muted: number; friend: number; gone: number }>() : null;
  if (!row || row.gone) throw new Refused(404, 'code');
  if (row.id !== viewer && !(row.friend && row.open >= 1) && !(row.open === 2 && !row.muted)) throw new Refused(403, 'shut');
  return { host: row, friend: !!row.friend };
}
const book = async (db: D1Database, host: string, viewer: string): Promise<Note[]> => (await db.prepare(`SELECT n.id AS note, n.text, n.at, ${WHO} FROM notes n JOIN users u ON u.id = n.user
  WHERE n.host = ?1 AND NOT ${blocked('?2', 'n.user')} ORDER BY n.at DESC, n.id LIMIT ?3`).bind(host, viewer, MOST.notes).all<Someone & { note: string; text: string; at: number }>()).results
  .map((n): Note => ({ id: n.note, name: n.name, species: person(n).species, text: n.text, at: n.at, ...(n.id === viewer && { mine: true as const }), ...(host === viewer && { from: n.id }) }));

/** An island without what is nobody else's business: no dates, no prices, no subjects, and only the belongings that stand in the open. */
async function isle(db: D1Database, host: User, friend: boolean, viewer: string): Promise<Isle> {
  const [things, rounds, hearts] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT name, value FROM things WHERE user = ? AND value <> 'null' AND (${['put', 'move', 'site', 'look', 'wear', 'pal', 'town', 'buy', 'got', 'gift', 'crop', 'bake', 'bed'].map((p) => `(name >= '${p}:' AND name < '${p}:~')`).join(' OR ')})`).bind(host.id),
    db.prepare('SELECT at, min, vague FROM rounds WHERE user = ? ORDER BY at').bind(host.id),
    db.prepare('SELECT COUNT(*) AS likes, COALESCE(SUM(user = ?2), 0) AS liked FROM likes WHERE host = ?1').bind(host.id, viewer),
  ]);
  const all = (things!.results as { name: string; value: string }[]).map(({ name, value }) => [name, JSON.parse(value) as unknown] as const), log = (rounds!.results as { at: number; min: number; vague: number }[]).map((r) => ({ ...r, vague: !!r.vague }));
  const pals = readPals((JSON.parse(host.prefs) as Loose).pals), who = companion(pals), g = (v: unknown): string => { const x = (v as Loose | null)?.g; return typeof x === 'string' ? x : ''; };
  const looks = all.filter(([n]) => /^(put|move|site|look|wear):/.test(n) || n === 'town:theme' || n === `pal:${who}:temper`), town = all.find(([n]) => n === 'town:name')?.[1];
  const seen = new Set(looks.flatMap(([n, v]) => (n.startsWith('put:') ? [g(v)] : n.startsWith('wear:') ? [`wear_${g(v)}`] : n === 'town:theme' ? [`theme_${String(v)}`] : [])));
  // Land is seen by everyone who comes, whether anything stands on it or not.
  for (const [n, v] of all) if (n.startsWith('buy:') && g(v).startsWith('land_')) seen.add(g(v));
  const bought: Record<string, number> = {}, got: Record<string, number> = {}, count = (to: Record<string, number>, good: string, n = 1): void => { if (n > 0 && seen.has(good)) to[good] = (to[good] ?? 0) + n; };
  const beds: Isle['beds'] = [], grow: Readonly<Record<string, number>> = economy.grow;
  for (const [name, v] of all) {
    const at = name.indexOf(':'), kind = name.slice(0, at), rest = name.slice(at + 1), c = (v ?? {}) as { n?: unknown; u?: unknown; s?: unknown; at?: unknown };
    if (kind === 'buy') count(bought, g(v));
    else if (kind === 'gift') count(got, g(v));
    else if (kind === 'got') count(got, rest.slice(rest.lastIndexOf(':') + 1));
    else if (kind === 'crop' || kind === 'bake') count(got, kind === 'crop' ? `pot_${rest}` : rest, Number(c.n) - Number(c.u) || 0);
    else if (kind === 'bed' && typeof c.s === 'string' && typeof c.at === 'number' && Object.hasOwn(grow, c.s)) beds.push([Number(rest), c.s, Math.round(Math.min(1, since(log, c.at) / grow[c.s]!) * 100) / 100]);
  }
  const spent = together(pals, log), { likes, liked } = hearts!.results[0] as { likes: number; liked: number };
  return {
    who: person({ ...host, species: who }), town: line(town, 24), island: host.island ? (JSON.parse(host.island) as Isle['island']) : { seed: 1, rounds: 0, items: [] },
    names: pals.names, bonds: Object.fromEntries(FOLK.flatMap((k): [Species, number][] => { const min = LEVELS.findLast((l) => spent[k] >= l.min)!.min; return min ? [[k, min]] : []; })),
    looks: looks.map(([n, v]) => [n, v]), bought, got, beds, friend, likes, liked: !!liked, notes: friend || host.id === viewer ? await book(db, host.id, viewer) : [],
  };
}

/** A card, with or without a gift. It is paid for in the same step, so it is never sent for nothing or paid for twice. */
async function send(env: Env, user: User, b: Loose, now: number): Promise<void> {
  const db = env.DB, id = idOf(b.card), to = idOf(b.id), text = line(b.text, MOST.text), good = typeof b.good === 'string' ? b.good : '', how = good ? payment(good) : undefined;
  if (id.length < 16 || !isArt(b.art) || (!text && !good) || (good && !how)) throw new Refused(400, 'card');
  const day = now - DAY, look = await db.prepare(`SELECT ${friends('?1', '?2')} AS friend, (SELECT COUNT(*) FROM post WHERE id = ?3 AND user = ?1) AS done, (SELECT COUNT(*) FROM post WHERE user = ?1 AND host = ?2 AND at > ?4) AS pair,
    (SELECT COUNT(*) FROM post WHERE user = ?1 AND at > ?4) AS cards, (SELECT COUNT(*) FROM post WHERE user = ?1 AND at > ?4 AND good <> '') AS gifts, (SELECT COUNT(*) FROM post WHERE host = ?2 AND (opened = 0 OR (good <> '' AND taken = 0))) AS waiting`)
    .bind(user.id, to, id, day).first<{ friend: number; done: number; pair: number; cards: number; gifts: number; waiting: number }>();
  if (!look!.friend) throw new Refused(404, 'friend');
  // The answer to the first try got lost on the way.
  if (look!.done) return;
  if (look!.pair >= MOST.pair || look!.cards >= MOST.cards || (good && look!.gifts >= MOST.gifts)) throw new Refused(409, 'enough');
  if (look!.waiting >= MOST.waiting) throw new Refused(409, 'full');
  const price = how?.with === 'shells' ? b.price : 0;
  if (how?.with === 'shells' && !(whole(price, 0, 1e6) && takes((await siteOf(env)).site, good, price, now))) throw new Refused(409, 'price');
  const base = [user.id, id, to, b.art, text, good, now, day] as const, may = `${friends('?1', '?3')} AND (SELECT COUNT(*) FROM post WHERE user = ?1 AND at > ?8) < ${MOST.cards}`;
  const put = (more: string): string => `INSERT INTO post (id, host, user, art, text, good, at) SELECT ?2, ?3, ?1, ?4, ?5, ?6, ?7 WHERE ${may}${more} ON CONFLICT DO NOTHING`;
  const next = '(SELECT COALESCE(MAX(seq), 0) + 1 FROM things WHERE user = ?1)';
  const work = !how ? [db.prepare(put('')).bind(...base)]
    : how.with === 'shells' ? [
      db.prepare(put(` AND ?9 + ${SPENT} <= ?10`)).bind(...base, price, await earnings(db, user.id)),
      db.prepare(`INSERT INTO things (user, name, value, at, seq) SELECT ?1, ?2, ?3, ?4, ${next} WHERE changes() = 1`).bind(user.id, `${GAVE}${id}`, JSON.stringify({ g: good, p: price }), now),
    ] : [
      db.prepare(put(" AND EXISTS (SELECT 1 FROM things WHERE user = ?1 AND name = ?9 AND (value->>'n') - (value->>'u') > 0)")).bind(...base, how.name),
      db.prepare(`UPDATE things SET value = json_set(value, '$.u', (value->>'u') + 1), at = MAX(at + 1, ?3), seq = ${next} WHERE user = ?1 AND name = ?2 AND changes() = 1`).bind(user.id, how.name, now),
    ];
  if (!(await db.batch(work))[0]!.meta.changes) throw new Refused(409, how?.with === 'bag' ? 'gone' : how ? 'poor' : 'again');
}

/** What someone wants looked at, in the words that were there at that moment. */
async function report(db: D1Database, user: User, b: Loose, now: number): Promise<void> {
  const kind = KINDS.find((k) => k === b.kind), ref = idOf(b.ref);
  if (!kind || !isWhy(b.why)) throw new Refused(400, 'report');
  const about = `(EXISTS (SELECT 1 FROM bonds WHERE (user = ?1 AND other = ?2) OR (user = ?2 AND other = ?1)) OR EXISTS (SELECT 1 FROM hosts WHERE user = ?2 AND island = 2) OR EXISTS (SELECT 1 FROM notes WHERE host = ?1 AND user = ?2))`;
  const found = await db.prepare({
    name: `SELECT id AS about, name || COALESCE(' @' || (SELECT handle FROM hosts WHERE user = ?2), '') AS text FROM users WHERE id = ?2 AND ?1 <> ?2 AND ${about}`,
    isle: `SELECT user AS about, value AS text FROM things WHERE user = ?2 AND ?1 <> ?2 AND name = 'town:name' AND value <> 'null' AND ${about}`,
    note: `SELECT user AS about, text FROM notes WHERE id = ?2 AND user <> ?1 AND (host = ?1 OR ${friends('?1', 'host')})`,
    post: 'SELECT user AS about, text FROM post WHERE id = ?2 AND host = ?1',
  }[kind]).bind(user.id, ref).first<{ about: string; text: string }>();
  if (!found) throw new Refused(404, 'gone');
  await db.prepare('INSERT OR IGNORE INTO reports (at, user, about, kind, ref, why, text) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(now, user.id, found.about, kind, ref, b.why, kind === 'isle' ? line(JSON.parse(found.text), 24) : found.text).run();
}

const CALLS = ['now', 'start', 'stop', 'privacy', 'renew', 'look', 'find', 'handle', 'person', 'visit', 'add', 'yes', 'no', 'remove', 'block', 'unblock', 'like', 'book', 'write', 'erase', 'mail', 'send', 'open', 'take', 'toss', 'report'] as const;
/** These need nothing but a code, so someone without an account can look at an island that is open to everyone. */
const ANYONE: readonly string[] = ['look', 'visit'];
/** A handle works like a code for whoever lets themselves be found. */
const byHandle = (v: unknown): v is string => typeof v === 'string' && v.trim().startsWith('@');
const named = (v: unknown): string => (byHandle(v) ? 'h.find = 1 AND h.handle' : 'h.code'), sought = (v: unknown): string => (byHandle(v) ? handleOf(v) : codeOf(String(v ?? '')));
export async function friendly(request: Request, env: Env, call: string, user: User | undefined): Promise<unknown> {
  const what = CALLS.find((c) => call === `POST /friends/${c}`);
  if (!what) throw new Refused(404, 'path');
  if (!user && !ANYONE.includes(what)) throw new Refused(401, 'signed out');
  const b = await bodyOf(request), db = env.DB, now = Date.now(), day = near(b.day, now, 0) ? b.day : dateOf(now), me = user?.id ?? '', other = idOf(b.id);
  const slow = async (key: string): Promise<void> => { if (!(await env.DOOR.limit({ key })).success) throw new Refused(429, 'slow down'); };
  const run = (sql: string, ...v: (string | number)[]): D1PreparedStatement => db.prepare(sql).bind(...v);

  if (what === 'look' || (what === 'visit' && b.code !== undefined)) await slow(`friend ${request.headers.get('CF-Connecting-IP') ?? 'local'}`);
  if (what === 'look') {
    const at = await db.prepare(`SELECT ${WHO}, h.island, h.muted, h.asks, ${STANDS} FROM hosts h JOIN users u ON u.id = h.user WHERE ${named(b.code)} = ?1`)
      .bind(sought(b.code), me).first<Someone & { island: number; muted: number; asks: number; mine: string | null; theirs: string | null }>();
    if (!at || at.theirs === 'block') throw new Refused(404, 'code');
    const { name, species } = person(at), is = stands(at.id, me, at.mine, at.theirs);
    return { name, species, is, isle: is === 'friend' ? at.island > 0 : at.island === 2 && !at.muted, ...(!at.asks && is === '' && { shut: true }) };
  }
  if (what === 'visit') { const { host, friend } = await door(db, me, b.code === undefined ? { id: other } : { code: codeOf(String(b.code)) }); return { isle: await isle(db, host, friend, me) }; }
  if (!user) throw new Refused(401, 'signed out');

  const h = await own(db, me), flag = (v: unknown, else_: number): number => (typeof v === 'boolean' ? Number(v) : else_);
  // A page from before today does not know the last two, and must not change them.
  const privacy = OPEN.includes(b.island as 0) ? [b.island as number, b.stats === true ? 1 : 0, b.status === true ? 1 : 0, flag(b.find, h?.find ?? 0), flag(b.requests, h?.asks ?? 1)] as const : undefined;
  if (what === 'start') {
    if (!h) await run('INSERT OR IGNORE INTO hosts (user, code, island, stats, status, find, asks, looked) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', me, code(), ...(privacy ?? [0, 0, 0, 0, 1]), now).run();
  } else if (!h) {
    // Nothing is kept about someone who never opened this.
    if (what === 'now' || what === 'stop') return { social: await social(db, user, day, now) };
    throw new Refused(409, 'start');
  }
  if (h?.muted && (what === 'add' || what === 'write' || what === 'send')) throw new Refused(403, 'muted');

  const extra: { mail?: Mail[]; notes?: Note[] } = {};
  if (what === 'now' && h!.status && (b.doing === 'off' || b.doing === 'focus' || b.doing === 'rest')) {
    // The same line that groups read, so nobody is in two places.
    await run('INSERT OR IGNORE INTO mates (id, user, name, species, seen) VALUES (?, ?, ?, ?, 0)', random(9), me, user.name, 'cat').run();
    const mate = await run('SELECT * FROM mates WHERE user = ?', me).first<Row>(), work = mate ? tell(db, b, mate, now) : [];
    if (work.length) await db.batch(work);
  } else if (what === 'privacy') {
    if (!privacy) throw new Refused(400, 'privacy');
    await run('UPDATE hosts SET island = ?2, stats = ?3, status = ?4, find = ?5, asks = ?6 WHERE user = ?1', me, ...privacy).run();
  } else if (what === 'renew') await run('UPDATE hosts SET code = ? WHERE user = ?', code(), me).run();
  else if (what === 'stop') {
    await db.batch([...['bonds', 'likes', 'notes', 'post', 'reports'].map((t) => run(`DELETE FROM ${t} WHERE user = ?1 OR ${({ bonds: 'other', reports: 'about' } as Record<string, string>)[t] ?? 'host'} = ?1`, me)), run('DELETE FROM hosts WHERE user = ? AND muted = 0', me), run('UPDATE hosts SET island = 0, stats = 0, status = 0, handle = NULL, find = 0, asks = 1, code = ? WHERE user = ?', code(), me)]);
  } else if (what === 'add') {
    await slow(`add ${me}`);
    // Out of a search comes an id, and it is only good for whoever can be found.
    const at = await run(`SELECT h.user, h.asks, ${blocked('?2', 'h.user')} AS gone, (SELECT 1 FROM bonds WHERE user = h.user AND other = ?2 AND stance = 'friend') AS asked FROM hosts h WHERE ${b.id === undefined ? named(b.code) : 'h.find = 1 AND h.user'} = ?1`, b.id === undefined ? sought(b.code) : other, me).first<{ user: string; asks: number; gone: number; asked: number | null }>();
    if (!at || at.gone) throw new Refused(404, 'code');
    if (at.user === me) throw new Refused(409, 'self');
    if (!at.asks && !at.asked) throw new Refused(403, 'closed to requests');
    await wish(at.user);
  } else if (what === 'handle') {
    await slow(`handle ${me}`);
    const text = line(b.handle, 20), to = text ? handleOf(text) : '';
    if (text && !to) throw new Refused(400, 'handle');
    // Two people may want the same one at the same moment, so the database decides.
    if (to && (await run('SELECT 1 FROM hosts WHERE handle = ? AND user <> ?', to, me).first())) throw new Refused(409, 'taken');
    try { await db.prepare('UPDATE hosts SET handle = ? WHERE user = ?').bind(to || null, me).run(); } catch (e) { if (/UNIQUE/i.test(String(e))) throw new Refused(409, 'taken'); throw e; }
  } else if (what === 'find') {
    await slow(`find ${me}`);
    const text = line(b.q, TOWN_NAME), handle = handleOf(text), like = `${JSON.stringify(text).slice(0, -1).replace(/[\\%_]/g, '\\$&')}%`;
    if ([...text].length < MOST.find) return { found: [] };
    // Only people who said that they may be found, and never someone behind a block.
    const { results } = await run(`SELECT ${WHO}, ${TOWN} AS town, h.handle, h.asks, ${STANDS} FROM hosts h JOIN users u ON u.id = h.user
      WHERE h.find = 1 AND h.muted = 0 AND NOT ${blocked('?2', 'u.id')} AND (h.handle = ?1 OR h.user IN (SELECT user FROM things WHERE name = 'town:name' AND value LIKE ?3 ESCAPE '\\'))
      ORDER BY h.handle = ?1 DESC, length(town), u.id LIMIT ?4`, handle || '-', me, text.startsWith('@') ? '-' : like, MOST.found).all<Known & { asks: number; mine: string | null; theirs: string | null }>();
    return { found: results.map((p): Stranger => { const is = stands(p.id, me, p.mine, p.theirs); return { ...stranger(p), is, ...(!p.asks && is === '' && { shut: true as const }) }; }) };
  } else if (what === 'person') {
    const at = await run(`SELECT u.*, h.island AS open, h.stats AS stats FROM users u JOIN hosts h ON h.user = u.id WHERE u.id = ?1 AND ${friends('?2', 'u.id')}`, other, me).first<User & { open: number; stats: number }>();
    if (!at) throw new Refused(404, 'friend');
    return { shown: await shownOf(db, at, { isle: at.open > 0, stats: !!at.stats }) };
  } else if (what === 'yes') {
    if (!(await run("SELECT 1 FROM bonds WHERE user = ? AND other = ? AND stance = 'friend'", other, me).first())) throw new Refused(404, 'gone');
    await wish(other);
  } else if (what === 'no' || what === 'remove') {
    await run("DELETE FROM bonds WHERE stance = 'friend' AND ((user = ?1 AND other = ?2) OR (user = ?2 AND other = ?1))", me, other).run();
  } else if (what === 'block') {
    if (other === me || !(await run('SELECT 1 FROM users WHERE id = ?', other).first())) throw new Refused(404, 'gone');
    await db.batch([
      run("INSERT INTO bonds (user, other, stance, at) VALUES (?1, ?2, 'block', ?3) ON CONFLICT (user, other) DO UPDATE SET stance = 'block', at = excluded.at", me, other, now),
      run("DELETE FROM bonds WHERE user = ? AND other = ? AND stance = 'friend'", other, me),
      ...['likes', 'notes', 'post'].map((t) => run(`DELETE FROM ${t} WHERE host = ? AND user = ?`, me, other)),
    ]);
  } else if (what === 'unblock') await run("DELETE FROM bonds WHERE user = ? AND other = ? AND stance = 'block'", me, other).run();
  else if (what === 'like') {
    const { host } = await door(db, me, { id: other });
    if (host.id === me) throw new Refused(409, 'self');
    await (b.on === true ? run('INSERT OR IGNORE INTO likes (host, user, at) VALUES (?, ?, ?)', host.id, me, now) : run('DELETE FROM likes WHERE host = ? AND user = ?', host.id, me)).run();
    const n = await run('SELECT COUNT(*) AS likes FROM likes WHERE host = ?', host.id).first<{ likes: number }>();
    return { likes: n!.likes, liked: b.on === true };
  } else if (what === 'write') {
    const { host, friend } = await door(db, me, { id: other }), text = line(b.text, MOST.note);
    if (!friend) throw new Refused(403, 'shut');
    if (!text) throw new Refused(400, 'text');
    const [done] = await db.batch([
      run('INSERT INTO notes (id, host, user, text, at) SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM notes WHERE host = ?2 AND user = ?3 AND at > ?6) < ?7', random(9), host.id, me, text, now, now - DAY, MOST.lines),
      run('DELETE FROM notes WHERE host = ?1 AND at < (SELECT at FROM notes WHERE host = ?1 ORDER BY at DESC LIMIT 1 OFFSET 300)', host.id),
    ]);
    if (!done!.meta.changes) throw new Refused(409, 'enough');
    return { notes: await book(db, host.id, me) };
  } else if (what === 'erase') {
    // Whoever wrote it, or whose book it is in.
    const gone = await run('DELETE FROM notes WHERE id = ?1 AND (user = ?2 OR host = ?2) RETURNING host', idOf(b.ref), me).first<{ host: string }>();
    return { notes: gone ? await book(db, gone.host, me) : [] };
  } else if (what === 'book') { extra.notes = await book(db, me, me); await run('UPDATE hosts SET looked = ? WHERE user = ?', now, me).run(); }
  else if (what === 'send') { await slow(`post ${me}`); await send(env, user, b, now); }
  else if (what === 'open') await run('UPDATE post SET opened = ? WHERE id = ? AND host = ? AND opened = 0', now, idOf(b.ref), me).run();
  else if (what === 'take') {
    const [took] = await db.batch([
      run("UPDATE post SET taken = ?1, opened = MAX(opened, ?1) WHERE id = ?2 AND host = ?3 AND good <> '' AND taken = 0", now, idOf(b.ref), me),
      run(`INSERT INTO things (user, name, value, at, seq) SELECT ?1, '${GIFT}' || p.id, json_object('g', p.good), ?2, (SELECT COALESCE(MAX(seq), 0) + 1 FROM things WHERE user = ?1) FROM post p WHERE p.id = ?3 AND changes() = 1`, me, now, idOf(b.ref)),
    ]);
    if (!took!.meta.changes) throw new Refused(409, 'gone');
  } else if (what === 'toss') await run('DELETE FROM post WHERE id = ? AND host = ?', idOf(b.ref), me).run();
  else if (what === 'report') { await slow(`report ${me}`); await report(db, user, b, now); }

  if (what === 'mail' || what === 'open' || what === 'take' || what === 'toss') {
    const { results } = await run(`SELECT p.id AS card, p.art, p.text, p.good, p.at, p.opened, p.taken, ${WHO} FROM post p JOIN users u ON u.id = p.user WHERE p.host = ?1 ORDER BY p.at DESC, p.id LIMIT ?2`, me, MOST.mail).all<Someone & { card: string; art: Mail['art']; text: string; good: string; at: number; opened: number; taken: number }>();
    extra.mail = results.map((p): Mail => ({ id: p.card, from: person(p), art: p.art, text: p.text, at: p.at, opened: !!p.opened, ...(p.good && { good: p.good as NonNullable<Mail['good']>, taken: !!p.taken }) }));
  }
  return { social: await social(db, user, day, now), ...extra };

  /** I want to be friends. If they do too, we are. */
  async function wish(who: string): Promise<void> {
    const room = (user_: string): string => `(SELECT COUNT(*) FROM bonds WHERE user = ${user_} AND stance = 'friend') < ${MOST.friends}`;
    const r = await run(`INSERT INTO bonds (user, other, stance, at) SELECT ?1, ?2, 'friend', ?3 WHERE ${room('?1')} AND (SELECT COUNT(*) FROM bonds WHERE other = ?2 AND stance = 'friend') < ${MOST.friends * 2} AND NOT ${blocked('?1', '?2')} ON CONFLICT DO NOTHING`, me, who, now).run();
    if (!r.meta.changes && !(await run("SELECT 1 FROM bonds WHERE user = ? AND other = ? AND stance = 'friend'", me, who).first())) throw new Refused(409, 'friends');
  }
}

/* ---- for the office ---- */
export interface Case { id: number; at: number; kind: Kind; why: string; text: string; about: string; name: string; muted: number; /** How often this person was reported. */ times: number }
export const cases = (db: D1Database): D1PreparedStatement => db.prepare(`SELECT r.id, r.at, r.kind, r.why, r.text, r.about, u.name, COALESCE(h.muted, 0) AS muted, (SELECT COUNT(*) FROM reports x WHERE x.about = r.about) AS times
  FROM reports r JOIN users u ON u.id = r.about LEFT JOIN hosts h ON h.user = r.about ORDER BY r.at DESC, r.id DESC LIMIT 60`);
/** Take the words away, or stop the person from writing. Each of them also closes the report. Someone who never used the friends page gets one with every door shut. */
export async function judge(db: D1Database, id: number, verdict: 'fine' | 'drop' | 'mute', now: number): Promise<{ about: string; kind: Kind } | undefined> {
  const r = await db.prepare('SELECT about, kind, ref FROM reports WHERE id = ?').bind(id).first<{ about: string; kind: Kind; ref: string }>();
  if (!r) return undefined;
  const drop: Record<Kind, () => D1PreparedStatement> = {
    name: () => db.prepare('UPDATE users SET name = ? WHERE id = ?').bind(line('ชาวเกาะ', NAME_LONG), r.about),
    isle: () => db.prepare("UPDATE things SET value = 'null', at = MAX(at + 1, ?2), seq = (SELECT MAX(seq) + 1 FROM things WHERE user = ?1) WHERE user = ?1 AND name = 'town:name'").bind(r.about, now),
    note: () => db.prepare('DELETE FROM notes WHERE id = ?').bind(r.ref),
    post: () => db.prepare("UPDATE post SET text = '' WHERE id = ?").bind(r.ref),
    idea: () => db.prepare('DELETE FROM ideas WHERE id = ?').bind(r.ref),
    word: () => db.prepare('DELETE FROM idea_words WHERE id = ?').bind(r.ref),
  };
  await db.batch([
    ...(verdict === 'fine' ? [] : [drop[r.kind]()]), ...(verdict !== 'fine' && r.kind === 'name' ? [db.prepare('UPDATE hosts SET handle = NULL WHERE user = ?').bind(r.about)] : []), ...(verdict === 'mute' ? [db.prepare('INSERT INTO hosts (user, code, muted) VALUES (?, ?, 1) ON CONFLICT (user) DO UPDATE SET muted = 1').bind(r.about, code())] : []),
    // Everyone who reported the same words gets the same answer.
    db.prepare('DELETE FROM reports WHERE about = ? AND kind = ? AND ref = ?').bind(r.about, r.kind, r.ref),
  ]);
  return r;
}
