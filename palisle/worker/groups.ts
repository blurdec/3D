/*
 * Reading together. Nobody needs an account for it: without one the browser holds a pass, and when
 * its owner signs in later, their groups move to the account.
 */
import { line, SPECIES, type Species } from '../src/card';
import { CODE, codeOf, FOCUS_LENGTHS, GOALS, LIMITS, REACTIONS, type Reaction, type RoomRound, type Circle, type Doing, type Mate, type Room } from '../src/group';
import { bodyOf, cookie, cookieOf, DAY, hash, json, random, Refused, whole, type Env, type Loose, type User } from './http';

const PASS = '__Host-pass', KEEP = 400 * DAY, NAME = 20;
export interface Row { id: string; user: string | null; name: string; species: string; seen: number; doing: Doing; since: number; until: number }

/** Eight letters and digits, about 40 bits. Tries are counted, so nobody finds one by guessing. */
export const code = (): string => Array.from(crypto.getRandomValues(new Uint32Array(8)), (n) => CODE[n % CODE.length]).join('');
const text = (v: unknown, most: number): string => line(v, most);
const goalOf = (v: unknown): number => GOALS.find((g) => g === v) ?? 180;
export const dateOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
/** A local date, so it can be one day off from ours either way. */
export const near = (v: unknown, now: number, back: number): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && v >= dateOf(now - (back + 1) * DAY) && v <= dateOf(now + DAY);

/** Whoever is asking, if they have been here before. `clear` when their pass has done its work. */
async function mateOf(request: Request, env: Env, user: User | undefined): Promise<{ mate: Row | undefined; clear: boolean }> {
  const db = env.DB, pass = cookieOf(request, PASS), known = pass && pass.length <= 100 ? await hash(pass) : '';
  const guest = known ? (await db.prepare('SELECT * FROM mates WHERE pass = ?').bind(known).first<Row>()) ?? undefined : undefined;
  if (!user) return { mate: guest, clear: false };
  const find = (): Promise<Row | null> => db.prepare('SELECT * FROM mates WHERE user = ?').bind(user.id).first<Row>();
  let own = (await find()) ?? undefined;
  if (guest && !own) {
    try { await db.prepare('UPDATE mates SET user = ?, pass = NULL WHERE id = ?').bind(user.id, guest.id).run(); } catch (e) { if (!String(e).includes('UNIQUE')) throw e; }
    own = (await find()) ?? undefined;
  }
  if (guest && own && guest.id !== own.id) {
    await db.batch([
      db.prepare('INSERT INTO members (circle, mate, joined) SELECT circle, ?1, joined FROM members WHERE mate = ?2 ON CONFLICT(circle, mate) DO UPDATE SET joined = min(joined, excluded.joined)').bind(own.id, guest.id),
      db.prepare('INSERT INTO mate_days (mate, day, min) SELECT ?1, day, min FROM mate_days WHERE mate = ?2 ON CONFLICT (mate, day) DO UPDATE SET min = max(min, excluded.min)').bind(own.id, guest.id),
      db.prepare('DELETE FROM mates WHERE id = ?').bind(guest.id),
    ]);
  }
  return { mate: own, clear: !!pass };
}

/** What someone says about themselves: their name and animal, what they are doing, and their last days. */
export function tell(db: D1Database, b: Loose, mate: Row, now: number): D1PreparedStatement[] {
  const work: D1PreparedStatement[] = [], who = (b.who && typeof b.who === 'object' ? b.who : {}) as Loose;
  const name = text(who.name, NAME) || mate.name, species = typeof who.species === 'string' && Object.hasOwn(SPECIES, who.species) ? who.species : mate.species;
  let { doing, since, until } = mate;
  if (b.doing === 'off') { doing = 'off'; since = until = 0; }
  else if ((b.doing === 'focus' || b.doing === 'rest') && whole(b.since, now - DAY, now + DAY) && whole(b.until, b.since, now + 6 * 3_600_000)) ({ doing, since, until } = b as { doing: Doing; since: number; until: number });
  if (name !== mate.name || species !== mate.species || doing !== mate.doing || since !== mate.since || until !== mate.until || now - mate.seen > 240_000) {
    work.push(db.prepare('UPDATE mates SET name = ?, species = ?, doing = ?, since = ?, until = ?, seen = ? WHERE id = ?').bind(name, species, doing, since, until, now, mate.id));
  }
  const days = (Array.isArray(b.days) ? b.days.slice(0, LIMITS.days) : []).filter((d): d is [string, number] => Array.isArray(d) && near(d[0], now, LIMITS.days) && whole(d[1], 1, 1440));
  // Rounds are never taken back, so the larger number is the newer one.
  if (days.length) work.push(db.prepare('INSERT INTO mate_days (mate, day, min) SELECT ?1, value->>0, value->>1 FROM json_each(?2) WHERE true ON CONFLICT (mate, day) DO UPDATE SET min = excluded.min WHERE excluded.min > min').bind(mate.id, JSON.stringify(days)));
  return work;
}

