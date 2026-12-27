/* Tries each part of the site every few minutes and writes down how it went, for the page about it and the office. */
import { isPart, KEEP, PARTS, readIncident, type Found, type Health, type Incident, type Part, type Told } from '../src/health';
import { DAY, Refused, type Env, type Loose, type User } from './http';
import { note, siteOf } from './office';
import { forget } from './tally';

const iso = (at: number): string => new Date(at).toISOString().slice(0, 10);
/** Slower than this, in ms, is worth saying. */
const SLOW: Record<Part, number> = { files: 1500, data: 1500, login: 3000, bell: Infinity };
/** A notice that should have gone out this long ago means that nobody sends them. */
const LATE = 2 * 60_000;

async function look(part: Part, how: () => Promise<boolean>): Promise<[Part, Found]> {
  const from = Date.now();
  try { const ok = await how(); return [part, !ok ? 'bad' : Date.now() - from > SLOW[part] ? 'slow' : 'ok']; } catch (e) { console.error('health:', part, e instanceof Error ? e.name : 'failed'); return [part, 'bad']; }
}
export async function examine(env: Env): Promise<void> {
  const db = env.DB, gone = async (r: Response): Promise<boolean> => { await r.body?.cancel(); return r.ok; };
  const found = await Promise.all([
    look('files', async () => gone(await env.ASSETS.fetch('https://palisle.blurdec.homes/icon.svg', { signal: AbortSignal.timeout(10_000) }))),
    look('data', async () => !!(await db.prepare('SELECT COUNT(*) AS n FROM site').first())),
    look('login', async () => gone(await fetch(env.GOOGLE_KEYS, { signal: AbortSignal.timeout(10_000) }))),
    look('bell', async () => { const next = await db.prepare('SELECT MIN(at) AS at FROM calls').first<{ at: number | null }>(); return !next?.at || next.at > Date.now() - LATE; }),
  ]);
  const now = Date.now();
  // While the database is away there is nowhere to write that down. Those tries are missing, and the page says so.
  await db.prepare(`INSERT INTO health (day, part, ok, slow, bad, at, last) SELECT ?1, value->>0, value->>1 = 'ok', value->>1 = 'slow', value->>1 = 'bad', ?2, value->>1 FROM json_each(?3) WHERE true
    ON CONFLICT (day, part) DO UPDATE SET ok = ok + excluded.ok, slow = slow + excluded.slow, bad = bad + excluded.bad, at = excluded.at, last = excluded.last`).bind(iso(now), now, JSON.stringify(found)).run();
}
/** Once a day, what is too old goes. */
export async function sweep(env: Env): Promise<void> { const now = Date.now(); await env.DB.batch([forget(env.DB, now), env.DB.prepare('DELETE FROM health WHERE day < ?').bind(iso(now - 90 * DAY))]); }

/** What the server says about itself, for everyone. */
export async function health(env: Env): Promise<Health> {
  const now = Date.now(), db = env.DB;
  const [rows, written] = await db.batch([
    db.prepare('SELECT day, part, ok, slow, bad, at, last FROM health WHERE day > ? ORDER BY day').bind(iso(now - KEEP * DAY)),
    db.prepare('SELECT id, part, began, ended, value FROM incidents WHERE ended IS NULL OR ended > ? ORDER BY ended IS NOT NULL, began DESC LIMIT 20').bind(now - KEEP * DAY),
  ]);
  const by = new Map<Part, { part: Part; at: number; last: Found; days: Told['days'][number][] }>();
  for (const r of rows!.results as { day: string; part: string; ok: number; slow: number; bad: number; at: number; last: Found }[]) {
    if (!isPart(r.part)) continue;
    const t = by.get(r.part) ?? { part: r.part, at: 0, last: r.last, days: [] };
    t.at = r.at; t.last = r.last; t.days.push({ day: r.day, ok: r.ok, slow: r.slow, bad: r.bad }); by.set(r.part, t);
  }
  const { off } = (await siteOf(env)).site;
  return {
    now, parts: [...by.values()], off: (Object.keys(PARTS) as Part[]).filter((p) => (p === 'login' && off.includes('login')) || (p === 'bell' && off.includes('push'))),
    incidents: (written!.results as { id: string; part: string; began: number; ended: number | null; value: string }[]).map((r): Incident => ({ ...(JSON.parse(r.value) as { title: string; body: string }), id: r.id, part: isPart(r.part) ? r.part : '', began: r.began, ...(r.ended && { ended: r.ended }) })),
  };
}
/** The office writes, changes or takes away what it says about an incident. */
export async function incident(db: D1Database, user: User, b: Loose): Promise<unknown> {
  if (typeof b.id !== 'string' || !/^[a-z0-9]{8}$/.test(b.id)) throw new Refused(400, 'id');
  if (b.do === 'drop') {
    const gone = await db.prepare('DELETE FROM incidents WHERE id = ? RETURNING value').bind(b.id).first<{ value: string }>();
    if (gone) await note(db, user, 'incident', ['drop', (JSON.parse(gone.value) as { title: string }).title]).run();
    return {};
  }
  const i = readIncident(b.incident, Date.now()); if (!i) throw new Refused(400, 'incident');
  const { part, began, ended, ...words } = i;
  await db.batch([
    db.prepare('INSERT INTO incidents (id, part, began, ended, value) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET part = excluded.part, began = excluded.began, ended = excluded.ended, value = excluded.value').bind(b.id, part, began, ended ?? null, JSON.stringify(words)),
    note(db, user, 'incident', [ended ? 'over' : 'on', words.title]),
  ]);
  return {};
}
