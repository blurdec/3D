/** The companion in the Music Studio: every animal holds each instrument, and a touch lands where it sounded. */
import assert from 'node:assert/strict';
import { launch, open, S } from './kit.ts';

const browser = await launch();
const struck = (p: any): Promise<any> => p.evaluate(() => structuredClone((window as any).palisleStruck()));
try {
  // Drawing in 3D without a graphics card is slow: two animals by default, all six with EVERY=1.
  for (const who of process.env.EVERY ? ['cat', 'dog', 'rabbit', 'bear', 'fox', 'panda'] : ['cat', 'panda']) {
    const page = await open(browser, { url: '/play?debug=1&open=studio', name: who, dsf: .75, seed: { 'palisle:debug': JSON.stringify({ pals: { since: [[1, who]], names: {}, wears: {} } }) } });
    page.setDefaultTimeout(60_000);
    await page.locator('#music-studio:popover-open').waitFor();
    await page.waitForFunction(() => !!(window as any).palisleStruck, undefined, { timeout: 60_000 });
    await page.locator('#studio-picks [data-instrument="drums"]').press('Enter');
    await page.locator('#music-studio[data-instrument="drums"] #studio-pads').waitFor();
    await page.waitForTimeout(2500);
    for (const pad of ['kick', 'snare', 'hat', 'tom', 'cymbal']) {
      await page.locator(`#studio-pads [data-drum="${pad}"]`).press('Enter');
      await page.waitForFunction((n: string) => Object.values((window as any).palisleStruck()).some((s: any) => s.pad === n), pad, { timeout: 20000 });
      const hit = Object.values(await struck(page)).find((s: any) => s.pad === pad) as any;
      assert.ok(hit.miss < 0.12, `${who} ${pad} misses by ${hit.miss}`);
      if (pad === 'snare' && process.env.OUT) await page.screenshot({ path: `${S}/band-${who}.png` });
      await page.waitForTimeout(500);
    }
    await page.locator('#studio-picks [data-instrument="xylophone"]').press('Enter');
    await page.locator('#music-studio[data-instrument="xylophone"] #studio-keys').waitFor();
    await page.waitForTimeout(2500);
    for (const key of [0, 7, 12]) {
      await page.locator(`#studio-keys [data-note="${key}"]`).press('Enter');
      await page.waitForFunction((n: number) => Object.values((window as any).palisleStruck()).some((s: any) => s.key === n), key, { timeout: 20000 });
      await page.waitForTimeout(500);
    }
    assert.deepEqual(page.errs, []);
    console.log('PASS', who, 'strikes the drum and the bar that sounded');
    await page.context().close();
  }
} finally {
  await browser.close();
}
