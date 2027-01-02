import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { bindings } from 'cf/config';
import { createTestServer } from '@cloudflare/test-server';
import { placed } from '../src/build';
import { guest } from '../src/guest';
import { plotsIn } from '../src/plots';
import economy from '../src/economy.json';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';

/* Runs the finished build (npm run build first) with its own empty database and a stand-in for Google's keys. */

const CLIENT = 'test-client.apps.googleusercontent.com', DAY = 86_400_000;
const rsa = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
let google: Server, knocks: Server, heard: { path: string; auth: string; ttl: string; length: number }[] = [], answer = 201, server: ReturnType<typeof createTestServer>, base: string, good: CryptoKeyPair, forged: CryptoKeyPair;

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
  knocks = createServer((req, res) => { let n = 0; req.on('data', (d: Buffer) => { n += d.length; }); req.on('end', () => { heard.push({ path: req.url!, auth: req.headers.authorization ?? '', ttl: String(req.headers.ttl), length: n }); res.statusCode = answer; res.end(); }); });
  await new Promise<void>((done) => { knocks.listen(0, '127.0.0.1', done); });
  server = createTestServer({ workers: [{ projectDir: './', envOverrides: { GOOGLE_CLIENT_ID: bindings.text(CLIENT), GOOGLE_KEYS: bindings.text(`http://127.0.0.1:${(google.address() as AddressInfo).port}/`), DOOR: bindings.rateLimit({ namespace: '1', simple: { limit: 60, period: 60 } }), CROWD: bindings.rateLimit({ namespace: '2', simple: { limit: 400, period: 60 } }), PUSH_TO: bindings.text(`http://127.0.0.1:${(knocks.address() as AddressInfo).port} https://web.push.apple.com *.notify.windows.com`) } }] });
  await server.listen();
}, 60_000);
beforeEach(async () => {
  await server.reset();
  base = String((await server.listen()).url);
  await server.getWorker().applyD1Migrations('DB');
}, 60_000);
afterAll(async () => { await server.close(); google.close(); knocks.close(); });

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

test('someone sees where they are signed in, and signs the others out', async () => {
  const phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.2 Mobile/15E148 Safari/604.1';
  const on = async (ua: string, sub = '1001') => (await call('POST', '/login', { credential: await token({ sub }) }, undefined, { 'User-Agent': ua })).cookie!;
  const a = await on('Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36'), b = await on(phone), c = await on(phone), z = await on(phone, '2002');
  const list = async (cookie: string) => (await call('GET', '/sessions', undefined, cookie)).body.sessions as Body[];
  const seen = await list(a);
  expect(seen.map((s) => [s.kind, !!s.here])).toEqual([['Windows · Chrome', true], ['iPhone · Safari', false], ['iPhone · Safari', false]]);
  expect(Object.keys(seen[1]!).sort()).toEqual(['id', 'kind', 'made', 'seen']); expect(Date.now() - (seen[1]!.seen as number)).toBeLessThan(60_000);
  // Someone else's session is not theirs to end, and neither is the one that asks.
  const other = (await list(z))[0]!.id as string;
  expect((await call('POST', '/sessions/end', { id: other }, a)).body).toEqual({ ended: 0 });
  expect((await call('POST', '/sessions/end', { id: seen[0]!.id }, a)).body).toEqual({ ended: 0 });
  for (const id of ['%', '', 5, 'g'.repeat(16)]) expect((await call('POST', '/sessions/end', { id }, a)).status).toBe(400);
  expect((await call('POST', '/sessions/end', {}, a, { Origin: 'https://evil.example' })).status).toBe(403);
  expect((await call('POST', '/sessions/end', { id: seen[1]!.id }, a)).body).toEqual({ ended: 1 });
  expect((await Promise.all([b, c].map((x) => call('POST', '/sync', {}, x)))).map((r) => r.status).sort()).toEqual([200, 401]);
  expect((await call('POST', '/sessions/end', {}, a)).body).toEqual({ ended: 1 });
  expect(await list(a)).toHaveLength(1); expect(await list(z)).toHaveLength(1);
  expect((await call('GET', '/sessions')).status).toBe(401);
});

test('a session from before devices were listed says so, and fills in when it is used', async () => {
  const { cookie } = await signIn(), db = ((await server.getWorker().getEnv()) as { DB: { prepare(q: string): { run(): Promise<unknown>; first<T>(): Promise<T | null> } } }).DB, hour = 3_600_000;
  await db.prepare("UPDATE sessions SET seen = 0, made = 0, kind = ''").run();
  await call('POST', '/sync', {}, cookie, { 'User-Agent': 'Mozilla/5.0 (Macintosh) Version/19.0 Safari/605' });
  const one = async () => (await db.prepare('SELECT seen, kind FROM sessions').first<{ seen: number; kind: string }>())!, first = await one();
  expect(first.kind).toBe('Mac · Safari'); expect(first.seen).toBeGreaterThan(Date.now() - hour);
  // Within the hour nothing is written.
  await call('POST', '/sync', {}, cookie, { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Firefox/140.0' });
  expect(await one()).toEqual(first);
});

test('pages say what they may load, and nobody may frame them', async () => {
  const get = async (path: string) => { const r = await fetch(new URL(path, base)); return { status: r.status, head: r.headers, text: await r.text() }; };
  for (const path of ['/', '/en', '/play', '/card', '/office', '/pomodoro', '/en/ambient-sounds', '/blog', '/privacy', '/en/privacy', '/terms', '/en/terms', '/rules', '/en/rules', '/status', '/c/nobody', '/nothing']) {
    const { status, head, text } = await get(path), policy = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(text)?.[1] ?? '';
    expect([path, status]).toEqual([path, path === '/c/nobody' || path === '/nothing' ? 404 : 200]);
    expect([path, head.get('Content-Security-Policy')]).toEqual([path, "frame-ancestors 'none'"]);
    expect([path, head.get('X-Content-Type-Options')]).toEqual([path, 'nosniff']);
    const scripts = /script-src ([^;]*)/.exec(policy)?.[1] ?? "'unsafe-inline'";
    expect([path, /unsafe-inline|unsafe-eval'|\*/.test(scripts.replace("'wasm-unsafe-eval'", ''))]).toEqual([path, false]);
    // Every script in the page is one the policy knows, and the policy comes before all of them.
    for (const [, code] of text.matchAll(/<script>([\s\S]*?)<\/script>/g)) expect(scripts).toContain(Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))).toString('base64'));
    expect(text.indexOf('http-equiv')).toBeLessThan(text.includes('<script') ? text.indexOf('<script') : Infinity);
    expect(text.indexOf('charset')).toBeLessThan(200);
    expect([path, scripts.includes('google')]).toEqual([path, path === '/play']);
    expect([path, /no-transform|no-store/.test(head.get('Cache-Control') ?? '')]).toEqual([path, true]);
  }
});

test('programs that collect for AI get no data, and everyone else still does', async () => {
  const as = async (agent: string, path: string): Promise<number> => { const r = await fetch(new URL(path, base), { headers: { 'User-Agent': agent } }); await r.text(); return r.status; };
  for (const agent of ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot', 'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)', 'meta-externalagent/1.1', 'Mozilla/5.0 (Linux; Android 5.0) (compatible; Bytespider)', 'CCBot/2.0'])
    expect([agent, await as(agent, '/api/ideas'), await as(agent, '/c/nobody')]).toEqual([agent, 403, 403]);
  for (const agent of ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (compatible; bingbot/2.0)', 'facebookexternalhit/1.1', 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_2 like Mac OS X) AppleWebKit/605.1.15 Safari Line/15.20.0', 'Mozilla/5.0 (Linux; Android 16) Chrome/143.0.0.0 Mobile Safari/537.36 musical_ly BytedanceWebview/d8a21c6', ''])
    expect([agent, await as(agent, '/api/ideas'), await as(agent, '/c/nobody')]).toEqual([agent, 200, 404]);
  const robots = await (await fetch(new URL('/robots.txt', base))).text();
  expect(robots).toMatch(/User-agent: GPTBot\n[\s\S]*User-agent: ClaudeBot\n[\s\S]*\nDisallow: \/\n\nUser-agent: \*\n[^\n]*ai-train=no\nAllow: \/\n$/);
});
test('other sites cannot show our files, except the picture for link previews', async () => {
  const get = async (path: string) => { const r = await fetch(new URL(path, base)); await r.arrayBuffer(); return [r.status, r.headers.get('Cross-Origin-Resource-Policy')]; };
  for (const path of ['/', '/icon-192.png', '/icon.svg', '/favicon.ico']) expect([path, ...await get(path)]).toEqual([path, 200, 'same-origin']);
  for (const path of ['/og.jpg', '/og/home-th.jpg']) expect([path, ...await get(path)]).toEqual([path, 200, null]);
});
test('too many calls from one place are stopped, and the page itself still opens', async () => {
  const all = await Promise.all(Array.from({ length: 450 }, () => call('GET', '/me')));
  expect(all.filter((r) => r.status === 200).length).toBeGreaterThanOrEqual(400); expect(all.find((r) => r.status !== 200)).toMatchObject({ status: 429, body: { error: 'slow down' } });
  for (const path of ['/', '/en', '/pomodoro', '/play']) expect([path, (await fetch(new URL(path, base))).status]).toEqual([path, 200]);
});

