import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { bindings } from 'cf/config';
import { createTestServer } from '@cloudflare/test-server';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';

/* Runs the finished build (npm run build first) with its own empty database and a stand-in for Google's keys. */

const CLIENT = 'test-client.apps.googleusercontent.com', DAY = 86_400_000;
const rsa = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
let google: Server, server: ReturnType<typeof createTestServer>, base: string, good: CryptoKeyPair, forged: CryptoKeyPair;

const b64 = (v: string | ArrayBuffer): string => Buffer.from(v as string).toString('base64url');
async function token(claims: Record<string, unknown> = {}, keys = good, head: Record<string, unknown> = {}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const text = [{ alg: 'RS256', kid: 'k1', ...head }, { iss: 'https://accounts.google.com', aud: CLIENT, sub: '1001', given_name: 'มะลิ', iat: now, exp: now + 3600, ...claims }].map((x) => b64(JSON.stringify(x))).join('.');
  return `${text}.${b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, new TextEncoder().encode(text)))}`;
}

type Body = Record<string, any>;
interface Told { status: number; body: Body; cookie: string | undefined }
async function call(method: string, path: string, body?: unknown, cookie?: string, headers: Record<string, string> = {}): Promise<Told> {
  const r = await fetch(new URL(`/api${path}`, base), {
    method, headers: { ...(method !== 'GET' && { Origin: new URL(base).origin, 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }), ...headers },
    ...(method !== 'GET' && { body: typeof body === 'string' ? body : JSON.stringify(body ?? {}) }),
  });
  return { status: r.status, body: (await r.json()) as Body, cookie: r.headers.get('Set-Cookie')?.split(';')[0] };
}
async function signIn(claims: Record<string, unknown> = {}): Promise<{ cookie: string; user: Body; fresh: boolean }> {
  const r = await call('POST', '/login', { credential: await token(claims) });
  expect(r.status).toBe(200);
  return { cookie: r.cookie!, user: r.body.user as Body, fresh: r.body.fresh as boolean };
}
const at = (n: number): number => Date.UTC(2026, 10, 1, 3) + n * 1_800_000;
const round = (n: number, min = 25, sub = '', day = '2026-11-01'): unknown[] => [at(n), day, min, sub, 0];

beforeAll(async () => {
  [good, forged] = await Promise.all([crypto.subtle.generateKey(rsa, true, ['sign', 'verify']), crypto.subtle.generateKey(rsa, true, ['sign', 'verify'])]);
  const jwk = await crypto.subtle.exportKey('jwk', good.publicKey);
  google = createServer((_, res) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ keys: [{ ...jwk, kid: 'k1', use: 'sig' }] })); });
  await new Promise<void>((done) => { google.listen(0, '127.0.0.1', done); });
  server = createTestServer({ workers: [{ projectDir: './', envOverrides: { GOOGLE_CLIENT_ID: bindings.text(CLIENT), GOOGLE_KEYS: bindings.text(`http://127.0.0.1:${(google.address() as AddressInfo).port}/`) } }] });
  await server.listen();
}, 60_000);
beforeEach(async () => {
  await server.reset();
  base = String((await server.listen()).url);
  await server.getWorker().applyD1Migrations('DB');
}, 60_000);
afterAll(async () => { await server.close(); google.close(); });

