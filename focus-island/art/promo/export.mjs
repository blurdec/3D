/* Turns each picture (01-*.html … 06-*.html) into a PNG of 1080 × 1080: `node art/promo/export.mjs`. Change the words or the images in the .html files first. */
import { mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright');
const here = new URL('./', import.meta.url).pathname; mkdirSync(`${here}png`, { recursive: true });
const b = await chromium.launch();
await Promise.all(readdirSync(here).filter((f) => /^\d\d-.*\.html$/.test(f)).map(async (f) => {
  const p = await b.newPage({ viewport: { width: 1080, height: 1080 } }); await p.goto(`file://${here}${f}`);
  await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
  await p.screenshot({ path: `${here}png/${f.replace('.html', '.png')}` });
}));
await b.close();
