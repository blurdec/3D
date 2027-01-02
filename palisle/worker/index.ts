import { emailFlow } from './email';
import { earlyBadge } from './early-islander';
import { premiumOffice, premiumPreview, premiumSandbox } from './premium';
import { premiumPanel } from './premium-panel';
/* Accounts, saving, public cards, and the pages for everyone (web.ts). The game itself is a plain file. */
import { isBot } from '../src/bots';
import { line, NAME_LONG, readCard, type Shown } from '../src/card';
import { kindOf } from '../src/device';
import { BUY, RATES } from '../src/economy';
import { EVERY } from '../src/health';
import { PAY } from '../src/club';
import { GAVE, GIFT } from '../src/friends';
import { fits, LIMIT } from '../src/things';
import { feedback } from './feedback';
import { club, tidy } from './club';
import { flash, torn } from './flash';
import { friendly } from './friends';
import { verify } from './google';
import { examine, health, sweep } from './health';
import { ideas } from './ideas';
export { RoomLive } from './room-live';
import { groups } from './groups';
import { fault, office, open, site, siteOf } from './office';
import { pages } from './pages';
import { knock, push } from './push';
import { settle } from './shop';
import { tally } from './tally';
import { waiting } from './waiting';
import { bodyOf, cookie, cookieOf, DAY, hash, json, random, Refused, whole, type Env, type User } from './http';
import { shownOf } from './shown';
import { forget, web } from './web';

const COOKIE = '__Host-session', STAY = 90 * DAY, HOUR = DAY / 24;
/** Rounds taken and given in one call. A longer history goes in several. */
const PAGE = 3000;
/** Small things taken and given in one call. */
const NOTES = 400;
/** 11 letters and digits, about 65 bits: a link nobody finds by trying. */
const slug = (): string => { const set = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; return Array.from(crypto.getRandomValues(new Uint32Array(11)), (n) => set[n % set.length]).join(''); };

async function userOf(request: Request, env: Env): Promise<{ user: User; hash: string; renew: string | undefined }> {
  const token = cookieOf(request, COOKIE);
  if (!token || token.length > 100) throw new Refused(401, 'signed out');
  const h = await hash(token), now = Date.now();
  const row = await env.DB.prepare('SELECT u.*, s.expires, s.managed_email, s.seen AS used FROM sessions s JOIN users u ON u.id = s.user WHERE s.hash = ? AND s.expires > ?').bind(h, now).first<User & { expires: number; used: number; managed_email: number }>();
  if (!row) throw new Refused(401, 'signed out');
  // Often enough to tell people where they are signed in, and seldom enough to cost nothing.
  if (now - row.used > HOUR) await env.DB.prepare('UPDATE sessions SET seen = ?, kind = ? WHERE hash = ?').bind(now, kindOf(request.headers.get('User-Agent') ?? ''), h).run();
  // Someone who keeps coming back stays signed in.
  let renew: string | undefined;
  if (!row.managed_email && row.expires - now < STAY / 2) { await env.DB.prepare('UPDATE sessions SET expires = ? WHERE hash = ?').bind(now + STAY, h).run(); renew = cookie(COOKIE, token, STAY / 1000); }
  return { user: row, hash: h, renew };
}

/** What the browser is told about its own account. */
const view = async (db: D1Database, u: User) => ({ ...(await earlyBadge(db,u) && { earlyIslander: true as const }), id: u.id, created: u.created, name: u.name, card: readCard(JSON.parse(u.card)), slug: u.slug, ...(u.shown && { shown: true }), ...(u.role && { role: u.role }) });

async function login(request: Request, env: Env): Promise<Response> {
  if (!env.GOOGLE_CLIENT_ID) throw new Refused(503, 'closed');
  await open(env, 'login');
  const who = await verify((await bodyOf(request)).credential, env.GOOGLE_CLIENT_ID, env.GOOGLE_KEYS);
  if (!who) throw new Refused(401, 'token');
  return signIn(request,env,'google',who);
}

