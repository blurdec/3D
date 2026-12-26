/* Who wants to hear when there is an app. Nobody is told whether an address is on the list already. */
import { isPhone, mailOf } from '../src/waiting';
import { note } from './office';
import { bodyOf, hash, Refused, whole, type Env, type User } from './http';

interface Row { email: string; at: number; phone: string; beta: number }
const ticketOf = async (v: unknown): Promise<string> => { if (typeof v !== 'string' || !/^[0-9a-f]{32}$/.test(v)) throw new Refused(400, 'ticket'); return hash(v); };

export async function waiting(request: Request, env: Env, call: string, user: User | undefined): Promise<unknown> {
  if (!['POST /waiting/join', 'POST /waiting/mine', 'POST /waiting/leave'].includes(call)) throw new Refused(404, 'path');
  const b = await bodyOf(request), ticket = await ticketOf(b.ticket), db = env.DB, me = user?.id ?? null;
  // Mine is what this browser or this account put there.
  if (call === 'POST /waiting/mine') { const r = await db.prepare('SELECT email, phone, beta FROM waiting WHERE ticket = ?1 OR user = ?2 ORDER BY at DESC LIMIT 1').bind(ticket, me).first<Row>(); return { mine: r && { email: r.email, phone: r.phone, beta: !!r.beta } }; }
  if (call === 'POST /waiting/leave') { await db.prepare('DELETE FROM waiting WHERE ticket = ?1 OR user = ?2').bind(ticket, me).run(); return {}; }
  const email = mailOf(b.email);
  if (!email) throw new Refused(400, 'email');
  if (!isPhone(b.phone)) throw new Refused(400, 'phone');
  if (b.yes !== true) throw new Refused(400, 'yes');
  if (!(await env.DOOR.limit({ key: `waiting ${request.headers.get('CF-Connecting-IP') ?? 'local'}` })).success) throw new Refused(429, 'slow down');
  // One address for each browser, and an address of someone else stays as they left it.
  await db.batch([
    db.prepare('DELETE FROM waiting WHERE (ticket = ?1 OR user = ?2) AND email <> ?3').bind(ticket, me, email),
    db.prepare('INSERT INTO waiting (email, at, phone, beta, ticket, user) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (email) DO UPDATE SET phone = excluded.phone, beta = excluded.beta, ticket = excluded.ticket, user = excluded.user WHERE waiting.ticket = excluded.ticket OR waiting.user = excluded.user').bind(email, Date.now(), b.phone, Number(b.beta === true), ticket, me),
  ]);
  return {};
}

/** The list, for the owner. Asked with `from`, it goes on after that moment. */
export async function waitingList(db: D1Database, before: number): Promise<unknown> {
  const [{ results }, sums] = await Promise.all([
    db.prepare('SELECT email, at, phone, beta FROM waiting WHERE at < ? ORDER BY at DESC LIMIT 501').bind(before).all<Row>(),
    db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(phone <> 'android'), 0) AS ios, COALESCE(SUM(phone <> 'ios'), 0) AS android, COALESCE(SUM(beta), 0) AS beta, (SELECT COUNT(*) FROM things WHERE name = 'tester' AND value = 'true') AS testers FROM waiting").first(),
  ]);
  return { rows: results.slice(0, 500).map((r) => ({ ...r, beta: !!r.beta })), more: results.length > 500, sums };
}
export async function waitingDrop(db: D1Database, user: User, v: unknown): Promise<unknown> {
  const email = mailOf(v);
  if (!email) throw new Refused(400, 'email');
  // The book says that it happened, and not to whom: the address is gone.
  await db.batch([db.prepare('DELETE FROM waiting WHERE email = ?').bind(email), note(db, user, 'waiting', ['drop'])]);
  return {};
}
export const beforeOf = (v: string | null): number => { const n = Number(v ?? NaN); return whole(n, 1, Number.MAX_SAFE_INTEGER) ? n : Number.MAX_SAFE_INTEGER; };
