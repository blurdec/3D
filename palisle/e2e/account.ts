import { launch, open } from './kit.ts';
let bad = 0;
const b = await launch(), ok = (n: string, v: unknown) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v === true ? '' : v); }, read = (p: any) => p.evaluate(() => JSON.parse(localStorage.getItem('palisle')!)), at = (p: any) => p.evaluate(() => [document.getElementById('door')!.hidden, document.getElementById('tour')!.hidden]);
const sub = 'j' + Date.now();
// A new player signs up at the door, walks the tour, and reloads
let p = await open(b, { flat: true, google: [sub, 'พีช'] }); await p.waitForTimeout(500);
ok('door first', String(await at(p)) === 'false,true'); await p.reload(); await p.waitForTimeout(500); ok('door again after a reload', String(await at(p)) === 'false,true');
await p.click('[data-to=new]'); await p.click('#fake-google'); await p.waitForTimeout(1500); ok('tour after signing up', String(await at(p)) === 'true,false');
ok('no login link for who is signed in', !(await p.locator('#tour [data-login]').count()));
await p.click('#tour [data-to="1"]'); await p.click('[data-who=fox]'); await p.click('#tour [data-to="1"]'); await p.fill('[name=pal]', 'ส้ม'); await p.fill('[name=town]', 'Peachy Island'); await p.click('#tour [data-to="1"]'); await p.click('[data-aim=work]');
await p.reload(); await p.waitForTimeout(500); ok('tour resumes at the same step', (await p.innerText('#tour-title')).includes('ช่วงนี้')); 
await p.click('#tour [data-to="1"]'); await p.click('[data-try=go]'); await p.waitForTimeout(1200); ok('trial runs', (await p.innerText('#clock')).replace(/\s/g, '')); await p.click('[data-try=stop]');
for (let i = 0; i < 2; i++) await p.click('#tour [data-to="1"]'); await p.click('#tour [data-first]'); await p.waitForTimeout(4000);
let s = await read(p); ok('first round runs, 50 min', s.timer.status === 'running' && s.timer.minutes === 50); ok('goal', s.things['goal:day'].v === 90); ok('name', s.things['town:name'].v); ok('kept in account', s.things['town:name'].up === true);
await p.keyboard.press('Shift'); await p.click('#drop'); await p.waitForTimeout(2500);
// B the same player on another device: signs in at the door, no tour, everything there
let q = await open(b, { flat: true, google: [sub, 'พีช'] }); await q.waitForTimeout(400); await q.click('[data-to=back]'); await q.click('#fake-google'); await q.waitForTimeout(2000); s = await read(q);
ok('returning: no door, no tour', String(await at(q)) === 'true,true'); ok('returning: name and fox', s.things['town:name'].v === 'Peachy Island' && s.pals.since.at(-1)[1] === 'fox');
await q.reload(); await q.waitForTimeout(600); ok('still signed in', String(await at(q)) === 'true,true');
// storage cleared, cookie alive
await q.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await q.reload(); await q.waitForTimeout(2500); ok('cookie alone brings it back', String(await at(q)) === 'true,true' && (await read(q)).things['town:name']?.v);
// C guest with progress joins this account, twice in a row
const seed = JSON.stringify({ seed: 17, rounds: 60, items: [], things: { tour: { v: 'done', t: Date.now() } },
  log: Array.from({ length: 60 }, (_, i) => ({ at: Date.now() - (i + 1) * 86_400_000, min: 25, sub: '' })) });
const g = await open(b, { flat: true, google: [sub, 'พีช'], seed: { 'palisle': seed } }); await g.waitForTimeout(500); ok('guest with progress: no door', String(await at(g)) === 'true,true');
await g.evaluate(() => document.getElementById('me')!.showPopover()); await g.click('#fake-google'); await g.waitForTimeout(3000); s = await read(g); const was = JSON.parse(seed);
ok('all rounds moved', s.rounds === 60 && s.log.length === 60 && s.log.every((e: any) => e.up)); ok('account name kept', s.things['town:name'].v === 'Peachy Island'); ok('items same', JSON.stringify(s.items) === JSON.stringify(was.items));
await q.reload(); await q.waitForTimeout(2500); const o = await read(q); ok('other device has them once', o.rounds === 60 && o.log.length === 60 && JSON.stringify(o.items) === JSON.stringify(s.items));
// sign out: the door, and nothing of the account left
await g.evaluate(() => document.getElementById('me')!.showPopover()); await g.click('[data-do=logout]'); await g.waitForTimeout(1500); s = await read(g); ok('signed out: island gone from this browser', s.rounds === 0 && !s.log.length); await g.reload(); await g.waitForTimeout(500); ok('door after signing out', String(await at(g)) === 'false,true');
// guest route, offline
const off = await open(b, { flat: true }); await off.waitForTimeout(400); await off.context().setOffline(true); await off.click('[data-to=back]'); await off.waitForTimeout(600); ok('offline says so', (await off.innerText('#door-google')).trim()); await off.click('[data-guest]'); await off.waitForTimeout(300); ok('guest can go in offline', String(await at(off)) === 'true,false');
for (const x of [p, q, g]) if (x.errs.length) console.log('errors', x.errs);
await b.close();
process.exitCode = bad ? 1 : 0;