describe('signing in', () => {
  test('makes an account once, and the cookie opens it', async () => {
    const a = await signIn(), b = await signIn();
    expect([a.fresh, b.fresh]).toEqual([true, false]);
    expect(b.user.id).toBe(a.user.id);
    expect(a.user).toMatchObject({ name: 'มะลิ', slug: null, card: { species: 'cat', month: 0, color: 'pink', sign: '' } });
    expect((await call('GET', '/me', undefined, a.cookie)).body).toMatchObject({ google: CLIENT, user: { id: a.user.id } });
    expect((await call('GET', '/me')).body).toEqual({ google: CLIENT, user: null });
  });
  test('the cookie cannot be read by scripts or sent without https', async () => {
    const r = await fetch(new URL('/api/login', base), { method: 'POST', headers: { Origin: new URL(base).origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ credential: await token() }) });
    expect(r.headers.get('Set-Cookie')).toMatch(/^__Host-session=[0-9a-f]{64}; Path=\/; Max-Age=7776000; HttpOnly; Secure; SameSite=Lax$/);
    await r.text();
  });
  test('two first sign-ins together make one account', async () => {
    const all = await Promise.all([signIn(), signIn(), signIn()]);
    expect(new Set(all.map((a) => a.user.id)).size).toBe(1);
  });
  test('refuses every token that is not a good one for this site', async () => {
    const now = Math.floor(Date.now() / 1000), [head, , sign] = (await token()).split('.');
    const bad = {
      forged: await token({}, forged), 'another site': await token({ aud: 'other' }), 'another sender': await token({ iss: 'https://evil.example' }),
      'too old': await token({ exp: now - 10 }), 'no person': await token({ sub: '' }), 'unknown key': await token({}, good, { kid: 'k9' }), 'no signature kind': await token({}, good, { alg: 'none' }),
      changed: `${head}.${b64(JSON.stringify({ iss: 'https://accounts.google.com', aud: CLIENT, sub: '1', exp: now + 99 }))}.${sign}`, nonsense: 'a.b.c', empty: '', number: 5,
    };
    for (const [why, credential] of Object.entries(bad)) expect([why, (await call('POST', '/login', { credential })).status]).toEqual([why, 401]);
  });
});

test('a missing file is never remembered as missing', async () => {
  const get = async (path: string) => { const r = await fetch(new URL(path, base)); await r.text(); return [r.status, r.headers.get('Cache-Control')]; };
  expect(await get('/assets/gone-abc123.js')).toEqual([404, 'no-store']);
  expect((await get('/'))[0]).toBe(200);
  expect((await get('/privacy'))[0]).toBe(200);
  expect((await fetch(new URL('/privacy.html', base), { redirect: 'manual' })).headers.get('Location')).toBe('/privacy');
});

test('only our own pages may change anything', async () => {
  const { cookie } = await signIn();
  expect((await call('POST', '/share', { on: true }, cookie, { Origin: 'https://evil.example' })).status).toBe(403);
  expect((await call('POST', '/share', { on: true }, cookie, { 'Content-Type': 'text/plain' })).status).toBe(415);
  expect((await call('POST', '/share', 'x', cookie)).status).toBe(400);
  expect((await call('POST', '/sync', JSON.stringify({ a: 'x'.repeat(1_600_000) }), cookie)).status).toBe(413);
  expect((await call('POST', '/share', { on: true })).status).toBe(401);
  expect((await call('POST', '/share', { on: true }, '__Host-session=abc')).status).toBe(401);
  expect((await call('GET', '/nothing', undefined, cookie)).status).toBe(404);
});

