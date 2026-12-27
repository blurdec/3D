/* Checks a Google ID token: signed by Google, made for this site, and not expired. */

interface Key extends JsonWebKey { kid: string }
let known: { at: number; keys: Key[] } = { at: 0, keys: [] };

async function keyFor(kid: string, url: string): Promise<Key | undefined> {
  const age = Date.now() - known.at, has = (): Key | undefined => known.keys.find((k) => k.kid === kid);
  // Google changes keys every few days. An unknown one is looked up again, but not more than once a minute.
  if (age > 6 * 3600_000 || (!has() && age > 60_000)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Google keys: ${r.status}`);
    known = { at: Date.now(), keys: (await r.json<{ keys: Key[] }>()).keys };
  }
  return has();
}

const bytes = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const read = (s: string): Record<string, unknown> => JSON.parse(new TextDecoder().decode(bytes(s))) as Record<string, unknown>;

/** Who signed in, or nothing when the token is not good. */
export async function verify(token: unknown, clientId: string, keysUrl: string): Promise<{ subject: string; name: string } | undefined> {
  if (typeof token !== 'string' || token.length > 8192) return;
  const [head, body, sign] = token.split('.');
  if (!head || !body || !sign) return;
  let h: Record<string, unknown>, claims: Record<string, unknown>, mark: Uint8Array<ArrayBuffer>;
  try { h = read(head); claims = read(body); mark = bytes(sign); } catch { return; }
  if (h.alg !== 'RS256' || typeof h.kid !== 'string') return;
  const jwk = await keyFor(h.kid, keysUrl);
  if (!jwk) return;
  const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, key = await crypto.subtle.importKey('jwk', jwk, rsa, false, ['verify']);
  if (!(await crypto.subtle.verify(rsa, key, mark, new TextEncoder().encode(`${head}.${body}`)))) return;
  const now = Date.now() / 1000;
  if (claims.aud !== clientId || (claims.iss !== 'https://accounts.google.com' && claims.iss !== 'accounts.google.com')) return;
  if (typeof claims.exp !== 'number' || claims.exp < now || (typeof claims.iat === 'number' && claims.iat > now + 300)) return;
  if (typeof claims.sub !== 'string' || !claims.sub) return;
  const name = [claims.given_name, claims.name].find((n) => typeof n === 'string' && n.trim());
  return { subject: claims.sub, name: typeof name === 'string' ? name : '' };
}
