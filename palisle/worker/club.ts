/*
 * Shell Club. What someone did is counted here from what their account holds, and never taken from what a page says.
 * Every payment is one line in club_pays, and the unique key of that table is what makes it happen once: two tabs, two
 * devices or a second try all meet the same line. The limits are counted inside the statement that pays. What was paid
 * is copied into the things of the account, where the page reads it.
 */
import { codeOf, dawn, dayOf, drawDay, drawWeek, FOUND, isBadge, isGivable, monday, needOf, opened, PAY, plus, rate, ripe, STICKERS, WEEK_GOODS, type Art, type Can, type Club, type Count, type Daily, type Event, type Fete, type Gift, type Post, type Rate, type Source, type State, type Task, type Weekly } from '../src/club';
import { RATES, income } from '../src/economy';
import { siteOf } from './office';
import { bodyOf, DAY, Refused, whole, type Env, type User } from './http';

/** Rounds this old can still count for something: the longest event, and a day to take what it gave. */
const BACK = 66 * DAY, MINUTE = 60_000;
const NEAR = 15 * DAY;

/** Is `u` one of those a letter or a code (`m`) is for? */
export const FOR = `(CASE m.kind WHEN 'all' THEN 1
  WHEN 'ids' THEN EXISTS (SELECT 1 FROM club_to t WHERE t.ref = m.ref AND t.user = u.id)
  WHEN 'new' THEN u.created >= m.starts - m.a * ${DAY}
  WHEN 'old' THEN u.created < m.starts - m.a * ${DAY}
  WHEN 'beta' THEN EXISTS (SELECT 1 FROM waiting w WHERE w.user = u.id AND w.beta = 1) OR EXISTS (SELECT 1 FROM things t WHERE t.user = u.id AND t.name = 'tester' AND t.value = 'true')
  WHEN 'group' THEN (SELECT COUNT(*) FROM rounds r WHERE r.user = u.id) >= m.a AND (m.b = 0 OR EXISTS (SELECT 1 FROM rounds r WHERE r.user = u.id AND r.at > m.starts - m.b * ${DAY}))
  ELSE 0 END)`;

const goodsOf = (text: unknown): string[] => { try { const v = JSON.parse(String(text)) as unknown; return Array.isArray(v) ? v.filter(isGivable) : []; } catch { return []; } };
const roll = (): number => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
const between = (a: number, b: number): number => Math.min(a, b) + Math.floor(roll() * (Math.abs(b - a) + 1));

/** Copies what was paid for one thing to where the page reads it. Doing it again changes nothing. */
export const mirror = (db: D1Database, user: string, source: Source, ref: string, now: number): D1PreparedStatement => db.prepare(`INSERT INTO things (user, name, value, at, seq)
  SELECT ?1, ?2, json_patch(json_object('p', json_group_object(key, shells)), json_object('g', json_group_object(key, CASE goods WHEN '[]' THEN NULL ELSE json(goods) END), 'b', json_group_object(key, NULLIF(badge, '')))), ?3, (SELECT COALESCE(MAX(seq), 0) + 1 FROM things WHERE user = ?1)
  FROM (SELECT key, shells, goods, badge FROM club_pays WHERE user = ?1 AND source = ?4 AND ref = ?5 ORDER BY id) HAVING COUNT(*) > 0
  ON CONFLICT (user, name) DO UPDATE SET value = excluded.value, at = MAX(excluded.at, things.at + 1), seq = excluded.seq WHERE things.value <> excluded.value`).bind(user, `${PAY}${source}:${ref}`, now, source, ref);

/** What the small things of a day may still pay. It belongs inside the statement that pays. */
const ROOM = "(SELECT MAX(0, ?9 - COALESCE(SUM(shells), 0)) FROM club_pays WHERE user = ?3 AND day = ?2 AND source IN ('day', 'sea', 'pal'))";
interface Give extends Gift { source: Source; ref: string; key: string; day: string }
/**
 * Pays, unless that was paid before. Tells whether it is new. `cap` is the limit of a day, when there is one, and `most`
 * how many lines this may have under the same name.
 */
