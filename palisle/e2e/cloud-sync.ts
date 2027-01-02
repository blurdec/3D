/** The browser flow uses an isolated D1 database and the test Worker's Google token issuer. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, open } from './kit.ts';

const browser = await launch(), sub = 'two-devices-' + Date.now();
const guest = JSON.stringify({ seed: 29, things: { tour: { v: 'done', t: Date.now() } } });
const data = (page: any, name: string, uploaded = false) => page.waitForFunction(
  ({ name, uploaded }: { name: string; uploaded: boolean }) => Object.values(JSON.parse(localStorage.getItem('palisle') ?? '{}').things ?? {})
    .some((t: any) => t.v?.n === name && (!uploaded || t.up === true)), { name, uploaded },
);
const logIn = async (page: any): Promise<void> => {
  await page.evaluate(() => document.getElementById('me')!.showPopover());
  await page.locator('#fake-google').click();
  await page.locator('#me [data-do=logout]').waitFor();
  await page.locator('#me .close').click();
};
const task = async (page: any, name: string): Promise<void> => {
  await page.evaluate(() => document.getElementById('plan')!.showPopover());
  const form = page.locator('#plan form[data-new]');
  await form.locator('input').fill(name);
  await form.locator('button').click();
  await data(page, name);
};
try {
  const device = () => open(browser, { flat: true, google: [sub, 'Palisle QA'], seed: { palisle: guest } });
  const first = await device();
  await task(first, 'Guest study notes');
  await logIn(first);
  await data(first, 'Guest study notes', true);

  const second = await device();
  await logIn(second);
  await data(second, 'Guest study notes', true);
  await first.context().setOffline(true);
  await task(first, 'Offline reading list');
  await task(second, 'Online coursework');
  await data(second, 'Online coursework', true);
  await first.context().setOffline(false);
  await data(first, 'Offline reading list', true);
  await data(first, 'Online coursework', true);
  await second.reload();
  await data(second, 'Offline reading list', true);
  const count = await second.evaluate(() => Object.values(JSON.parse(localStorage.getItem('palisle') ?? '{}').things ?? {})
    .filter((t: any) => t.v?.n === 'Guest study notes').length);
  assert.equal(count, 1);
  console.log('PASS guest migration and two devices merge independent offline and online edits once');

  // A picture on a flashcard: up from one device, down on the other, and off the browser again after signing out.
  const cards = async (page: any): Promise<void> => { await page.evaluate(() => document.getElementById('plan')!.showPopover()); await page.locator('#plan [data-tab="study"]').first().click(); };
  const stored = (page: any): Promise<number> => page.evaluate(() => new Promise<number>((done, fail) => {
    const r = indexedDB.open('focus-island-flashcards', 1); r.onupgradeneeded = () => r.result.createObjectStore('pictures'); r.onerror = () => fail(r.error);
    r.onsuccess = () => { const q = r.result.transaction('pictures').objectStore('pictures').count(); q.onsuccess = () => { r.result.close(); done(q.result); }; };
  }));
  await cards(first);
  await first.locator('#plan summary', { hasText: 'เพิ่มแฟลชการ์ด' }).click();
  const form = first.locator('#plan form[data-new-flash]');
  await form.locator('[name=front]').fill('Leaf'); await form.locator('[name=back]').fill('ใบไม้');
  await form.locator('[name=picture]').setInputFiles({ name: 'leaf.png', mimeType: 'image/png', buffer: await first.screenshot({ clip: { x: 0, y: 0, width: 300, height: 200 } }) });
  const up = first.waitForResponse((r: any) => r.url().endsWith('/api/flash/put'));
  await form.locator('button[type=submit]').click();
  assert.equal((await up).status(), 200);
  await second.reload(); await cards(second);
  const shown = second.locator('#plan img[data-flash-picture]').first();
  await shown.waitFor({ state: 'visible' });
  assert.equal(await shown.evaluate((i: HTMLImageElement) => i.naturalWidth), 300);
  assert.equal(await stored(second), 1);
  await second.evaluate(() => { document.getElementById('plan')!.hidePopover(); document.getElementById('me')!.showPopover(); });
  await second.locator('#me [data-do=logout]').click();
  await second.locator('#fake-google').waitFor();
  assert.equal(await stored(second), 0);
  assert.equal(await stored(first), 1);
  console.log('PASS a flashcard picture reaches the other device and leaves it on signing out');

  // Hidden until Google has reviewed the app.
  const extras = (process.env.VITE_GOOGLE_EXTRAS ?? /^VITE_GOOGLE_EXTRAS=(.*)$/m.exec(readFileSync(new URL('../.env.production', import.meta.url), 'utf8'))?.[1]) === 'on';
  if (!extras) {
    const scan = await open(browser, { flat: true, url: '/play?open=scan', seed: { palisle: guest } });
    await scan.locator('dialog.schedule-import [data-schedule-file]').waitFor({ state: 'attached' });
    assert.equal(await scan.locator('[data-calendar-import]').count(), 0);
    console.log('PASS the Calendar button stays away, and a file can still be chosen');
  } else {
    // The real import UI, with only the external Google consent and Calendar responses simulated.
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Bangkok' });
    await ctx.route('https://accounts.google.com/gsi/client', (r: any) => r.fulfill({
      contentType: 'text/javascript',
      body: `window.google={accounts:{oauth2:{initTokenClient(o){window.calendarOptions={id:o.client_id,scope:o.scope,include:o.include_granted_scopes};return {requestAccessToken(){o.callback({access_token:'test-calendar-token'})}}}}}}`,
    }));
    let requests = 0;
    await ctx.route('https://www.googleapis.com/calendar/v3/calendars/primary/events?**', async (r: any) => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization', 'access-control-allow-methods': 'GET, OPTIONS' };
      if (r.request().method() === 'OPTIONS') { await r.fulfill({ status: 204, headers }); return; }
      assert.equal(r.request().method(), 'GET');
      assert.equal(r.request().headers().authorization, 'Bearer test-calendar-token');
      const query = new URL(r.request().url()).searchParams;
      assert.equal(query.get('singleEvents'), 'true');
      const monday = new Date(Date.parse(query.get('timeMin')!) + 86400000).toISOString().slice(0, 10);
      const lesson = { summary: 'Calendar QA Chemistry', location: 'Room 2', start: { dateTime: monday + 'T09:00:00+07:00' }, end: { dateTime: monday + 'T10:00:00+07:00' } };
      requests++;
      const page = query.get('pageToken');
      assert.equal(page, requests % 2 === 1 ? null : 'next+page/');
      await r.fulfill({ contentType: 'application/json', headers, body: JSON.stringify(page
        ? { items: [lesson] } : { items: [lesson], nextPageToken: 'next+page/' }) });
    });
    const calendarPage = await open(browser, { ctx, flat: true, url: '/play?open=scan', seed: { palisle: guest } });
    const dialog = calendarPage.locator('dialog.schedule-import');
    const button = dialog.locator('[data-calendar-import]');
    const status = dialog.locator('[data-import-status]');
    await button.click();
    await dialog.locator('[data-row]').first().waitFor();
    assert.equal(await dialog.locator('[data-row]').count(), 2);
    const options = await calendarPage.evaluate(() => (window as any).calendarOptions);
    assert.equal(options.id, '855821522917-0v0i2hah6gh7okjs9s0t0mbtc83n9grl.apps.googleusercontent.com');
    assert.equal(options.scope, 'https://www.googleapis.com/auth/calendar.events.readonly');
    assert.equal(options.include, false);
    await dialog.locator('[data-import-save]').click();
    await status.filter({ hasText: 'เพิ่มแล้ว 1 คาบ ข้ามคาบซ้ำหรือชนกัน 1 คาบ' }).waitFor();
    await button.click();
    await dialog.locator('[data-row]').first().waitFor();
    await dialog.locator('[data-import-save]').click();
    await status.filter({ hasText: 'เพิ่มแล้ว 0 คาบ ข้ามคาบซ้ำหรือชนกัน 2 คาบ' }).waitFor();
    const savedLessons = await calendarPage.evaluate(() => Object.values(JSON.parse(localStorage.getItem('palisle') ?? '{}').things ?? {})
      .filter((t: any) => t.v?.title === 'Calendar QA Chemistry').length);
    assert.equal(savedLessons, 1);
    assert.equal(requests, 4);
    await ctx.close();
    console.log('PASS read-only Calendar consent, GET-only pagination, and duplicate import prevention');
  }
} finally {
  await browser.close();
}
