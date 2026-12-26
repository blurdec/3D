/* This browser's place on the list for an app. Its secret stays here, so the name can come off again without an account
 * (worker/waiting.ts). Their window is ui/wait.ts. */
import { KEY } from './save';
import { isPhone, type Waiting } from './waiting';

const HOME = `${KEY}:wait`;
export type Snag = 'offline' | 'server' | 'slow down' | 'closed' | 'email' | 'phone' | 'yes';
const KNOWN: readonly string[] = ['slow down', 'closed', 'email', 'phone', 'yes'];
const ticket = (): string | undefined => { try { return localStorage.getItem(HOME) ?? undefined; } catch { return undefined; } };
async function call(path: string, body: Record<string, unknown>): Promise<Record<string, unknown> | Snag> {
  let r: Response;
  try { r = await fetch(`/api/waiting/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { return 'offline'; }
  const said = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return r.ok ? said : KNOWN.includes(String(said.error)) ? (said.error as Snag) : 'server';
}
const fresh = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');

/** Nothing is asked for someone who never signed up here and has no account. */
export async function mine(signedIn: boolean): Promise<Waiting | undefined | Snag> {
  const had = ticket();
  if (!had && !signedIn) return undefined;
  const r = await call('mine', { ticket: had ?? fresh() });
  if (typeof r === 'string') return r;
  const m = r.mine as Waiting | null;
  return m && isPhone(m.phone) ? m : undefined;
}
export async function sign(w: Waiting): Promise<Snag | undefined> {
  const t = ticket() ?? fresh(), r = await call('join', { ...w, ticket: t, yes: true });
  if (typeof r === 'string') return r;
  try { localStorage.setItem(HOME, t); } catch { /* an account can still take it off */ }
  return undefined;
}
export async function leave(): Promise<Snag | undefined> {
  const r = await call('leave', { ticket: ticket() ?? fresh() });
  if (typeof r === 'string') return r;
  try { localStorage.removeItem(HOME); } catch { /* it opens nothing any more */ }
  return undefined;
}