async function pay(db: D1Database, user: string, g: Give, now: number, cap?: number, most = 1000): Promise<Gift | undefined> {
  const [, line] = await db.batch([
    db.prepare(`INSERT INTO club_pays (at, day, user, source, ref, key, shells, goods, badge)
      SELECT ?1, ?2, ?3, ?4, ?5, ?6, n, ?8, ?10 FROM (SELECT ${cap === undefined ? '?7 + 0 * COALESCE(?9, 0)' : `MIN(?7, ${ROOM})`} AS n)
      WHERE (n > 0 OR ?7 = 0) AND (SELECT COUNT(*) FROM club_pays WHERE user = ?3 AND source = ?4 AND ref = ?5) < ?11
      ON CONFLICT DO NOTHING RETURNING shells`).bind(now, g.day, user, g.source, g.ref, g.key, g.shells, JSON.stringify(g.goods), cap ?? null, g.badge, most),
    // Whoever lost the race finds a line with another moment in it.
    db.prepare('SELECT shells, at FROM club_pays WHERE user = ? AND source = ? AND ref = ? AND key = ? AND changes() = 1').bind(user, g.source, g.ref, g.key),
    mirror(db, user, g.source, g.ref, now),
  ]);
  const paid = line!.results[0] as { shells: number } | undefined;
  return paid && { shells: paid.shells, goods: g.goods, badge: g.badge };
}

/* ---- what someone did ---- */
interface Round { at: number; min: number; day: string; job: string; sub: boolean }
interface Facts {
  now: number; day: string; week: string; rounds: Round[]; /** The rounds that someone else read along with. */ along: ReadonlySet<number>;
  /** Jobs that were finished, by day. */ tasks: ReadonlyMap<string, number>; /** Cards that were gone over, by day. */ cards: ReadonlyMap<string, number>;
  can: Can; done: ReadonlySet<string>; pays: { source: Source; ref: string; key: string; day: string; shells: number }[]; one: Record<string, number>; town: boolean; pal: boolean; born: string[]; goods: number;
}
/** A job counts when at least this many minutes were spent on it. Otherwise writing one down and ticking it off would pay. */
const WORK = 10;
/** With whom I share a group, and my friends. */
const PEERS = `SELECT b.user FROM mates a JOIN members x ON x.mate = a.id JOIN members y ON y.circle = x.circle JOIN mates b ON b.id = y.mate WHERE a.user = ?1 AND b.user IS NOT NULL AND b.user <> ?1
  UNION SELECT f.other FROM bonds f JOIN bonds g ON g.user = f.other AND g.other = f.user AND g.stance = 'friend' WHERE f.user = ?1 AND f.stance = 'friend'`;
const SHARED = "SELECT x.circle FROM mates a JOIN members x ON x.mate = a.id WHERE a.user = ?1 AND (SELECT COUNT(*) FROM members m WHERE m.circle = x.circle) > 1";