describe('keeping devices alike', () => {
  test('rounds from two devices come together, and sending twice changes nothing', async () => {
    const { cookie } = await signIn();
    const a = await call('POST', '/sync', { rounds: [round(1), round(2, 50, 's1')], cursor: 0 }, cookie);
    expect(a.body.rounds).toEqual([[at(1), 25, '', 0], [at(2), 50, 's1', 0]]);
    const b = await call('POST', '/sync', { rounds: [round(2, 50, 's1'), round(3)], cursor: 0 }, cookie);
    expect(b.body.rounds.map((r: number[]) => r[0])).toEqual([at(1), at(2), at(3)]);
    const again = await call('POST', '/sync', { rounds: [], cursor: a.body.cursor }, cookie);
    expect(again.body.rounds.map((r: number[]) => r[0])).toEqual([at(3)]);
    expect((await call('POST', '/sync', { rounds: [], cursor: again.body.cursor }, cookie)).body.rounds).toEqual([]);
  });
  test('a long history arrives in parts', async () => {
    const { cookie } = await signIn(), many = Array.from({ length: 3000 }, (_, i) => round(i - 3000));
    const a = await call('POST', '/sync', { rounds: many, cursor: 0 }, cookie);
    expect([a.status, a.body.rounds.length, a.body.more]).toEqual([200, 3000, true]);
    const b = await call('POST', '/sync', { rounds: [round(1)], cursor: a.body.cursor }, cookie);
    expect([b.body.rounds.length, b.body.more]).toEqual([1, false]);
    expect((await call('POST', '/sync', { rounds: [...many, round(2)] }, cookie)).status).toBe(413);
  });
  test('leaves out rounds that cannot be true', async () => {
    const { cookie } = await signIn();
    const odd = [[at(1), '2026-11-01', -5, '', 0], [at(2), 'yesterday', 25, '', 0], [Date.now() + 9 * DAY, '2026-11-01', 25, '', 0], [at(3), '2026-11-01', 25, 'x'.repeat(40), 0], 'x', null, round(4)];
    expect((await call('POST', '/sync', { rounds: odd }, cookie)).body.rounds).toEqual([[at(4), 25, '', 0]]);
  });
  test('the island with more rounds stays, and is only sent when it is news', async () => {
    const { cookie } = await signIn(), isle = (rounds: number, seed: number) => ({ rounds, seed, items: [] });
    const a = (await call('POST', '/sync', { island: isle(5, 1), rev: 0 }, cookie)).body;
    expect(a).toMatchObject({ rev: 1, island: { rounds: 5, seed: 1 } });
    const less = (await call('POST', '/sync', { island: isle(3, 2), rev: 0 }, cookie)).body, tie = (await call('POST', '/sync', { island: isle(5, 3), rev: 0 }, cookie)).body;
    expect([less.island.seed, tie.island.seed]).toEqual([1, 1]);
    expect((await call('POST', '/sync', { rev: 1 }, cookie)).body.island).toBeUndefined();
    expect((await call('POST', '/sync', { island: isle(6, 4), rev: 1 }, cookie)).body).toMatchObject({ rev: 2, island: { seed: 4 } });
  });
  test('settings are taken only from someone who saw the last ones', async () => {
    const { cookie } = await signIn(), send = async (prefs: Body | undefined, saved: number) => (await call('POST', '/sync', { prefs, saved }, cookie)).body;
    expect(await send(undefined, -1)).toMatchObject({ saved: 0, prefs: {} });
    expect(await send({ focus: 30 }, 0)).toMatchObject({ saved: 1, prefs: { focus: 30 } });
    expect(await send({ focus: 99 }, 0)).toMatchObject({ saved: 1, prefs: { focus: 30 } });
    expect(await send({ focus: 40 }, 1)).toMatchObject({ saved: 2, prefs: { focus: 40 } });
    expect((await send(undefined, 2)).prefs).toBeUndefined();
  });
  test('people never see each other', async () => {
    const a = await signIn(), b = await signIn({ sub: '2002', given_name: 'ส้ม' });
    await call('POST', '/sync', { rounds: [round(1)], island: { rounds: 9 } }, a.cookie);
    expect((await call('POST', '/sync', {}, b.cookie)).body).toMatchObject({ rounds: [], rev: 0 });
  });
});