async function signIn(request: Request, env: Env, provider: string, who: {subject:string;name:string;validSince?:number}): Promise<Response> {
  const managed = provider==='firebase-email';
  const stay = managed ? HOUR : STAY;
  const now = Date.now(), find = env.DB.prepare('SELECT u.* FROM identities i JOIN users u ON u.id = i.user WHERE i.provider = ? AND i.subject = ?').bind(provider, who.subject);
  let user = await find.first<User>();
  const fresh = !user;
  if (!user) {
    const id = random(12);
    // Two tabs may sign in for the first time together: the second one finds the first one's account.
    try {
      await env.DB.batch([
        env.DB.prepare('INSERT INTO users (id, created, name) VALUES (?, ?, ?)').bind(id, now, line(who.name, NAME_LONG) || 'ชาวเกาะ'),
        env.DB.prepare('INSERT INTO identities (provider, subject, user) VALUES (?, ?, ?)').bind(provider, who.subject, id),
      ]);
    } catch (e) { if (!String(e).includes('UNIQUE')) throw e; }
    user = await find.first<User>();
    if (!user) throw new Error('no user after signing in');
  }
  const token = random(32);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user = ? AND expires <= ?').bind(user.id, now),
    ...(managed && who.validSince ? [env.DB.prepare('DELETE FROM sessions WHERE managed_email=1 AND user=? AND made<?').bind(user.id,who.validSince)] : []),
    env.DB.prepare('INSERT INTO sessions (hash,user,expires,made,seen,kind,managed_email) VALUES (?,?,?,?,?,?,?)')
      .bind(await hash(token), user.id, now+stay, now, now, kindOf(request.headers.get('User-Agent') ?? ''), Number(managed)),
  ]);
  return json({ user: await view(env.DB, user), fresh }, { headers: { 'Set-Cookie': cookie(COOKIE, token, stay / 1000) } });
}

/**
 * Take what this browser has that we do not, and give back the opposite. A round is named by the
 * moment it ended, so sending one twice changes nothing.
 */