async function facts(db: D1Database, user: User, club: Club, now: number): Promise<Facts> {
  const day = dayOf(now), span = (name: string): string => `name >= '${name}' AND name < '${name}~' AND value <> 'null'`;
  const [rounds, along, jobs, cards, few, goods, pays, one] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT at, day, min, vague, job, sub FROM rounds WHERE user = ? AND at > ? ORDER BY at').bind(user.id, now - BACK),
    db.prepare(`SELECT r.at FROM rounds r WHERE r.user = ?1 AND r.at > ?2 AND r.min >= ${WORK} AND (
      EXISTS (SELECT 1 FROM rounds o WHERE o.user IN (${PEERS}) AND o.at > ?2 AND MIN(o.at, r.at) - MAX(o.at - o.min * ${MINUTE}, r.at - r.min * ${MINUTE}) >= ${WORK * MINUTE})
      OR EXISTS (SELECT 1 FROM room_rounds o WHERE o.circle IN (${SHARED}) AND o.ends_at > ?2 AND MIN(COALESCE(o.stopped_at, o.ends_at), r.at) - MAX(o.starts_at, r.at - r.min * ${MINUTE}) >= ${WORK * MINUTE}))`).bind(user.id, now - NEAR),
    db.prepare(`SELECT name, value FROM things WHERE user = ? AND ${span('job:')}`).bind(user.id),
    db.prepare(`SELECT at, value->>'due' AS due FROM things WHERE user = ? AND ${span('flash:')}`).bind(user.id),
    db.prepare(`SELECT name, value FROM things WHERE user = ? AND (name = 'tour' OR name = 'town:name' OR (name >= 'pal:' AND name < 'pal:~')) AND value <> 'null'`).bind(user.id),
    db.prepare(`SELECT COUNT(DISTINCT g) AS n FROM (SELECT value->>'g' AS g FROM things WHERE user = ?1 AND ((${span('buy:')}) OR (${span('gift:')})) UNION SELECT substr(name, instr(substr(name, 5), ':') + 5) FROM things WHERE user = ?1 AND ${span('got:')} UNION SELECT j.value FROM club_pays p, json_each(p.goods) j WHERE p.user = ?1)`).bind(user.id),
    db.prepare("SELECT source, ref, key, day, shells FROM club_pays WHERE user = ? AND (at > ? OR source IN ('once', 'pal'))").bind(user.id, now - BACK),
    db.prepare(`SELECT (SELECT COUNT(*) FROM bonds f JOIN bonds g ON g.user = f.other AND g.other = f.user AND g.stance = 'friend' WHERE f.user = ?1 AND f.stance = 'friend') AS pals,
      EXISTS (${SHARED}) AS shared, (SELECT COUNT(*) FROM things WHERE user = ?1 AND ${span('bed:')}) + (SELECT COUNT(*) FROM things WHERE user = ?1 AND ${span('crop:')}) AS plant,
      (SELECT COUNT(*) FROM things WHERE user = ?1 AND ${span('put:')} AND name NOT LIKE 'put:bed%') AS decor`).bind(user.id),
  ]);
  const raw = rounds!.results as unknown as { at: number; day: string; min: number; vague: number; job: string; sub: string }[];
  // The same count that pays for focusing: a minute counts once, and a day has only so many.
  const real = new Map(income(raw.map((r) => ({ ...r, vague: !!r.vague })), [], now).flatMap((l) => (l.what === 'round' ? [[l.at, l.shells / RATES.minute] as const] : [])));
  const mine = raw.flatMap((r): Round[] => { const min = real.get(r.at); return min && !r.vague && r.at <= now + 5 * MINUTE ? [{ at: r.at, min, day: dayOf(r.at), job: r.job, sub: !!r.sub }] : []; });
  const spent = new Map<string, number>(), add = (m: Map<string, number>, k: string, n = 1): void => { m.set(k, (m.get(k) ?? 0) + n); };
  for (const r of mine) if (r.job) { add(spent, r.job, r.min); add(spent, `${r.job} ${r.day}`, r.min); }
  const tasks = new Map<string, number>(), deck = new Map<string, number>();
  for (const x of jobs!.results as { name: string; value: string }[]) {
    // As the planner writes them (src/jobs.ts): `f` when it was finished, `w` the weekdays it comes back on, `k` the days it was done.
    const id = x.name.slice(4), j = JSON.parse(x.value) as { g?: unknown; f?: unknown; w?: unknown; k?: unknown } | null, worked = (key: string): boolean => (spent.get(key) ?? 0) >= WORK;
    if (!j || j.g === 1) continue;
    if (Array.isArray(j.w) && j.w.length) { for (const d of new Set(Array.isArray(j.k) ? j.k : [])) if (whole(d, 0, 1e5)) { const day = new Date(d * DAY).toISOString().slice(0, 10); if (worked(`${id} ${day}`)) add(tasks, day); } }
    else if (whole(j.f, 1, now + 10 * MINUTE) && worked(id)) add(tasks, dayOf(j.f));
  }
  // A card that was just gone over waits for a later day. One that was only written down waits for today.
  for (const c of cards!.results as { at: number; due: string }[]) if (c.due > dayOf(c.at)) add(deck, dayOf(c.at));
  const o = one!.results[0] as unknown as { pals: number; shared: number; plant: number; decor: number }, small = few!.results as { name: string; value: string }[], prefs = JSON.parse(user.prefs || '{}') as { pals?: { names?: object } };
  const last = new Map<string, number>(); for (const r of mine) if (r.at > now - 8 * DAY && r.day < day) add(last, r.day, r.min);
  const lines = pays!.results as unknown as Facts['pays'];
  return {
    now, day, week: monday(day), rounds: mine, along: new Set(along!.results.map((r) => r.at as number)), tasks, cards: deck, one: { ...o }, goods: (goods!.results[0] as { n: number }).n,
    can: { cards: cards!.results.length >= rate(club, 'cardsNeed'), friend: o.pals > 0 || !!o.shared, long: last.size > 1 && [...last.values()].filter((n) => n >= 50).length * 2 > last.size },
    done: new Set(small.filter((x) => x.name === 'tour' && x.value === '"done"').map((x) => x.name)), town: small.some((x) => x.name === 'town:name' && x.value.length > 2), pal: Object.values(prefs.pals?.names ?? {}).some(Boolean),
    born: small.flatMap((x) => { const m = /^pal:[a-z]+:born$/.test(x.name) && /^"(\d\d-\d\d)"$/.exec(x.value); return m ? [m[1]!] : []; }), pays: lines,
  };
}
const within = (m: ReadonlyMap<string, number>, from: string, to: string): number => [...m].reduce((n, [d, x]) => (d >= from && d <= to ? n + x : n), 0);
function counted(f: Facts, what: Count, from: string, to: string): number {
  const all = f.rounds.filter((r) => r.day >= from && r.day <= to);
  switch (what) {
    case 'min': return all.reduce((n, r) => n + r.min, 0);
    case 'rounds': return all.filter((r) => r.min >= WORK).length;
    case 'days': return new Set(all.filter((r) => r.min >= WORK).map((r) => r.day)).size;
    case 'tasks': return within(f.tasks, from, to);
    case 'cards': return within(f.cards, from, to);
    case 'friend': return all.filter((r) => f.along.has(r.at)).length;
  }
}
const has = (f: Facts, source: Source, ref: string, key: string): boolean => f.pays.some((p) => p.source === source && p.ref === ref && p.key === key);