/** Everything they may see: their groups, who is in them, and the cheers that came in. */
async function room(db: D1Database, mate: Row, day: string, now: number, historyId: string | null): Promise<{ room: Room; cheers: { name: string; species: string }[] }> {
  const from = dateOf(Date.parse(day) - (LIMITS.days - 1) * DAY), mine = 'SELECT circle FROM members WHERE mate = ?1';
  const [circles, mates, days, sent, cheers, history, reactions] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT c.* FROM members m JOIN circles c ON c.id = m.circle WHERE m.mate = ?1 ORDER BY m.joined, c.id`).bind(mate.id),
    db.prepare(`SELECT m.circle, m.ready_until, a.id, a.name, a.species, a.doing, a.since, a.until, a.seen FROM members m JOIN mates a ON a.id = m.mate WHERE m.circle IN (${mine}) ORDER BY m.joined, m.mate`).bind(mate.id),
    db.prepare(`SELECT d.mate, d.day, d.min FROM mate_days d WHERE d.day >= ?2 AND d.mate IN (SELECT mate FROM members WHERE circle IN (${mine}))`).bind(mate.id, from),
    db.prepare('SELECT mate FROM cheers WHERE sender = ? AND day = ?').bind(mate.id, day),
    db.prepare('SELECT a.name, a.species FROM cheers c JOIN mates a ON a.id = c.sender WHERE c.mate = ? AND c.seen = 0').bind(mate.id),
    db.prepare(`SELECT circle, starts_at AS starts, ends_at AS ends, stopped_at AS stopped
      FROM room_rounds WHERE circle = ?2 AND circle IN (${mine}) ORDER BY ends_at DESC`).bind(mate.id,historyId),
    db.prepare(`SELECT circle,kind,COUNT(*) AS count FROM room_reactions WHERE circle IN (${mine}) AND at>?2
      GROUP BY circle,kind`).bind(mate.id,now-60_000),
  ]);
  const old = dateOf(now - 14 * DAY);
  if (cheers!.results.length) await db.batch([db.prepare('UPDATE cheers SET seen = 1 WHERE mate = ? AND seen = 0').bind(mate.id), db.prepare('DELETE FROM cheers WHERE mate = ? AND day < ?').bind(mate.id, old), db.prepare('DELETE FROM mate_days WHERE mate = ? AND day < ?').bind(mate.id, old)]);
  const by = new Map<string, Record<string, number>>();
  for (const d of days!.results as { mate: string; day: string; min: number }[]) { const m = by.get(d.mate) ?? {}; m[d.day] = d.min; by.set(d.mate, m); }
  const people = mates!.results as unknown as (Row & { ready_until: number; circle: string })[];
  return {
    room: {
      now, me: mate.id, sent: sent!.results.map((r) => r.mate as string),
      circles: (circles!.results as unknown as (Omit<Circle, 'mates'> & { focus_until?: number })[]).map(({ id, code: c, name, note, goal, focus_until }) => ({
        id, code: c, name, note, goal, ...(focus_until && focus_until > now ? { focusUntil: focus_until } : {}),
        ...(id === historyId && { history: (history!.results as unknown as (RoomRound & { circle: string })[]).map(({ starts, ends, stopped }) => ({ starts, ends, stopped })) }),
        reactions: (reactions!.results as unknown as {circle:string;kind:Reaction;count:number}[]).flatMap(({circle,...reaction}) => circle===id ? [reaction] : []),
        mates: people.filter((p) => p.circle === id).map((p): Mate => ({ ready: p.ready_until > now, id: p.id, name: p.name, species: p.species as Species, doing: p.doing, since: p.since, until: p.until, seen: p.seen, days: by.get(p.id) ?? {} })),
      })),
    },
    cheers: cheers!.results as { name: string; species: string }[],
  };
}

/** Is this their group, and are they the one who looks after it? */
async function standing(db: D1Database, mate: Row, id: unknown): Promise<{ id: string; leads: boolean }> {
  const { results } = await db.prepare('SELECT mate FROM members WHERE circle = ? ORDER BY joined, mate').bind(typeof id === 'string' ? id : '').all<{ mate: string }>();
  if (!results.some((r) => r.mate === mate.id)) throw new Refused(404, 'group');
  return { id: id as string, leads: results[0]!.mate === mate.id };
}
/** Someone left. A group with nobody in it goes, and so does a guest with no group: nothing of theirs stays here. */
const tidy = (db: D1Database, circle: string, mate: string): D1PreparedStatement[] => [
  db.prepare('DELETE FROM members WHERE circle = ? AND mate = ?').bind(circle, mate),
  db.prepare('DELETE FROM circles WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM members WHERE circle = ?1)').bind(circle),
  db.prepare('DELETE FROM mates WHERE id = ?1 AND user IS NULL AND NOT EXISTS (SELECT 1 FROM members WHERE mate = ?1)').bind(mate),
];

export async function groups(request: Request, env: Env, call: string, user: User | undefined, live: DurableObjectNamespace): Promise<Response> {
  if (call === 'GET /groups/live') {
    const url = new URL(request.url);
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket' || request.headers.get('Origin') !== url.origin) throw new Refused(403, 'origin');
    const { mate } = await mateOf(request, env, user);
    if (!mate) throw new Refused(404, 'group');
    const { id } = await standing(env.DB, mate, url.searchParams.get('id'));
    const studio = url.searchParams.get('mode') === 'studio';
    return live.getByName(id).fetch('https://room/', { headers: { Upgrade: 'websocket', member: mate.id, ...(studio && { mode: 'studio' }) } });
  }
  const what = /^(?:POST|PUT) \/groups\/(now|look|new|join|leave|edit|kick|cheer|focus|ready|react)$/.exec(call)?.[1];
  if (!what) throw new Refused(404, 'path');
  const b = await bodyOf(request), db = env.DB, now = Date.now(), set: string[] = [];
  if (what === 'look' || what === 'new' || what === 'join') {
    const { success } = await env.DOOR.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' });
    if (!success) throw new Refused(429, 'slow down');
  }
  let { mate, clear } = await mateOf(request, env, user);
  if (clear) set.push(cookie(PASS, '', 0));
  const headers = (): Headers => { const h = new Headers(); for (const c of set) h.append('Set-Cookie', c); return h; };
  const day = near(b.day, now, 0) ? b.day : dateOf(now);

  const at = what === 'look' || what === 'join' ? await db.prepare('SELECT c.*, (SELECT COUNT(*) FROM members m WHERE m.circle = c.id) AS n FROM circles c WHERE c.code = ?').bind(codeOf(String(b.code ?? ''))).first<Omit<Circle, 'mates'> & { n: number }>() : null;
  if ((what === 'look' || what === 'join') && !at) throw new Refused(404, 'code');
  if (what === 'look') return json({ name: at!.name, count: at!.n, goal: at!.goal }, { headers: headers() });

  if (what === 'new' || what === 'join') {
    const name = text(b.name, LIMITS.name);
    if (what === 'new' && !name) throw new Refused(400, 'name');
    if (!mate) {
      const who = (b.who && typeof b.who === 'object' ? b.who : {}) as Loose, called = text(who.name, NAME), id = random(9), pass = random(32);
      if (!called) throw new Refused(400, 'who');
      // Guests nobody has heard from for half a year, and groups that ended up empty, make room.
      await db.batch([
        db.prepare('DELETE FROM mates WHERE user IS NULL AND seen < ?').bind(now - 180 * DAY),
        db.prepare('DELETE FROM circles WHERE created < ? AND NOT EXISTS (SELECT 1 FROM members WHERE circle = circles.id)').bind(now - DAY),
        db.prepare('INSERT OR IGNORE INTO mates (id, user, pass, name, species, seen) VALUES (?, ?, ?, ?, ?, ?)').bind(id, user?.id ?? null, user ? null : await hash(pass), called, 'cat', now),
      ]);
      mate = (await db.prepare(user ? 'SELECT * FROM mates WHERE user = ?' : 'SELECT * FROM mates WHERE id = ?').bind(user?.id ?? id).first<Row>()) ?? undefined;
      if (!mate) throw new Error('no mate after joining');
      if (!user) set.push(cookie(PASS, pass, KEEP / 1000));
    }
    const mine = (await db.prepare('SELECT circle FROM members WHERE mate = ?').bind(mate.id).all<{ circle: string }>()).results;
    if (!at || !mine.some((m) => m.circle === at.id)) {
      if (mine.length >= LIMITS.groups) throw new Refused(409, 'groups');
      const id = at?.id ?? random(9);
      // Counted inside the statement, so two people cannot take the last seat together.
      const [, seat] = await db.batch([
        ...(at ? [db.prepare('SELECT 1')] : [db.prepare('INSERT INTO circles (id, code, name, goal, created) VALUES (?, ?, ?, ?, ?)').bind(id, code(), name, goalOf(b.goal), now)]),
        db.prepare('INSERT OR IGNORE INTO members (circle, mate, joined) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM members WHERE circle = ?1) < ?4').bind(id, mate.id, now, LIMITS.mates),
      ]);
      if (!seat!.meta.changes) throw new Refused(409, 'full');
    }
  }
  // Someone who never joined anything has nothing here, and nothing is made for them.
  if (!mate && (what === 'focus' || what === 'ready' || what === 'react')) throw new Refused(404, 'group');
  if (!mate) return json({ room: { me: '', circles: [], sent: [] } satisfies Room, cheers: [] }, { headers: headers() });

  if (what === 'now' || what === 'new' || what === 'join') { const work = tell(db, b, mate, now); if (work.length) await db.batch(work); }
  else if (what === 'cheer') {
    // Only for someone in the same group.
    await db.prepare('INSERT OR IGNORE INTO cheers (mate, sender, day) SELECT ?1, ?2, ?3 WHERE ?1 <> ?2 AND EXISTS (SELECT 1 FROM members a JOIN members b ON a.circle = b.circle WHERE a.mate = ?1 AND b.mate = ?2)').bind(String(b.mate ?? ''), mate.id, day).run();
  } else {
    const { id, leads } = await standing(db, mate, b.id);
    if (what === 'react') {
      const kind = REACTIONS.find(x => x===b.kind);
      if (!kind) throw new Refused(400,'reaction');
      const sent = await db.prepare(`INSERT INTO room_reactions SELECT circle,mate,?,? FROM members WHERE circle=? AND mate=?
        ON CONFLICT(circle,mate) DO UPDATE SET kind=excluded.kind,at=excluded.at WHERE room_reactions.at<=excluded.at-5000`)
        .bind(kind,now,id,mate.id).run();
      if (!sent.meta.changes) throw new Refused(429,'slow down');
    } else if (what === 'ready') {
      if (typeof b.ready !== 'boolean') throw new Refused(400, 'ready');
      const result = await db.prepare(`UPDATE members SET ready_until = ? WHERE circle = ? AND mate = ?
        AND EXISTS (SELECT 1 FROM circles WHERE id = members.circle AND focus_until <= ?)`)
        .bind(b.ready ? now + 600_000 : 0, id, mate.id, now).run();
      if (!result.meta.changes) throw new Refused(409, 'focus-running');
    } else if (what === 'leave') { await db.batch(tidy(db, id, mate.id)); if (!user && !(await db.prepare('SELECT 1 FROM mates WHERE id = ?').bind(mate.id).first())) set.push(cookie(PASS, '', 0)); }
    else {
      if (!leads) throw new Refused(403, 'leader');
      if (what === 'focus') {
        const minutes = FOCUS_LENGTHS.find((v) => v === b.minutes);
        if (b.minutes !== 0 && !minutes) throw new Refused(400, 'duration');
        const changed = await db.prepare(`UPDATE circles SET focus_until = ?1,focus_changed_at=?3 WHERE id = ?2
          AND (?1 = 0 OR focus_until <= ?3)
          AND ?4 = (SELECT mate FROM members WHERE circle = ?2 ORDER BY joined, mate LIMIT 1)`)
          .bind(minutes ? now + minutes * 60_000 : 0, id, now, mate.id).run();
        if (!changed.meta.changes) throw new Refused(409, 'focus-running');
      } else if (what === 'kick') {
        const out = String(b.mate ?? '');
        // The link they came in by stops working too.
        if (out && out !== mate.id) await db.batch([...tidy(db, id, out), db.prepare('UPDATE circles SET code = ? WHERE id = ?').bind(code(), id)]);
      } else if (b.renew === true) await db.prepare('UPDATE circles SET code = ? WHERE id = ?').bind(code(), id).run();
      else await db.prepare("UPDATE circles SET name = COALESCE(NULLIF(?1, ''), name), note = ?2, goal = ?3 WHERE id = ?4").bind(text(b.name, LIMITS.name), text(b.note, LIMITS.note), goalOf(b.goal), id).run();
    }
  }
  const changed = what === 'join' ? at?.id : ['focus', 'ready', 'react', 'leave', 'kick', 'edit'].includes(what) ? b.id : undefined;
  if (live && typeof changed === 'string') {
    try {
      await live.getByName(changed).fetch('https://room/', { method: 'POST', headers: { author: mate.id, removed: what === 'leave' ? mate.id : what === 'kick' ? String(b.mate) : '' } });
    } catch { /* committed already, ordinary polling recovers */ }
  }
  const historyId = typeof b.history === 'string' && b.history.length <= 64 ? b.history : null;
  return json(await room(db, mate, day, now, historyId), { headers: headers() });
}
