/** Uses a disposable Worker and software WebGL. Hardware recovery is checked separately on the device. */
import assert from 'node:assert/strict';
import { launch, site, tab } from './kit.ts';

const browser = await launch();
const pointer = { viewport: tab, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' as const, reducedMotion: 'reduce' as const };
const model = '**/assets/nature-*.glb';
async function page() {
  const p = await browser.newPage(pointer);
  p.setDefaultTimeout(45_000);
  await p.addInitScript(() => {
    if (!localStorage.getItem('palisle')) localStorage.setItem('palisle', JSON.stringify({ seed: 7, rounds: 3, things: { tour: { v: 'done', t: 1 } } }));
  });
  return p;
}
const go = (p: any) => p.goto(site.base + '/play?render-debug=1', { waitUntil: 'domcontentloaded' });
async function phase(p: any, value: string): Promise<void> {
  try { await p.locator(`body[data-render="${value}"]`).waitFor(); }
  catch (error) { console.error(await p.locator('#render-log').textContent()); throw error; }
}

try {
  const live = await page();
  let release!: () => void;
  const hold = new Promise<void>((resolve) => { release = resolve; });
  try {
    await live.route(model, async (r: any) => { await hold; await r.continue(); });
    await go(live);
    await phase(live, 'loading');
    await live.waitForFunction(() => (document.getElementById('island-picture') as HTMLImageElement).naturalWidth > 0);
    assert.equal(await live.locator('.island-photo').evaluate((e: HTMLElement) => getComputedStyle(e).opacity), '1');
    assert.equal(await live.locator('#view.on').count(), 0);
    release();
    await phase(live, 'live');
    assert.match(await live.locator('#render-log').textContent(), /Frame ready: \d+×\d+/);
    await live.evaluate(() => {
      const gl = (document.getElementById('view') as HTMLCanvasElement).getContext('webgl2')!;
      const ext = gl.getExtension('WEBGL_lose_context')!;
      ext.loseContext();
      Object.assign(window, { restoreIslandForTest: () => ext.restoreContext() });
    });
    await phase(live, 'lost');
    assert.equal(await live.locator('#view.on').count(), 0);
    assert.equal(await live.locator('.island-photo').evaluate((e: HTMLElement) => getComputedStyle(e).opacity), '1');
    if (await live.locator('#daily:popover-open .close').isVisible()) await live.locator('#daily .close').click();
    await live.locator('#go').click();
    await live.waitForFunction(() => JSON.parse(localStorage.getItem('palisle')!).timer.status === 'running');
    await live.evaluate(() => (window as unknown as { restoreIslandForTest(): void }).restoreIslandForTest());
    await phase(live, 'live');
    const recovery = await live.locator('#render-log').textContent();
    assert.match(recovery, /WebGL restored/);
    const frames = [...recovery.matchAll(/Frame ready: (\d+)×(\d+)/g)];
    assert(frames.length >= 2);
    const area = (frame: RegExpMatchArray) => Number(frame[1]) * Number(frame[2]);
    assert(area(frames.at(-1)!) < area(frames[0]!));
    assert.equal(await live.evaluate(() => JSON.parse(localStorage.getItem('palisle')!).timer.status), 'running');
    console.log('PASS loading picture, live context loss, focus timer, and light 3D recovery without reload');
  } finally { release(); await live.close(); }

  const failed = await page();
  try {
    await failed.route(model, (r: any) => r.abort());
    await failed.route('**/i/grow-*-640.webp', (r: any) => r.abort());
    await go(failed);
    await phase(failed, 'fallback');
    assert.match(await failed.locator('#render-log').textContent(), /Could not load or decode the island model/);
    assert.equal(await failed.locator('#view.on').count(), 0);
    assert.equal(await failed.locator('#still').isVisible(), true);
    assert.equal(await failed.locator('.island-photo').isVisible(), true);
    assert.match(await failed.locator('.island-photo').evaluate((image: HTMLElement) => getComputedStyle(image).backgroundImage), /data:image\/webp/);
    assert.equal(await failed.locator('#go').isVisible(), true);
    console.log('PASS model and image requests fail independently, bundled image and controls stay available');
  } finally { await failed.close(); }

  const rough = await page();
  try {
    // With motion reduced a still island draws nothing, so no frame could go wrong.
    await rough.emulateMedia({ reducedMotion: 'no-preference' });
    await go(rough);
    await phase(rough, 'live');
    // Touch and many pixels give up smooth edges, yet a picture is kept for the next visit too.
    assert.match(await rough.locator('#render-log').textContent(), /MSAA off/);
    await rough.waitForFunction(() => { void caches.keys().then(async (names) => { for (const n of names) for (const r of await (await caches.open(n)).keys()) if (r.url.includes('/first/')) document.body.dataset.kept = '1'; }); return document.body.dataset.kept === '1'; }, undefined, { polling: 500 });
    await rough.evaluate(() => {
      const proto = WebGL2RenderingContext.prototype, draw = proto.drawElements, w = window as unknown as { bad: number; drawn: number };
      w.bad = 1; w.drawn = 0;
      proto.drawElements = function (...a) { if (w.bad > 0) { w.bad--; throw new Error('bad frame for test'); } w.drawn++; return draw.apply(this, a); };
    });
    await rough.waitForFunction(() => (window as unknown as { drawn: number }).drawn > 100);
    assert.equal(await rough.evaluate(() => document.body.dataset.render), 'live');
    await rough.evaluate(() => { (window as unknown as { bad: number }).bad = Infinity; });
    await phase(rough, 'fallback');
    assert.equal(await rough.locator('#still').isVisible(), true);
    console.log('PASS one bad frame is drawn again, endless ones leave the picture, and a tablet keeps its picture');
  } finally { await rough.close(); }

  for (const mode of ['dead-first', 'null-first', 'dead-always']) {
    const fresh = await page();
    try {
      await fresh.addInitScript((mode: string) => {
        const get = HTMLCanvasElement.prototype.getContext;
        let tried = false;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, attrs?: unknown) {
          if (this.id !== 'view' || name !== 'webgl2' || (tried && mode !== 'dead-always')) return Reflect.apply(get, this, [name, attrs]);
          tried = true;
          if (mode === 'null-first') return null;
          const gl = get.call(this, 'webgl2', attrs as WebGLContextAttributes) as WebGL2RenderingContext | null;
          gl?.getExtension('WEBGL_lose_context')?.loseContext();
          return gl;
        } as typeof get;
      }, mode);
      let navigations = 0;
      fresh.on('framenavigated', (frame: any) => { if (frame === fresh.mainFrame()) navigations++; });
      await go(fresh);
      if (mode === 'dead-always') {
        await phase(fresh, 'fallback');
        assert.match(await fresh.locator('#render-log').textContent(), /WebGL2 context already lost/);
        assert.equal(await fresh.locator('#still').isVisible(), true);
      } else {
        await phase(fresh, 'live');
        assert.match(await fresh.locator('#render-log').textContent(), /fresh canvas · MSAA off/);
      }
      assert.equal(navigations, 1);
      console.log('PASS WebGL start with ' + mode + ' without a reload loop');
    } finally { await fresh.close(); }
  }
} finally { await browser.close(); }
