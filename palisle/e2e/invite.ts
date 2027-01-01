/* A friend's link opened inside a chat app: the code has to survive the move to the phone's own browser. */
import assert from 'node:assert';
import { launch, open } from './kit.ts';

const b = await launch();
const owner = await open(b, { google: ['owner', 'Archi'], url: '/play', flat: true });
await owner.tap1('#tool-me');
await owner.locator('#fake-google').click();
// Asked from here, one answer at a time: waitForFunction takes the promise of an async check as already true.
for (let i = 0; !(await owner.evaluate(async () => !!(await (await fetch('/api/me')).json()).user)); i++) { assert.ok(i < 100, 'never signed in'); await owner.waitForTimeout(200); }
const started = await owner.evaluate(async () => { const r = await fetch('/api/friends/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); return { status: r.status, body: await r.json() }; });
const code: string = started.body.social?.code;
assert.ok(code, JSON.stringify(started));
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'th-TH', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0' });
const p = await open(b, { ctx, url: `/play?friend=${code}`, flat: true });
await p.waitForSelector('#friends [data-copy-link]');
await p.screenshot({ path: `${process.env.OUT ?? '/tmp/palisle-e2e'}/invite-inside.png` });
assert.ok(!p.url().includes('friend='), 'the link is used up');
await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => { (window as unknown as { copied: string }).copied = t; } } }); });
await p.locator('#friends [data-copy-link]').click();
const copied = await p.evaluate(() => (window as unknown as { copied: string }).copied);
assert.equal(new URL(copied).searchParams.get('friend'), code, copied);
console.log('PASS an invite opened inside an app keeps its code for the browser');
await b.close();