test('a missing file is never remembered as missing', async () => {
  const get = async (path: string) => { const r = await fetch(new URL(path, base)); await r.text(); return [r.status, r.headers.get('Cache-Control')]; };
  expect(await get('/assets/gone-abc123.js')).toEqual([404, 'no-store']);
  expect((await get('/'))[0]).toBe(200);
  expect((await get('/privacy'))[0]).toBe(200);
  expect((await get('/en/privacy'))[0]).toBe(200);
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
  test('does not apply a sync intended for a different account', async () => {
    const a = await signIn();
    expect((await call('POST', '/sync', { user: 'different', rounds: [round(1)] }, a.cookie)).status).toBe(409);
    expect((await call('POST', '/sync', {}, a.cookie)).body.rounds).toEqual([]);
  });
  test('keeps legacy daily totals in history and bounds individual focus rounds', async () => {
    const { cookie } = await signIn();
    const sent = [[at(1), '2026-11-01', 480, '', 1], round(2, 480)];
    const r = await call('POST', '/sync', { rounds: sent }, cookie);
    expect(r.body.rounds).toEqual([[at(1), 480, '', 1], [at(2), economy.rates.longest, '', 0]]);
  });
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
  test('a round keeps what it was spent on, and one from an older page has nothing', async () => {
    const { cookie } = await signIn(), sent = [[...round(1), 'job1'], round(2), [...round(3), 7], [...round(4), 'x'.repeat(40)]];
    const r = await call('POST', '/sync', { rounds: sent, cursor: 0 }, cookie);
    expect(r.body.rounds).toEqual([[at(1), 25, '', 0, 'job1'], [at(2), 25, '', 0], [at(3), 25, '', 0], [at(4), 25, '', 0, 'x'.repeat(12)]]);
    // Sending it again without the name does not take the name away.
    expect((await call('POST', '/sync', { rounds: [round(1)], cursor: 0 }, cookie)).body.rounds[0]).toEqual([at(1), 25, '', 0, 'job1']);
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
  test('the newest of each small thing stays, and is told once', async () => {
    const { cookie } = await signIn(), send = async (things: unknown, seen = 0) => (await call('POST', '/sync', { things, seen }, cookie)).body;
    const a = await send([['goal:day', 60, 1000], ['read:x', { a: 'ก"\'' }, 1000]]);
    expect(a.things).toEqual([['goal:day', 60, 1000], ['read:x', { a: 'ก"\'' }, 1000]]);
    expect((await send([['goal:day', 50, 999]], a.seen as number)).things).toEqual([]);
    const b = await send([['goal:day', 90, 2000]], a.seen as number);
    expect(b.things).toEqual([['goal:day', 90, 2000]]);
    expect((await send([['goal:day', null, 3000]], b.seen as number)).things).toEqual([['goal:day', null, 3000]]);
    // Someone else's are never told, and a page from before them hears nothing of them.
    const other = await signIn({ sub: '1002' });
    expect((await call('POST', '/sync', { seen: 0 }, other.cookie)).body.things).toEqual([]);
    expect((await call('POST', '/sync', {}, cookie)).body.things).toBeUndefined();
  });
  test('small things that cannot be right are left out, and a fast clock is held back', async () => {
    const { cookie } = await signIn(), odd = [['b b', 1, 5], ['a', 'x'.repeat(4001), 5], ['c', 1, 'x'], 7, ['d', 1, -5], ['ok', 1, 9e15]];
    const { things } = (await call('POST', '/sync', { things: odd, seen: 0 }, cookie)).body;
    expect(things.map((t: unknown[]) => t[0])).toEqual(['ok']); expect(things[0][2]).toBeLessThan(Date.now() + 400_000);
    expect((await call('POST', '/sync', { things: Array(401).fill(['a', 1, 1]) }, cookie)).status).toBe(413);
  });
  test('two devices writing at the same moment lose nothing', async () => {
    const { cookie } = await signIn();
    await Promise.all(Array.from({ length: 6 }, (_, d) => call('POST', '/sync', { things: Array.from({ length: 30 }, (_, i) => [`d${d}:${i}`, i, 1000 + i]), seen: 0 }, cookie)));
    const all = (await call('POST', '/sync', { seen: 0 }, cookie)).body;
    expect(all.things.length).toBe(180); expect(all.seen).toBeGreaterThanOrEqual(180);
  });
  test('people never see each other', async () => {
    const a = await signIn(), b = await signIn({ sub: '2002', given_name: 'ส้ม' });
    await call('POST', '/sync', { rounds: [round(1)], island: { rounds: 9 } }, a.cookie);
    expect((await call('POST', '/sync', {}, b.cookie)).body).toMatchObject({ rounds: [], rev: 0 });
  });
});

describe('buying things', () => {
  /** Four rounds and the first milestone are worth 140 shells; a tub costs 60. */
  const four = [round(1), round(2), round(3), round(4)], tub = { g: 'tub', p: 60 };
  const things = async (cookie: string): Promise<string[]> => (await call('POST', '/sync', { seen: 0 }, cookie)).body.things.map((n: [string]) => n[0]).filter((n: string) => n.startsWith('buy:')).sort();
  test('is paid with the rounds that come along, and only as far as they go', async () => {
    const { cookie } = await signIn();
    const r = await call('POST', '/sync', { seen: 0, rounds: four, things: [['buy:a', tub, 5], ['buy:b', tub, 6], ['buy:c', tub, 7]] }, cookie);
    expect(r.body.refused).toEqual(['buy:c']);
    expect(await things(cookie)).toEqual(['buy:a', 'buy:b']);
    // Sending it again neither pays twice nor fails.
    expect((await call('POST', '/sync', { seen: 0, things: [['buy:a', tub, 5]] }, cookie)).body.refused).toBeUndefined();
    expect((await call('POST', '/sync', { seen: 0, things: [['buy:d', { g: 'tub', p: 60 }, 8]] }, cookie)).body.refused).toEqual(['buy:d']);
  });
  test('can be paid with the welcome present, which is there once for every account', async () => {
    const { cookie } = await signIn(), hello = (t: number, v: unknown = 1) => ['hello:shells', v, t];
    expect((await call('POST', '/sync', { seen: 0, things: [['buy:a', tub, 5]] }, cookie)).body.refused).toEqual(['buy:a']);
    expect((await call('POST', '/sync', { seen: 0, things: [hello(6), ['buy:a', tub, 7]] }, cookie)).body.refused).toBeUndefined();
    // 40 are left. Taking it again, giving it back or writing something large there changes nothing.
    for (const v of [1, null, 1e9, { shells: 9999 }]) expect((await call('POST', '/sync', { seen: 0, things: [hello(9e12, v), ['hello:shells2', 1, 8], ['buy:b', tub, 9]] }, cookie)).body.refused).toEqual(['buy:b']);
    expect(await things(cookie)).toEqual(['buy:a']);
  });
  test('needs the price of today for something that is sold', async () => {
    const { cookie } = await signIn();
    const bad = [{ g: 'tub', p: 1 }, { g: 'tub', p: -500 }, { g: 'gold', p: 1 }, { g: 'tub', p: 60, n: 50 }, null, 7].map((v, i) => [`buy:${i}`, v, 5]);
    const r = await call('POST', '/sync', { seen: 0, rounds: four, things: bad }, cookie);
    expect(r.body.refused.length).toBe(bad.length);
    expect(await things(cookie)).toEqual([]);
  });
  test('a receipt can never be changed or taken back', async () => {
    const { cookie } = await signIn();
    await call('POST', '/sync', { seen: 0, rounds: four, things: [['buy:a', tub, 5]] }, cookie);
    await call('POST', '/sync', { seen: 0, things: [['buy:a', null, 9e12]] }, cookie);
    await call('POST', '/sync', { seen: 0, things: [['buy:a', { g: 'tilestone', p: 40 }, 9e12]] }, cookie);
    const { body } = await call('POST', '/sync', { seen: 0 }, cookie);
    expect(body.things.find((n: [string]) => n[0] === 'buy:a')[1]).toEqual(tub);
  });
  test('rounds that overlap or lie ahead pay for nothing', async () => {
    const { cookie } = await signIn(), t = at(1), many = Array.from({ length: 50 }, (_, i) => [t + i, '2026-11-01', 25, '', 0]), soon = [Date.now() + 3_600_000 * 5, '2027-01-01', 120, '', 0];
    const r = await call('POST', '/sync', { seen: 0, rounds: [...many, soon], things: [['buy:a', tub, 5], ['buy:b', tub, 6]] }, cookie);
    expect(r.body.refused).toEqual(['buy:b']);
  });
  test('ten devices that spend the same shells at once get what there is, and no more', async () => {
    const { cookie } = await signIn();
    await call('POST', '/sync', { seen: 0, rounds: four }, cookie);
    const all = await Promise.all(Array.from({ length: 10 }, (_, i) => call('POST', '/sync', { seen: 0, things: [[`buy:${i}`, tub, 5]] }, cookie)));
    expect(all.every((r) => r.status === 200)).toBe(true);
    expect(all.filter((r) => !r.body.refused).length).toBe(2);
    expect((await things(cookie)).length).toBe(2);
  });
  test('buy-once items are settled once across two device receipts', async () => {
    const { cookie } = await signIn();
    await call('POST', '/sync', { seen: 0, rounds: four, things: [['hello:shells', 1, 1]] }, cookie);
    const item = { g: 'wear_ribbon', p: 90 };
    const results = await Promise.all(['a', 'b'].map((id) => call('POST', '/sync', { seen: 0, things: [[`buy:${id}`, item, 6]] }, cookie)));
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(results.filter((r) => !r.body.refused)).toHaveLength(1);
    expect(await things(cookie)).toHaveLength(1);
  });
  test('coming by pays once a day, whatever a device says', async () => {
    const { cookie } = await signIn(), day = (n: number): string => `came:${new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)}`;
    // Ten minutes and the first round make 50. The tub costs 60.
    const sync = (...more: unknown[][]) => call('POST', '/sync', { seen: 0, rounds: [round(1, 10)], things: [...more, ['buy:a', tub, 5]] }, cookie);
    expect((await sync([day(3), 1, 1], ['came:2026-12-01', 1, 1], ['came:x', 1, 1], [day(0), null, 1])).body.refused).toEqual(['buy:a']);
    expect((await sync([day(0), 1, 2])).body.refused).toBeUndefined();
    const again = await call('POST', '/sync', { seen: 0, things: [[day(0), 1, 9], [day(0), 1, 10], ['buy:b', tub, 6]] }, cookie);
    expect(again.body.refused).toEqual(['buy:b']);
  });
  test('a goal pays once its minutes are there', async () => {
    const { cookie } = await signIn(), week = [['won:day:2026-11-01', 60, 1], ['won:week:2026-10-26', 100, 1], ['won:day:2026-11-02', 60, 1]];
    // 140 and 20 for the day and 80 for the week make 240, which is four tubs.
    const r = await call('POST', '/sync', { seen: 0, rounds: four, things: [...week, ...['a', 'b', 'c', 'd', 'e'].map((k, i) => [`buy:${k}`, tub, 5 + i])] }, cookie);
    expect(r.body.refused).toEqual(['buy:e']);
  });
});

describe('the card', () => {
  const page = async (slug: string) => { const r = await fetch(new URL(`/c/${slug}`, base)); return { status: r.status, headers: r.headers, text: await r.text() }; };
  const shown = (text: string): Body | null => JSON.parse(/<script type="application\/json" id="shown">(.*?)<\/script>/s.exec(text)![1]!) as Body | null;

  test('is private until shared, and the old link stays dead', async () => {
    const { cookie } = await signIn();
    await call('POST', '/sync', { rounds: [round(1, 25, 'secret'), round(2, 50), round(51, 25, '', '2026-11-02')], prefs: { subjects: ['ชีวะ'] }, saved: 0 }, cookie);
    const first = (await call('POST', '/share', { on: true }, cookie)).body.user.slug as string;
    expect(first).toMatch(/^[A-Za-z0-9]{11}$/);
    expect((await call('POST', '/share', { on: true }, cookie)).body.user.slug).toBe(first);
    const p = await page(first), data = shown(p.text)!;
    expect(p.status).toBe(200);
    expect(data).toMatchObject({ name: 'มะลิ', rounds: 3, days: { '2026-11-01': [75, 2], '2026-11-02': [25, 1] } });
    expect(Object.keys(data).sort()).toEqual(['card', 'created', 'days', 'level', 'name', 'pal', 'rounds', 'stamps', 'town']);
    expect(p.text).not.toMatch(/secret|ชีวะ|1001/);
    expect(p.headers.get('X-Robots-Tag')).toBe('noindex, noai, noimageai');
    await call('POST', '/share', { on: false }, cookie);
    expect((await page(first)).status).toBe(404);
    const second = (await call('POST', '/share', { on: true }, cookie)).body.user.slug as string;
    expect(second).not.toBe(first);
    expect([(await page(first)).status, (await page(second)).status, (await page('x')).status]).toEqual([404, 200, 404]);
  });
  test('shows the island as it is called now, and nothing that is hidden', async () => {
    const { cookie } = await signIn(), t = Date.now();
    await call('POST', '/sync', { rounds: [round(1), round(2)], prefs: { pals: { log: [], names: { fox: 'ส้ม' } } }, saved: 0, things: [['town:name', 'Peachy Island', t], ['stamp:first', 1, t]], seen: 0 }, cookie);
    await call('PUT', '/me', { name: 'มะลิ', card: { species: 'fox', look: 'passport', pose: 'read', hide: [] } }, cookie);
    const slug = (await call('POST', '/share', { on: true }, cookie)).body.user.slug as string, all = shown((await page(slug)).text)!;
    expect(all).toMatchObject({ town: 'Peachy Island', rounds: 2, card: { look: 'passport', pose: 'read', hide: [] } }); expect(all.created).toBeGreaterThan(0);
    await call('POST', '/sync', { things: [['town:name', 'Mochi Town', t + 5]], seen: 0 }, cookie);
    await call('PUT', '/me', { name: 'มะลิ', card: { species: 'fox', look: 'passport', hide: ['time', 'stamps', 'joined', 'code'] } }, cookie);
    const p = await page(slug), less = shown(p.text)!;
    expect(less.town).toBe('Mochi Town'); expect(p.text).not.toContain('Peachy');
    for (const k of ['rounds', 'days', 'stamps', 'code']) expect(less).not.toHaveProperty(k);
    expect(less.created).toBe(0);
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

describe('reading together', () => {
  const today = new Date().toISOString().slice(0, 10), who = (name: string, species = 'cat') => ({ name, species });
  const start = (name = 'มิน', more: Body = {}, cookie?: string) => call('POST', '/groups/new', { who: who(name), name: 'เตรียมสอบ', goal: 120, day: today, days: [[today, 25]], ...more }, cookie);
  const enter = (code: string, name: string, more: Body = {}, cookie?: string) => call('POST', '/groups/join', { who: who(name, 'dog'), code, day: today, ...more }, cookie);
  const now = (cookie: string, more: Body = {}) => call('POST', '/groups/now', { day: today, ...more }, cookie);

  test('shares focus time between two signed-in members and reserves changes for the leader', async () => {
    const owner = await signIn({ sub: '7001' }), guest = await signIn({ sub: '7002' });
    const made = await start('มิน', {}, owner.cookie);
    const { id, code } = made.body.room.circles[0];
    await enter(code, 'ฟ้า', {}, guest.cookie);
    expect((await call('GET', '/groups/live', undefined, guest.cookie)).status).toBe(403);
    expect((await call('POST', '/groups/ready', { id, ready: true })).status).toBe(404);
    const ready = (value: unknown) => call('POST', '/groups/ready', { id, ready: value, mate: made.body.room.me }, guest.cookie);
    expect((await ready('true')).status).toBe(400);
    expect((await ready(true)).status).toBe(200);
    expect((await now(owner.cookie)).body.room.circles[0].mates).toMatchObject([{ ready: false }, { ready: true }]);
    const focus = (minutes: number, cookie?: string) => call('POST', '/groups/focus', { id, minutes }, cookie);
    expect((await focus(25)).status).toBe(404);
    expect((await focus(25, guest.cookie)).status).toBe(403);
    expect((await focus(17, owner.cookie)).status).toBe(400);
    const started = await focus(25, owner.cookie);
    expect(started.status).toBe(200);
    expect(started.body.room.circles[0].mates[1].ready).toBe(false);
    expect((await ready(true)).status).toBe(409);
    const end = started.body.room.circles[0].focusUntil;
    expect(end - started.body.room.now).toBe(25 * 60_000);
    expect((await now(guest.cookie)).body.room.circles[0].focusUntil).toBe(end);
    expect((await focus(15, owner.cookie)).status).toBe(409);
    expect((await focus(0, owner.cookie)).status).toBe(200);
    expect((await now(guest.cookie)).body.room.circles[0]).not.toHaveProperty('history');
    expect((await now(guest.cookie,{history:'other-room'})).body.room.circles[0]).not.toHaveProperty('history');
    const circle = (await now(guest.cookie,{history:id})).body.room.circles[0];
    expect(circle).not.toHaveProperty('focusUntil');
    expect(circle.history).toEqual([expect.objectContaining({ends:end, stopped:expect.any(Number)})]);
    const react = (kind: string, cookie?: string) => call('POST','/groups/react',{id,kind},cookie);
    expect((await react('heart')).status).toBe(404);
    expect((await react('invalid',guest.cookie)).status).toBe(400);
    expect((await react('heart',guest.cookie)).status).toBe(200);
    expect((await react('clap',guest.cookie)).status).toBe(429);
    expect((await now(owner.cookie)).body.room.circles[0].reactions).toEqual([{kind:'heart',count:1}]);
  });

  test('a guest starts a group, a friend finds it by its code and both see each other', async () => {
    const a = await start(), one = a.body.room.circles[0];
    expect(a.status).toBe(200);
    expect(a.cookie).toMatch(/^__Host-pass=[0-9a-f]{64}$/);
    expect(one).toMatchObject({ name: 'เตรียมสอบ', goal: 120, note: '', mates: [{ name: 'มิน', species: 'cat', doing: 'off', days: { [today]: 25 } }] });
    expect(one.code).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    expect((await call('POST', '/groups/look', { code: one.code.toLowerCase() })).body).toEqual({ name: 'เตรียมสอบ', count: 1, goal: 120 });
    const until = Date.now() + 600_000, since = until - 1_500_000, b = await enter(one.code, 'ปอ', { doing: 'focus', since, until });
    expect(b.body.room.circles[0].mates.map((m: Body) => m.name)).toEqual(['มิน', 'ปอ']);
    expect((await now(a.cookie!)).body.room.circles[0].mates[1]).toMatchObject({ species: 'dog', doing: 'focus', since, until });
    // Coming in twice changes nothing.
    expect((await enter(one.code, 'ปอ', {}, b.cookie)).body.room.circles[0].mates).toHaveLength(2);
  });
  test('nothing is made for a visitor who only looks', async () => {
    const r = await call('POST', '/groups/now', { day: today, days: [[today, 25]], who: who('ใครก็ได้') });
    expect(r).toMatchObject({ status: 200, cookie: undefined, body: { room: { me: '', circles: [], sent: [] } } });
    expect((await call('POST', '/groups/look', { code: 'AAAAAAAA' })).status).toBe(404);
  });
  test('days only grow, and dates that cannot be are left out', async () => {
    const a = await start(), send = async (days: unknown) => (await now(a.cookie!, { days })).body.room.circles[0].mates[0].days;
    expect(await send([[today, 50], ['2020-01-01', 90], ['x', 5], [today]])).toEqual({ [today]: 50 });
    expect(await send([[today, 30]])).toEqual({ [today]: 50 });
    expect(await send([[today, 99999]])).toEqual({ [today]: 50 });
  });
  test('a stretch that cannot be is not believed', async () => {
    const a = await start(), t = Date.now(), doing = async (more: Body) => (await now(a.cookie!, more)).body.room.circles[0].mates[0].doing;
    expect(await doing({ doing: 'focus', since: t, until: t + 7 * 3_600_000 })).toBe('off');
    expect(await doing({ doing: 'focus', since: t, until: t - 1 })).toBe('off');
    expect(await doing({ doing: 'dancing', since: t, until: t + 1000 })).toBe('off');
    expect(await doing({ doing: 'rest', since: t, until: t + 300_000 })).toBe('rest');
    expect(await doing({ doing: 'off' })).toBe('off');
  });
  test('only the one who looks after it can change it, and whoever is put out cannot come back with the old code', async () => {
    const a = await start(), { id, code } = a.body.room.circles[0], b = await enter(code, 'ปอ'), out = b.body.room.me;
    expect((await call('PUT', '/groups/edit', { id, name: 'ยึดแล้ว' }, b.cookie)).status).toBe(403);
    expect((await call('POST', '/groups/kick', { id, mate: a.body.room.me }, b.cookie)).status).toBe(403);
    expect((await call('PUT', '/groups/edit', { id, name: 'ห้องเงียบ', note: 'สอบวันศุกร์\n<b>', goal: 240 }, a.cookie)).body.room.circles[0]).toMatchObject({ name: 'ห้องเงียบ', note: 'สอบวันศุกร์ <b>', goal: 240, code });
    const c = (await call('POST', '/groups/kick', { id, mate: out }, a.cookie)).body.room.circles[0];
    expect(c.mates).toHaveLength(1); expect(c.code).not.toBe(code);
    expect((await enter(code, 'ปอ')).status).toBe(404);
    expect((await now(b.cookie!)).body.room.circles).toEqual([]);
    expect((await call('POST', '/groups/leave', { id }, (await start('อื่น')).cookie)).status).toBe(404);
  });
  test('leaving hands the group on, and the last one closes it', async () => {
    const a = await start(), { id, code } = a.body.room.circles[0], b = await enter(code, 'ปอ');
    const gone = await call('POST', '/groups/leave', { id }, a.cookie);
    expect(gone.body.room.circles).toEqual([]); expect(gone.cookie).toBe('__Host-pass=');
    expect((await call('PUT', '/groups/edit', { id, name: 'ของปอ', goal: 60 }, b.cookie)).body.room.circles[0].name).toBe('ของปอ');
    await call('POST', '/groups/leave', { id }, b.cookie);
    expect((await call('POST', '/groups/look', { code })).status).toBe(404);
  });
  test('a cheer arrives once, only within a group, once a day', async () => {
    const a = await start(), b = await enter(a.body.room.circles[0].code, 'ปอ'), z = await start('คนนอก'), me = a.body.room.me;
    expect((await call('POST', '/groups/cheer', { mate: me, day: today }, b.cookie)).body.room.sent).toEqual([me]);
    await call('POST', '/groups/cheer', { mate: me, day: today }, b.cookie);
    expect((await call('POST', '/groups/cheer', { mate: me, day: today }, z.cookie)).body.room.sent).toEqual([]);
    expect((await now(a.cookie!)).body.cheers).toEqual([{ name: 'ปอ', species: 'dog' }]);
    expect((await now(a.cookie!)).body.cheers).toEqual([]);
  });
  test('the groups of a guest follow them into their account, and joining two keeps both', async () => {
    const a = await start('มิน', { days: [[today, 40]] }), me = await signIn(), both = `${a.cookie}; ${me.cookie}`;
    const first = await now(both);
    expect(first.body.room.circles[0].mates[0]).toMatchObject({ name: 'มิน', days: { [today]: 40 } });
    expect(first.cookie).toBe('__Host-pass=');
    expect((await now(a.cookie!)).body.room.circles).toEqual([]);
    // Another browser, a guest again, then the same account.
    const g = await start('มินอีกเครื่อง', { name: 'กลุ่มที่สอง', days: [[today, 90]] }), all = (await now(`${g.cookie}; ${me.cookie}`)).body.room;
    expect(all.circles.map((c: Body) => c.name).sort()).toEqual(['กลุ่มที่สอง', 'เตรียมสอบ']);
    expect(all.circles[0].mates).toMatchObject([{ id: all.me, days: { [today]: 90 } }]);
    // Deleting the account takes them out of every group.
    const b = await enter(a.body.room.circles[0].code, 'ปอ');
    await call('DELETE', '/me', {}, me.cookie);
    expect((await now(b.cookie!)).body.room.circles[0].mates.map((m: Body) => m.name)).toEqual(['ปอ']);
  });
  test('a group has 30 seats, and other sites cannot act for anyone', async () => {
    const a = await start(), { code } = a.body.room.circles[0];
    const all = await Promise.all(Array.from({ length: 32 }, (_, i) => enter(code, `คนที่ ${i}`)));
    expect(all.filter((r) => r.status === 200)).toHaveLength(29);
    expect(all.filter((r) => r.status === 409).every((r) => r.body.error === 'full')).toBe(true);
    expect((await call('POST', '/groups/now', {}, a.cookie, { Origin: 'https://evil.example' })).status).toBe(403);
    // Trying codes one after another is stopped.
    const tries = await Promise.all(Array.from({ length: 70 }, () => call('POST', '/groups/look', { code: 'AAAAAAAA' })));
    expect(tries.some((r) => r.status === 429)).toBe(true);
  }, 30_000); // This case sends more than 100 requests to the local Worker.
});

const run = async (sql: string): Promise<unknown> => ((await server.getWorker().getEnv()) as { DB: { exec(q: string): Promise<unknown> } }).DB.exec(sql);

describe('the office', () => {
  /** Someone who may work there. The first owner is always made by hand in the database. */
  async function staff(sub: string, role: string): Promise<{ cookie: string; user: Body }> {
    const a = await signIn({ sub, given_name: `คน${sub}` });
    await run(`UPDATE users SET role = '${role}' WHERE id = '${a.user.id}'`);
    return a;
  }
  const notice = { id: 'aaaa', from: '2026-12-01', to: '2027-12-01', title: 'สวัสดี', body: 'จากศาลากลาง' };
  const file = economy.prices.tub;

  test('is closed to everybody else, whatever they ask', async () => {
    const guest = await signIn();
    for (const [method, path] of [['GET', '/office'], ['GET', '/office/people'], ['PUT', '/office/site'], ['GET', '/office/pages?kind=help'], ['PUT', '/office/page'], ['POST', '/office/person'], ['POST', '/office/fixed']] as const) {
      expect([path, (await call(method, path)).status]).toEqual([path, 401]);
      expect([path, (await call(method, path, { rev: 0, site: {}, id: guest.user.id, do: 'role', role: 'owner' }, guest.cookie)).status]).toEqual([path, 403]);
    }
    expect((await call('GET', '/me', undefined, guest.cookie)).body.user.role).toBeUndefined();
  });
  test('an editor changes the site but not people', async () => {
    const ed = await staff('7', 'editor');
    expect((await call('GET', '/office', undefined, ed.cookie)).body).toMatchObject({ me: { role: 'editor' }, rev: 0, numbers: { people: { every: 1, fresh: 1 } }, faults: [], book: [] });
    expect((await call('PUT', '/office/site', { rev: 0, site: { notices: [notice] } }, ed.cookie)).body).toMatchObject({ rev: 1, site: { notices: [notice] } });
    expect((await call('GET', '/site')).body).toMatchObject({ notices: [notice], off: [] });
    expect((await call('GET', '/office/people', undefined, ed.cookie)).status).toBe(403);
    expect((await call('POST', '/office/person', { id: ed.user.id, do: 'role', role: 'owner' }, ed.cookie)).status).toBe(403);
  });
  test('nobody saves over what they have not seen, and the book has only what was saved', async () => {
    const a = await staff('7', 'owner'), put = (rev: number, title: string) => call('PUT', '/office/site', { rev, site: { notices: [{ ...notice, title }] } }, a.cookie);
    const both = await Promise.all([put(0, 'หนึ่ง'), put(0, 'สอง')]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await put(0, 'สาม')).status).toBe(409); expect((await put(1, 'สี่')).status).toBe(200);
    const again = await call('GET', '/office', undefined, a.cookie);
    expect(again.body.rev).toBe(2); expect(again.body.book.map((b: Body) => [b.what, b.name, b.detail[0][1]])).toEqual([['site', 'คน7', 'สี่'], ['site', 'คน7', both[0]!.status === 200 ? 'หนึ่ง' : 'สอง']]);
    // The same again is no change, and nothing to write down.
    expect((await put(2, 'สี่')).body.rev).toBe(2); expect((await call('GET', '/office', undefined, a.cookie)).body.book).toHaveLength(2);
  });
  test('a price holds in the shop, and the one before it for a while', async () => {
    const a = await staff('7', 'owner'), buy = (id: string, p: number) => [`buy:${id}`, { g: 'tub', p }, Date.now()];
    await call('PUT', '/office/site', { rev: 0, site: { prices: { tub: file + 40 } } }, a.cookie);
    const r = await call('POST', '/sync', { rounds: Array.from({ length: 40 }, (_, i) => round(i * 2, 25)), things: [buy('one', file + 40), buy('two', file), buy('three', 1)], cursor: 0, seen: 0 }, a.cookie);
    expect(r.body.refused).toEqual(['buy:three']);
  });
  test('an owner looks after people, and never locks themself out', async () => {
    const a = await staff('7', 'owner'), b = await signIn({ sub: '8', given_name: 'ปลา%' });
    await call('POST', '/sync', { rounds: [round(0), round(2, 50)], cursor: 0 }, b.cookie); await call('POST', '/share', { on: true }, b.cookie);
    const find = async (q: string): Promise<Body[]> => (await call('GET', `/office/people?q=${encodeURIComponent(q)}`, undefined, a.cookie)).body.people;
    expect(await find('ปลา')).toMatchObject([{ id: b.user.id, name: 'ปลา%', rounds: 2, min: 75, shared: 1, open: 1, role: '' }]);
    expect(await find('%')).toHaveLength(1); expect(await find('')).toHaveLength(2);
    const act = (id: string, what: Record<string, unknown>) => call('POST', '/office/person', { id, ...what }, a.cookie);
    expect((await act(b.user.id, { do: 'unshare' })).status).toBe(200); expect(await find('ปลา')).toMatchObject([{ shared: 0 }]);
    expect((await act(b.user.id, { do: 'role', role: 'editor' })).status).toBe(200); expect((await call('GET', '/me', undefined, b.cookie)).body.user.role).toBe('editor');
    expect((await act(b.user.id, { do: 'signout' })).status).toBe(200); expect((await call('GET', '/me', undefined, b.cookie)).body.user).toBeNull();
    expect((await act(a.user.id, { do: 'role', role: '' })).status).toBe(409); expect((await act('nobody', { do: 'signout' })).status).toBe(404); expect((await act(b.user.id, { do: 'role', role: 'king' })).status).toBe(400);
    expect((await call('GET', '/office', undefined, a.cookie)).body.book.map((x: Body) => x.what)).toEqual(['signout', 'role', 'unshare']);
  });
  test('a part can be closed, and opened again', async () => {
    const a = await staff('7', 'owner'), off = (rev: number, list: string[]) => call('PUT', '/office/site', { rev, site: { off: list } }, a.cookie);
    const { slug } = (await call('POST', '/share', { on: true }, a.cookie)).body.user as Body, card = async () => { const r = await fetch(new URL(`/c/${slug}`, base)); return [r.status, (await r.text()).includes('>"shut"<')]; };
    expect(await card()).toEqual([200, false]);
    await off(0, ['login', 'groups', 'cards']);
    expect((await call('POST', '/login', { credential: await token({ sub: '9' }) })).status).toBe(503); expect((await call('GET', '/me')).body.google).toBe('');
    // Whoever is in stays in, so the office can open it again.
    expect((await call('GET', '/me', undefined, a.cookie)).body.google).toBe(CLIENT);
    expect((await call('POST', '/groups/now', {})).body).toEqual({ error: 'closed' }); expect(await card()).toEqual([503, true]);
    await off(1, []); expect((await call('POST', '/login', { credential: await token({ sub: '9' }) })).status).toBe(200); expect(await card()).toEqual([200, false]);
  });
});

describe('friends', () => {
  interface One { cookie: string; id: string; code: string; go: (what: string, body?: Record<string, unknown>) => Promise<Told> }
  const today = new Date().toISOString().slice(0, 10), uid = (n: number): string => `card${String(n).padStart(14, '0')}`;
  async function someone(sub: string, name: string, privacy: Record<string, unknown> = { island: 1, stats: true, status: true }): Promise<One> {
    const a = await signIn({ sub, given_name: name }), go: One['go'] = (what, body = {}) => call('POST', `/friends/${what}`, { day: today, ...body }, a.cookie);
    const r = await go('start', privacy);
    return { cookie: a.cookie, id: a.user.id, code: r.body.social.code, go };
  }
  async function pair(p?: Record<string, unknown>): Promise<[One, One]> { const a = await someone('1', 'ฟ้า', p), b = await someone('2', 'ปอ'); await b.go('add', { code: a.code }); await a.go('yes', { id: b.id }); return [a, b]; }
  const names = (list: Body[]): string[] => list.map((p) => p.name);
  const things = async (who: One): Promise<Record<string, unknown>> => Object.fromEntries((await call('POST', '/sync', { cursor: 0, seen: 0 }, who.cookie)).body.things.map((t: unknown[]) => [t[0], t[1]]));
  const rich = (who: One, more: unknown[] = []): Promise<Told> => call('POST', '/sync', { cursor: 0, seen: 0, rounds: Array.from({ length: 10 }, (_, i) => round(i * 2, 25)), things: more }, who.cookie);

  test('someone can be found by a handle or an island only after they allow it', async () => {
    const a = await someone('1', 'ฟ้า', { island: 0 }), b = await someone('2', 'ปอ'), find = async (q: string): Promise<Body[]> => (await b.go('find', { q })).body.found, t = Date.now();
    await call('POST', '/sync', { cursor: 0, seen: 0, things: [['town:name', 'Peachy "50%" Island', t]] }, a.cookie);
    for (const bad of ['ab', 'a'.repeat(17), '12345', 'ฟ้าใส', 'admin', 'support2', 'a b']) expect((await a.go('handle', { handle: bad })).body).toEqual({ error: 'handle' });
    expect((await a.go('handle', { handle: '@Peachy_Fa' })).body.social).toMatchObject({ handle: 'peachy_fa', find: false, requests: true });
    expect((await b.go('handle', { handle: 'peachy_fa' })).body).toEqual({ error: 'taken' });
    expect(await find('peachy_fa')).toEqual([]); expect(await find('Peachy')).toEqual([]); expect((await b.go('look', { code: '@peachy_fa' })).status).toBe(404); expect((await b.go('add', { id: a.id })).status).toBe(404);
    await a.go('privacy', { island: 0, find: true });
    expect(await find('@PEACHY_fa')).toEqual([{ id: a.id, name: 'ฟ้า', species: 'cat', town: 'Peachy "50%" Island', handle: 'peachy_fa', is: '' }]);
    expect(names(await find('peachy "50%'))).toEqual(['ฟ้า']); expect(await find('%')).toEqual([]); expect(await find('%%')).toEqual([]); expect(await find('__')).toEqual([]);
    // Nobody without an account can search, and blocked people do not find each other.
    expect((await call('POST', '/friends/find', { q: 'peachy' })).status).toBe(401);
    expect((await b.go('add', { id: a.id })).body.social.sent[0]).toMatchObject({ name: 'ฟ้า', handle: 'peachy_fa' });
    expect((await a.go('now')).body.social.asks[0]).toMatchObject({ name: 'ปอ', town: '' });
    await a.go('block', { id: b.id }); expect(await find('peachy')).toEqual([]); expect((await b.go('look', { code: '@peachy_fa' })).status).toBe(404);
    // An older page sends three choices, and the others stay.
    expect((await a.go('privacy', { island: 1, stats: false, status: false })).body.social).toMatchObject({ island: 1, find: true, requests: true });
  });
  test('whoever takes no requests gets none, by code or by search, but may still ask', async () => {
    const a = await someone('1', 'ฟ้า', { island: 1, find: true, requests: false }), b = await someone('2', 'ปอ');
    expect((await b.go('look', { code: a.code })).body).toMatchObject({ is: '', shut: true });
    expect((await b.go('add', { code: a.code })).body).toEqual({ error: 'closed to requests' }); expect((await b.go('add', { id: a.id })).status).toBe(403);
    expect((await a.go('now')).body.social.asks).toEqual([]);
    await a.go('add', { code: b.code }); expect(names((await b.go('add', { code: a.code })).body.social.friends)).toEqual(['ฟ้า']);
  });
  test('a friend sees my card, and only what I show', async () => {
    const [a, b] = await pair({ island: 0, stats: false, status: false }), z = await someone('3', 'คนนอก'), t = Date.now(), see = async (): Promise<Body> => (await b.go('person', { id: a.id })).body.shown;
    await rich(a, [['town:name', 'Peachy Island', t], ['stamp:first', 1, t]]);
    expect(await see()).toMatchObject({ name: 'ฟ้า', town: '', stamps: 1 }); for (const k of ['rounds', 'minutes', 'days', 'code']) expect(await see()).not.toHaveProperty(k);
    await a.go('privacy', { island: 1, stats: true }); expect(await see()).toMatchObject({ town: 'Peachy Island', rounds: 10, minutes: 250 }); expect(await see()).not.toHaveProperty('days');
    await call('PUT', '/me', { name: 'ฟ้า', card: { hide: ['time', 'stamps', 'code'] } }, a.cookie); for (const k of ['rounds', 'minutes', 'stamps', 'code']) expect(await see()).not.toHaveProperty(k);
    expect((await z.go('person', { id: a.id })).status).toBe(404); expect((await call('POST', '/friends/person', { id: a.id })).status).toBe(401);
  });
  test('nobody is part of it before they open it, and then nothing shows until they say so', async () => {
    const a = await signIn();
    expect((await call('POST', '/friends/now', { day: today }, a.cookie)).body.social).toMatchObject({ code: '', friends: [], island: 0, stats: false, status: false });
    expect((await call('POST', '/friends/add', { code: 'AAAAAAAA' }, a.cookie)).body.error).toBe('start');
    expect((await call('POST', '/friends/start', {}, a.cookie)).body.social).toMatchObject({ island: 0, stats: false, status: false, code: expect.stringMatching(/^[A-Z2-9]{8}$/) });
    for (const what of ['now', 'start', 'add', 'mail', 'send', 'book', 'like', 'report']) expect([what, (await call('POST', `/friends/${what}`)).status]).toEqual([what, 401]);
    expect((await call('POST', '/friends/now', {}, a.cookie, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await call('GET', '/friends/now', undefined, a.cookie)).status).toBe(404);
  });
  test('a code asks, and the other one decides', async () => {
    const a = await someone('1', 'ฟ้า'), b = await someone('2', 'ปอ');
    expect((await b.go('look', { code: a.code.toLowerCase() })).body).toEqual({ name: 'ฟ้า', species: 'cat', is: '', isle: false });
    expect(names((await b.go('add', { code: a.code })).body.social.sent)).toEqual(['ฟ้า']);
    // Asked but not answered: nothing opens yet.
    expect((await b.go('visit', { id: a.id })).status).toBe(403); expect((await b.go('send', { card: uid(1), id: a.id, art: 'morning', text: 'หวัดดี' })).status).toBe(404);
    const asked = (await a.go('now')).body.social; expect([names(asked.asks), names(asked.friends)]).toEqual([['ปอ'], []]);
    expect(names((await a.go('yes', { id: b.id })).body.social.friends)).toEqual(['ปอ']); expect(names((await b.go('now')).body.social.friends)).toEqual(['ฟ้า']);
    await b.go('remove', { id: a.id }); expect((await a.go('now')).body.social).toMatchObject({ friends: [], asks: [], sent: [] });
    // Saying no takes the request away. Asking each other is as good as a yes.
    await b.go('add', { code: a.code }); expect((await a.go('no', { id: b.id })).body.social.asks).toEqual([]); expect((await b.go('now')).body.social.sent).toEqual([]);
    await b.go('add', { code: a.code }); expect(names((await a.go('add', { code: b.code })).body.social.friends)).toEqual(['ปอ']);
    expect((await a.go('add', { code: a.code })).body.error).toBe('self'); expect((await a.go('add', { code: 'AAAAAAAA' })).body.error).toBe('code'); expect((await a.go('yes', { id: 'nobody' })).status).toBe(404);
    // A new code makes the old one useless, and keeps friends.
    const next = (await a.go('renew')).body.social; expect(next.code).not.toBe(a.code); expect(next.friends).toHaveLength(1); expect((await b.go('look', { code: a.code })).status).toBe(404);
  });
  test('friends see exactly what someone shows', async () => {
    const [a, b] = await pair({ island: 0, stats: false, status: false }), ends = Date.now() + 1_200_000;
    await call('POST', '/sync', { cursor: 0, seen: 0, rounds: [[Date.now() - 60_000, today, 40, '', 0]], things: [['town:name', 'เกาะฟ้า', Date.now()]] }, a.cookie);
    const focus = { doing: 'focus', since: Date.now(), until: ends }, seen = async (): Promise<Body> => (await b.go('now')).body.social.friends[0];
    await a.go('now', focus);
    expect(await seen()).toEqual({ id: a.id, name: 'ฟ้า', species: 'cat', isle: false, town: '' }); expect((await b.go('visit', { id: a.id })).body.error).toBe('shut');
    await a.go('privacy', { island: 1, stats: true, status: true }); await a.go('now', focus);
    expect(await seen()).toMatchObject({ isle: true, town: 'เกาะฟ้า', today: 40, week: 40, doing: 'focus', until: ends });
    await a.go('privacy', { island: 1, stats: false, status: false });
    const less = await seen(); expect(less).toMatchObject({ isle: true, town: 'เกาะฟ้า' }); expect(Object.keys(less)).not.toEqual(expect.arrayContaining(['doing'])); expect(less.week).toBeUndefined();
    expect((await a.go('privacy', { island: 7 })).status).toBe(400);
  });
  test('an island is open to nobody, to friends, or to whoever has the code', async () => {
    const [a, b] = await pair({ island: 1 }), z = await someone('3', 'คนนอก'), way = (who: One | undefined): Promise<Told> => (who ? who.go('visit', { code: a.code }) : call('POST', '/friends/visit', { code: a.code }));
    expect([(await way(b)).status, (await way(z)).status, (await way(undefined)).status]).toEqual([200, 403, 403]);
    await a.go('write', {}); await b.go('write', { id: a.id, text: 'มาเยี่ยมแล้ว' }); await a.go('privacy', { island: 2 });
    const open = (await way(undefined)).body.isle; expect(open).toMatchObject({ who: { name: 'ฟ้า' }, friend: false, liked: false, notes: [] });
    // Names of friends are not for strangers, and they cannot write.
    expect((await way(z)).body.isle.notes).toEqual([]); expect((await z.go('write', { id: a.id, text: 'x' })).status).toBe(403); expect((await way(b)).body.isle.notes).toMatchObject([{ name: 'ปอ', text: 'มาเยี่ยมแล้ว', mine: true }]);
    await a.go('privacy', { island: 0 }); expect([(await way(b)).status, (await way(z)).status, (await way(undefined)).status, (await way(a)).status]).toEqual([403, 403, 403, 200]);
  });
  test('a visit shows what stands there and nothing private', async () => {
    const [a, b] = await pair(), t = Date.now(), island = { seed: 5, rounds: 12, items: [{ kind: 'oak', x: 1, z: 2, turn: 0, size: 1, tone: 0, grown: 0 }] };
    await call('POST', '/sync', { cursor: 0, seen: 0, saved: 0, rounds: Array.from({ length: 12 }, (_, i) => round(i * 2, 25)), island, prefs: { focus: 25, short: 5, long: 15, subjects: [{ id: 's1', name: 'ลับ', tone: 0 }], pals: { since: [[1, 'dog']], names: { dog: 'ถุงเงิน' }, wears: {} } }, things: [
      ['buy:one', { g: 'tub', p: economy.prices.tub }, t], ['buy:two', { g: 'seed_carrot', p: economy.prices.seed_carrot }, t], ['put:tubaaa', { g: 'tub', x: 3, z: 3, r: 0 }, t], ['town:name', 'เกาะถุงเงิน', t], ['pal:dog:born', '02-14', t],
      ['diary:2026-11-01', { t: 'ความลับ' }, t], ['job:aa', { n: 'ความลับ' }, t], ['bed:1', { s: 'daisy', at: at(0) }, t], ['crop:rose', { n: 3, u: 1, at: t }, t], ['capsule:a', { t: 'ความลับ' }, t], ['town:theme', 'spring', t],
    ] }, a.cookie);
    const r = await b.go('visit', { id: a.id }), { isle } = r.body, text = JSON.stringify(r.body);
    expect(isle).toMatchObject({ who: { id: a.id, name: 'ฟ้า', species: 'dog' }, town: 'เกาะถุงเงิน', island, names: { dog: 'ถุงเงิน' }, bonds: { dog: 240 }, bought: { tub: 1 }, got: {}, beds: [[1, 'daisy', 1]], friend: true, likes: 0, liked: false });
    expect(isle.looks.map((l: unknown[]) => l[0]).sort()).toEqual(['put:tubaaa', 'town:theme']);
    for (const word of ['ลับ', 'born', 'seed_carrot', '02-14', '"p"', 'rose']) expect([word, text.includes(word)]).toEqual([word, false]);
    // The page can draw it from that alone.
    expect(placed(guest(isle).save.things)).toMatchObject([{ g: 'tub', x: 3, z: 3 }]);
  });
  test('a visit shows the land that was bought, and the sea where it was not', async () => {
    const [a, b] = await pair(), t = Date.now(), land = (id: string, p: number) => [`buy:${id}`, { g: `land_${id}`, p }, t];
    const r = await call('POST', '/sync', { cursor: 0, seen: 0, saved: 0, rounds: Array.from({ length: 32 }, (_, i) => round(-48 * (i >> 3) - 48 + (i & 7) * 2, 25, '', new Date(Date.UTC(2026, 9, 31 - (i >> 3))).toISOString().slice(0, 10))), island: { seed: 5, rounds: 12, items: [] }, things: [land('isle', economy.prices.land_isle - 1), land('beach', economy.prices.land_beach), land('meadow', economy.prices.land_meadow)] }, a.cookie);
    // One is paid for in full. The other two are too cheap, or too much.
    expect(r.body.refused.sort()).toEqual(['buy:isle', 'buy:meadow']);
    const { isle } = (await b.go('visit', { id: a.id })).body;
    expect(isle.bought).toEqual({ land_beach: 1 }); expect(plotsIn(guest(isle).save.things)).toBe(1);
  });
  test('hearts, and a book that friends write in', async () => {
    const [a, b] = await pair();
    expect((await b.go('like', { id: a.id, on: true })).body).toEqual({ likes: 1, liked: true }); expect((await b.go('like', { id: a.id, on: true })).body.likes).toBe(1); expect((await a.go('like', { id: a.id, on: true })).body.error).toBe('self');
    for (let i = 0; i < 3; i++) expect((await b.go('write', { id: a.id, text: `ครั้งที่ ${i}\n<b>` })).status).toBe(200);
    expect((await b.go('write', { id: a.id, text: 'อีก' })).body.error).toBe('enough');
    expect((await a.go('now')).body.social).toMatchObject({ likes: 1, notes: 3 });
    const mine = (await a.go('book')).body.notes; expect(mine).toHaveLength(3); expect(mine[0]).toMatchObject({ from: b.id, name: 'ปอ' }); expect(mine[0].text).not.toContain('\n'); expect((await a.go('now')).body.social.notes).toBe(0);
    const z = await someone('3', 'คนนอก'); await z.go('erase', { ref: mine[0].id }); expect((await a.go('book')).body.notes).toHaveLength(3);
    await a.go('erase', { ref: mine[0].id }); expect((await b.go('erase', { ref: mine[1].id })).body.notes).toHaveLength(1);
    expect((await b.go('like', { id: a.id, on: false })).body).toEqual({ likes: 0, liked: false });
  });
  test('a postcard arrives once and only with a friend', async () => {
    const [a, b] = await pair(), z = await someone('3', 'คนนอก'), card = { card: uid(1), id: a.id, art: 'sunset', text: 'สู้ๆ นะ' };
    expect((await b.go('send', card)).status).toBe(200); expect((await b.go('send', card)).status).toBe(200); expect((await z.go('send', { ...card, card: uid(2) })).body.error).toBe('friend');
    for (const bad of [{ art: 'nude' }, { text: '' }, { card: 'x' }, { good: 'castle' }, { good: 'theme_sea' }, { good: 'constructor' }]) expect([bad, (await b.go('send', { ...card, card: uid(3), ...bad })).status]).toEqual([bad, 400]);
    expect((await a.go('now')).body.social.mail).toBe(1);
    const { mail } = (await a.go('mail')).body; expect(mail).toMatchObject([{ id: uid(1), from: { id: b.id, name: 'ปอ' }, art: 'sunset', text: 'สู้ๆ นะ', opened: false }]); expect(mail[0].good).toBeUndefined();
    expect((await z.go('open', { ref: uid(1) })).body.mail).toEqual([]); const r = (await a.go('open', { ref: uid(1) })).body; expect([r.social.mail, r.mail[0].opened]).toEqual([0, true]);
    expect((await a.go('take', { ref: uid(1) })).body.error).toBe('gone'); await z.go('toss', { ref: uid(1) }); expect((await a.go('toss', { ref: uid(1) })).body.mail).toEqual([]);
    for (let i = 10; i < 15; i++) await b.go('send', { ...card, card: uid(i) });
    expect((await b.go('send', { ...card, card: uid(20) })).body.error).toBe('enough'); expect((await a.go('mail')).body.mail).toHaveLength(5);
  });
  test('a gift is paid for once, and taken once', async () => {
    const [a, b] = await pair(), price = economy.prices.tub, gift = { id: a.id, art: 'garden', text: '', good: 'tub', price };
    expect((await b.go('send', { ...gift, card: uid(1) })).body.error).toBe('poor'); await rich(b);
    expect((await b.go('send', { ...gift, card: uid(1), price: 1 })).body.error).toBe('price');
    const twice = await Promise.all([b.go('send', { ...gift, card: uid(1) }), b.go('send', { ...gift, card: uid(1) })]);
    expect(twice.some((r) => r.status === 200)).toBe(true); expect(await things(b)).toMatchObject({ [`gave:${uid(1)}`]: { g: 'tub', p: price } }); expect((await a.go('mail')).body.mail).toHaveLength(1);
    // What was given away cannot be spent again.
    const all = await call('POST', '/sync', { cursor: 0, seen: 0, things: Array.from({ length: 20 }, (_, i) => [`buy:x${i}`, { g: 'tub', p: price }, Date.now()]) }, b.cookie), got = Object.keys(await things(b)).filter((k) => /^(buy|gave):/.test(k)).length;
    expect(all.body.refused.length).toBe(20 - (got - 1)); const earned = 10 * 25 + 40 + 60 + 80; expect(got).toBe(Math.floor(earned / price)); expect((await b.go('send', { ...gift, card: uid(2) })).body.error).toBe('poor');
    const took = await Promise.all([a.go('take', { ref: uid(1) }), a.go('take', { ref: uid(1) }), b.go('take', { ref: uid(1) })]); expect(took.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(Object.entries(await things(a)).filter(([k]) => k.startsWith('gift:'))).toEqual([[`gift:${uid(1)}`, { g: 'tub' }]]);
    // Throwing the card away keeps the gift.
    await a.go('toss', { ref: uid(1) }); expect(Object.keys(await things(a))).toContain(`gift:${uid(1)}`);
  });
  test('something from the garden leaves the bag of whoever gives it', async () => {
    const [a, b] = await pair(), gift = { id: a.id, art: 'garden', text: 'จากสวน', good: 'pot_rose' };
    expect((await b.go('send', { ...gift, card: uid(1) })).body.error).toBe('gone'); await rich(b, [['crop:rose', { n: 2, u: 1, at: 5 }, Date.now()], ['bake:tart', { n: 1, u: 0, at: 5 }, Date.now()]]);
    expect((await b.go('send', { ...gift, card: uid(1) })).status).toBe(200); expect((await b.go('send', { ...gift, card: uid(2) })).body.error).toBe('gone'); expect((await b.go('send', { ...gift, card: uid(3), good: 'tart' })).status).toBe(200);
    expect(await things(b)).toMatchObject({ 'crop:rose': { n: 2, u: 2, at: 5 }, 'bake:tart': { n: 1, u: 1 } });
    await a.go('take', { ref: uid(1) }); expect((await things(a))[`gift:${uid(1)}`]).toEqual({ g: 'pot_rose' });
  });
  test('a page cannot write itself a gift', async () => {
    const [a] = await pair(); await rich(a, [['gift:fake', { g: 'piano' }, Date.now()], ['gave:fake', { g: 'tub', p: -500 }, Date.now()], ['bed:1', { s: 'daisy', at: 1 }, Date.now()]]);
    expect(Object.keys(await things(a))).toEqual(['bed:1']);
  });
  test('someone who is blocked is gone, and does not learn why', async () => {
    const [a, b] = await pair({ island: 2 }); await b.go('like', { id: a.id, on: true }); await b.go('write', { id: a.id, text: 'หยาบ' }); await b.go('send', { card: uid(1), id: a.id, art: 'night', text: 'หยาบ' });
    const after = (await a.go('block', { id: b.id })).body.social; expect(after).toMatchObject({ friends: [], mail: 0, likes: 0, notes: 0, blocked: [{ name: 'ปอ' }] }); expect((await a.go('book')).body.notes).toEqual([]);
    expect((await b.go('now')).body.social).toMatchObject({ friends: [], sent: [], blocked: [] });
    for (const [what, body] of [['look', { code: a.code }], ['add', { code: a.code }], ['visit', { id: a.id }], ['visit', { code: a.code }], ['like', { id: a.id, on: true }], ['write', { id: a.id, text: 'x' }], ['send', { card: uid(2), id: a.id, art: 'night', text: 'x' }]] as const) expect([what, (await b.go(what, body)).status]).toEqual([what, 404]);
    // The one who blocked must open it again before they can ask.
    expect((await a.go('add', { code: b.code })).status).toBe(404); expect((await a.go('unblock', { id: b.id })).body.social.blocked).toEqual([]); expect(names((await b.go('add', { code: a.code })).body.social.sent)).toEqual(['ฟ้า']);
  });
  test('leaving, or deleting the account, takes everything along', async () => {
    const [a, b] = await pair(); await b.go('like', { id: a.id, on: true }); await b.go('write', { id: a.id, text: 'x' }); await b.go('send', { card: uid(1), id: a.id, art: 'night', text: 'x' }); await a.go('report', { kind: 'post', ref: uid(1), why: 'rude' });
    expect((await b.go('stop')).body.social.code).toBe(''); expect((await a.go('now')).body.social).toMatchObject({ friends: [], mail: 0, likes: 0, notes: 0 });
    await b.go('start', { island: 1 }); const again = (await b.go('now')).body.social; expect(again.code).not.toBe(b.code); await a.go('add', { code: again.code }); await b.go('yes', { id: a.id }); await a.go('like', { id: b.id, on: true });
    expect((await call('DELETE', '/me', {}, a.cookie)).status).toBe(200); expect((await b.go('now')).body.social).toMatchObject({ friends: [], likes: 0 });
    const db = ((await server.getWorker().getEnv()) as { DB: { prepare(q: string): { first<T>(): Promise<T | null> } } }).DB; for (const t of ['bonds', 'likes', 'notes', 'post', 'reports']) expect([t, (await db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first<{ n: number }>())!.n]).toEqual([t, 0]);
  });
  test('a report brings the words to the office, which can take them away', async () => {
    const [a, b] = await pair(), z = await someone('3', 'คนนอก'), ed = await signIn({ sub: '9' }); await run(`UPDATE users SET role = 'mod' WHERE id = '${ed.user.id}'`);
    await b.go('write', { id: a.id, text: 'คำหยาบ' }); await b.go('send', { card: uid(1), id: a.id, art: 'night', text: 'คำหยาบสอง' }); const note = (await a.go('book')).body.notes[0].id;
    for (const [kind, ref] of [['note', note], ['post', uid(1)], ['name', b.id], ['name', b.id]] as const) expect((await a.go('report', { kind, ref, why: 'rude' })).status).toBe(200);
    // Only about something they were shown.
    for (const [kind, ref] of [['note', note], ['post', uid(1)], ['name', b.id]] as const) expect((await z.go('report', { kind, ref, why: 'rude' })).status).toBe(404); expect((await a.go('report', { kind: 'note', ref: note, why: 'bored' })).status).toBe(400);
    const desk = async (): Promise<Body[]> => (await call('GET', '/office', undefined, ed.cookie)).body.reports, rule = (id: number, what: string): Promise<Told> => call('POST', '/office/report', { id, do: what }, ed.cookie), list = await desk();
    expect(list.map((r) => [r.kind, r.text, r.name, r.times]).sort()).toEqual([['name', 'ปอ', 'ปอ', 3], ['note', 'คำหยาบ', 'ปอ', 3], ['post', 'คำหยาบสอง', 'ปอ', 3]]); expect(JSON.stringify(list)).not.toContain('ฟ้า'); expect((await call('POST', '/office/report', { id: 1, do: 'drop' }, b.cookie)).status).toBe(403);
    const of = (k: string): number => list.find((r) => r.kind === k)!.id; await rule(of('note'), 'drop'); expect((await a.go('book')).body.notes).toEqual([]); await rule(of('post'), 'mute'); expect((await a.go('mail')).body.mail[0].text).toBe('');
    for (const [what, body] of [['write', { id: a.id, text: 'x' }], ['send', { card: uid(2), id: a.id, art: 'night', text: 'x' }], ['add', { code: z.code }]] as const) expect([what, (await b.go(what, body)).body.error]).toEqual([what, 'muted']); expect((await b.go('now')).body.social.muted).toBe(true);
    // Leaving and coming back does not undo it.
    await b.go('stop'); await b.go('start', {}); expect((await b.go('now')).body.social.muted).toBe(true); expect(await desk()).toEqual([]);
  });
  test('the office can close it', async () => {
    const a = await someone('1', 'ฟ้า'); await run(`UPDATE users SET role = 'owner' WHERE id = '${a.id}'`); await call('PUT', '/office/site', { rev: 0, site: { off: ['friends'] } }, a.cookie);
    expect((await a.go('now')).body).toEqual({ error: 'closed' });
  });
});

describe('the help the office writes', () => {
  const page = { id: 'slow', topic: 'fix', th: { title: 'ภาพช้า', body: 'ปิดแท็บอื่น' }, en: { title: 'Slow', body: 'Close other tabs' } };
  async function staff(role: string, sub: string): Promise<(rev: number, p: unknown, more?: Body) => Promise<Told>> {
    const a = await signIn({ sub, given_name: 'คนดูแล' }); await run(`UPDATE users SET role = '${role}' WHERE id = '${a.user.id}'`);
    return (rev, p, more = {}) => call('PUT', '/office/page', { kind: 'help', id: 'slow', rev, page: p, ...more }, a.cookie);
  }
  const shown = async (): Promise<Body> => (await call('GET', '/pages/help')).body;
  const book = async (): Promise<unknown[]> => (await ((await server.getWorker().getEnv()) as { DB: { prepare(q: string): { all<T>(): Promise<{ results: T[] }> } } }).DB.prepare("SELECT detail FROM audit WHERE what = 'page' ORDER BY id").all<{ detail: string }>()).results.map((r) => JSON.parse(r.detail) as unknown);
  test('is there for everyone at once, hidden without its words, and gone when it is dropped', async () => {
    const put = await staff('editor', '95'); expect(await shown()).toEqual({ pages: [], off: [] });
    expect((await put(0, { ...page, extra: 'x' })).body.pages).toMatchObject([{ rev: 1, page }]); expect(await shown()).toEqual({ pages: [page], off: [] });
    expect((await put(1, { ...page, off: true })).body.pages[0].rev).toBe(2); expect(await shown()).toEqual({ pages: [], off: ['slow'] });
    expect((await put(2, null)).body.pages).toEqual([]); expect(await shown()).toEqual({ pages: [], off: [] });
    expect(await book()).toEqual([['help', 'slow', 'write', 'ภาพช้า'], ['help', 'slow', 'hide', 'ภาพช้า'], ['help', 'slow', 'drop', '']]);
  });
  test('is never written over unseen, and only taken whole', async () => {
    const put = await staff('owner', '96'); expect((await put(0, page)).status).toBe(200);
    for (const [rev, p, more, status] of [[0, page, {}, 409], [7, page, {}, 409], [7, null, {}, 409], [1, { ...page, id: 'fast' }, {}, 400], [1, { ...page, th: { title: 'ก' } }, {}, 400], [1, undefined, {}, 400], [1, page, { kind: 'constructor' }, 404], [-1, page, {}, 400], ['1', page, {}, 400]] as const) expect([rev, status, (await put(rev as number, p, more)).status]).toEqual([rev, status, status]);
    expect((await shown()).pages).toEqual([page]); expect(await book()).toHaveLength(1);
    expect((await call('GET', '/pages/constructor')).status).toBe(404);
  });
  test('goes for the plan and the updates too, each with a shelf of its own', async () => {
    const put = await staff('editor', '98'), words = { th: { title: 'ที่ดินเพิ่ม', body: 'กำลังปั้น' }, art: 'shovel' };
    const stop = { id: 'slow', ...words, stage: 'doing', part: [1, 5] }, update = { id: 'slow', ...words, day: '2026-12-26', sort: 'new', loud: true };
    // A day that nobody can be sure of is not kept.
    expect((await put(0, { ...stop, day: '2027-05-01' }, { kind: 'road' })).body.pages[0].page).toEqual(stop); expect((await put(0, update, { kind: 'news' })).status).toBe(200);
    expect((await call('GET', '/pages/road')).body.pages).toEqual([stop]); expect((await call('GET', '/pages/news')).body.pages).toEqual([update]); expect((await shown()).pages).toEqual([]);
    for (const [kind, p] of [['road', update], ['news', stop], ['road', { ...stop, stage: 'soon' }], ['news', { ...update, day: '2026-02-30' }]] as const) expect([kind, (await put(1, p, { kind })).status]).toEqual([kind, 400]);
  });
  test('is not for those who only look after the community', async () => { expect((await (await staff('mod', '97'))(0, page)).status).toBe(403); });
});

describe('the public pages', () => {
  const get = async (path: string, more: RequestInit = {}) => { const r = await fetch(new URL(path, base), { redirect: 'manual', ...more }); return { status: r.status, to: r.headers.get('Location'), head: r.headers, text: await r.text() }; };
  const desk = async (role = 'editor') => { const a = await signIn({ sub: '970', given_name: 'คนดูแล' }); await run(`UPDATE users SET role = '${role}' WHERE id = '${a.user.id}'`); return (kind: string, page: Body | null, id: string, rev = 0) => call('PUT', '/office/page', { kind, id, rev, page }, a.cookie); };
  test('are all there for whoever follows the map of the site', async () => {
    const map = await get('/sitemap.xml'), all = [...map.text.matchAll(/<loc>https:\/\/palisle\.blurdec\.homes(\/[^<]*)<\/loc><lastmod>(\d{4}-\d\d-\d\d)<\/lastmod>/g)].map((m) => m[1]!); expect(map.head.get('Content-Type')).toContain('xml');
    expect(all.length).toBeGreaterThan(60); expect(new Set(all).size).toBe(all.length); expect(all.some((p) => /^\/(en\/)?(play|office|api|c|card|shell)(\/|$)/.test(p))).toBe(false);
    await Promise.all(all.map(async (path) => { const { status, head, text } = await get(path); expect([path, status, head.get('X-Robots-Tag'), text.includes(`<link rel="canonical" href="https://palisle.blurdec.homes${path}">`), /<html lang="(..)">/.exec(text)?.[1]]).toEqual([path, 200, null, true, /^\/en(\/|$)/.test(path) ? 'en' : 'th']); }));
    const robots = await get('/robots.txt'); expect(robots.text).toContain('Sitemap: https://palisle.blurdec.homes/sitemap.xml'); expect(robots.text).not.toContain('/office');
  });
  test('lead from every old address to one new one', async () => {
    for (const [from, status, to] of [['/privacy-en', 301, '/en/privacy'], ['/terms-en', 301, '/en/terms'], ['/rules-en', 301, '/en/rules'], ['/index.html', 301, '/'], ['/th/faq', 301, '/faq'], ['/th//evil.example', 301, '/th/evil.example'], ['/features/', 301, '/features'], ['/Features', 301, '/features'], ['/faq.html', 301, '/faq'], ['/?friend=ABC&x=1', 302, '/play?friend=ABC&x=1'], ['/?join=ABC', 302, '/play?join=ABC'], ['/?debug=1', 302, '/play?debug=1'], ['/account', 302, '/play?open=me'], ['/settings', 302, '/play?open=prefs'], ['/friends', 302, '/play?open=friends'], ['/inventory', 302, '/play?open=bag'], ['/admin', 302, '/office']] as const) { const r = await get(from); expect([from, r.status, r.to]).toEqual([from, status, to]); }
    // Not to another site.
    for (const path of ['//evil.example/', '/\\\\evil.example', '/%2F%2Fevil.example/']) { const r = await get(`http://${new URL(base).host}${path}`); expect([path, !r.to || (r.to.startsWith('/') && !r.to.startsWith('//'))]).toEqual([path, true]); }
  });
  test('say so when there is nothing, in the language of the address, and are not kept', async () => {
    for (const [path, words] of [['/nothing', 'หน้านี้ไม่ได้อยู่บนเกาะ'], ['/en/nothing', 'This page is not on the island'], ['/blog/nothing', 'หน้านี้ไม่ได้อยู่บนเกาะ'], ['/shell', 'หน้านี้ไม่ได้อยู่บนเกาะ']] as const) { const r = await get(path); expect([path, r.status, r.head.get('Cache-Control'), r.text.includes(words), r.text.includes('content="noindex"')]).toEqual([path, 404, 'no-store', true, true]); }
    expect((await get('/features', { method: 'POST', headers: { Origin: base } })).status).toBeGreaterThanOrEqual(400);
  });
  test('keep the game, the office and shared cards away from search engines', async () => { for (const path of ['/play', '/office', '/card', '/c/nobody']) expect([path, (await get(path)).head.get('X-Robots-Tag')?.includes('noindex')]).toEqual([path, true]); });
  test('take what the office writes at once: articles, words for search engines, and new addresses', async () => {
    const put = await desk(), post = { id: 'from-office', tag: 'news', day: '2026-12-26', upd: '2026-12-26', cover: 'view-moon', th: { title: 'ข่าวจากเกาะ', desc: 'เล่าให้ฟัง', body: 'สวัสดี' } };
    expect((await get('/blog/from-office')).status).toBe(404); expect((await put('blog', post, 'from-office')).status).toBe(200);
    expect((await get('/blog/from-office')).text).toContain('<h1>ข่าวจากเกาะ</h1>'); expect((await get('/blog')).text).toContain('/blog/from-office'); expect((await get('/en/blog/from-office')).to).toBe('/blog/from-office');
    let map = (await get('/sitemap.xml')).text; expect(map).toContain('homes/blog/from-office<'); expect(map).not.toContain('/en/blog/from-office');
    expect((await put('blog', { ...post, off: true }, 'from-office', 1)).status).toBe(200); expect((await get('/blog/from-office')).status).toBe(404);
    // One of the site's own, hidden.
    expect((await put('blog', { ...post, id: 'daily-goal', off: true }, 'daily-goal')).status).toBe(200); expect((await get('/blog/daily-goal')).status).toBe(404); expect((await get('/study-timer')).text).not.toContain('href="/blog/daily-goal"><b>');
    expect((await put('seo', { id: 'features', path: '/features', title: 'ชื่อใหม่ <x>', hide: true }, 'features')).status).toBe(200); const f = await get('/features'); expect(f.text).toContain('<title>ชื่อใหม่ &lt;x&gt;</title>'); expect(f.head.get('X-Robots-Tag')).toBe('noindex'); map = (await get('/sitemap.xml')).text; expect(map).not.toContain('homes/features<'); expect(map).toContain('homes/en/features<');
    expect((await put('move', { id: 'old-page', from: '/old-page', to: '/faq' }, 'old-page')).status).toBe(200); expect(await get('/old-page')).toMatchObject({ status: 301, to: '/faq' });
    // None of this is for the game to ask for.
    for (const kind of ['blog', 'seo', 'move', 'mark']) expect((await call('GET', `/pages/${kind}`)).status).toBe(404);
    expect((await (await desk('mod'))('move', null, 'old-page', 1)).status).toBe(403);
  });
  test('the office proves whose site it is, and sees every address', async () => {
    const boss = await signIn({ sub: '90' }); await run(`UPDATE users SET role = 'editor' WHERE id = '${boss.user.id}'`);
    const put = (page: Body | null, rev = 0) => call('PUT', '/office/page', { kind: 'mark', id: 'site', rev, page }, boss.cookie), key = 'aB3_-xyz0123456789abcdefg';
    expect((await put({ id: 'site', google: '"><script>', bing: '' })).status).toBe(400); expect((await get('/')).text).not.toContain('google-site-verification');
    expect((await put({ id: 'site', google: `<meta name="google-site-verification" content="${key}" />`, bing: '' })).status).toBe(200);
    expect((await get('/')).text).toContain(`<meta name="google-site-verification" content="${key}">`); expect((await get('/features')).text).not.toContain('google-site-verification');
    const { map } = (await call('GET', '/office/seo', undefined, boss.cookie)).body; expect(map.length).toBeGreaterThan(60); expect(map.find((m: Body) => m.path === '/en/islands')).toMatchObject({ in: false, lang: 'en' });
    const mod = await signIn({ sub: '91' }); await run(`UPDATE users SET role = 'mod' WHERE id = '${mod.user.id}'`);
    for (const c of [mod.cookie, undefined]) expect([401, 403]).toContain((await call('GET', '/office/seo', undefined, c)).status);
    await put(null, 1);
  });
  test('an invitation says who asks, and no more than the game would', async () => {
    const a = await signIn({ given_name: 'มะลิ <b>' }), { code } = (await call('POST', '/friends/start', {}, a.cookie)).body.social;
    await run(`INSERT INTO things (user, name, value, at, seq) VALUES ('${a.user.id}', 'town:name', '"อ่าวลับ"', 1, 1)`);
    let r = await get(`/f/${code}`); expect(r.status).toBe(200); expect(r.head.get('X-Robots-Tag')).toBe('noindex'); expect(r.text).toContain('มะลิ &lt;b&gt; ชวนมาเป็นเพื่อนกันบนเกาะ'); expect(r.text).toContain(`href="/play?friend=${code}"`); expect(r.text).toMatch(/og:image" content="[^"]+\/og\/friend-cat-th\.jpg"/);
    // The island is closed to strangers and there is no public card, so its name stays out.
    expect(r.text).not.toContain('อ่าวลับ'); await call('POST', '/share', { on: true }, a.cookie); expect((await get(`/f/${code}`)).text).toContain('อ่าวลับ');
    r = await get(`/en/f/${code}`); expect(r.text).toContain('<html lang="en">'); expect(r.text).toContain('/play?friend=' + code + '&amp;lang=en');
    await run(`UPDATE hosts SET muted = 1 WHERE user = '${a.user.id}'`); expect((await get(`/f/${code}`)).text).not.toContain('มะลิ');
    r = await get('/f/AAAAAAAA'); expect(r.status).toBe(200); expect(r.text).toContain('มีคนชวนมาเป็นเพื่อนบนเกาะ'); expect((await get('/f/<script>')).status).toBe(404);
    const g = (await call('POST', '/groups/new', { who: { name: 'มะลิ', species: 'cat', status: 'off', until: 0 }, name: 'ติวสอบ', goal: 60, day: new Date().toISOString().slice(0, 10), days: [] }, a.cookie)).body, c = JSON.stringify(g).match(/"code":"([A-Z2-9]{8})"/)?.[1]; expect(c).toBeTruthy();
    r = await get(`/g/${c}`); expect(r.text).toContain('ชวนมาอ่านด้วยกันในกลุ่ม ติวสอบ'); expect(r.head.get('X-Robots-Tag')).toBe('noindex'); expect(r.text).toMatch(/og:image" content="[^"]+\/og\/group-th\.jpg/); expect(r.text).toContain('ตอนนี้มี 1 คน'); expect(r.text).toContain(`href="/play?join=${c}"`);
  });
  test('an island is on the page of islands only while its owner wants that', async () => {
    const a = await signIn({ given_name: 'มะลิ' }), share = (body: Body): Promise<Told> => call('POST', '/share', body, a.cookie), there = async (): Promise<boolean> => (await get('/islands')).text.includes('/c/');
    expect((await share({ on: true })).body.user).not.toHaveProperty('shown'); expect(await there()).toBe(false);
    const { user } = (await share({ on: true, shown: true })).body; expect(user.shown).toBe(true); const page = await get('/islands'); expect(page.text).toContain(`href="/c/${user.slug}"`); expect(page.text).toContain('เกาะของ มะลิ');
    // Hardly anything on it yet, so search engines are not asked to keep it.
    expect(page.text).toContain('content="noindex, follow"'); expect((await get('/sitemap.xml')).text).not.toContain('/islands<');
    const card = await get(`/c/${user.slug}`); expect(card.text).toMatch(/og:image" content="[^"]+\/og\/card-cat-th\.jpg"/); expect(card.text).toContain('เกาะระดับ');
    expect((await share({ on: true, shown: false })).body.user).not.toHaveProperty('shown'); expect(await there()).toBe(false);
    // Closing the link takes it off, and opening a new one does not bring it back.
    await share({ on: true, shown: true }); await share({ on: false }); expect((await share({ on: true })).body.user).not.toHaveProperty('shown'); expect(await there()).toBe(false);
    await share({ on: true, shown: true }); await call('DELETE', '/me', {}, a.cookie); await new Promise((r) => setTimeout(r, 5));
    for (let n = 0; n < 6; n++) { const x = await signIn({ sub: `i${n}` }); await call('POST', '/share', { on: true, shown: true }, x.cookie); } expect((await get('/islands')).text).toContain('content="index, follow'); expect((await get('/sitemap.xml')).text).toContain('homes/islands<');
  });
});

describe('pictures on flashcards', () => {
  const JPEG = (n = 40): string => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(n, 7)]).toString('base64'), id = (n: number): string => `card${String(n).padStart(5, '0')}`;
  const cardOn = (cookie: string, n: number, v: unknown = { front: 'a', back: 'b', box: 0, due: '2026-11-01' }, t = 1): Promise<Told> => call('POST', '/sync', { cursor: 0, rev: 0, saved: 0, seen: 0, things: [[`flash:${id(n)}`, v, Date.now() - 1000 + t]] }, cookie);
  const put = (cookie: string | undefined, n: number, data = JPEG()): Promise<Told> => call('POST', '/flash/put', { card: id(n), data }, cookie), list = async (cookie: string): Promise<string[]> => (await call('POST', '/flash/list', {}, cookie)).body.cards;
  const get = (cookie: string, n: number): Promise<Response> => fetch(new URL('/api/flash/get', base), { method: 'POST', headers: { Origin: new URL(base).origin, 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ card: id(n) }) });
  test('one goes up once, comes back the same, and nobody else can open it', async () => {
    const a = await signIn(), b = await signIn({ sub: '2002' }); await cardOn(a.cookie, 1);
    expect([(await put(a.cookie, 1)).status, (await put(a.cookie, 1, JPEG(50))).status, await list(a.cookie)]).toEqual([200, 200, [id(1)]]);
    const r = await get(a.cookie, 1); expect([r.status, r.headers.get('Content-Type'), r.headers.get('X-Content-Type-Options')]).toEqual([200, 'image/jpeg', 'nosniff']); expect(Buffer.from(await r.arrayBuffer()).toString('base64')).toBe(JPEG());
    const other = await get(b.cookie, 1); await other.text(); expect([other.status, await list(b.cookie), (await put(undefined, 1)).status]).toEqual([404, [], 401]);
  });
  test('only a small JPEG, and only for a card that is there', async () => {
    const a = await signIn(); await cardOn(a.cookie, 1);
    expect((await put(a.cookie, 2)).status).toBe(409);
    for (const [data, status] of [[Buffer.from('<svg xmlns').toString('base64'), 400], ['%%%', 400], [JPEG(400_000), 400], [JPEG(600_000), 413]] as const) expect((await put(a.cookie, 1, data)).status).toBe(status);
    expect((await call('POST', '/flash/put', { card: '../x', data: JPEG() }, a.cookie)).status).toBe(400); expect(await list(a.cookie)).toEqual([]);
  });
  test('it goes with its card, and with the account', async () => {
    const a = await signIn(); for (const n of [1, 2]) { await cardOn(a.cookie, n); await put(a.cookie, n); }
    await cardOn(a.cookie, 1, null, 500); expect([await list(a.cookie), (await put(a.cookie, 1)).status]).toEqual([[id(2)], 409]);
    await call('DELETE', '/me', {}, a.cookie); 
    const db = ((await server.getWorker().getEnv()) as { DB: { prepare(q: string): { first(): Promise<unknown> } } }).DB; expect(await db.prepare('SELECT COUNT(*) AS n FROM flash_pictures').first()).toEqual({ n: 0 });
  });
  test('an account holds so many and no more', async () => {
    const a = await signIn(); await cardOn(a.cookie, 1); await run(`INSERT INTO flash_pictures (user, card, size, data) VALUES ('${a.user.id}', 'aaaaaaaaa', 23999990, x'00')`);
    expect((await put(a.cookie, 1)).status).toBe(507); await run("UPDATE flash_pictures SET size = 1"); expect((await put(a.cookie, 1)).status).toBe(200);
  });
});

describe('the letter box', () => {
  const secret = (n: number): string => n.toString(16).padStart(32, 'a'), WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(40, 7)]).toString('base64');
  const letter = (n: number, more: Body = {}): Body => ({ ticket: secret(n), topic: 'bug', title: 'ปุ่มหายไป', text: 'กดเริ่มแล้ว\n\n\n\nไม่มีอะไรเกิดขึ้น', score: 4, page: 'timer', ...more });
  const send = (body: Body, cookie?: string): Promise<Told> => call('POST', '/feedback/send', body, cookie);
  const mine = async (tickets: string[], cookie?: string): Promise<Body[]> => (await call('POST', '/feedback/mine', { tickets }, cookie)).body.sent;
  async function desk(role = 'mod', sub = '90'): Promise<{ cookie: string; id: string; list(q?: string): Promise<Body>; act(body: Body): Promise<Told> }> {
    const a = await signIn({ sub, given_name: 'พี่ดูแล' }); await run(`UPDATE users SET role = '${role}' WHERE id = '${a.user.id}'`);
    return { cookie: a.cookie, id: a.user.id, list: async (q = '') => (await call('GET', `/office/letters?${q}`, undefined, a.cookie)).body, act: (body) => call('POST', '/office/letter', body, a.cookie) };
  }
  test('a guest sends one, and only their secret opens it', async () => {
    const r = await send(letter(1, { pictures: [WEBP], email: 'a@b.co', about: 'จอ 390×844' })); expect(r.status).toBe(200);
    expect(r.body.sent).toMatchObject({ kind: 'bug', title: 'ปุ่มหายไป', text: 'กดเริ่มแล้ว\n\nไม่มีอะไรเกิดขึ้น', score: 4, page: 'timer', email: 'a@b.co', about: 'จอ 390×844', step: 'got', fresh: false, pictures: 1, talk: [] });
    // Neither the secret nor who sent it comes back.
    expect(JSON.stringify(r.body)).not.toContain(secret(1)); expect(Object.keys(r.body.sent)).not.toContain('ticket');
    const { id } = r.body.sent; expect(await mine([secret(1)])).toHaveLength(1); expect(await mine([secret(2)])).toEqual([]); expect(await mine([])).toEqual([]);
    for (const what of ['picture', 'seen', 'say', 'gone']) expect([what, (await call('POST', `/feedback/${what}`, { id, ticket: secret(2), text: 'x', n: 0 })).status]).toEqual([what, 404]);
    const p = await fetch(new URL('/api/feedback/picture', base), { method: 'POST', headers: { Origin: new URL(base).origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ticket: secret(1), n: 0 }) });
    expect([p.status, p.headers.get('Content-Type'), p.headers.get('X-Content-Type-Options')]).toEqual([200, 'image/webp', 'nosniff']); expect(Buffer.from(await p.arrayBuffer()).toString('base64')).toBe(WEBP);
    // Sent again because the answer got lost.
    expect((await send(letter(1))).body.sent.id).toBe(id); expect(await mine([secret(1)])).toHaveLength(1);
    expect((await call('POST', '/feedback/gone', { id, ticket: secret(1) })).status).toBe(200); expect(await mine([secret(1)])).toEqual([]);
  });
  test('refuses what does not fit', async () => {
    for (const [more, status, error] of [[{ topic: 'spam' }, 400, 'topic'], [{ title: ' a ' }, 400, 'title'], [{ text: '' }, 400, 'text'], [{ email: 'no' }, 400, 'email'], [{ ticket: 'x' }, 400, 'ticket'], [{ pictures: [Buffer.from('<svg onload=alert(1)>').toString('base64')] }, 400, 'pictures'], [{ pictures: ['!!'] }, 400, 'pictures'], [{ pictures: [WEBP, WEBP, WEBP, WEBP] }, 400, 'pictures']] as const) {
      const r = await send(letter(3, more)); expect([JSON.stringify(more).slice(0, 30), r.status, r.body.error]).toEqual([JSON.stringify(more).slice(0, 30), status, error]);
    }
    expect((await call('POST', '/feedback/send', letter(3), undefined, { Origin: 'https://evil.example' })).status).toBe(403);
  });
  test('an account sees its own everywhere, and a quiet one is nobody\'s', async () => {
    const a = await signIn(), other = await signIn({ sub: '2' }), d = await desk();
    await send(letter(1), a.cookie); await send(letter(2, { quiet: true, title: 'ไม่บอกชื่อ' }), a.cookie);
    expect((await mine([], a.cookie)).map((s) => s.title)).toEqual(['ปุ่มหายไป']); expect(await mine([], other.cookie)).toEqual([]);
    expect((await d.list()).letters.map((l: Body) => [l.title, l.name, l.user]).sort()).toEqual([['ปุ่มหายไป', 'มะลิ', a.user.id], ['ไม่บอกชื่อ', null, null]]);
    // Deleting the account takes its letters along.
    await call('DELETE', '/me', {}, a.cookie); expect((await d.list()).letters.map((l: Body) => l.title)).toEqual(['ไม่บอกชื่อ']);
    for (let n = 10; n < 22; n++) await run(`INSERT INTO feedback (id, at, user, ticket, kind, title, text) VALUES ('${n}', ${Date.now()}, '${other.user.id}', '${n}', 'bug', 'x', 'x')`);
    expect((await send(letter(30), other.cookie)).body.error).toBe('enough');
  });
  test('the office answers, and the sender sees that without who it was', async () => {
    const d = await desk(), { id } = (await send(letter(1))).body.sent, me = { id, ticket: secret(1) };
    expect((await d.act({ id, do: 'note', text: 'น่าจะเป็นที่ iOS' })).status).toBe(200); expect((await mine([secret(1)]))[0]).toMatchObject({ fresh: false, step: 'got', talk: [] });
    await d.act({ id, do: 'say', text: 'ขอบคุณที่บอกนะ' }); await d.act({ id, do: 'keep', who: d.id }); await d.act({ id, do: 'step', step: 'doing' });
    const [s] = await mine([secret(1)]); expect(s).toMatchObject({ fresh: true, step: 'doing', talk: [{ side: 'us', text: 'ขอบคุณที่บอกนะ' }] }); expect(JSON.stringify(s)).not.toMatch(/พี่ดูแล|iOS|keeper/);
    await call('POST', '/feedback/seen', me); expect((await mine([secret(1)]))[0]!.fresh).toBe(false);
    await d.act({ id, do: 'step', step: 'done' }); expect((await call('POST', '/feedback/say', { ...me, text: 'ยังเป็นอยู่' })).body.sent).toMatchObject({ step: 'look', talk: [{}, { side: 'them', text: 'ยังเป็นอยู่' }] });
    const { letters, steps } = await d.list('step=open'); expect(letters).toMatchObject([{ id, keeper: d.id, talk: [{ side: 'desk', name: 'พี่ดูแล' }, { side: 'us' }, { side: 'them' }] }]); expect(steps).toEqual({ look: 1 });
    expect((await d.list('kind=idea')).letters).toEqual([]); expect((await d.list('q=%25')).letters).toEqual([]); expect((await d.list(`q=${encodeURIComponent('หายไป')}`)).letters).toHaveLength(1);
    await d.act({ id, do: 'step', step: 'shut' }); expect((await call('POST', '/feedback/say', { ...me, text: 'x' })).status).toBe(409);
    for (const bad of [{ do: 'step', step: 'x' }, { do: 'say', text: '' }, { do: 'x' }]) expect((await d.act({ id, ...bad })).status).toBe(400); expect((await d.act({ id, do: 'keep', who: 'x' })).status).toBe(404);
    // What it was about is not in the book.
    const boss = await desk('owner', '91'), { book } = (await call('GET', '/office', undefined, boss.cookie)).body; expect(book.map((b: Body) => b.detail[2])).toEqual(['step', 'step', 'step', 'keep', 'say']); expect(JSON.stringify(book)).not.toContain('ปุ่ม');
    await d.act({ id, do: 'drop' }); expect(await mine([secret(1)])).toEqual([]);
  });
  test('each role opens its own part of the office only', async () => {
    const mod = await desk(), ed = await desk('editor', '92'), who = (await send(letter(1))).body.sent.id;
    const view = async (c: string): Promise<string[]> => Object.keys((await call('GET', '/office', undefined, c)).body).sort(); expect(await view(mod.cookie)).toEqual(['letters', 'me', 'reports', 'rev', 'site', 'staff']); expect(await view(ed.cookie)).toEqual(['book', 'faults', 'me', 'numbers', 'rev', 'site']);
    for (const [method, path, body] of [['PUT', '/office/site', { rev: 0, site: {} }], ['POST', '/office/fixed', { id: 'x' }], ['GET', '/office/people', undefined], ['POST', '/office/person', { id: ed.id, do: 'role', role: 'owner' }]] as const) expect([path, (await call(method, path, body, mod.cookie)).status]).toEqual([path, 403]);
    for (const [method, path, body] of [['GET', '/office/letters', undefined], ['GET', `/office/picture?id=${who}&n=0`, undefined], ['POST', '/office/letter', { id: who, do: 'drop' }], ['POST', '/office/report', { id: 1, do: 'fine' }]] as const) expect([path, (await call(method, path, body, ed.cookie)).status]).toEqual([path, 403]);
    const anyone = await signIn({ sub: '5' }); expect((await call('GET', '/office/letters', undefined, anyone.cookie)).status).toBe(403); expect((await call('GET', '/office/letters')).status).toBe(401);
  });
  test('it can be closed, and what was sent stays readable', async () => {
    const boss = await desk('owner'); await send(letter(1)); await call('PUT', '/office/site', { rev: 0, site: { off: ['feedback'] } }, boss.cookie);
    expect((await send(letter(2))).body.error).toBe('closed'); expect(await mine([secret(1)])).toHaveLength(1);
  });
});

describe('the idea board', () => {
  const key = (n: number): string => `idea${String(n).padStart(8, '0')}`;
  const idea = (n: number, more: Body = {}): Body => ({ id: key(n), kind: 'idea', title: 'อยากได้โหมดมืด', text: 'ตอนกลางคืนจอสว่างไป', named: false, ...more });
  const send = (cookie: string, n = 1, more: Body = {}): Promise<Told> => call('POST', '/ideas/send', idea(n, more), cookie);
  const list = async (q = '', cookie?: string): Promise<Body[]> => (await call('GET', `/ideas?${q}`, undefined, cookie)).body.ideas;
  const one = async (n = 1, cookie?: string): Promise<Body> => (await call('GET', `/ideas/one?id=${key(n)}`, undefined, cookie)).body;
  const want = (cookie: string, on = true, n = 1): Promise<Told> => call('POST', '/ideas/want', { id: key(n), on }, cookie);
  async function desk(role = 'mod', sub = '90'): Promise<{ cookie: string; id: string; act(body: Body): Promise<Told>; list(q?: string): Promise<Body> }> {
    const a = await signIn({ sub, given_name: 'พี่ดูแล' }); await run(`UPDATE users SET role = '${role}' WHERE id = '${a.user.id}'`);
    return { cookie: a.cookie, id: a.user.id, act: (body) => call('POST', '/office/idea', body, a.cookie), list: async (q = '') => (await call('GET', `/office/ideas?${q}`, undefined, a.cookie)).body };
  }
  test('everyone reads it, and only someone signed in writes on it', async () => {
    const a = await signIn(); expect(await list()).toEqual([]);
    for (const what of ['send', 'want', 'say', 'follow', 'report', 'seen', 'erase']) expect([what, (await call('POST', `/ideas/${what}`, idea(1))).status]).toEqual([what, 401]);
    const r = await send(a.cookie); expect(r.status).toBe(200); expect(r.body).toMatchObject({ idea: { id: key(1), votes: 1, words: 0, step: 'open', own: true, want: true, follow: true }, talk: [] });
    // Whose it is shows to nobody, unless they want that.
    const [seen] = await list(); expect(Object.keys(seen!).sort()).toEqual(['at', 'id', 'kind', 'moved', 'step', 'text', 'title', 'votes', 'words']);
    await send(a.cookie, 2, { named: true, title: 'อยากได้นกฮูก', kind: 'animal' }); expect((await one(2)).idea.name).toBe('มะลิ'); expect(JSON.stringify(await list())).not.toContain(a.user.id);
    // Sent again because the answer got lost: still one, with one vote.
    expect((await send(a.cookie)).body.idea.votes).toBe(1); expect(await list()).toHaveLength(2);
    const other = await signIn({ sub: '2' }); expect((await send(other.cookie)).status).toBe(409);
  });
  test('each person counts once, and can take it back', async () => {
    const a = await signIn(), b = await signIn({ sub: '2' }); await send(a.cookie);
    await Promise.all([want(b.cookie), want(b.cookie), want(b.cookie)]); expect((await one(1, b.cookie)).idea).toMatchObject({ votes: 2, want: true, follow: true }); expect((await one()).idea).not.toHaveProperty('want');
    expect((await want(b.cookie, false)).body.idea).toMatchObject({ votes: 1, follow: true }); await want(b.cookie, false); expect((await one()).idea.votes).toBe(1);
    await want(b.cookie); await call('DELETE', '/me', {}, b.cookie); expect((await one()).idea.votes).toBe(1);
    expect((await want(a.cookie, true, 9)).status).toBe(404);
  });
  test('refuses what does not fit, and what is private', async () => {
    const a = await signIn();
    for (const [more, error] of [[{ kind: 'bug' }, 'kind'], [{ kind: 'team' }, 'kind'], [{ title: 'ab' }, 'title'], [{ text: '' }, 'text'], [{ text: 'เขียนมาที่ me@example.com นะ' }, 'private'], [{ text: 'โทร 081-234-5678' }, 'private']] as const) expect([error, (await send(a.cookie, 1, more)).body.error]).toEqual([error, error]);
    expect((await send(a.cookie, 1, { id: 'x' })).status).toBe(404); expect(await list()).toEqual([]);
    for (let n = 1; n <= 5; n++) expect((await send(a.cookie, n)).status).toBe(200); expect((await send(a.cookie, 6)).body.error).toBe('enough');
    expect((await call('POST', '/ideas/send', idea(7), a.cookie, { Origin: 'https://evil.example' })).status).toBe(403);
  });
  test('it can be searched, sorted, and the same idea is found before it is written twice', async () => {
    const a = await signIn(), b = await signIn({ sub: '2' });
    await send(a.cookie, 1); await send(a.cookie, 2, { title: 'เพิ่มนกฮูกบนเกาะ', kind: 'animal' }); await send(a.cookie, 3, { title: '100% มืด', kind: 'look' }); await want(b.cookie, true, 2);
    const ids = async (q: string): Promise<string[]> => (await list(q)).map((i) => i.id); expect((await ids(''))[0]).toBe(key(2)); expect((await ids('sort=new')).sort()).toEqual([key(1), key(2), key(3)]);
    expect(await ids('kind=animal')).toEqual([key(2)]); expect(await ids(`q=${encodeURIComponent('นกฮูก')}`)).toEqual([key(2)]); expect(await ids('q=%25')).toEqual([key(3)]); expect(await ids('step=done')).toEqual([]); expect(await ids('step=on')).toHaveLength(3); expect(await ids("sort=x'&kind=x&from=x")).toHaveLength(3);
    const near = async (q: string): Promise<string[]> => (await call('GET', `/ideas/near?q=${encodeURIComponent(q)}`)).body.ideas.map((i: Body) => i.id); expect(await near('นกฮูก')).toEqual([key(2)]); expect(await near('โหมดมืด กลางคืน')).toEqual([key(1)]); expect(await near('')).toEqual([]); expect(await near('% _')).toEqual([]);
    await run(`INSERT INTO ideas (id, at, user, kind, title, text, moved) SELECT 'many' || value || '00000000', value, '${a.user.id}', 'other', 'x', 'x', value FROM json_each('[${Array.from({ length: 25 }, (_, i) => i + 10).join()}]')`);
    const first = (await call('GET', '/ideas')).body, next = (await call('GET', '/ideas?from=20')).body; expect([first.ideas.length, first.more, next.ideas.length, next.more]).toEqual([20, true, 8, false]);
  });
  test('people talk under it, and hear when it moves', async () => {
    const a = await signIn(), b = await signIn({ sub: '2', given_name: 'ส้ม' }), d = await desk(); await send(a.cookie);
    const say = (cookie: string, text: string, named = false): Promise<Told> => call('POST', '/ideas/say', { id: key(1), text, named }, cookie);
    expect((await say(b.cookie, 'เอาด้วย', true)).body).toMatchObject({ idea: { words: 1, votes: 1, follow: true }, talk: [{ text: 'เอาด้วย', name: 'ส้ม', own: true }] }); await say(a.cookie, 'ขอบคุณ');
    expect((await one()).talk.map((w: Body) => w.name)).toEqual(['ส้ม', undefined]); expect((await say(b.cookie, 'ทักมา me@example.com')).body.error).toBe('private');
    const mine = async (c: string): Promise<Body[]> => (await call('GET', '/ideas/mine', undefined, c)).body.ideas; expect((await mine(b.cookie)).map((i) => !!i.fresh)).toEqual([false]);
    await new Promise((r) => setTimeout(r, 5)); await d.act({ id: key(1), do: 'step', step: 'plan' }); await d.act({ id: key(1), do: 'say', text: 'จะทำในรอบหน้า' });
    expect(await mine(b.cookie)).toMatchObject([{ step: 'plan', fresh: true }]); expect((await one()).talk.at(-1)).toMatchObject({ team: true, text: 'จะทำในรอบหน้า' }); expect(JSON.stringify(await one())).not.toContain('พี่ดูแล');
    await call('POST', '/ideas/seen', { id: key(1) }, b.cookie); expect((await mine(b.cookie))[0]).not.toHaveProperty('fresh'); expect((await mine(a.cookie))[0]!.fresh).toBe(true);
    await call('POST', '/ideas/follow', { id: key(1), on: false }, b.cookie); expect(await mine(b.cookie)).toEqual([]);
    // One's own words can go, someone else's and the team's cannot.
    const { talk } = await one(), wipe = (c: string, word: number): Promise<Told> => call('POST', '/ideas/erase', { word }, c); expect((await wipe(a.cookie, talk[0].id)).status).toBe(404); expect((await wipe(d.cookie, talk[2].id)).status).toBe(404); expect((await wipe(b.cookie, talk[0].id)).status).toBe(200);
    expect((await call('POST', '/ideas/erase', { id: key(1) }, b.cookie)).status).toBe(404); expect((await call('POST', '/ideas/erase', { id: key(1) }, a.cookie)).status).toBe(200); expect(await list()).toEqual([]);
    expect((await call('GET', `/ideas/one?id=${key(1)}`)).status).toBe(404);
  });
  test('two that ask for the same become one, and nobody counts twice', async () => {
    const [a, b, c] = [await signIn(), await signIn({ sub: '2' }), await signIn({ sub: '3' })], d = await desk();
    await send(a.cookie, 1); await send(b.cookie, 2, { title: 'ธีมกลางคืน' }); await want(c.cookie, true, 1); await want(c.cookie, true, 2); await call('POST', '/ideas/say', { id: key(2), text: 'ช่วยหน่อย' }, c.cookie);
    expect((await d.act({ id: key(2), do: 'join', to: key(2) })).status).toBe(409); expect((await d.act({ id: key(2), do: 'join', to: key(1) })).status).toBe(200);
    expect(await list()).toMatchObject([{ id: key(1), votes: 3, words: 1 }]); expect((await one(2)).idea.id).toBe(key(1)); expect((await call('GET', '/ideas/mine', undefined, b.cookie)).body.ideas).toMatchObject([{ id: key(1), fresh: true }]);
    expect((await d.act({ id: key(1), do: 'join', to: key(2) })).status).toBe(409); expect((await want(b.cookie, true, 2)).status).toBe(200); expect((await list())[0]!.votes).toBe(3);
    // When the one it went to is gone, it is there on its own again.
    await d.act({ id: key(1), do: 'drop' }); expect(await list()).toMatchObject([{ id: key(2), votes: 0 }]);
  });
  test('what is done takes no more votes, and a note from the team none at all', async () => {
    const a = await signIn(), b = await signIn({ sub: '2' }), d = await desk(); await send(a.cookie); await d.act({ id: key(1), do: 'step', step: 'done' });
    expect((await want(b.cookie)).body.idea.votes).toBe(1);
    const { id } = (await d.act({ do: 'post', title: 'เขียนกันได้เลย', text: 'ทุกคนอ่านได้นะ' })).body; expect(await list()).toMatchObject([{ id, kind: 'team', pinned: true }, { id: key(1) }]); expect((await list())[0]).not.toHaveProperty('name');
    expect((await call('POST', '/ideas/want', { id }, b.cookie)).body.idea.votes).toBe(0); expect((await call('POST', '/ideas/say', { id, text: 'เย้เย้' }, b.cookie)).status).toBe(404);
    for (const bad of [{ do: 'step', step: 'x' }, { do: 'say', text: '' }, { do: 'x' }, { do: 'wipe' }]) expect((await d.act({ id: key(1), ...bad })).status).toBe(400);
  });
  test('a report reaches the office, which can take it down and stop who wrote it', async () => {
    const a = await signIn(), b = await signIn({ sub: '2' }), d = await desk(); await send(a.cookie); await call('POST', '/ideas/say', { id: key(1), text: 'คำหยาบ' }, a.cookie);
    const word = (await one()).talk[0].id; expect((await call('POST', '/ideas/report', { id: key(1), why: 'x' }, b.cookie)).status).toBe(400); expect((await call('POST', '/ideas/report', { word, why: 'rude' }, a.cookie)).status).toBe(404);
    for (let n = 0; n < 2; n++) expect((await call('POST', '/ideas/report', { word, why: 'rude' }, b.cookie)).status).toBe(200); await call('POST', '/ideas/report', { id: key(1), why: 'spam' }, b.cookie);
    const { reports } = (await call('GET', '/office', undefined, d.cookie)).body; expect(reports.map((r: Body) => [r.kind, r.text]).sort()).toEqual([['idea', 'อยากได้โหมดมืด\nตอนกลางคืนจอสว่างไป'], ['word', 'คำหยาบ']]);
    const w = reports.find((r: Body) => r.kind === 'word'); expect((await call('POST', '/office/report', { id: w.id, do: 'mute' }, d.cookie)).status).toBe(200);
    expect((await one()).talk).toEqual([]); expect((await send(a.cookie, 2)).body.error).toBe('muted'); expect((await d.list()).ideas[0]).toMatchObject({ who: 'มะลิ', muted: true });
  });
  test('only those who look after people tend it, and it can be closed', async () => {
    const a = await signIn(), ed = await desk('editor', '92'), boss = await desk('owner', '91'); await send(a.cookie);
    for (const c of [a, ed]) { expect((await call('GET', '/office/ideas', undefined, c.cookie)).status).toBe(403); expect((await call('POST', '/office/idea', { id: key(1), do: 'drop' }, c.cookie)).status).toBe(403); }
    await call('PUT', '/office/site', { rev: 0, site: { off: ['ideas'] } }, boss.cookie); expect((await send(a.cookie, 2)).body.error).toBe('closed'); expect((await want(boss.cookie)).body.error).toBe('closed'); expect(await list()).toHaveLength(1);
    expect((await call('POST', '/ideas/erase', { id: key(1) }, a.cookie)).status).toBe(200);
  });
});

describe('a notice when the page is closed', () => {
  const at_ = (path: string): string => `http://127.0.0.1:${(knocks.address() as AddressInfo).port}${path}`, set = (address: unknown, ms: unknown = 0) => call('POST', '/push/set', { address, in: ms });
  /** One run of the clock that looks once and does not wait for the next minute. */
  const minute = () => server.getWorker().scheduled({ cron: '* * * * *', scheduledTime: new Date(Date.now() - 60_000) } as never);
  const soon = () => run('UPDATE calls SET at = at - 5000'), left = async (): Promise<number> => ((await (((await server.getWorker().getEnv()) as { DB: { prepare(q: string): { first<T>(): Promise<T> } } }).DB.prepare('SELECT COUNT(*) AS n FROM calls').first<{ n: number }>())).n);
  beforeEach(() => { heard = []; answer = 201; });
  test('goes out once at the end of the round, empty, with a signature the browser can check', async () => {
    const { key: open } = (await call('GET', '/push/key')).body; expect((await call('GET', '/push/key')).body.key).toBe(open);
    expect((await set(at_('/a'), 60_000)).status).toBe(200); await minute(); expect(heard).toEqual([]);
    // Another round takes the place of the first.
    await set(at_('/a')); expect(await left()).toBe(1); await minute(); expect(heard).toEqual([]);
    await soon(); await minute(); await minute();
    expect(heard).toMatchObject([{ path: '/a', ttl: '600', length: 0 }]); expect(await left()).toBe(0);
    const [, token_, k] = /^vapid t=([^,]+), k=(.+)$/.exec(heard[0]!.auth)!, [head, claim, sign] = token_!.split('.');
    expect(k).toBe(open); expect(JSON.parse(Buffer.from(claim!, 'base64url').toString())).toMatchObject({ aud: at_(''), sub: 'https://palisle.blurdec.homes' });
    const key_ = await crypto.subtle.importKey('raw', Buffer.from(open, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key_, Buffer.from(sign!, 'base64url'), new TextEncoder().encode(`${head}.${claim}`))).toBe(true);
  });
  test('is taken back when the round stops, and one that is far too late is not sent', async () => {
    await set(at_('/a')); expect((await call('POST', '/push/drop', { address: at_('/a') })).status).toBe(200);
    await set(at_('/b')); await run('UPDATE calls SET at = at - 3600000'); await minute(); expect(heard).toEqual([]); expect(await left()).toBe(0);
  });
  test('one that is refused does not hold up the others', async () => {
    answer = 410; for (const p of ['/a', '/b', '/c']) await set(at_(p)); await soon(); await minute(); expect(heard.map((h) => h.path).sort()).toEqual(['/a', '/b', '/c']); expect(await left()).toBe(0);
  });
  test('knocks at push services only, and nowhere else', async () => {
    for (const bad of ['http://127.0.0.1:1/x', 'https://evil.example/x', 'http://web.push.apple.com/x', 'https://web.push.apple.com.evil.example/', 'https://notify.windows.com.evil.example/', 'http://a.notify.windows.com/', 'https://u:p@web.push.apple.com/', 'file:///etc/passwd', '', 5, null, `https://web.push.apple.com/${'x'.repeat(1000)}`]) expect([bad, (await set(bad)).status]).toEqual([bad, 400]);
    for (const good_ of ['https://web.push.apple.com/abc', 'https://sg2p.notify.windows.com/w/?token=x']) expect((await set(good_, 1000)).status).toBe(200);
    for (const ms of [-1, 1.5, '5', 7 * 3_600_000, undefined]) expect((await call('POST', '/push/set', { address: at_('/a'), in: ms })).status).toBe(400);
    expect((await call('POST', '/push/set', { address: at_('/a'), in: 0 }, undefined, { Origin: 'https://evil.example' })).status).toBe(403);
  });
  test('the secret half never leaves the server', async () => { const r = await call('GET', '/push/key'); expect(Object.keys(r.body)).toEqual(['key']); expect(Buffer.from(r.body.key, 'base64url')).toHaveLength(65); });
});

describe('the list for an app', () => {
  const T = (n: number): string => String(n).padStart(32, 'a'), join = (n: number, email: string, more: Body = {}, cookie?: string) => call('POST', '/waiting/join', { ticket: T(n), email, phone: 'ios', beta: true, yes: true, ...more }, cookie), mine = async (n: number, cookie?: string) => (await call('POST', '/waiting/mine', { ticket: T(n) }, cookie)).body.mine;
  const boss = async (): Promise<string> => { const a = await signIn({ sub: '91' }); await run(`UPDATE users SET role = 'owner' WHERE id = '${a.user.id}'`); return a.cookie; };
  test('takes an address once, and the one who gave it can change it or leave', async () => {
    expect((await join(1, ' Me@Mail.Example ')).status).toBe(200); expect(await mine(1)).toEqual({ email: 'me@mail.example', phone: 'ios', beta: true });
    await join(1, 'me@mail.example', { phone: 'both', beta: false }); expect(await mine(1)).toEqual({ email: 'me@mail.example', phone: 'both', beta: false });
    await join(1, 'new@mail.example'); const owner = await boss(); expect((await call('GET', '/office/waiting', undefined, owner)).body).toMatchObject({ rows: [{ email: 'new@mail.example' }], sums: { n: 1, ios: 1, android: 0, beta: 1 }, more: false });
    await call('POST', '/waiting/leave', { ticket: T(1) }); expect(await mine(1)).toBeNull();
  });
  test('does not say whether an address is there, and leaves the one of someone else alone', async () => {
    await join(1, 'me@mail.example'); const other = await join(2, 'me@mail.example', { phone: 'android' }), fresh = await join(3, 'you@mail.example');
    expect([other.status, other.body]).toEqual([fresh.status, fresh.body]); expect(await mine(2)).toBeNull(); expect((await mine(1)).phone).toBe('ios');
  });
  test('needs a real address, a kind of phone and a yes', async () => {
    for (const [email, more, why] of [['nope', {}, 'email'], ['a@b', {}, 'email'], ['a b@c.co', {}, 'email'], ['a@b.co', { phone: 'nokia' }, 'phone'], ['a@b.co', { yes: undefined }, 'yes'], ['a@b.co', { ticket: 'x' }, 'ticket']] as const) expect((await join(1, email, more)).body.error).toBe(why);
  });
  test('follows an account, and goes with it', async () => {
    const a = await signIn(); await join(1, 'me@mail.example', {}, a.cookie); expect((await mine(9, a.cookie)).email).toBe('me@mail.example');
    await call('DELETE', '/me', {}, a.cookie); expect(await mine(1)).toBeNull();
  });
  test('only the owner reads it, and it can be closed while leaving still works', async () => {
    await join(1, 'me@mail.example'); const owner = await boss(), a = await signIn();
    for (const role of ['', 'mod', 'editor']) { await run(`UPDATE users SET role = '${role}' WHERE id = '${a.user.id}'`); expect((await call('GET', '/office/waiting', undefined, a.cookie)).status).toBe(403); expect((await call('POST', '/office/waiting', { email: 'me@mail.example' }, a.cookie)).status).toBe(403); }
    await call('PUT', '/office/site', { rev: 0, site: { off: ['waiting', 'push'] } }, owner); expect((await join(2, 'you@mail.example')).body.error).toBe('closed'); expect((await call('GET', '/push/key')).body.error).toBe('closed');
    expect((await call('POST', '/office/waiting', { email: 'me@mail.example' }, owner)).status).toBe(200); expect(await mine(1)).toBeNull();
    const { book } = (await call('GET', '/office', undefined, owner)).body; expect(JSON.stringify(book)).not.toContain('me@mail');
    expect((await call('POST', '/waiting/leave', { ticket: T(1) })).status).toBe(200);
  });
});

describe('counting how the site is used', () => {
  const today = (): string => new Date().toISOString().slice(0, 10), say = (counts: unknown, day = today()) => call('POST', '/tally', { day, counts });
  test('adds up what pages say, and only the office reads it', async () => {
    for (let i = 0; i < 2; i++) expect((await say({ day: 1, 'use:shop': 1, 'round:done': 2, 'round:min': 50, 'use:nothing': 4 })).body).toEqual({});
    const a = await signIn(); expect((await call('GET', '/office/numbers', undefined, a.cookie)).status).toBe(403);
    await run(`UPDATE users SET role = 'mod' WHERE id = '${a.user.id}'`); expect((await call('GET', '/office/numbers', undefined, a.cookie)).status).toBe(403);
    await run(`UPDATE users SET role = 'editor' WHERE id = '${a.user.id}'`);
    const { rows, letters, waiting } = (await call('GET', '/office/numbers', undefined, a.cookie)).body;
    expect(Object.fromEntries(rows.map((r: Body) => [r.name, r.n]))).toEqual({ day: 2, 'use:shop': 2, 'round:done': 4, 'round:min': 100 }); expect([letters, waiting]).toEqual([[], { n: 0, fresh: 0 }]);
  });
  test('refuses days that are nobody\'s today, and calls from other sites', async () => {
    expect((await say({ day: 1 }, '2020-01-01')).status).toBe(400); expect((await say({ day: 1 }, 'x')).status).toBe(400);
    expect((await call('POST', '/tally', { day: today(), counts: { day: 1 } }, undefined, { Origin: 'https://elsewhere.example' })).status).toBe(403);
  });
});

describe('whether the site works', () => {
  const minute = (n: number) => server.getWorker().scheduled({ cron: '* * * * *', scheduledTime: new Date(Math.floor(Date.now() / 86_400_000) * 86_400_000 + n * 60_000 - 86_400_000) } as never);
  test('says nothing until it has looked, and then what it found', async () => {
    expect((await call('GET', '/status')).body).toMatchObject({ parts: [], incidents: [], off: [] });
    await minute(3); expect((await call('GET', '/status')).body.parts).toEqual([]);
    await minute(5); await minute(10);
    const { parts } = (await call('GET', '/status')).body; expect(parts.map((p: Body) => [p.part, p.last, p.days.length, p.days[0].ok + p.days[0].slow]).sort()).toEqual([['bell', 'ok', 1, 2], ['data', 'ok', 1, 2], ['files', 'ok', 1, 2], ['login', 'ok', 1, 2]]);
  });
  test('sees a notice that nobody sent', async () => {
    await run(`INSERT INTO calls (id, address, at) VALUES ('x', 'http://127.0.0.1:1/', ${Date.now() - 300_000})`);
    await minute(5); const { parts } = (await call('GET', '/status')).body; expect(parts.find((p: Body) => p.part === 'bell').last).toBe('bad');
  });
  test('throws away what is too old once a day', async () => {
    await run("INSERT INTO tally VALUES ('2020-01-01', 'day', 5)"); await run("INSERT INTO health (day, part, at, last) VALUES ('2020-01-01', 'data', 0, 'ok')");
    await minute(0); const db = ((await server.getWorker().getEnv()) as { DB: { prepare(q: string): { first<T>(): Promise<T | null> } } }).DB;
    expect(await db.prepare("SELECT (SELECT COUNT(*) FROM tally) AS a, (SELECT COUNT(*) FROM health WHERE day < '2021') AS b").first()).toEqual({ a: 0, b: 0 });
  });
  test('the office writes what happened, and everyone can read it', async () => {
    const a = await signIn(), put = (more: object = {}, id = 'abcdefgh') => call('POST', '/office/incident', { id, do: 'put', incident: { title: 'บันทึกช้า', body: 'กำลังแก้อยู่', part: 'data', began: Date.now() - 60_000, ...more } }, a.cookie);
    expect((await put()).status).toBe(403); await run(`UPDATE users SET role = 'editor' WHERE id = '${a.user.id}'`);
    expect((await put()).status).toBe(200); expect((await put({ title: '' })).status).toBe(400); expect((await put({}, 'x')).status).toBe(400);
    expect((await call('GET', '/status')).body.incidents).toMatchObject([{ id: 'abcdefgh', title: 'บันทึกช้า', part: 'data' }]); expect(JSON.stringify((await call('GET', '/status')).body)).not.toContain(a.user.id);
    await put({ ended: Date.now() - 1000 }); expect((await call('GET', '/status')).body.incidents[0].ended).toBeGreaterThan(0);
    await call('POST', '/office/incident', { id: 'abcdefgh', do: 'drop' }, a.cookie); expect((await call('GET', '/status')).body.incidents).toEqual([]);
  });
  test('says when something is closed on purpose', async () => {
    const a = await signIn(); await run(`UPDATE users SET role = 'owner' WHERE id = '${a.user.id}'`); await call('PUT', '/office/site', { rev: 0, site: { off: ['push', 'ideas'] } }, a.cookie);
    expect((await call('GET', '/status')).body.off).toEqual(['bell']);
  });
});

describe('errors from pages', () => {
  const tell = (body: unknown, ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.2 Mobile/15E148 Safari/604.1') => call('POST', '/fault', body, undefined, { 'User-Agent': ua });
  test('the same one counts up, and only the kind of browser is kept', async () => {
    const a = await signIn(); await run("UPDATE users SET role = 'editor'");
    const one = { text: 'TypeError: x is not a function', place: 'index-a.js:1:2' };
    expect([(await tell(one)).status, (await tell(one)).status, (await tell(one, 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36')).status, (await tell({ text: '' })).status]).toEqual([200, 200, 200, 400]);
    const { faults } = (await call('GET', '/office', undefined, a.cookie)).body as { faults: Body[] };
    expect(faults.map((f) => [f.browser, f.count]).sort()).toEqual([['Android 16 · Chrome 143', 1], ['iPhone 19.2 · Safari 19', 2]]);
    expect(Object.keys(faults[0]!).sort()).toEqual(['browser', 'count', 'first', 'id', 'last', 'place', 'text']);
    expect((await call('POST', '/office/fixed', { id: faults[0]!.id }, a.cookie)).status).toBe(200);
    expect((await call('GET', '/office', undefined, a.cookie)).body).toMatchObject({ faults: [{ id: faults[1]!.id }], book: [{ what: 'fixed' }] });
  });
  test('only from our own pages', async () => { expect((await call('POST', '/fault', { text: 'x' }, undefined, { Origin: 'https://evil.example' })).status).toBe(403); });
});

describe('premium sandbox', () => {
  test('keeps prices private and records sandbox payments without issuing paid access', async () => {
    const owner = await signIn({ sub: '8101' }), tester = await signIn({ sub: '8102' }), outsider = await signIn({ sub: '8103' });
    await run(`UPDATE users SET role='owner' WHERE id='${owner.user.id}'`);
    const admin = (body: Body) => call('POST','/office/premium',body,owner.cookie);
    const preview = (cookie?: string) => call('GET','/premium/preview',undefined,cookie);
    const sandbox = (body: Body, cookie = tester.cookie) => call('POST','/premium/sandbox',body,cookie);
    expect((await preview()).status).toBe(401);
    expect((await preview(outsider.cookie)).status).toBe(404);
    expect((await call('GET','/office/premium',undefined,tester.cookie)).status).toBe(403);
    expect((await call('POST','/office/premium',{action:'settings',preview:true,salesRequested:true},owner.cookie,{Origin:'https://wrong.example'})).status).toBe(403);
    expect((await admin({action:'tester',user:tester.user.id,enabled:true})).status).toBe(200);
    expect((await preview(tester.cookie)).status).toBe(404);
    expect((await admin({action:'settings',preview:true,salesRequested:true})).body.live).toBe(false);
    expect((await admin({action:'product',id:'island-plus',name:'Island Plus',kind:'membership',tier:'island-plus',enabled:true})).status).toBe(200);
    expect((await admin({action:'price',id:'plus-test',product:'island-plus',period:1,amount:5900,enabled:true})).status).toBe(200);
    expect((await admin({action:'price',id:'plus-test',product:'island-plus',period:1,amount:1,enabled:true})).status).toBe(409);
    const purchase = {action:'simulate',id:'my-order',price:'plus-test',amount:1,user:owner.user.id,environment:'live'};
    expect((await sandbox(purchase,outsider.cookie)).status).toBe(404);
    const pair = await Promise.all([sandbox(purchase),sandbox(purchase)]);
    expect(pair.map(a => a.status)).toEqual([200,200]);
    expect(pair[0]!.body.order).toBe(pair[1]!.body.order);
    const snapshot = (await call('GET','/office/premium',undefined,owner.cookie)).body;
    expect(snapshot.orders).toEqual([expect.objectContaining({minor_units:5900,environment:'sandbox',user_id:tester.user.id})]);
    expect(snapshot.payments).toEqual([expect.objectContaining({minor_units:5900,provider:'sandbox'})]);
    expect((await preview(tester.cookie)).body).toMatchObject({tier:'free',betaTier:'island-plus',live:false});
    const renew = {action:'renew',subscription:'my-order',id:'next-period'};
    expect((await sandbox(renew)).status).toBe(200);
    expect((await sandbox(renew)).status).toBe(200);
    expect((await sandbox({action:'cancel',id:'my-order'})).status).toBe(200);
    expect((await sandbox({...renew,id:'no-more'})).status).toBe(409);
    expect((await preview(tester.cookie)).body.betaTier).toBe('island-plus');
    expect((await sandbox({action:'refund',id:'my-order'})).status).toBe(200);
    expect((await sandbox({action:'restore'})).body).toMatchObject({tier:'free',betaTier:null});
    expect((await preview(outsider.cookie)).status).toBe(404);
  });

  test('separates time-limited beta codes from permanent Early Islander awards', async () => {
    const owner = await signIn({sub:'8111'}), tester = await signIn({sub:'8112'}), second = await signIn({sub:'8113'});
    await run(`UPDATE users SET role='owner' WHERE id='${owner.user.id}'`);
    const admin = (body: Body) => call('POST','/office/premium',body,owner.cookie);
    const now = Date.now();
    await admin({action:'settings',preview:true,salesRequested:false});
    for (const person of [tester,second]) await admin({action:'tester',user:person.user.id,enabled:true});
    await admin({action:'product',id:'early-islander',name:'Early Islander',kind:'badge',enabled:true});
    expect((await admin({action:'grant',id:'launch-badge',user:tester.user.id,product:'early-islander',days:1,award:true})).status).toBe(200);
    expect((await admin({action:'offer',id:'one-code',kind:'redeem',product:'early-islander',code:'TEST-EARLY-001',start:now-1000,end:now+60000,max:1,enabled:true})).status).toBe(200);
    const claim = {action:'redeem',code:'TEST-EARLY-001'};
    expect((await call('POST','/premium/sandbox',claim,tester.cookie)).status).toBe(200);
    expect((await call('POST','/premium/sandbox',claim,tester.cookie)).status).toBe(200);
    expect((await call('POST','/premium/sandbox',claim,second.cookie)).status).toBe(409);
    const path = '/premium/preview';
    expect((await call('GET',path,undefined,tester.cookie)).body.entitlements).toEqual(expect.arrayContaining([
      expect.objectContaining({source:'award',ends_at:null}),
      expect.objectContaining({source:'beta',ends_at:expect.any(Number)}),
    ]));
    await run(`UPDATE commerce_entitlements SET starts_at=${now-2000},ends_at=${now-1000} WHERE source='beta'`);
    expect((await call('GET',path,undefined,tester.cookie)).body.entitlements).toEqual([
      expect.objectContaining({source:'award',ends_at:null}),
    ]);
  });
});

test('awards Early Islander once within the two calendar months in Bangkok', async () => {
  const owner = await signIn({sub:'8201'}), early = await signIn({sub:'8202'}), late = await signIn({sub:'8203'});
  await run(`UPDATE users SET role='owner' WHERE id='${owner.user.id}'`);
  const admin = (day:string) => call('POST','/office/premium',{action:'launch',day},owner.cookie);
  expect((await admin('2025-02-30')).status).toBe(400);
  const start = Date.parse('2025-01-30T17:00:00Z');
  const end = Date.parse('2025-03-30T17:00:00Z');
  await run(`UPDATE users SET created=${start} WHERE id='${early.user.id}'; UPDATE users SET created=${end} WHERE id='${late.user.id}'`);
  expect((await call('GET','/me',undefined,early.cookie)).body.user).not.toHaveProperty('earlyIslander');
  expect((await admin('2025-01-31')).status).toBe(200);
  expect((await admin('2025-02-01')).status).toBe(409);
  expect((await call('GET','/me',undefined,late.cookie)).body.user).not.toHaveProperty('earlyIslander');
  const checked = await Promise.all([call('GET','/me',undefined,early.cookie),call('GET','/me',undefined,early.cookie)]);
  expect(checked.every(r=>r.body.user.earlyIslander===true)).toBe(true);
  const desk = (await call('GET','/office/premium',undefined,owner.cookie)).body;
  expect(desk.launch).toEqual({starts_at:start,ends_at:end});
  expect(desk.entitlements).toEqual([expect.objectContaining({source:'award',ends_at:null,user_id:early.user.id})]);
});

describe('Shell Club', () => {
  type Db = { prepare(q: string): { bind(...a: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> }; run(): Promise<unknown>; first<T>(): Promise<T | null> } };
  const db = async (): Promise<Db> => ((await server.getWorker().getEnv()) as { DB: Db }).DB, ALL = ['codes', 'mail', 'sea', 'pal', 'day', 'week', 'once', 'fest'];
  const bkk = (t: number): string => new Date(t + 7 * 3_600_000).toISOString().slice(0, 10), HOUR = 3_600_000;
  const n = async (q: string): Promise<number> => (await (await db()).prepare(q).first<{ n: number }>())!.n;
  /** An owner with the club open, and what else the office set. */
  async function boss(club: Body = {}): Promise<string> {
    const o = await signIn({ sub: '9000', given_name: 'เจ้าของ' });
    await (await db()).prepare("UPDATE users SET role = 'owner' WHERE id = ?").bind(o.user.id).run();
    const { rev, site } = (await call('GET', '/office', undefined, o.cookie)).body;
    expect((await call('PUT', '/office/site', { rev, site: { ...site, club: { on: ALL, ...club } } }, o.cookie)).status).toBe(200);
    return o.cookie;
  }
  /** Rounds that end `ago` minutes back, each of `min`. */
  const focus = async (cookie: string, list: [ago: number, min: number, job?: string, sub?: string][], things: unknown[] = []): Promise<Body> => { const now = Date.now(); return (await call('POST', '/sync', { cursor: 0, seen: 0, things, rounds: list.map(([ago, min, job = '', sub = '']) => { const at = now - ago * 60_000; return [at, new Date(at).toISOString().slice(0, 10), min, sub, 0, job]; }) }, cookie)).body; };
  const see = async (cookie: string): Promise<Body> => { const r = await call('GET', '/club', undefined, cookie); expect(r.status).toBe(200); return r.body.club as Body; };
  const give = { shells: 40, goods: [], badge: '', starts: 1.7e12, ends: Date.now() + 9 * DAY };
  const sent = async (o: string, more: Body = {}): Promise<Told> => call('POST', '/office/club/mail', { id: Math.random().toString(36).slice(2, 14).padEnd(12, '0'), title: 'ขอบคุณ', body: 'จากทีมเกาะ', art: 'gift', ...give, for: { kind: 'all' }, sure: (await call('POST', '/office/club/count', { for: more.for ?? { kind: 'all' }, starts: more.starts ?? give.starts }, o)).body.n, ...more }, o);
  const made = async (o: string, more: Body = {}): Promise<Told> => call('POST', '/office/club/code', { name: 'ฤดูร้อน', code: 'SUMMER-27', ...give, most: 100, each: 1, for: { kind: 'all' }, sure: (await call('POST', '/office/club/count', { for: more.for ?? { kind: 'all' } }, o)).body.n, ...more }, o);

  test('is closed until the owner opens it, and needs an account', async () => {
    const { cookie } = await signIn();
    expect((await call('GET', '/club')).status).toBe(401);
    const s = await see(cookie); for (const k of ['sea', 'pal', 'day3', 'week3', 'once', 'fests', 'mail', 'codes']) expect([k, s[k]]).toEqual([k, undefined]);
    for (const [path, body] of [['take', { source: 'once', ref: 'tour', key: '1' }], ['sea', { id: 0 }], ['pal', {}], ['code', { code: 'SUMMER27' }], ['mail', { all: true }]] as const) expect([path, (await call('POST', `/club/${path}`, body, cookie)).status]).toEqual([path, 503]);
    expect((await call('POST', '/club/pal', {}, cookie, { Origin: 'https://evil.example' })).status).toBe(403);
  });
  test('only an owner hands anything out, at every door', async () => {
    const o = await boss(), { cookie, user } = await signIn({ sub: '2' });
    const doors = [['GET', '/office/club'], ['GET', '/office/club/book'], ['GET', '/office/club/codes?lot=x'], ['GET', `/office/club/person?id=${user.id}`], ['POST', '/office/club/count'], ['POST', '/office/club/code'], ['POST', '/office/club/mail'], ['POST', '/office/club/stop']] as const;
    for (const role of ['', 'mod', 'editor']) {
      await (await db()).prepare('UPDATE users SET role = ? WHERE id = ?').bind(role, user.id).run();
      for (const [m, p] of doors) expect([role, p, (await call(m, p, { for: { kind: 'all' } }, cookie)).status]).toEqual([role, p, 403]);
    }
    for (const [m, p] of doors) expect([p, (await call(m, p)).status]).toEqual([p, 401]);
    // An editor saves the site, and the club stays as the owner left it.
    const { rev, site } = (await call('GET', '/office', undefined, cookie)).body, r = await call('PUT', '/office/site', { rev, site: { ...site, off: ['ideas'], club: { on: [], rates: { cap: 500 } } } }, cookie);
    expect([r.status, r.body.site.off, r.body.site.club.on.length, r.body.site.club.rates]).toEqual([200, ['ideas'], 8, {}]);
    expect((await call('GET', '/office/club', undefined, o)).status).toBe(200);
  });
  test('what a browser says it was paid counts for nothing', async () => {
    await boss(); const { cookie } = await signIn();
    await call('POST', '/sync', { cursor: 0, seen: 0, things: [['pay:mail:x', { p: { 1: 9999 } }, Date.now()], ['buy:abc', { g: 'tub', p: economy.prices.tub }, Date.now()]] }, cookie);
    expect(await n("SELECT COUNT(*) AS n FROM things WHERE name LIKE 'pay:%' OR name LIKE 'buy:%'")).toBe(0);
  });
  test('a job of the day is paid once, however many ask together', async () => {
    await boss(); const { cookie } = await signIn(), day = bkk(Date.now());
    // Early in the morning in Bangkok there is no room for 25 minutes yet: the day is set back then.
    await focus(cookie, [[1, 25]]);
    const s = await see(cookie), t = (s.day3 as Body[]).find((x) => x.key === 'f25')!; expect(s.day3).toHaveLength(4); expect([t.have, t.need, t.pay]).toEqual([25, 25, 10]);
    const other = (await signIn()).cookie, all = await Promise.all(Array.from({ length: 8 }, (_, i) => call('POST', '/club/take', { source: 'day', ref: day, key: 'f25' }, i % 2 ? cookie : other)));
    expect(all.map((r) => r.status).sort()).toEqual([200, ...Array(7).fill(409)]); expect(all.find((r) => r.status === 200)!.body.got).toEqual({ shells: 10, goods: [], badge: '' });
    expect(await n('SELECT COUNT(*) AS n FROM club_pays')).toBe(1);
    // It comes to every device, and pays for something in the shop: 25 for the time, 10 for the first round, and 10 from the club.
    const got = await focus(other, []); expect((got.things as unknown[][]).filter((x) => String(x[0]).startsWith('pay:')).map((x) => [x[0], x[1]])).toEqual([[`pay:day:${day}`, { p: { f25: 10 }, g: {}, b: {} }]]);
    // Not done, not there, not today.
    for (const [b, status] of [[{ source: 'day', ref: day, key: 'all' }, 409], [{ source: 'day', ref: '2026-01-01', key: 'f25' }, 404], [{ source: 'day', ref: day, key: 'nope' }, 404], [{ source: 'mail', ref: 'x', key: '1' }, 400]] as const) expect((await call('POST', '/club/take', b, cookie)).status).toBe(status);
  });
  test('the board and the beach do not change when someone asks again', async () => {
    await boss(); const { cookie } = await signIn(), a = await see(cookie), b = await see((await signIn()).cookie);
    expect(b.sea).toEqual(a.sea); expect((b.day3 as Body[]).map((t) => t.key)).toEqual((a.day3 as Body[]).map((t) => t.key)); expect(b.week3).toEqual(a.week3);
    expect(a.sea.length).toBeGreaterThanOrEqual(3); expect(a.sea.length).toBeLessThanOrEqual(5); expect(a.sea.every((x: Body) => x.at >= 0 && x.at <= 1 && x.shells === undefined)).toBe(true);
    const day = a.day as string, picks = await Promise.all([0, 0, 0, 1].map((id) => call('POST', '/club/sea', { id, day }, cookie)));
    expect(picks.map((r) => r.status).sort()).toEqual([200, 200, 409, 409]);
    for (const p of picks) if (p.status === 200) { expect(p.body.got.shells).toBeGreaterThanOrEqual(1); expect(p.body.got.shells).toBeLessThanOrEqual(3); }
    expect((await call('POST', '/club/sea', { id: 9, day }, cookie)).status).toBe(404); expect((await call('POST', '/club/sea', { id: 2, day: '2026-01-01' }, cookie)).status).toBe(404);
    expect((await see(cookie)).sea.filter((x: Body) => x.shells).length).toBe(2);
  });
  test('the small things of a day stop at the limit', async () => {
    await boss({ rates: { cap: 4, seaLow: 3, seaHigh: 3 } }); const { cookie } = await signIn(), { day } = await see(cookie);
    const got = []; for (const id of [0, 1, 2]) got.push(await call('POST', '/club/sea', { id, day }, cookie));
    expect(got.map((r) => [r.status, r.body.got?.shells ?? r.body.error])).toEqual([[200, 3], [200, 1], [409, 'cap']]); expect((await see(cookie)).cap).toEqual({ most: 4, got: 4 });
  });
  test('the companion brings something after a long enough round, a few times a day', async () => {
    await boss({ rates: { palLuck: 100, cap: 500 } }); const { cookie } = await signIn(), day = bkk(Date.now());
    expect((await call('POST', '/club/pal', {}, cookie)).status).toBe(409);
    await focus(cookie, [[1, 20], [22, 20], [43, 20], [64, 5]]); const today = await n(`SELECT COUNT(*) AS n FROM rounds WHERE min = 20 AND date(at / 1000 + 25200, 'unixepoch') = '${day}'`);
    expect((await see(cookie)).pal).toEqual({ ready: Math.min(2, today), left: 2 });
    const all = await Promise.all(Array.from({ length: 6 }, () => call('POST', '/club/pal', {}, cookie))), good = all.filter((r) => r.status === 200);
    expect(good.length).toBeLessThanOrEqual(2); while (good.length < Math.min(2, today)) good.push(await call('POST', '/club/pal', {}, cookie));
    for (const r of good) { expect(r.status).toBe(200); expect(r.body.got.shells).toBeGreaterThanOrEqual(5); expect(r.body.got.shells).toBeLessThanOrEqual(15); expect(r.body.got.goods).toHaveLength(1); }
    expect((await call('POST', '/club/pal', {}, cookie)).status).toBe(409); expect(await n('SELECT COUNT(*) AS n FROM club_pays')).toBe(good.length);
  });
  test('its birthday is once in a year, also when someone sets another day', async () => {
    await boss(); const { cookie } = await signIn(), day = bkk(Date.now()), born = (who: string) => focus(cookie, [], [[`pal:${who}:born`, day.slice(5), Date.now()]]);
    expect((await call('POST', '/club/pal', { born: true }, cookie)).status).toBe(409); await born('cat');
    expect((await call('POST', '/club/pal', { born: true }, cookie)).body.got).toEqual({ shells: 30, goods: ['cake'], badge: '' }); await born('dog'); expect((await call('POST', '/club/pal', { born: true }, cookie)).status).toBe(409);
  });
  test('a job that was only ticked off pays nothing, one that was worked on does', async () => {
    const o = await boss({ events: [{ id: 'eabc12', on: true, from: bkk(Date.now()), to: bkk(Date.now()), title: 'งาน', body: 'งาน', aims: [{ what: 'tasks', need: 2, pay: 5 }], pay: 5, good: 'starlamp', badge: 'fest' }] }); void o;
    const { cookie } = await signIn(), t = Date.now(), job = (id: string): unknown[] => [`job:${id}`, { t: 'อ่าน', f: t }, t];
    const first = async (): Promise<Body> => ((await see(cookie)).fests as Body[])[0]!.tasks[0];
    await focus(cookie, [], [job('aaaaaaaaa'), job('bbbbbbbbb'), job('ccccccccc')]); expect((await first()).have).toBe(0);
    await focus(cookie, [[1, 5, 'aaaaaaaaa'], [10, 25, 'bbbbbbbbb']]); expect((await first()).have).toBe(1);
    await focus(cookie, [[60, 12, 'ccccccccc']]); expect((await first()).have).toBe(2);
    const day = bkk(t); void day; expect((await call('POST', '/club/take', { source: 'fest', ref: 'eabc12', key: 'tasks' }, cookie)).body.got.shells).toBe(5);
    expect((await call('POST', '/club/take', { source: 'fest', ref: 'eabc12', key: 'all' }, cookie)).body.got).toEqual({ shells: 5, goods: ['starlamp'], badge: 'fest' });
  });
  test('the first time of things is paid once, and what is not done waits', async () => {
    await boss(); const { cookie } = await signIn();
    expect(((await see(cookie)).once as Body[]).find((t) => t.ref === 'tour')).toMatchObject({ have: 0, need: 1, pay: 20 });
    await focus(cookie, [], [['tour', 'done', Date.now()], ['town:name', 'เกาะทดลอง', Date.now()], ['bed:1', { s: 'daisy', at: Date.now() }, Date.now()]]);
    const take = (ref: string) => call('POST', '/club/take', { source: 'once', ref, key: '1' }, cookie);
    expect((await Promise.all(['tour', 'tour', 'plant', 'names', 'pals'].map(take))).map((r) => r.status).sort()).toEqual([200, 200, 409, 409, 409]);
  });
  test('a code: wrong, early, over, used, full, and for someone else', async () => {
    const o = await boss(), a = (await signIn({ sub: '11' })), b = (await signIn({ sub: '12' })), use = (code: string, c = a.cookie) => call('POST', '/club/code', { code }, c);
    expect((await made(o)).body.codes).toEqual(['SUMMER27']); expect((await made(o)).status).toBe(409);
    expect([(await use('NOPE1')).status, (await use('')).status]).toEqual([404, 404]);
    expect((await use(' summer 27 ')).body.got).toEqual({ shells: 40, goods: [], badge: '' }); expect((await use('SUMMER27')).body.error).toBe('used');
    await made(o, { code: 'LATER1', starts: Date.now() + DAY }); expect((await use('LATER1')).body.error).toBe('early');
    await made(o, { code: 'GONE1' }); await (await db()).prepare("UPDATE club_codes SET ends = starts + 5 WHERE code = 'GONE1'").run(); expect((await use('GONE1')).body.error).toBe('over');
    await made(o, { code: 'ONLYB1', for: { kind: 'ids', ids: [b.user.id] } }); expect((await use('ONLYB1')).body.error).toBe('not you'); expect((await use('ONLYB1', b.cookie)).status).toBe(200);
    await made(o, { code: 'LAST1', most: 1 }); expect((await Promise.all([use('LAST1'), use('LAST1', b.cookie), use('LAST1'), use('LAST1', b.cookie)])).map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
    expect(await n("SELECT used AS n FROM club_codes WHERE code = 'LAST1'")).toBe(1);
    const stop = (await call('GET', '/office/club', undefined, o)).body.codes.find((c: Body) => c.code === 'LATER1'); await call('POST', '/office/club/stop', { what: 'code', id: stop.lot }, o); expect((await use('LATER1')).status).toBe(404);
  });
  test('several codes of one kind open once for one account', async () => {
    const o = await boss(), { cookie } = await signIn(), { codes } = (await made(o, { code: '', count: 5, most: 1, shells: 10, goods: ['starlamp'] })).body; expect(new Set(codes).size).toBe(5); expect(codes[0]).toMatch(/^[A-Z2-9]{12}$/);
    const all = await Promise.all((codes as string[]).map((code) => call('POST', '/club/code', { code }, cookie))); expect(all.map((r) => r.status).sort()).toEqual([200, 409, 409, 409, 409]);
    expect(await n('SELECT SUM(used) AS n FROM club_codes')).toBe(1);
  });
  test('letters: read, taken one by one or together, once each', async () => {
    const o = await boss(), a = await signIn({ sub: '11' }), c2 = (await signIn({ sub: '11' })).cookie, b = await signIn({ sub: '12' });
    expect((await sent(o)).status).toBe(200); expect((await sent(o, { goods: ['starlamp'], badge: 'thanks', shells: 5, for: { kind: 'ids', ids: [a.user.id] } })).status).toBe(200); await sent(o, { shells: 0, title: 'แค่คำ' }); await sent(o, { starts: Date.now() + DAY, title: 'พรุ่งนี้' });
    expect((await see(b.cookie)).mail.map((m: Body) => m.title).sort()).toEqual(['ขอบคุณ', 'แค่คำ'].sort()); const mine = (await see(a.cookie)).mail as Body[]; expect(mine).toHaveLength(3); expect(mine.every((m) => !m.read && !m.got)).toBe(true);
    await call('POST', '/club/read', { id: mine[0]!.id }, a.cookie); expect((await see(a.cookie)).mail.filter((m: Body) => m.read)).toHaveLength(1);
    const secret = mine.find((m) => m.badge)!; expect((await call('POST', '/club/mail', { id: secret.id }, b.cookie)).status).toBe(404);
    const all = await Promise.all([a.cookie, c2, a.cookie, c2].map((c) => call('POST', '/club/mail', { all: true }, c))), got = all.filter((r) => r.status === 200).map((r) => r.body.got); expect(got.reduce((s, g) => s + g.shells, 0)).toBe(45); expect(got.flatMap((g) => g.goods)).toEqual(['starlamp']);
    expect((await call('POST', '/club/mail', { id: secret.id }, a.cookie)).body.error).toBe('done');
    await (await db()).prepare('UPDATE club_mail SET ends = ? WHERE starts < ends - 1 AND starts < 1.75e12').bind(Date.now() - HOUR).run(); expect((await call('POST', '/club/mail', { id: (await see(b.cookie)).mail.find((m: Body) => m.shells).id }, b.cookie)).body.error).toBe('over');
  });
  test('the office counts first, and a letter pressed twice goes once', async () => {
    const o = await boss(); for (const s of ['11', '12', '13', '14', '15']) await signIn({ sub: s });
    expect((await call('POST', '/office/club/count', { for: { kind: 'all' } }, o)).body.n).toBe(6); expect((await sent(o, { sure: 1 })).status).toBe(409); expect((await sent(o, { sure: undefined })).status).toBe(409);
    const id = 'abcabcabcabc'; expect((await Promise.all([sent(o, { id }), sent(o, { id })])).map((r) => r.status)).toEqual([200, 200]); expect(await n('SELECT COUNT(*) AS n FROM club_mail')).toBe(1);
    for (const bad of [{ shells: -1 }, { shells: 99999 }, { shells: 1.5 }, { ends: 5 }, { title: '' }, { for: { kind: 'x' } }, { for: { kind: 'ids', ids: [] } }, { id: 'x' }]) expect([bad, (await sent(o, { sure: 6, ...bad })).status]).toEqual([bad, 400]);
    const count = async (f: Body): Promise<number> => (await call('POST', '/office/club/count', { for: f }, o)).body.n; expect([await count({ kind: 'new', a: 7 }), await count({ kind: 'old', a: 7 }), await count({ kind: 'beta' }), await count({ kind: 'group', a: 1 })]).toEqual([6, 0, 0, 0]);
    expect((await call('GET', '/office', undefined, o)).body.book.filter((b: Body) => b.what === 'club')).toHaveLength(1);
  });
  test('one account in the office adds up, and leaves with everything', async () => {
    const o = await boss(), a = await signIn({ sub: '11' }); await focus(a.cookie, [[1, 25]]); await sent(o); await call('POST', '/club/mail', { all: true }, a.cookie);
    expect((await call('GET', `/office/club/person?id=${a.user.id}`, undefined, o)).body).toMatchObject({ earned: 105, spent: 0, club: 40, left: 105 });
    const { lines } = (await call('GET', `/office/club/book?user=${a.user.id}`, undefined, o)).body; expect(lines).toHaveLength(1); expect(lines[0]).toMatchObject({ source: 'mail', shells: 40, giver: 'ขอบคุณ · เจ้าของ' });
    expect((await call('DELETE', '/me', {}, a.cookie)).status).toBe(200); expect(await n('SELECT (SELECT COUNT(*) FROM club_pays) + (SELECT COUNT(*) FROM club_days) + (SELECT COUNT(*) FROM club_read) AS n')).toBe(0);
  });
  test('a present buys something, and no more than it is worth', async () => {
    const o = await boss(), a = await signIn({ sub: '11' }); await sent(o, { shells: 70 }); await call('POST', '/club/mail', { all: true }, a.cookie);
    const p = economy.prices.tub, buy = (id: string): unknown[] => [`buy:${id}`, { g: 'tub', p }, Date.now()], r = await focus(a.cookie, [], Array.from({ length: 3 }, (_, i) => buy(`x${i}`))), can = Math.floor(70 / p);
    expect((r.refused ?? []).length).toBe(3 - Math.min(3, can)); expect(await n("SELECT COUNT(*) AS n FROM things WHERE name LIKE 'buy:%'")).toBe(Math.min(3, can));
  });
});

test('email account routes cannot create a local account without an approved provider', async () => {
  expect((await call('GET','/email-account')).body).toEqual({enabled:false});
  const r=await call('POST','/email-account',{action:'register',email:'islander@example.invalid',password:'test-only-password'});
  expect(r.status).toBe(503);
  expect(r.body.error).toBe('email-disabled');
});
