/* How the site is used, added up for everyone. No account, address or cookie is looked at, apart from the address that
 * the limit on messages goes by, which is not kept. */
import { NAMES, readCounts, type Row } from '../src/tally';
import { bodyOf, DAY, Refused, type Env } from './http';

/** How many days are kept. */
const KEEP = 400;
const iso = (at: number): string => new Date(at).toISOString().slice(0, 10);

export async function tally(request: Request, env: Env): Promise<unknown> {
  const { success } = await env.DOOR.limit({ key: `tally ${request.headers.get('CF-Connecting-IP') ?? 'local'}` });
  if (!success) throw new Refused(429, 'often');
  const b = await bodyOf(request), now = Date.now(), counts = readCounts(b.counts);
  // It is another day somewhere on earth, but never two days away.
  if (typeof b.day !== 'string' || ![iso(now - DAY), iso(now), iso(now + DAY)].includes(b.day)) throw new Refused(400, 'day');
  if (counts.length) await env.DB.prepare('INSERT INTO tally (day, name, n) SELECT ?1, value->>0, value->>1 FROM json_each(?2) WHERE true ON CONFLICT (day, name) DO UPDATE SET n = n + excluded.n').bind(b.day, JSON.stringify(counts)).run();
  return {};
}

/** The last 30 days, and what people wrote and signed up for in them. */
export async function numbers(db: D1Database): Promise<unknown> {
  const now = Date.now(), from = now - 30 * DAY;
  const [rows, letters, waiting] = await db.batch([
    db.prepare('SELECT day, name, n FROM tally WHERE day >= ? ORDER BY day').bind(iso(from)),
    db.prepare('SELECT kind, COUNT(*) AS n FROM feedback WHERE at >= ? GROUP BY kind').bind(from),
    db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(at >= ?), 0) AS fresh FROM waiting').bind(from),
  ]);
  return { rows: (rows!.results as unknown as Row[]).filter((r) => NAMES.has(r.name)), letters: letters!.results, waiting: waiting!.results[0] };
}
export const forget = (db: D1Database, now: number): D1PreparedStatement => db.prepare('DELETE FROM tally WHERE day < ?').bind(iso(now - KEEP * DAY));