/* ---- what there is to do ---- */
const task = (f: Facts, source: Task['source'], ref: string, key: string, have: number, need: number, pay: number, more: { good?: string; badge?: string } = {}): Task => ({ source, ref, key, have: Math.min(have, need), need, pay, ...(more.good && { good: more.good }), ...(more.badge && { badge: more.badge }), ...(has(f, source, ref, key) && { got: true }) });
/** All of them together. What was taken counts as done, also when it would not any more. */
const allOf = (f: Facts, source: Task['source'], ref: string, list: readonly Task[], pay: number, more: { good?: string; badge?: string } = {}): Task => task(f, source, ref, 'all', list.filter((t) => t.got || t.have >= t.need).length, list.length, pay, more);

interface Drawn { t: Daily[]; sea: [at: number, shells: number][] }
/** What the board and the beach have for these days. Drawn the first time someone asks, and kept. */
async function drawn(db: D1Database, user: string, club: Club, f: Facts): Promise<{ today: Drawn; before: Drawn; week: Weekly[]; past: Weekly[] }> {
  const n = between(rate(club, 'seaLeast'), rate(club, 'seaMost'));
  const one = (): Drawn => ({ t: drawDay(f.can, roll), sea: Array.from({ length: n }, (_, i) => [Math.round(((i + 0.15 + 0.7 * roll()) / n) * 1000) / 1000, between(rate(club, 'seaLow'), rate(club, 'seaHigh'))]) });
  const names = [f.day, plus(f.day, -1), `w${f.week}`, `w${plus(f.week, -7)}`], fresh = [one(), one(), { w: drawWeek(f.can, roll) }, { w: drawWeek(f.can, roll) }];
  const read = (): Promise<D1Result<{ day: string; value: string }>> => db.prepare('SELECT day, value FROM club_days WHERE user = ? AND day IN (?, ?, ?, ?)').bind(user, ...names).all();
  let kept = new Map((await read()).results.map((r) => [r.day, r.value]));
  if (kept.size < names.length) {
    await db.batch(names.map((d, i) => db.prepare('INSERT OR IGNORE INTO club_days (user, day, value) VALUES (?, ?, ?)').bind(user, d, JSON.stringify(fresh[i]))));
    kept = new Map((await read()).results.map((r) => [r.day, r.value]));
  }
  const [a, b, c, d] = names.map((x) => JSON.parse(kept.get(x)!) as Drawn & { w: Weekly[] });
  return { today: a!, before: b!, week: c!.w, past: d!.w };
}
const DAILY_COUNT: Readonly<Record<Daily, (f: Facts, day: string) => number>> = {
  f25: (f, d) => counted(f, 'min', d, d), f50: (f, d) => counted(f, 'min', d, d), r2: (f, d) => counted(f, 'rounds', d, d), sub: (f, d) => f.rounds.filter((r) => r.day === d && r.sub && r.min >= WORK).length,
  task: (f, d) => counted(f, 'tasks', d, d), cards: (f, d) => counted(f, 'cards', d, d), friend: (f, d) => counted(f, 'friend', d, d),
};
const WEEK_COUNT: Readonly<Record<Weekly, Count>> = { hours: 'min', rounds: 'rounds', days: 'days', tasks: 'tasks', lessons: 'cards' };
function board(f: Facts, club: Club, ref: string, list: readonly Daily[]): Task[] {
  const all = list.map((k) => task(f, 'day', ref, k, DAILY_COUNT[k](f, ref), needOf(club, k), rate(club, k)));
  return [...all, ...(rate(club, 'dayAll') ? [allOf(f, 'day', ref, all, rate(club, 'dayAll'))] : [])];
}
function challenge(f: Facts, club: Club, ref: string, list: readonly Weekly[]): Task[] {
  const all = list.map((k) => task(f, 'week', ref, k, counted(f, WEEK_COUNT[k], ref, plus(ref, 6)), needOf(club, k), rate(club, k)));
  return [...all, allOf(f, 'week', ref, all, 0, { good: WEEK_GOODS[Math.floor(Date.parse(ref) / (7 * DAY)) % WEEK_GOODS.length]!, badge: 'week' })];
}
function milestones(f: Facts, club: Club, user: User): Task[] {
  const lived = Math.floor((f.now - user.created) / DAY), years = Math.floor(lived / 365), one = (key: string, have: number, need: number, r: Rate, badge = ''): Task => task(f, 'once', key, '1', have, need, rate(club, r), { badge });
  return [
    one('tour', f.done.has('tour') ? 1 : 0, 1, 'tour'), one('names', Number(f.town) + Number(f.pal), 2, 'names'), one('plant', f.one.plant!, 1, 'plant'), one('decor', f.one.decor!, 1, 'decor'), one('pals', f.one.pals!, 1, 'pals'), one('together', f.along.size, 1, 'together'),
    one('goods10', f.goods, 10, 'goods10'), one('goods50', f.goods, 50, 'goods50'), one('d30', lived, 30, 'd30'), one('d100', lived, 100, 'd100'),
    // Each year that is over, and the one that is on.
    ...Array.from({ length: Math.min(years, 20) + 1 }, (_, i) => one(`y${i + 1}`, lived, 365 * (i + 1), 'year', 'year')),
  ];
}
/** The last day someone may take what an event gave. */
const LATE = 2;
function fete(f: Facts, e: Event): Fete {
  const all = e.aims.map((a) => task(f, 'fest', e.id, a.what, counted(f, a.what, e.from, e.to), a.need, a.pay));
  return { id: e.id, title: e.title, body: e.body, ...(e.en && { en: e.en }), from: e.from, to: e.to, tasks: [...all, allOf(f, 'fest', e.id, all, e.pay, { good: e.good, badge: e.badge })] };
}
/** Rounds of today that the companion has not brought anything for yet. */
const brings = (f: Facts, club: Club): number[] => f.rounds.filter((r) => r.day === f.day && r.min >= rate(club, 'palLeast') && !has(f, 'pal', f.day, String(r.at))).map((r) => r.at);
/** Its birthday, once in a year however often someone sets another day. */
const party = (f: Facts): boolean => f.born.includes(f.day.slice(5)) && !has(f, 'pal', 'born', f.day.slice(0, 4));

