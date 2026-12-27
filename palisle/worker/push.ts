/* Tells a browser that its round is over when the page is closed. The page says where to knock and in how long; the
 * words stay on the device (src/sw.js), so an empty message is enough and the server never learns what the round was. */
import { bodyOf, hash, json, Refused, whole, type Env } from './http';

/** The longest round, and a little more. */
const LONG = 6 * 3_600_000;
/** A page that is still open takes its call back at the end of the round. This gives it the time to. */
const WAIT = 3000;
/** Later than this nobody wants to hear it. */
const STALE = 10 * 60_000;
/** Messages one run may send, and the time between two looks. The plan allows 50 outgoing requests and 50 questions to
 * the database for each run. */
const MOST = 40, GAP = 2500, LOOK = 20_000;

const text = (b: ArrayBuffer | Uint8Array): string => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const words = (s: string): string => text(new TextEncoder().encode(s));
const CURVE = { name: 'ECDSA', namedCurve: 'P-256' } as const;
interface Pair { open: string; key: JsonWebKey }

/** Our name towards the push services. Made the first time it is needed and the same ever after. */
async function pair(db: D1Database): Promise<Pair> {
  const read = async (): Promise<Pair | undefined> => { const row = await db.prepare("SELECT value FROM vault WHERE name = 'push'").first<{ value: string }>(); return row ? (JSON.parse(row.value) as Pair) : undefined; };
  const had = await read();
  if (had) return had;
  const made = (await crypto.subtle.generateKey(CURVE, true, ['sign', 'verify'])) as CryptoKeyPair;
  const next: Pair = { open: text((await crypto.subtle.exportKey('raw', made.publicKey)) as ArrayBuffer), key: (await crypto.subtle.exportKey('jwk', made.privateKey)) as JsonWebKey };
  // Two first calls together: one of them wins, and both read it.
  await db.prepare("INSERT INTO vault (name, value) VALUES ('push', ?) ON CONFLICT DO NOTHING").bind(JSON.stringify(next)).run();
  return (await read())!;
}

/** Only the push services of browsers, so nobody can have the server knock anywhere else. */
export function known(address: unknown, allowed: string): address is string {
  if (typeof address !== 'string' || address.length > 1000 || !URL.canParse(address)) return false;
  const { protocol, host, origin, username, password } = new URL(address);
  if (username || password) return false;
  return allowed.split(' ').some((a) => (a.startsWith('*.') ? protocol === 'https:' && host.endsWith(a.slice(1)) : origin === a));
}

export async function push(request: Request, env: Env, call: string): Promise<Response> {
  if (call === 'GET /push/key') return json({ key: (await pair(env.DB)).open });
  if (call !== 'POST /push/set' && call !== 'POST /push/drop') throw new Refused(404, 'path');
  const b = await bodyOf(request);
  if (!known(b.address, env.PUSH_TO)) throw new Refused(400, 'address');
  const id = await hash(b.address);
  // Taking one back is always let through: a notice for nothing is worse than one call more.
  if (call === 'POST /push/drop') { await env.DB.prepare('DELETE FROM calls WHERE id = ?').bind(id).run(); return json({}); }
  if (!whole(b.in, 0, LONG)) throw new Refused(400, 'in');
  if (!(await env.DOOR.limit({ key: `push ${id}` })).success || !(await env.DOOR.limit({ key: `push ${request.headers.get('CF-Connecting-IP') ?? 'local'}` })).success) throw new Refused(429, 'slow down');
  // One call for each browser: the next round takes the place of the last.
  await env.DB.prepare('INSERT INTO calls (id, address, at) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET at = excluded.at').bind(id, b.address, Date.now() + b.in + WAIT).run();
  return json({});
}

/** Runs once a minute, and stays for that minute so that every call goes out at its second. */
export async function knock(env: Env, until: number): Promise<number> {
  let sent = 0, keys: { open: string; key: CryptoKey } | undefined; const passes = new Map<string, string>();
  const pass = async (address: string): Promise<string> => {
    const aud = new URL(address).origin, had = passes.get(aud);
    if (had) return had;
    if (!keys) { const p = await pair(env.DB); keys = { open: p.open, key: await crypto.subtle.importKey('jwk', p.key, CURVE, false, ['sign']) }; }
    const claim = `${words('{"typ":"JWT","alg":"ES256"}')}.${words(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 3600, sub: 'https://palisle.blurdec.homes' }))}`;
    const made = `vapid t=${claim}.${text(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.key, new TextEncoder().encode(claim)))}, k=${keys.open}`;
    passes.set(aud, made); return made;
  };
  const first = async (): Promise<number | null> => (await env.DB.prepare('SELECT MIN(at) AS at FROM calls').first<{ at: number | null }>())?.at ?? null;
  let next = await first();
  for (;;) {
    const now = Date.now(), soon = next !== null && next <= now;
    // Taken out before it is sent, so two runs side by side never send it twice.
    const { results } = !soon ? { results: [] } : await env.DB.prepare('DELETE FROM calls WHERE id IN (SELECT id FROM calls WHERE at <= ? ORDER BY at LIMIT ?) RETURNING address, at').bind(now, MOST - sent).all<{ address: string; at: number }>();
    const due = results.filter((r) => now - r.at < STALE); sent += due.length;
    await Promise.all(due.map(async ({ address }) => {
      try {
        const r = await fetch(address, { method: 'POST', headers: { Authorization: await pass(address), TTL: String(STALE / 1000), Urgency: 'high', Topic: 'round' }, redirect: 'manual', signal: AbortSignal.timeout(10_000) });
        await r.body?.cancel();
        // Gone (404, 410) is someone who turned it off. Anything else is ours to look at.
        if (!r.ok && r.status !== 404 && r.status !== 410) console.error(`push: ${new URL(address).host} ${r.status}`);
      } catch (e) { console.error('push:', new URL(address).host, e instanceof Error ? e.name : 'failed'); }
    }));
    if (sent >= MOST) return sent;
    if (soon) next = await first();
    // Looks again now and then, for rounds that began or stopped meanwhile. The shortest round is a minute long.
    const then = Date.now(), at = Math.max(then + GAP, Math.min(next ?? Infinity, then + LOOK));
    if (at >= until) return sent;
    await new Promise((done) => setTimeout(done, at - then));
    next = await first();
  }
}
