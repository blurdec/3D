/* Purchases. The browser only asks; whether there are enough shells is worked out here from the rounds this account holds. */
import { BUY, CAME, fair, HELLO, hello, income, sum, visits, WON } from '../src/economy';
import { good$, ONCE } from '../src/goods';
import { GAVE } from '../src/friends';
import type { Site } from '../src/site';
import { LIMIT } from '../src/things';

/** What `?1` has spent, on themselves and on gifts. It belongs inside the statement that spends more. */
export const SPENT = `(SELECT COALESCE(SUM(t.value->>'p'), 0) FROM things t WHERE t.user = ?1 AND ((t.name >= '${BUY}' AND t.name < '${BUY}~') OR (t.name >= '${GAVE}' AND t.name < '${GAVE}~')))`;
/** Every shell someone ever earned. Rounds are never taken back, so this can only have grown by the time it is used. */
export async function earnings(db: D1Database, user: string, before: D1PreparedStatement[] = []): Promise<number> {
  const now = Date.now(), [rounds, won, came, taken, club] = (await db.batch([...before,
    db.prepare('SELECT at, day, min, vague FROM rounds WHERE user = ? ORDER BY at').bind(user),
    db.prepare('SELECT name, value FROM things WHERE user = ? AND name >= ? AND name < ?').bind(user, WON, `${WON}~`),
    db.prepare("SELECT name, at FROM things WHERE user = ? AND name >= ? AND name < ? AND value <> 'null'").bind(user, CAME, `${CAME}~`),
    db.prepare('SELECT 1 FROM things WHERE user = ? AND name = ?').bind(user, HELLO),
    // What Shell Club paid counts by its own lines, not by the copy the browser reads.
    db.prepare('SELECT COALESCE(SUM(shells), 0) AS n FROM club_pays WHERE user = ?').bind(user),
  ])).slice(-5) as [D1Result<{ at: number; day: string; min: number; vague: number }>, D1Result<{ name: string; value: string }>, D1Result<{ name: string; at: number }>, D1Result, D1Result<{ n: number }>];
  return (club.results[0]?.n ?? 0) + (taken.results.length ? hello(0).shells : 0) + sum(income(rounds.results.map((r) => ({ ...r, vague: !!r.vague })), won.results.map((w) => [w.name.slice(WON.length), JSON.parse(w.value) as unknown] as const), now)) + sum(visits(came.results.map((c) => [c.name.slice(CAME.length), c.at] as const), now));
}

/**
 * Take what can be paid for, after doing `before`. Gives back the names of the rest. Two devices that spend the
 * same shells at the same moment cannot both succeed: what was spent is added up inside the statement that writes.
 */
export async function settle(db: D1Database, user: string, buys: readonly (readonly [name: string, value: string, at: number])[], before: D1PreparedStatement[], site: Site): Promise<string[]> {
  const good = buys.flatMap(([name, value, at]) => { const b = fair(JSON.parse(value), site); return b ? [[name, value, at, b.p, b.g, Number(ONCE.includes(good$(b.g).shelf))] as const] : []; });
  const earned = await earnings(db, user, before);
  const names = JSON.stringify(buys.map(([name]) => name));
  const out = await db.batch([
    db.prepare(`INSERT INTO things (user, name, value, at, seq)
      SELECT ?1, name, value, at, (SELECT COALESCE(MAX(seq), 0) FROM things WHERE user = ?1) + 1 + key FROM (
        SELECT name, value, at, key, SUM(price) OVER (ORDER BY key) AS run FROM (
          SELECT entry.key, entry.value->>0 AS name, entry.value->>1 AS value, entry.value->>2 AS at, entry.value->>3 AS price
          FROM json_each(?2) entry
          WHERE NOT EXISTS (SELECT 1 FROM things t WHERE t.user = ?1 AND t.name = entry.value->>0)
            AND (entry.value->>5 = 0 OR (
              NOT EXISTS (SELECT 1 FROM things t WHERE t.user = ?1 AND t.name >= '${BUY}' AND t.name < '${BUY}~' AND t.value->>'g' = entry.value->>4)
              AND NOT EXISTS (SELECT 1 FROM json_each(?2) earlier WHERE earlier.key < entry.key AND earlier.value->>4 = entry.value->>4)
            ))
        ))
      WHERE run + ${SPENT} <= ?3 AND (SELECT COUNT(*) FROM things WHERE user = ?1) < ?4
      ON CONFLICT DO NOTHING`).bind(user, JSON.stringify(good), earned, LIMIT.count),
    db.prepare('SELECT name FROM things WHERE user = ?1 AND name IN (SELECT value FROM json_each(?2))').bind(user, names),
  ]);
  const there = new Set((out[1]!.results as { name: string }[]).map((r) => r.name));
  return buys.flatMap(([name]) => (there.has(name) ? [] : [name]));
}