interface MailRow { id: string; title: string; text: string; title_en: string; text_en: string; art: Art; shells: number; goods: string; badge: string; starts: number; ends: number; read: number; got: number }
const post = (m: MailRow): Post => ({ id: m.id, title: m.title, body: m.text, ...(m.title_en && { en: { title: m.title_en, body: m.text_en } }), art: m.art, shells: m.shells, goods: goodsOf(m.goods), badge: isBadge(m.badge) ? m.badge : '', at: m.starts, ends: m.ends, read: !!m.read, got: !!m.got });
const mailOf = (db: D1Database, user: string, now: number): D1PreparedStatement => db.prepare(`SELECT m.*, EXISTS (SELECT 1 FROM club_read r WHERE r.mail = m.id AND r.user = u.id) AS read, EXISTS (SELECT 1 FROM club_pays p WHERE p.user = u.id AND p.source = 'mail' AND p.ref = m.id) AS got
  FROM (SELECT *, id AS ref FROM club_mail) m, users u WHERE u.id = ?1 AND m.off = 0 AND m.starts <= ?2 AND m.ends > ?2 - ${30 * DAY} AND ${FOR} ORDER BY m.starts DESC, m.id LIMIT 60`).bind(user, now);

async function state(db: D1Database, user: User, club: Club, now: number): Promise<{ state: State; facts: Facts }> {
  const f = await facts(db, user, club, now), on = (p: Parameters<typeof opened>[1]): boolean => opened(club, p), d = on('day') || on('week') || on('sea') ? await drawn(db, user.id, club, f) : undefined;
  const live = on('fest') ? club.events.filter((e) => e.on) : [], today = f.day, before = plus(today, -1), past = plus(f.week, -7);
  const s: State = { now, day: today, next: dawn(plus(today, 1)), monday: dawn(plus(f.week, 7)), cap: { most: rate(club, 'cap'), got: f.pays.filter((p) => p.day === today && (p.source === 'day' || p.source === 'sea' || p.source === 'pal')).reduce((n, p) => n + p.shells, 0) } };
  if (d && on('sea')) s.sea = d.today.sea.map(([at], id) => { const got = f.pays.find((p) => p.source === 'sea' && p.ref === today && p.key === String(id)); return { id, at, ...(got && { shells: got.shells }) }; });
  if (on('pal')) { const left = Math.max(0, rate(club, 'palDay') - f.pays.filter((p) => p.source === 'pal' && p.ref === today).length); s.pal = { ready: Math.min(left, brings(f, club).length), left, ...(party(f) && { born: true as const }) }; }
  if (d && on('day')) { s.day3 = board(f, club, today, d.today.t); s.late = board(f, club, before, d.before.t).filter(ripe); }
  if (d && on('week')) { s.week3 = challenge(f, club, f.week, d.week); s.late = [...(s.late ?? []), ...challenge(f, club, past, d.past).filter(ripe)]; }
  if (on('once')) s.once = milestones(f, club, user);
  if (on('fest')) {
    s.fests = live.filter((e) => e.from <= today && today <= plus(e.to, LATE)).map((e) => fete(f, e)).filter((e) => today <= e.to || e.tasks.some(ripe));
    s.soon = live.filter((e) => e.from > today).sort((a, b) => a.from.localeCompare(b.from)).map(({ id, title, body, en, from, to }) => ({ id, title, body, ...(en && { en }), from, to }));
  }
  if (on('mail') || on('codes')) {
    const [mail, codes] = await db.batch([mailOf(db, user.id, now), db.prepare("SELECT p.at, p.shells, p.goods, p.badge, COALESCE((SELECT c.name FROM club_codes c WHERE c.lot = p.ref LIMIT 1), '') AS name FROM club_pays p WHERE p.user = ? AND p.source = 'code' ORDER BY p.id DESC LIMIT 30").bind(user.id)]);
    if (on('mail')) s.mail = (mail!.results as unknown as MailRow[]).map(post);
    if (on('codes')) s.codes = (codes!.results as { at: number; shells: number; goods: string; badge: string; name: string }[]).map((c) => ({ ...c, goods: goodsOf(c.goods) }));
  }
  return { state: s, facts: f };
}

