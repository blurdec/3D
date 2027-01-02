/** A YouTube link played on the island. YouTube itself cannot be asked here: a stand-in speaks the same messages. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, open } from './kit.ts';

const V = 'abcDEF12_-9', BAD = 'noEmbed0000';
const PLAYER = `<!doctype html><body style="margin:0;background:#802"><script>
  const bad = location.pathname.includes('${BAD}'), log = [];
  const send = (event, info) => parent.postMessage(JSON.stringify({ event, info, id: 'tube', channel: 'widget' }), '*');
  const state = (playerState) => send('infoDelivery', { playerState });
  addEventListener('message', (e) => { const m = JSON.parse(e.data);
    if (m.event === 'listening') send('initialDelivery', { playerState: -1, videoData: { title: 'Rain <b>study</b> mix' } });
    else { log.push(m.func + (m.args.length ? ':' + m.args : '')); document.title = log.join(' ');
      if (m.func === 'addEventListener') { if (bad) send('onError', 150); }
      if (m.func === 'playVideo') state(1); if (m.func === 'pauseVideo') state(2); }
  });
</script>`;
const b = await launch();
async function start(width: number, height: number, flat = true) {
  const p = await open(b, { vp: { width, height }, flat, url: '/play', lang: 'th-TH' }), asked: { url: string; from?: string }[] = [];
  await p.context().route('https://www.youtube-nocookie.com/**', (r: any) => { asked.push({ url: r.request().url(), from: r.request().headers().referer }); return r.fulfill({ contentType: 'text/html', body: PLAYER }); });
  const free = p.getByText('เล่นฟรีเลย ไม่ต้องสมัคร'); await free.waitFor(); await free.click(); await p.waitForTimeout(1200);
  await p.evaluate(() => { for (const x of document.querySelectorAll<HTMLElement>('[popover]:popover-open')) x.hidePopover(); document.body.classList.remove('at-door'); });
  const link = async (to: string) => { await p.tap1('#song'); await p.locator('#radio-tube input').fill(to); await p.locator('#radio-tube .radio-go').click(); };
  const told = () => p.frames().find((f: any) => f.url().includes('youtube-nocookie'))!.title();
  return { p, asked, link, told };
}
async function plays(): Promise<void> {
  const { p, asked, link, told } = await start(390, 844), on = () => p.waitForFunction(() => document.querySelector('#radio')!.classList.contains('radio-playing')), off = () => p.waitForFunction(() => !document.querySelector('#radio')!.classList.contains('radio-playing'));
  assert.equal(asked.length, 0);
  await p.tap1('#song'); assert.ok(await p.evaluate(() => { const b = document.querySelector('#radio-body')!; return b.scrollWidth <= b.clientWidth; }), 'the radio is wider than its window');
  await p.evaluate(() => document.querySelector<HTMLElement>('#radio')!.hidePopover());
  await link('https://youtube.com/@lofigirl');
  assert.match(await p.locator('#radio [data-status]').innerText(), /ลิงก์นี้เล่นไม่ได้/); assert.equal(asked.length, 0);
  await p.locator('#radio-tube input').fill(`https://youtu.be/${V}?si=x`); await p.locator('#radio-tube input').press('Enter'); await on();
  assert.equal(await p.locator('#radio:popover-open').count(), 0);
  assert.match(asked[0]!.url, new RegExp(`/embed/${V}\\?.*enablejsapi=1`)); assert.ok(asked[0]!.from, 'YouTube refuses a page that does not say who it is');
  assert.equal(await p.locator('#tube').innerText(), ''); assert.match(await told(), /playVideo/, 'it was never asked to begin');
  // With repeat on, a video that ends starts over.
  await p.tap1('#song'); await p.locator('#radio [data-action=tubeloop]').click(); await p.evaluate(() => document.querySelector<HTMLElement>('#radio')!.hidePopover());
  await p.frames().find((f: any) => f.url().includes('youtube-nocookie'))!.evaluate('state(0)'); await p.waitForTimeout(400); assert.match(await told(), /seekTo:0,true playVideo$/); await on();
  // The radio's own button and the mute speak to the video.
  await p.tap1('#song'); await p.locator('#radio .radio-transport [data-action=toggle]').click(); await off(); assert.match(await told(), /pauseVideo/);
  await p.locator('#radio .radio-transport [data-action=toggle]').click(); await on();
  await p.evaluate(() => { const v = document.querySelector<HTMLInputElement>('#radio [data-volume]')!; v.value = '0'; v.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(200); assert.match(await told(), /mute$/);
  // Out of sight it waits, and goes on after.
  await p.evaluate(() => { document.querySelector<HTMLElement>('#radio')!.hidePopover(); document.body.classList.add('photo'); }); await off();
  await p.evaluate(() => document.body.classList.remove('photo')); await on();
  // Anything else that plays closes it.
  await p.tap1('#song'); await p.locator('#radio [data-action=original]').click(); await p.locator('#tube').waitFor({ state: 'hidden' }); assert.equal(await p.locator('#tube iframe').count(), 0);
  // It is remembered, with its name, and can be forgotten.
  await p.reload(); await p.waitForTimeout(800); await p.evaluate(() => { for (const x of document.querySelectorAll<HTMLElement>('[popover]:popover-open')) x.hidePopover(); }); await p.tap1('#song');
  const row = p.locator('.radio-tubes li'); assert.equal((await row.innerText()).trim(), 'Rain <b>study</b> mix');
  await row.locator('button').first().click(); await on(); await p.tap1('#song'); await p.locator('[data-action=tubeoff]').click(); assert.equal(await p.locator('#tube').isVisible(), false); assert.equal(await p.locator('[data-action=tubeoff]').isVisible(), false); await row.locator('button').last().click(); assert.equal(await row.count(), 0);
  await p.locator('#radio-tube input').fill(`https://youtu.be/${BAD}`); await p.locator('#radio-tube .radio-go').click();
  await p.waitForFunction(() => document.querySelector('#toast')!.textContent!.includes('ไม่ให้เล่นนอก YouTube')); assert.equal(await p.locator('#tube').isVisible(), false);
  assert.deepEqual(p.errs, []); console.log('PASS a YouTube link plays, pauses, waits out of sight, and says why when it cannot'); await p.context().close();
}
async function breaks(): Promise<void> {
  const { p, link } = await start(1180, 820);
  await p.tap1('#song'); await p.evaluate(() => { for (const k of ['break', 'resume']) { const x = document.querySelector<HTMLInputElement>(`#radio [data-focus=${k}]`)!; x.checked = true; x.dispatchEvent(new Event('change', { bubbles: true })); } document.querySelector<HTMLElement>('#radio')!.hidePopover(); });
  await p.tap1('#go'); await link(`https://youtu.be/${V}`);
  const is = (on: boolean) => p.waitForFunction((on: boolean) => document.querySelector('#radio')!.classList.contains('radio-playing') === on, on);
  await is(true); await p.tap1('#go'); await is(false); await p.tap1('#go'); await is(true);
  console.log('PASS the video rests with the timer and comes back with it'); await p.context().close();
}
const OPEN = 'PLopenlist00001', CLOSED = 'PLclosedlist001', W = 'zzzzzzzzzz1';
async function own(width = 390, height = 844): Promise<void> {
  const { p, asked } = await start(width, height), c = p.context();
  await c.route('https://accounts.google.com/gsi/client', (r: any) => r.fulfill({ contentType: 'text/javascript', body: `window.google={accounts:{oauth2:{revoke(t){window.gone=t},initTokenClient(o){window.asked=o.scope;return{requestAccessToken(){const t=(window.turn=(window.turn||0)+1);if(t===1)o.error_callback({type:'popup_closed'});else if(t===2)o.callback({access_token:'t',scope:''});else o.callback({access_token:'t',scope:o.scope})}}}}}}` }));
  await c.route('https://www.googleapis.com/youtube/v3/**', (r: any) => {
    const url = new URL(r.request().url()); assert.equal(r.request().headers().authorization, 'Bearer t');
    return r.fulfill({ json: url.pathname.endsWith('/playlists') ? { items: [
      { id: OPEN, snippet: { title: 'เพลงอ่านหนังสือตอนดึกที่ชื่อยาวมากจนเกินหนึ่งบรรทัด <i>' }, contentDetails: { itemCount: 42 }, status: { privacyStatus: 'public' } },
      { id: CLOSED, snippet: { title: 'ของฉันคนเดียว' }, contentDetails: { itemCount: 2 }, status: { privacyStatus: 'private' } }] }
      : { items: [V, W].map((videoId) => ({ contentDetails: { videoId } })) } });
  });
  await p.tap1('#song'); const go = p.locator('[data-action=ytmine]'), said = p.locator('.radio-mine-note');
  await go.click(); await p.waitForFunction(() => document.querySelector('.radio-mine-note')!.textContent !== 'กำลังเปิด Google'); if (/พร้อมแล้ว/.test(await said.innerText())) await go.click();
  await said.filter({ hasText: 'ปิดก่อนเสร็จ' }).waitFor(); await go.click(); await said.filter({ hasText: 'ยังไม่ได้อนุญาต' }).waitFor(); await go.click();
  const lists = p.locator('.radio-mine button'); await lists.first().waitFor(); assert.equal(await lists.count(), 2);
  assert.equal(await p.evaluate(() => (window as any).asked), 'https://www.googleapis.com/auth/youtube.readonly');
  assert.ok(await p.evaluate(() => { const b = document.querySelector('#radio-body')!; return b.scrollWidth <= b.clientWidth; }), 'a long name makes the radio too wide');
  if (process.env.OUT) { await lists.last().scrollIntoViewIfNeeded(); await p.screenshot({ path: `${process.env.OUT}/yt-mine-${width}.png` }); }
  await lists.last().click(); await p.locator('#tube iframe').waitFor(); await p.waitForFunction(() => document.querySelector('#radio')!.classList.contains('radio-playing'));
  const shown = new URL(asked.at(-1)!.url); assert.match(shown.pathname, new RegExp(V)); assert.equal(shown.searchParams.get('playlist'), W);
  await p.tap1('#song'); await lists.first().click(); await p.waitForFunction((l: string) => document.querySelector<HTMLIFrameElement>('#tube iframe')!.src.includes(l), OPEN);
  const kept = await p.evaluate(() => localStorage.getItem('palisle-radio:youtube')!); assert.ok(kept.includes(OPEN) && !kept.includes(W) && !kept.includes(CLOSED));
  await p.tap1('#song'); /* The page takes a second tap on one spot for a slip. */ await p.waitForTimeout(900); await p.locator('[data-action=ytleave]').click(); assert.equal(await p.evaluate(() => (window as any).gone), 't'); assert.equal(await lists.count(), 0);
  assert.deepEqual(p.errs, []); console.log('PASS their own playlists, a private one too, after a closed window and an empty box'); await c.close();
}
/** Until Google has reviewed the app, nothing on the page may lead to its warning. */
const EXTRAS = (process.env.VITE_GOOGLE_EXTRAS ?? /^VITE_GOOGLE_EXTRAS=(.*)$/m.exec(readFileSync(new URL('../.env.production', import.meta.url), 'utf8'))?.[1]) === 'on';
async function hidden(): Promise<void> {
  const { p } = await start(390, 844);
  await p.tap1('#song'); await p.locator('#radio-tube input').waitFor(); assert.equal(await p.locator('[data-action=ytmine]').count(), 0);
  assert.deepEqual(p.errs, []); console.log('PASS the playlist button stays away, and a pasted link is still offered'); await p.context().close();
}
async function fits(width: number, height: number): Promise<void> {
  const { p, link } = await start(width, height, !process.env.SHOTS); await link(`https://youtu.be/${V}`); await p.waitForTimeout(process.env.SHOTS ? 9000 : 400);
  const r = await p.evaluate(() => { const box = (q: string) => { const r = document.querySelector(q)!.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] as const; }; return { screen: box('#tube'), card: box('#tube'), hud: box('#hud'), dock: box('#dock'), tools: box('.tools'), wide: document.documentElement.scrollWidth }; });
  const [l, t, x, y] = r.card, over = (o: readonly number[]) => Math.min(x, o[2]!) - Math.max(l, o[0]!) > 1 && Math.min(y, o[3]!) - Math.max(t, o[1]!) > 1;
  assert.ok(r.screen[2] - r.screen[0] >= 200 && r.screen[3] - r.screen[1] >= 200, `${width}: YouTube asks for 200 by 200`);
  assert.ok(l >= 0 && t >= 0 && x <= width && y <= height && r.wide <= width, `${width}: outside`);
  if (process.env.SHOTS) await p.evaluate(() => document.querySelector<HTMLElement>('#toast')!.hidePopover());
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.OUT}/yt-${width}.png` });
  assert.ok(!over(r.dock) && !over(r.tools), `${width}: over the buttons ${JSON.stringify(r)}`);
  await p.context().close();
}
// A few pages at a time: a small machine draws them all.
const all = [
  ...(process.env.SHOTS ? [] : await Promise.allSettled([plays(), breaks(), ...(EXTRAS ? [own(), own(320, 568)] : [hidden()])])),
  ...await Promise.allSettled(([[320, 568], [360, 640], [390, 844], [844, 390], [820, 1180], [1180, 820]] as const).map(([w, h]) => fits(w, h))),
];
await b.close();
const failed = all.filter((x) => x.status === 'rejected'); for (const f of failed) console.error((f as PromiseRejectedResult).reason);
if (failed.length) process.exit(1); console.log('PASS the video fits every screen and covers no button');
