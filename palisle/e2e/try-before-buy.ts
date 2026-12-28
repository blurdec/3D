/** Exercise checkout through the real shop and island editor on the local Worker. */
import assert from 'node:assert/strict';
import { chromium, site } from './kit.ts';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const yesterday = Date.now() - 86_400_000;
    const log = Array.from({ length: 12 }, (_, i) => ({ at: yesterday - i * 86_400_000, min: 100, sub: '' }));
    localStorage.setItem('palisle', JSON.stringify({ seed: 9, rounds: log.length, log, things: { tour: { v: 'done', t: yesterday } } }));
    localStorage.setItem('palisle:gear', 'low');
    // This checks the editor and save. Skip rasterization on runners with software graphics.
    for (const method of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced'] as const) {
      WebGL2RenderingContext.prototype[method] = () => {};
    }
  });
  const tap = async (selector: string) => page.locator(selector).click();
  const receipts = () => page.evaluate(() => {
    const things = JSON.parse(localStorage.getItem('palisle')!).things;
    return Object.entries(things as Record<string, { v: unknown }>).filter(([key, { v }]) => v !== null && /^(buy|put):/.test(key));
  });
  await page.goto(site.base + '/play?open=shop');
  await page.locator('#view.on').waitFor({ state: 'attached', timeout: 90_000 });
  await tap('#shop [data-shelf=garden]');
  await tap('#shop [data-good=tub]');
  await tap('#shop [data-do=try]');
  await tap('#build-panel [data-dye=blue]');
  await tap('#build-panel [data-do=sure]');
  await page.locator('#build-panel [data-do=pay]').waitFor();
  await page.keyboard.press('ArrowLeft');
  await page.locator('#build-panel [data-do=pay]').waitFor({ state: 'detached' });
  assert.deepEqual(await receipts(), []);
  await tap('#build-panel [data-do=untry]');
  assert.deepEqual(await receipts(), []);

  await tap('#shop [data-do=try]');
  await tap('#build-panel [data-dye=blue]');
  await tap('#build-panel [data-do=sure]');
  await tap('#build-panel [data-do=pay]');
  await page.locator('#build-panel [data-do=pay]').waitFor({ state: 'detached' });
  const saved = await receipts();
  assert.equal(saved.length, 2);
  assert.deepEqual(saved.find(([key]) => key.startsWith('buy:'))?.[1].v, { g: 'tub', p: 60 });
  assert.equal((saved.find(([key]) => key.startsWith('put:'))?.[1].v as { c: string }).c, 'blue');
  await tap('#build-undo');
  assert.equal((await receipts()).length, 1);
  await tap('#build-redo');
  assert.equal((await receipts()).length, 2);
  console.log('PASS moving requires a new confirmation, cancel is free, and a purchase writes one receipt and one placement');

  const beforeInstrument = await receipts();
  await tap('#build-done');
  await page.locator('.tool[popovertarget=bag]').click();
  await page.locator('#bag').getByRole('button', { name: 'ร้านค้า', exact: true }).click();
  await tap('#shop [data-shelf=studio]');
  await tap('#shop [data-good=guitar]');
  await tap('#shop [data-do=try]');
  await tap('#build-panel [data-dye=pink]');
  await tap('#build-panel [data-do=tune]');
  await page.locator('#build-panel [data-size=s]').evaluate((slider: HTMLInputElement) => {
    slider.value = '1.2'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('r');
  assert.deepEqual(await receipts(), beforeInstrument);
  const confirmInstrument = page.locator('#build-panel [data-do=pay]');
  await tap('#build-panel [data-do=sure]');
  // The scaled, rotated guitar may need more room than the original preview.
  for (const direction of ['ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowRight']) {
    if (await confirmInstrument.isVisible()) break;
    await page.keyboard.press(direction);
    await tap('#build-panel [data-do=sure]');
  }
  assert.equal(await confirmInstrument.isVisible(), true, await page.locator('#build-why').textContent());
  await confirmInstrument.click();
  await page.locator('#build-panel [data-do=pay]').waitFor({ state: 'detached' });
  const instruments = (await receipts()).filter(([, entry]) => (entry.v as { g: string }).g === 'guitar');
  assert.equal(instruments.filter(([key]) => key.startsWith('buy:')).length, 1);
  assert.deepEqual(instruments.find(([key]) => key.startsWith('buy:'))?.[1].v, { g: 'guitar', p: 270 });
  const placement = instruments.find(([key]) => key.startsWith('put:'))?.[1].v as { c: string; s: number; r: number };
  assert.equal(placement.r, 1);
  assert.equal(placement.c, 'pink');
  assert.equal(placement.s, 1.2);
  console.log('PASS Music Studio instrument preview, purchase, size and dye with the existing island editor');
} finally {
  await browser.close();
}
