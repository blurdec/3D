/* Going over cards with the companion: bring them in from a file, flip, mark, and come out again. */
import assert from 'node:assert/strict';
import { launch, open } from './kit.ts';

const flat = process.env.FLAT === '1', OUT = process.env.OUT ?? '.';
const b = await launch();
for (const [w, h] of (process.env.SIZES ?? '390x844').split(',').map((s) => s.split('x').map(Number) as [number, number])) {
  const page = await open(b, { vp: { width: w, height: h }, url: '/play', flat });
  if (await page.locator('[data-guest]').isVisible()) await page.locator('[data-guest]').click();
  await page.tap1('[popovertarget="plan"]');
  await page.locator('#plan [data-tab="study"]').first().click();
  await page.locator('#plan summary', { hasText: 'CSV' }).click();
  await page.locator('#plan form[data-import] input[type="file"]').setInputFiles({ name: 'c.csv', mimeType: 'text/csv', buffer: Buffer.from('Derivative of x²,2x\nเมืองหลวงของญี่ปุ่นคืออะไร,โตเกียว\n"cell, organelle that makes energy",mitochondrion\n') });
  // A tap right after another in the same place is dropped on purpose (ui/twice.ts): wait as a person would.
  await page.waitForTimeout(500);
  await page.locator('#plan form[data-import] button[type="submit"]').click();
  await page.waitForTimeout(500);
  await page.locator('[data-with-pal]').click().catch(async (e) => { await page.screenshot({ path: `${OUT}/review-fail.png` }).catch(() => {}); throw e; });
  await page.locator('#review:popover-open').waitFor();
  assert.equal(await page.locator('#review-count').textContent(), '1 / 3');
  const first = await page.locator('#review-spoken').textContent();
  await page.waitForTimeout(flat ? 500 : 9000);
  if (process.env.OUT) await page.screenshot({ path: `${OUT}/review-${flat ? 'flat' : '3d'}-${w}x${h}-front.png` });
  // Nothing of the controls may fall off the screen.
  for (const s of ['#review-top', '#review-bar']) {
    const r = (await page.locator(s).boundingBox())!;
    assert.ok(r.x >= -1 && r.y >= -1 && r.x + r.width <= w + 1 && r.y + r.height <= h + 1, `${s} is off a ${w}x${h} screen: ${JSON.stringify(r)}`);
  }
  await page.locator('#review-bar [data-review="flip"]').click();
  await page.locator('#review-bar [data-review="yes"]').waitFor();
  await page.waitForTimeout(500);
  assert.notEqual(await page.locator('#review-spoken').textContent(), first);
  await page.waitForTimeout(flat ? 200 : 6000);
  if (process.env.OUT) await page.screenshot({ path: `${OUT}/review-${flat ? 'flat' : '3d'}-${w}x${h}-back.png` });
  await page.locator('#review-bar [data-review="yes"]').click();
  await page.waitForFunction(() => document.querySelector('#review-count')!.textContent === '2 / 3');
  await page.waitForTimeout(1000);
  for (const what of ['no', 'yes']) {
    await page.locator('#review-bar [data-review="flip"]').click();
    await page.waitForTimeout(500);
    await page.locator(`#review-bar [data-review="${what}"]`).click();
    await page.waitForTimeout(1200);
  }
  assert.match((await page.locator('#review-bar .review-end').textContent())!, /2.*3/);
  await page.locator('#review-bar [data-review="close"]').click();
  await page.locator('#review').waitFor({ state: 'hidden' });
  assert.ok(await page.locator('#dock').isVisible(), 'the island comes back');
  assert.deepEqual(page.errs, []);
  await page.context().close();
  console.log(`PASS review ${w}x${h}${flat ? ' without 3D' : ''}`);
}
await b.close();