async function sync(request: Request, env: Env, user: User): Promise<unknown> {
  const b = await bodyOf(request), now = Date.now(), db = env.DB, work: D1PreparedStatement[] = [];
  if (b.user !== undefined && b.user !== user.id) throw new Refused(409, 'account changed');
  const rounds = Array.isArray(b.rounds) ? b.rounds : [];
  if (rounds.length > PAGE) throw new Refused(413, 'rounds');
  const calendarDay = (date: string, at: number): string => {
    const first = new Date(at - 12 * HOUR).toISOString().slice(0, 10);
    const last = new Date(at + 14 * HOUR).toISOString().slice(0, 10);
    if (date === first || date === last) return date;
    return new Date(at).toISOString().slice(0, 10);
  };
  // Old imports contain daily totals. Preserve those for history; income independently caps reward credit.
  const good = rounds.filter((r): r is [number, string, number, string, number, unknown?] => Array.isArray(r) && whole(r[0], 1.5e12, now + 10 * 60_000) && typeof r[1] === 'string' && /^\d{4}-\d\d-\d\d$/.test(r[1]) && whole(r[2], 0, 1440) && typeof r[3] === 'string' && r[3].length <= 12 && (r[4] === 0 || r[4] === 1)).map((r) => [r[0], calendarDay(r[1], r[0]), r[4] === 1 ? r[2] : Math.min(r[2], RATES.longest), r[3], r[4], typeof r[5] === 'string' ? r[5].slice(0, 12) : '']);
  if (good.length) work.push(db.prepare("INSERT OR IGNORE INTO rounds (user, at, day, min, sub, vague, job) SELECT ?1, value->>0, value->>1, value->>2, value->>3, value->>4, value->>5 FROM json_each(?2)").bind(user.id, JSON.stringify(good)));
  const isle = b.island as { rounds?: unknown } | undefined;
  if (isle && typeof isle === 'object' && whole(isle.rounds, 0, 1e6)) {
    const text = JSON.stringify(isle);
    if (text.length < 400_000) work.push(db.prepare('UPDATE users SET island = ?1, island_rounds = ?2, rev = rev + 1 WHERE id = ?3 AND island_rounds < ?2').bind(text, isle.rounds, user.id));
  }
  // Settings are only taken from someone who has seen the ones we hold. Anyone else gets ours back and joins the two.
  if (b.prefs && typeof b.prefs === 'object' && whole(b.saved, 0, Number.MAX_SAFE_INTEGER)) {
    const text = JSON.stringify(b.prefs);
    if (text.length < 20_000) work.push(db.prepare('UPDATE users SET prefs = ?1, saved = saved + 1 WHERE id = ?2 AND saved = ?3').bind(text, user.id, b.saved));
  }
  const notes = Array.isArray(b.things) ? b.things : [];
  if (notes.length > NOTES) throw new Refused(413, 'things');
  // A clock that runs ahead must not keep its values the newest for ever.
  const all = notes.flatMap((n) => (Array.isArray(n) && fits(n[0], n[1]) && typeof n[2] === 'number' && n[2] > 0 ? [[n[0] as string, JSON.stringify(n[1]), Math.min(Math.round(n[2]), now + 300_000)] as const] : [])), kept = all.filter(([k]) => ![BUY, GAVE, GIFT, PAY].some((p) => k.startsWith(p))), buys = all.filter(([k]) => k.startsWith(BUY));
  if (kept.length) work.push(db.prepare(`INSERT INTO things (user, name, value, at, seq)
    SELECT ?1, value->>0, value->>1, value->>2, (SELECT COALESCE(MAX(seq), 0) FROM things WHERE user = ?1) + 1 + key FROM json_each(?2)
    WHERE (SELECT COUNT(*) FROM things WHERE user = ?1) < ?3 OR EXISTS (SELECT 1 FROM things WHERE user = ?1 AND name = value->>0)
    ON CONFLICT (user, name) DO UPDATE SET value = excluded.value, at = excluded.at, seq = excluded.seq WHERE excluded.at > things.at`).bind(user.id, JSON.stringify(kept), LIMIT.count));
  if (kept.some(([k, v]) => k.startsWith('flash:') && v === 'null')) work.push(torn(db, user.id));
  // Rounds and goals first: they are what a purchase is paid with.
  const refused = buys.length ? await settle(db, user.id, buys, work.splice(0), (await siteOf(env)).site) : [];
  const cursor = whole(b.cursor, 0, Number.MAX_SAFE_INTEGER) ? b.cursor : 0;
  // A page from before there were small things does not ask for them.
  const seen = whole(b.seen, 0, Number.MAX_SAFE_INTEGER) ? b.seen : undefined;
  const out = await db.batch([...work,
    db.prepare('SELECT id, at, min, sub, vague, job FROM rounds WHERE user = ? AND id > ? ORDER BY id LIMIT ?').bind(user.id, cursor, PAGE),
    db.prepare('SELECT name, value, at, seq FROM things WHERE user = ? AND seq > ? ORDER BY seq LIMIT ?').bind(user.id, seen ?? Number.MAX_SAFE_INTEGER, NOTES),
    db.prepare('SELECT * FROM users WHERE id = ?').bind(user.id),
  ]);
  const mine = out.at(-2)!.results as { name: string; value: string; at: number; seq: number }[];
  const list = out.at(-3)!.results as { id: number; at: number; min: number; sub: string; vague: number; job: string }[], u = out.at(-1)!.results[0] as unknown as User | undefined;
  if (!u) throw new Refused(401, 'signed out');
  return {
    user: await view(env.DB, u), rounds: list.map((r) => [r.at, r.min, r.sub, r.vague, ...(r.job ? [r.job] : [])]), cursor: list.at(-1)?.id ?? cursor, more: list.length === PAGE || mine.length === NOTES,
    isle: u.island_rounds, rev: u.rev, ...(u.island && u.rev !== b.rev && { island: JSON.parse(u.island) as unknown }),
    saved: u.saved, ...(u.saved !== b.saved && { prefs: JSON.parse(u.prefs) as unknown }),
    ...(seen !== undefined && { things: mine.map((n) => [n.name, JSON.parse(n.value) as unknown, n.at]), seen: mine.at(-1)?.seq ?? seen }), ...(refused.length && { refused }),
  };
}

