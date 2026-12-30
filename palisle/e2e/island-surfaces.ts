/** Verify the island's new entry points against a built Worker and a disposable save. */
import assert from 'node:assert/strict';
import { chromium, site } from './kit.ts';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

try {
  const mobile = await browser.newContext({ viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  mobile.setDefaultTimeout(20_000);
  const errors: string[] = [];
  mobile.on('page', (page) => page.on('pageerror', (error: Error) => errors.push(error.message)));
  await mobile.addInitScript(() => {
    if (self !== top || !location.pathname.startsWith('/play') || sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const yesterday = Date.now() - 86_400_000;
    const log = Array.from({ length: 12 }, (_, i) => ({ at: yesterday - i * 86_400_000, min: 100, sub: '' }));
    localStorage.setItem('palisle', JSON.stringify({ seed: 9, rounds: log.length, log, things: { tour: { v: 'done', t: yesterday } } }));
    localStorage.setItem('palisle:gear', 'low');
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: Parameters<typeof context>) {
      return String(args[0]).startsWith('webgl') ? null : Reflect.apply(context, this, args);
    } as typeof context;
  });
  let page = await mobile.newPage();
  const visit = async (path: string): Promise<void> => {
    await page.close();
    page = await mobile.newPage();
    await page.goto(site.base + path, { waitUntil: 'domcontentloaded' });
  };
  const tap = (selector: string) => page.locator(selector).click();
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('palisle')!));
  const bag = async (selector: string) => { await tap('.tool[popovertarget=bag]'); await page.locator('#bag').getByRole('button', { name: selector, exact: true }).click(); };

  await page.goto(site.base + '/play?go=widget', { waitUntil: 'domcontentloaded' });
  await page.locator('#focus-widget:popover-open').waitFor();
  await page.locator('#widget-toggle').tap();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('palisle')!).timer.status === 'running');
  await page.locator('#widget-toggle').press('Enter');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('palisle')!).timer.status === 'paused');
  assert.equal((await save()).rounds, 12);

  console.log('PASS Focus Widget controls the main timer');
  await visit('/play?open=storage');
  await page.locator('#storage:popover-open').waitFor();
  await page.waitForFunction(() => ['songs', 'album', 'flash'].every((part) => document.querySelector('#storage-' + part)?.textContent === '0'));
  await tap('#storage-radio');
  await page.locator('#radio:popover-open .radio-library').waitFor();
  assert.equal(await page.locator('#storage:popover-open').count(), 0);

  console.log('PASS Storage Manager counts local files and links to the Radio Library');
  await visit('/play?open=updates');
  await page.locator('#paper:popover-open .bulletin .edition li').first().waitFor();

  await visit('/play?open=showcase');
  await page.locator('#showcase:popover-open').waitFor();
  const listing = await page.locator('#showcase-browse').getAttribute('href');
  assert.equal(listing, '/islands');
  assert.equal((await page.request.get(site.base + listing)).status(), 200);
  await tap('#showcase-card');
  await page.locator('#me:popover-open').waitFor();

  console.log('PASS the in-app Changelog and opt-in Community Showcase entry points');
  // History also works in this context without WebGL.
  await visit('/play');
  await page.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem('palisle')!).things).some((key) => key.startsWith('came:')));
  await page.waitForTimeout(4200);
  assert.equal(await page.locator('#daily:popover-open').count(), 0);
  await bag('เกาะวันวาน');
  await tap('#past-history summary');
  const milestone = page.locator('#past-milestones button').last(), round = await milestone.getAttribute('value');
  await milestone.press('Enter');
  await page.waitForFunction((value) => (document.querySelector('#past-at') as HTMLInputElement).value === value, round);
  assert.equal(await milestone.getAttribute('aria-current'), 'true');
  await tap('#past-close');
  assert.equal((await save()).rounds, 12);

  await tap('#friend');
  const sample = page.locator('#pal-sample');
  await sample.waitFor();
  const first = await sample.textContent();
  await tap('#pal [data-sample]');
  assert.notEqual(await sample.textContent(), first);
  await page.locator('#pal [data-temper][aria-pressed=false]').first().click();
  await page.locator('#pal [data-reset-temper]').waitFor();
  assert.ok(Object.entries((await save()).things).some(([key, entry]) => key.endsWith(':temper') && (entry as { v: unknown }).v));
  await tap('#pal [data-reset-temper]');
  assert.equal(await page.locator('#pal [data-reset-temper]').count(), 0);
  assert.deepEqual(errors, []);
  await mobile.close();
  console.log('PASS phone 320px Focus Widget, Storage Manager, Changelog, Showcase, companion personality and no-WebGL Timeline');

  const scene = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  await scene.addInitScript(() => {
    if (self !== top || !location.pathname.startsWith('/play')) return;
    const yesterday = Date.now() - 86_400_000;
    const log = Array.from({ length: 12 }, (_, i) => ({ at: yesterday - i * 86_400_000, min: 100, sub: '' }));
    localStorage.setItem('palisle', JSON.stringify({ seed: 9, rounds: log.length, log, things: { tour: { v: 'done', t: yesterday } } }));
    localStorage.setItem('palisle:gear', 'low');
    for (const method of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced'] as const) {
      WebGL2RenderingContext.prototype[method] = () => {};
    }
  });
  await scene.goto(site.base + '/play', { waitUntil: 'domcontentloaded' });
  await scene.locator('#view.on').waitFor({ state: 'attached', timeout: 90_000 });
  const press = (selector: string) => scene.locator(selector).click();
  await press('.tool[popovertarget=bag]');
  await scene.locator('#bag').getByRole('button', { name: 'แผนที่', exact: true }).click();
  await press('#places .expansion-map summary');
  const plots = scene.locator('#places [data-plot-preview]');
  assert.equal(await plots.count(), 3);
  await plots.first().click();
  await scene.locator('#build.dream').waitFor();
  const sceneSave = () => scene.evaluate(() => JSON.parse(localStorage.getItem('palisle')!));
  assert.equal(Object.keys((await sceneSave()).things).filter((key) => /^(buy|put):/.test(key)).length, 0);
  await press('#build-done');
  await scene.locator('#build').waitFor({ state: 'hidden' });
  // The build sheet fades out for a moment, and a tap in that moment does not open the companion.
  await scene.waitForTimeout(1200);
  await press('#friend');
  await press('#pal [data-go=home]');
  await press('#inside-panel [data-do=lamp]');
  const lamp = async () => Object.entries((await sceneSave()).things)
    .find(([key]) => /^room:.*:light$/.test(key))?.[1] as { v: boolean } | undefined;
  assert.equal((await lamp())?.v, true);
  await scene.locator('#inside-panel [data-do=lamp]').press('Enter');
  assert.equal((await lamp())?.v, false);
  await press('#inside-panel [data-do=nap-bed]');
  await scene.getByText('ขอพักบนเตียงแป๊บนึงนะ', { exact: true }).waitFor();
  assert.equal((await sceneSave()).timer.status, 'idle');
  await scene.close();
  console.log('PASS 390px 3D scene controls for a free Expansion preview and existing home furniture');
} finally {
  await browser.close();
}
