/* The finished build (npm run build first) with its own empty database and a stand-in for Google, for walks through the real site in a browser. */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { bindings } from 'cf/config';
import { createTestServer } from '@cloudflare/test-server';

const CLIENT = 'test-client.apps.googleusercontent.com', b64 = (v: string | ArrayBuffer): string => Buffer.from(v as string).toString('base64url');
export interface Site { base: string; /** The stand-in for Google. With ?sub=a&name=b it hands over a token. */ google: string; /** What Google would hand over for this person. */ token(sub: string, name: string): Promise<string>; close(): Promise<void> }

export async function serve(): Promise<Site> {
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']), jwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const token = async (sub: string, name: string): Promise<string> => {
    const now = Math.floor(Date.now() / 1000), text = [{ alg: 'RS256', kid: 'k1' }, { iss: 'https://accounts.google.com', aud: CLIENT, sub, given_name: name, iat: now, exp: now + 3600 }].map((x) => b64(JSON.stringify(x))).join('.');
    return `${text}.${b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(text)))}`;
  };
  const google = createServer((req, res) => {
    const u = new URL(req.url!, 'http://x'), who = u.searchParams.get('sub');
    if (who) { void token(who, u.searchParams.get('name') ?? who).then((t) => res.end(t)); return; }
    // For walks through the office: the account with this id becomes its owner. There is no such way in the real site.
    const boss = u.searchParams.get('owner'); if (boss) { void (async () => { const { DB } = (await server.getWorker().getEnv()) as { DB: D1Database }; await DB.prepare("UPDATE users SET role = 'owner' WHERE id = ?").bind(boss).run(); res.end('ok'); })(); return; }
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ keys: [{ ...jwk, kid: 'k1', use: 'sig' }] }));
  });
  await new Promise<void>((done) => { google.listen(0, '127.0.0.1', done); });
  const server = createTestServer({ workers: [{ projectDir: './', envOverrides: { GOOGLE_CLIENT_ID: bindings.text(CLIENT), GOOGLE_KEYS: bindings.text(`http://127.0.0.1:${(google.address() as AddressInfo).port}/`), DOOR: bindings.rateLimit({ namespace: '1', simple: { limit: 60, period: 60 } }) } }] });
  await server.listen(); await server.reset();
  const base = String((await server.listen()).url).replace('127.0.0.1', 'localhost').replace(/\/$/, '');
  await server.getWorker().applyD1Migrations('DB');
  return {
    base,
    google: `http://127.0.0.1:${(google.address() as AddressInfo).port}/`, token,
    async close() { await server.close(); google.close(); },
  };
}

// node e2e/serve.ts keeps one open until it is stopped, and writes down where it is.
if (process.argv[1] === import.meta.filename) { const { base, google } = await serve(), { writeFile } = await import('node:fs/promises'); await writeFile(process.argv[2] ?? '.cloudflare/site.json', JSON.stringify({ base, google })); console.log(base); }
