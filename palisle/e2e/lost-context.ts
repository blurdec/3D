/** A browser may hand over a 3D context that is already dead (Safari does): the island must still arrive. */
import assert from 'node:assert/strict';
import { launch, open, site } from './kit.ts';

const browser = await launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 720 }, reducedMotion: 'reduce' });
  // The first page of the tab gets a lost context; a page loaded again gets a good one.
  await ctx.addInitScript(() => {
    if (sessionStorage.killed) return;
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, o?: unknown) {
      const gl = get.call(this, kind as 'webgl2', o);
      if (kind === 'webgl2' && this.id === 'view' && gl && !sessionStorage.killed) { sessionStorage.killed = '1'; gl.getExtension('WEBGL_lose_context')!.loseContext(); }
      return gl;
    } as typeof get;
  });
  // open() itself waits for the island.
  const page = await open(browser, { ctx, url: '/play?debug=1' });
  assert.equal(await page.locator('#still').isVisible(), false);
  console.log('PASS a dead 3D context is replaced by loading the page once more');

  // A device whose context is always dead keeps the still picture, and does not go on reloading.
  const dead = await browser.newContext({ viewport: { width: 1080, height: 720 }, reducedMotion: 'reduce' });
  await dead.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, o?: unknown) {
      const gl = get.call(this, kind as 'webgl2', o);
      if (kind === 'webgl2' && this.id === 'view') (gl as WebGL2RenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext();
      return gl;
    } as typeof get;
  });
  const flat = await dead.newPage(); let loads = 0;
  flat.on('load', () => loads++);
  await flat.goto(site.base + '/play?debug=1');
  await flat.locator('#still').waitFor({ timeout: 120_000 });
  await flat.waitForTimeout(3000);
  assert.equal(loads, 2);
  console.log('PASS a context that stays dead leaves the still picture');
} finally { await browser.close(); }
