/* What a card may tell. What its owner hides is not sent at all: hiding it on the page only would still give it away. */
import { HIDES, line, readCard, TOWN_NAME, type Shown } from '../src/card';
import { levelAt } from '../src/island';
import { nameOfPal, readPals } from '../src/pal';
import type { User } from './http';

/** For a `friend`, what the window of friends says counts too, and single days are never sent. */
export async function shownOf(db: D1Database, u: User, friend?: { isle: boolean; stats: boolean }): Promise<Shown> {
  const look = readCard(JSON.parse(u.card)), hidden = new Set<string>(look.hide), [days, things, host] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT day, SUM(min) AS min, COUNT(*) AS n FROM rounds WHERE user = ? GROUP BY day').bind(u.id),
    db.prepare("SELECT (SELECT value FROM things WHERE user = ?1 AND name = 'town:name') AS town, (SELECT COUNT(*) FROM things WHERE user = ?1 AND name >= 'stamp:' AND name < 'stamp:~' AND value <> 'null') AS stamps").bind(u.id),
    db.prepare('SELECT code, handle FROM hosts WHERE user = ? AND muted = 0').bind(u.id),
  ]);
  if (friend && !friend.stats) hidden.add('time');
  const list = days!.results as { day: string; min: number; n: number }[], rounds = Math.max(u.island_rounds, list.reduce((s, r) => s + r.n, 0)), { town, stamps } = things!.results[0] as { town: string | null; stamps: number }, h = host!.results[0] as { code: string; handle: string | null } | undefined;
  const called = town && (!friend || friend.isle) ? (JSON.parse(town) as unknown) : '';
  return {
    name: u.name, card: { ...look, hide: HIDES.filter((x) => hidden.has(x)) }, created: hidden.has('joined') ? 0 : u.created, town: line(called, TOWN_NAME), pal: nameOfPal(readPals((JSON.parse(u.prefs) as { pals?: unknown }).pals), look.species), level: levelAt(rounds),
    ...(!hidden.has('time') && (friend ? { rounds, minutes: list.reduce((s, r) => s + r.min, 0) } : { rounds, days: Object.fromEntries(list.map((r) => [r.day, [r.min, r.n] as const])) })), ...(!hidden.has('stamps') && { stamps }),
    ...(!hidden.has('code') && h && { code: h.code, ...(h.handle && { handle: h.handle }) }),
  };
}