async function api(request: Request, env: Env, path: string, live: DurableObjectNamespace): Promise<Response> {
  const call = `${request.method} ${path}`;
  if (call === 'POST /login') return login(request, env);
  if (call === 'GET /email-account') return json({ enabled: !!env.FIREBASE_AUTH_KEY && !(await siteOf(env)).site.off.includes('login') });
  if (call === 'POST /email-account') {
    await open(env,'login');
    const identity = await emailFlow(request,env);
    return identity ? signIn(request,env,'firebase-email',identity) : json({ accepted: true });
  }
  if (call === 'GET /site') return site(env);
  if (path.startsWith('/pages/') && request.method === 'GET') return pages(env.DB, path.slice(7));
  if (call === 'POST /fault') return json(await fault(request, env));
  if (call === 'POST /tally') return json(await tally(request, env));
  if (call === 'GET /status') return json(await health(env));
  if (call === 'GET /me') {
    // A visitor who is not signed in is no error, so the page can ask this first.
    const found = await userOf(request, env).catch((e: unknown) => { if (e instanceof Refused && e.status === 401) return undefined; throw e; });
    const google = found || !(await siteOf(env)).site.off.includes('login') ? env.GOOGLE_CLIENT_ID : '';
    return json({ google, user: found ? await view(env.DB, found.user) : null }, found?.renew ? { headers: { 'Set-Cookie': found.renew } } : {});
  }
  if (path.startsWith('/groups/')) {
    await open(env, 'groups');
    const found = cookieOf(request, COOKIE) ? await userOf(request, env).catch((e: unknown) => { if (e instanceof Refused && e.status === 401) return undefined; throw e; }) : undefined;
    return groups(request, env, call, found?.user, live);
  }
  if (path.startsWith('/friends/')) {
    await open(env, 'friends');
    const found = cookieOf(request, COOKIE) ? await userOf(request, env).catch((e: unknown) => { if (e instanceof Refused && e.status === 401) return undefined; throw e; }) : undefined;
    return json(await friendly(request, env, call, found?.user), found?.renew ? { headers: { 'Set-Cookie': found.renew } } : {});
  }
  if (path.startsWith('/feedback/')) {
    // What was sent already stays readable while nothing new is taken.
    if (path === '/feedback/send' || path === '/feedback/say') await open(env, 'feedback');
    const found = cookieOf(request, COOKIE) ? await userOf(request, env).catch((e: unknown) => { if (e instanceof Refused && e.status === 401) return undefined; throw e; }) : undefined, answer = await feedback(request, env, call, found?.user);
    return answer instanceof Response ? answer : json(answer);
  }
  if (path.startsWith('/ideas/') || path === '/ideas') {
    // Everyone may read the board, also while nothing new goes up.
    if (request.method !== 'GET' && path !== '/ideas/erase' && path !== '/ideas/seen') await open(env, 'ideas');
    const found = cookieOf(request, COOKIE) ? await userOf(request, env).catch((e: unknown) => { if (e instanceof Refused && e.status === 401) return undefined; throw e; }) : undefined;
    return json(await ideas(request, env, call, found?.user), found?.renew ? { headers: { 'Set-Cookie': found.renew } } : {});
  }
  if (path.startsWith('/push/')) {
    if (path !== '/push/drop') await open(env, 'push');
    return push(request, env, call);
  }
  if (path.startsWith('/waiting/')) {
    // Whoever is on the list can always take themselves off it.
    if (path === '/waiting/join') await open(env, 'waiting');
    const found = cookieOf(request, COOKIE) ? await userOf(request, env).catch((e: unknown) => { if (e instanceof Refused && e.status === 401) return undefined; throw e; }) : undefined;
    return json(await waiting(request, env, call, found?.user));
  }
  if (['/premium/preview', '/premium/sandbox', '/premium/panel', '/office/premium', '/office/premium/panel'].includes(path)) {
    const { user } = await userOf(request, env);
    const db = env.DB;
    if (call === 'GET /premium/preview') return json(await premiumPreview(db, user));
    if (call === 'POST /premium/sandbox') return json(await premiumSandbox(request, db, user));
    if (call === 'GET /premium/panel') {
      await premiumPreview(db, user);
      return premiumPanel(false);
    }
    if (call === 'GET /office/premium/panel' && user.role === 'owner') return premiumPanel(true);
    return json(await premiumOffice(request, db, call, user));
  }
  if (path.startsWith('/flash/')) {
    const { user, renew } = await userOf(request, env), answer = await flash(request, env, call, user);
    return answer instanceof Response ? answer : json(answer, renew ? { headers: { 'Set-Cookie': renew } } : {});
  }
  if (path === '/club' || path.startsWith('/club/')) {
    const { user, renew } = await userOf(request, env);
    return json(await club(request, env, call, user), renew ? { headers: { 'Set-Cookie': renew } } : {});
  }
  if (path === '/office' || path.startsWith('/office/')) {
    const { user, renew } = await userOf(request, env), answer = await office(request, env, call, user);
    return answer instanceof Response ? answer : json(answer, renew ? { headers: { 'Set-Cookie': renew } } : {});
  }
  if (!['PUT /me', 'DELETE /me', 'POST /sync', 'POST /share', 'POST /logout', 'GET /sessions', 'POST /sessions/end'].includes(call)) throw new Refused(404, 'path');
  const { user, hash: session, renew } = await userOf(request, env), db = env.DB;
  let answer: unknown = {}, set = renew;
  if (call === 'POST /sync') answer = await sync(request, env, user);
  else if (call === 'GET /sessions') {
    // The start of the hash names a session. It opens nothing: that takes the token it was made from.
    const { results } = await db.prepare('SELECT hash, made, seen, kind FROM sessions WHERE user = ? AND expires > ? ORDER BY hash = ? DESC, seen DESC LIMIT 50').bind(user.id, Date.now(), session).all<{ hash: string; made: number; seen: number; kind: string }>();
    answer = { sessions: results.map((s) => ({ id: s.hash.slice(0, 16), made: s.made, seen: s.seen, kind: s.kind, ...(s.hash === session && { here: true }) })) };
  }
  else {
    const b = await bodyOf(request);
    if (call === 'PUT /me') {
      const name = line(b.name, NAME_LONG) || user.name, card = JSON.stringify(readCard(b.card));
      await db.prepare('UPDATE users SET name = ?, card = ? WHERE id = ?').bind(name, card, user.id).run();
      answer = { user: await view(env.DB, { ...user, name, card }) };
    } else if (call === 'POST /share') {
      // Turning it off and on again gives a new link, so the old one stays dead.
      const next = b.on === true ? (user.slug ?? slug()) : null, shown = Number(!!next && (typeof b.shown === 'boolean' ? b.shown : !!user.shown));
      await db.prepare('UPDATE users SET slug = ?, shown = ? WHERE id = ?').bind(next, shown, user.id).run();
      if (shown !== user.shown || (shown && next !== user.slug)) forget();
      answer = { user: await view(env.DB, { ...user, slug: next, shown }) };
    } else if (call === 'POST /sessions/end') {
      // One of the others, or all of them. The one asking leaves by signing out.
      if (b.id !== undefined && (typeof b.id !== 'string' || !/^[0-9a-f]{16}$/.test(b.id))) throw new Refused(400, 'id');
      const { meta } = await db.prepare('DELETE FROM sessions WHERE user = ?1 AND hash <> ?2 AND (?3 IS NULL OR substr(hash, 1, 16) = ?3)').bind(user.id, session, b.id ?? null).run();
      answer = { ended: meta.changes };
    } else if (call === 'POST /logout') {
      await db.prepare('DELETE FROM sessions WHERE hash = ?').bind(session).run();
      set = cookie(COOKIE, '', 0);
    } else {
      await db.batch(['DELETE FROM mates WHERE user = ?', 'DELETE FROM things WHERE user = ?', 'DELETE FROM rounds WHERE user = ?', 'DELETE FROM sessions WHERE user = ?', 'DELETE FROM identities WHERE user = ?', 'DELETE FROM users WHERE id = ?'].map((q) => db.prepare(q).bind(user.id)));
      if (user.shown) forget();
      set = cookie(COOKIE, '', 0);
    }
  }
  return json(answer, set ? { headers: { 'Set-Cookie': set } } : {});
}