/* ---- taking it ---- */
export async function club(request: Request, env: Env, call: string, user: User): Promise<unknown> {
  const db = env.DB, now = Date.now(), { club: rules } = (await siteOf(env)).site;
  const answer = async (got?: Gift): Promise<unknown> => ({ ...(got && { got }), club: (await state(db, user, rules, now)).state });
  if (call === 'GET /club') return answer();
  const what = /^POST \/club\/(take|sea|pal|code|mail|read)$/.exec(call)?.[1];
  if (!what) throw new Refused(404, 'path');
  const b = await bodyOf(request), need = (p: Parameters<typeof opened>[1]): void => { if (!opened(rules, p)) throw new Refused(503, 'closed'); };
  const cap = rate(rules, 'cap');
  /** A line that is there already, or no room left today. */
  const no = async (g: Pick<Give, 'source' | 'ref' | 'key'>): Promise<Refused> => new Refused(409, (await db.prepare('SELECT 1 FROM club_pays WHERE user = ? AND source = ? AND ref = ? AND key = ?').bind(user.id, g.source, g.ref, g.key).first()) ? 'done' : 'cap');

  if (what === 'take') {
    const source = (['day', 'week', 'once', 'fest'] as const).find((s) => s === b.source);
    if (!source) throw new Refused(400, 'source');
    need(source);
    const { state: s, facts: f } = await state(db, user, rules, now), all = [...(s.day3 ?? []), ...(s.late ?? []), ...(s.week3 ?? []), ...(s.once ?? []), ...(s.fests ?? []).flatMap((x) => x.tasks)], t = all.find((x) => x.source === source && x.ref === b.ref && x.key === b.key);
    if (!t) throw new Refused(404, 'gone');
    if (t.got) throw new Refused(409, 'done');
    if (!ripe(t)) throw new Refused(409, 'wait');
    const g: Give = { source, ref: t.ref, key: t.key, day: source === 'day' ? t.ref : f.day, shells: t.pay, goods: t.good ? [t.good] : [], badge: t.badge ?? '' }, got = await pay(db, user.id, g, now, source === 'day' ? cap : undefined);
    if (!got) throw await no(g);
    return answer(got);
  }
  if (what === 'sea') {
    need('sea');
    const f = await facts(db, user, rules, now), spot = (await drawn(db, user.id, rules, f)).today.sea[typeof b.id === 'number' ? b.id : -1];
    // Someone who has the page open since yesterday sees another beach.
    if (!spot || b.day !== f.day) throw new Refused(404, 'gone');
    const g: Give = { source: 'sea', ref: f.day, key: String(b.id), day: f.day, shells: spot[1], goods: [], badge: '' }, got = await pay(db, user.id, g, now, cap);
    if (!got) throw await no(g);
    return answer(got);
  }
  if (what === 'pal') {
    need('pal');
    const f = await facts(db, user, rules, now);
    if (b.born === true) {
      if (!party(f)) throw new Refused(409, 'wait');
      const g: Give = { source: 'pal', ref: 'born', key: f.day.slice(0, 4), day: f.day, shells: rate(rules, 'palBorn'), goods: ['cake'], badge: '' }, got = await pay(db, user.id, g, now);
      if (!got) throw await no(g);
      return answer(got);
    }
    const [at] = brings(f, rules);
    if (at === undefined) throw new Refused(409, 'wait');
    let goods: string[] = [];
    if (roll() * 100 < rate(rules, 'palLuck')) {
      // A sheet of stickers they do not have, or something small for the island.
      const { results } = await db.prepare("SELECT value->>'g' AS g FROM things WHERE user = ?1 AND name >= 'buy:sticker' AND name < 'buy:~' UNION SELECT value->>'g' FROM things WHERE user = ?1 AND name >= 'buy:' AND name < 'gift:~' AND value->>'g' LIKE 'sticker_%' UNION SELECT j.value FROM club_pays p, json_each(p.goods) j WHERE p.user = ?1").bind(user.id).all<{ g: string }>();
      const mine = new Set(results.map((r) => r.g)), sheets = STICKERS.filter((x) => !mine.has(x)), pool: readonly string[] = sheets.length && roll() < 0.5 ? sheets : FOUND;
      goods = [pool[between(0, pool.length - 1)]!];
    }
    const g: Give = { source: 'pal', ref: f.day, key: String(at), day: f.day, shells: between(rate(rules, 'palLow'), rate(rules, 'palHigh')), goods, badge: '' }, got = await pay(db, user.id, g, now, cap, rate(rules, 'palDay'));
    if (!got) throw await no(g);
    return answer(got);
  }
  if (what === 'code') {
    need('codes');
    // Nobody finds a code by trying.
    if (!(await env.DOOR.limit({ key: `code ${user.id}` })).success) throw new Refused(429, 'slow down');
    const code = codeOf(b.code), c = code.length < 4 ? null : await db.prepare(`SELECT m.*, ${FOR} AS mine, (SELECT COUNT(*) FROM club_pays p WHERE p.user = u.id AND p.source = 'code' AND p.ref = m.lot) AS times FROM (SELECT *, lot AS ref FROM club_codes WHERE code = ?2) m, users u WHERE u.id = ?1`).bind(user.id, code)
      .first<{ lot: string; shells: number; goods: string; badge: string; starts: number; ends: number; most: number; used: number; each_: number; off: number; mine: number; times: number }>();
    if (!c || c.off) throw new Refused(404, 'code');
    if (c.starts > now) throw new Refused(409, 'early');
    if (c.ends <= now) throw new Refused(410, 'over');
    if (c.times >= c.each_) throw new Refused(409, 'used');
    if (!c.mine) throw new Refused(403, 'not you');
    // Looked up again inside the statement: the last one may be taken by two people in the same moment.
    const [paid] = await db.batch([
      db.prepare(`INSERT INTO club_pays (at, day, user, source, ref, key, shells, goods, badge)
        SELECT ?1, ?2, ?3, 'code', c.lot, CAST(?5 + 1 AS TEXT), c.shells, c.goods, c.badge FROM club_codes c WHERE c.code = ?4 AND c.off = 0 AND c.starts <= ?1 AND c.ends > ?1 AND c.used < c.most AND ?5 < c.each_
        ON CONFLICT DO NOTHING`).bind(now, dayOf(now), user.id, code, c.times),
      db.prepare('UPDATE club_codes SET used = used + 1 WHERE code = ? AND changes() = 1').bind(code),
      mirror(db, user.id, 'code', c.lot, now),
    ]);
    if (!paid!.meta.changes) throw new Refused(409, (await db.prepare('SELECT 1 FROM club_codes WHERE code = ? AND used < most').bind(code).first()) ? 'used' : 'empty');
    return answer({ shells: c.shells, goods: goodsOf(c.goods), badge: c.badge });
  }
  need('mail');
  const all = ((await mailOf(db, user.id, now).all<MailRow>()).results).map(post);
  if (what === 'read') {
    if (all.some((m) => m.id === b.id)) await db.prepare('INSERT OR IGNORE INTO club_read (mail, user, at) VALUES (?, ?, ?)').bind(b.id as string, user.id, now).run();
    return answer();
  }
  const mine = all.filter((m) => (b.all === true || m.id === b.id) && !m.got && m.ends > now && (m.shells || m.goods.length || m.badge));
  if (!mine.length) { const m = all.find((x) => x.id === b.id); throw new Refused(m || b.all === true ? 409 : 404, m ? (m.got ? 'done' : 'over') : b.all === true ? 'done' : 'gone'); }
  const got: Gift & { goods: string[] } = { shells: 0, goods: [], badge: '' };
  for (const m of mine) {
    const p = await pay(db, user.id, { source: 'mail', ref: m.id, key: '1', day: dayOf(now), shells: m.shells, goods: m.goods, badge: m.badge }, now);
    if (!p) continue;
    got.shells += p.shells; got.goods.push(...p.goods); got.badge ||= p.badge;
  }
  await db.batch(mine.map((m) => db.prepare('INSERT OR IGNORE INTO club_read (mail, user, at) VALUES (?, ?, ?)').bind(m.id, user.id, now)));
  if (!got.shells && !got.goods.length && !got.badge) throw new Refused(409, 'done');
  return answer(got);
}
/** Boards of days long gone make room. What was paid stays. */
export const tidy = async (env: Env): Promise<void> => { await env.DB.prepare("DELETE FROM club_days WHERE day < ?1 AND day NOT LIKE 'w%' OR day LIKE 'w%' AND day < 'w' || ?1").bind(plus(dayOf(Date.now()), -30)).run(); };