describe('the card', () => {
  const page = async (slug: string) => { const r = await fetch(new URL(`/c/${slug}`, base)); return { status: r.status, headers: r.headers, text: await r.text() }; };
  const shown = (text: string): Body | null => JSON.parse(/<script type="application\/json" id="shown">(.*?)<\/script>/s.exec(text)![1]!) as Body | null;

  test('is private until shared, and the old link stays dead', async () => {
    const { cookie } = await signIn();
    await call('POST', '/sync', { rounds: [round(1, 25, 'secret'), round(2, 50), round(3, 25, '', '2026-11-02')], prefs: { subjects: ['ชีวะ'] }, saved: 0 }, cookie);
    const first = (await call('POST', '/share', { on: true }, cookie)).body.user.slug as string;
    expect(first).toMatch(/^[A-Za-z0-9]{11}$/);
    expect((await call('POST', '/share', { on: true }, cookie)).body.user.slug).toBe(first);
    const p = await page(first), data = shown(p.text)!;
    expect(p.status).toBe(200);
    expect(data).toMatchObject({ name: 'มะลิ', rounds: 3, days: { '2026-11-01': [75, 2], '2026-11-02': [25, 1] } });
    expect(Object.keys(data).sort()).toEqual(['card', 'created', 'days', 'name', 'rounds']);
    expect(p.text).not.toMatch(/secret|ชีวะ|1001/);
    expect(p.headers.get('X-Robots-Tag')).toBe('noindex');
    await call('POST', '/share', { on: false }, cookie);
    expect((await page(first)).status).toBe(404);
    const second = (await call('POST', '/share', { on: true }, cookie)).body.user.slug as string;
    expect(second).not.toBe(first);
    expect([(await page(first)).status, (await page(second)).status, (await page('x')).status]).toEqual([404, 200, 404]);
  });
  test('a name can never become markup', async () => {
    const { cookie } = await signIn(), name = '</script><b>"&';
    const me = await call('PUT', '/me', { name, card: { species: 'fox', month: 4, color: 'mint', sign: '<img src=x>', extra: 1 } }, cookie);
    expect(me.body.user).toMatchObject({ name, card: { species: 'fox', month: 4, color: 'mint', sign: '<img src=x>' } });
    expect(me.body.user.card.extra).toBeUndefined();
    const p = await page((await call('POST', '/share', { on: true }, cookie)).body.user.slug as string);
    expect(shown(p.text)!.name).toBe(name);
    // Inside a quoted attribute only the quote itself could do harm.
    expect(p.text).toContain('content="บัตรชาวเกาะของ </script><b>&quot;&"');
    expect(p.text.replace(/content="[^"]*"/g, '')).not.toMatch(/<\/script><b>|<img/);
  });
  test('wrong choices fall back, and an empty name keeps the old one', async () => {
    const { cookie } = await signIn();
    expect((await call('PUT', '/me', { name: ' \u202e ', card: { species: 'constructor', month: 13, color: 'red', sign: 'ก'.repeat(50) } }, cookie)).body.user).toMatchObject({ name: 'มะลิ', card: { species: 'cat', month: 0, color: 'pink', sign: 'ก'.repeat(20) } });
  });
});

test('signing out closes this device only', async () => {
  const a = await signIn(), b = await signIn();
  expect((await call('POST', '/logout', {}, a.cookie)).cookie).toBe('__Host-session=');
  expect((await call('POST', '/sync', {}, a.cookie)).status).toBe(401);
  expect((await call('POST', '/sync', {}, b.cookie)).status).toBe(200);
});

test('deleting the account leaves nothing behind', async () => {
  const a = await signIn(), other = await signIn({ sub: '2002' });
  await call('POST', '/sync', { rounds: [round(1)], island: { rounds: 1 } }, a.cookie);
  expect((await call('DELETE', '/me', {}, a.cookie)).status).toBe(200);
  expect((await call('GET', '/me', undefined, a.cookie)).body.user).toBeNull();
  const { DB } = (await server.getWorker().getEnv()) as { DB: { prepare(q: string): { first<T>(): Promise<T> } } };
  for (const table of ['identities', 'sessions']) expect([table, (await DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{ n: number }>()).n]).toEqual([table, 1]);
  expect((await DB.prepare('SELECT COUNT(*) AS n FROM rounds').first<{ n: number }>()).n).toBe(0);
  expect((await call('GET', '/me', undefined, other.cookie)).body.user).not.toBeNull();
  expect((await signIn()).fresh).toBe(true);
});
