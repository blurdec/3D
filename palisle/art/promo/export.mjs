/* Render the promo layouts as PNGs. Pass an HTML filename to export only that layout. */
import { mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright');
const here = new URL('./', import.meta.url);
const output = new URL('png/', here);
const location = process.env.PROMO_URL ? new URL(process.env.PROMO_URL) : here;
mkdirSync(output, { recursive: true });
const requested = process.argv.slice(2);
const pages = readdirSync(here).filter((file) => /^\d\d-.*\.html$/.test(file) && (!requested.length || requested.includes(file)));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  await Promise.all(pages.map(async (file) => {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1080 } });
    await page.goto(new URL(file, location).href);
    await page.evaluate(() => Promise.all([document.fonts.ready, ...Array.from(document.images, (image) => image.decode())]));
    const stem = file.slice(0, -5);
    await page.screenshot({ path: new URL(stem + '.png', output).pathname });
    if (await page.locator('html[data-story]').count()) {
      await page.setViewportSize({ width: 1080, height: 1920 });
      await page.screenshot({ path: new URL(stem + '-story.png', output).pathname });
    }
    await page.close();
  }));
} finally {
  await browser.close();
}