/** A shared card. The page is a file; the person's data is put into it here. */
async function card(request: Request, env: Env, end: string): Promise<Response> {
  const shut = (await siteOf(env)).site.off.includes('cards'), u = !shut && /^[A-Za-z0-9]{11}$/.test(end) ? await env.DB.prepare('SELECT * FROM users WHERE slug = ?').bind(end).first<User>() : null;
  let shown: Shown | null = null;
  if (u) shown = await shownOf(env.DB, u);
  const page = await env.ASSETS.fetch(new URL('/card', request.url)), title = shown ? `บัตรชาวเกาะของ ${shown.name}` : shut ? 'บัตรปิดปรับปรุงชั่วคราว' : 'ไม่พบบัตรนี้';
  if (!page.ok) throw new Error(`card page: ${page.status}`);
  // Only what the card itself shows. The picture is of the animal, because a drawing for each person would cost more than a free Worker may use.
  const says = shown ? [shown.town, `เกาะระดับ ${shown.level}`, shown.rounds ? `โฟกัส ${shown.rounds.toLocaleString('th-TH')} รอบ` : '', shown.stamps ? `แสตมป์ ${shown.stamps} ดวง` : ''].filter(Boolean).join(' · ') : 'อ่านทีละนิด เกาะโตทีละหน่อย';
  const out = new HTMLRewriter()
    .on('title', { element: (e) => { e.setInnerContent(`${title} · Palisle`); } })
    .on('meta[property="og:title"]', { element: (e) => { e.setAttribute('content', title); } })
    .on('meta[property="og:image"]', { element: (e) => { e.setAttribute('content', new URL(shown ? `/og/card-${shown.card.species}-th.jpg` : e.getAttribute('content')!, request.url).href); } })
    .on('meta[property="og:description"]', { element: (e) => { e.setAttribute('content', says); } })
    // "<" is written as an escape, so no name can end the script early.
    .on('#shown', { element: (e) => { e.setInnerContent(JSON.stringify(shut ? 'shut' : shown).replace(/</g, '\\u003c'), { html: true }); } })
    .transform(new Response(page.body, { status: shown ? 200 : shut ? 503 : 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  for (const [k, v] of Object.entries({
    'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, noai, noimageai', 'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    // The page brings the rest of its policy along (see vite.config.ts), but this part only counts here.
    'Content-Security-Policy': "frame-ancestors 'none'",
  })) out.headers.set(k, v);
  return out;
}

export default {
  // Stays awake for most of its minute; the next one is there before a call can be missed.
  async scheduled(run, env) {
    const minute = Math.floor(run.scheduledTime / 60_000), and = (work: Promise<void>): Promise<void> => work.catch((e: unknown) => { console.error(e); });
    // The look comes first, so that it sees notices that nobody has sent.
    await Promise.all([...(minute % EVERY ? [] : [and(examine(env))]), knock(env, run.scheduledTime + 57_000), ...(minute % 1440 ? [] : [and(sweep(env)), and(tidy(env))])]);
  },
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    try {
      if (isBot(request.headers.get('User-Agent') ?? '')) throw new Refused(403, 'bots');
      // Only what asks the database. A whole school behind one address must still be able to open the pages.
      if (/^\/(api|c)\//.test(pathname) && !(await env.CROWD.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' })).success) throw new Refused(429, 'slow down');
      if (pathname.startsWith('/api/')) return await api(request, env, pathname.slice(4), (ctx.exports as unknown as { RoomLive: DurableObjectNamespace }).RoomLive);
      if (pathname.startsWith('/c/')) return await card(request, env, pathname.slice(3));
      const page = await web(request, env); if (page) return page;
      // What is left are files, most of which do not exist. _headers lets browsers keep everything under /assets for a year, and a
      // file that is missing for a moment, while a new version spreads, must not be remembered as missing.
      const r = await env.ASSETS.fetch(request);
      return r.status === 404 ? new Response(r.body, { status: 404, headers: { 'Cache-Control': 'no-store' } }) : r;
    } catch (e) {
      if (e instanceof Refused) return json({ error: e.why }, { status: e.status });
      console.error(e);
      return json({ error: 'server' }, { status: 500 });
    }
  },
} satisfies ExportedHandler<Env>;
