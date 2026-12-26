/* What an iPhone or iPad shows while the page opens from the home screen: the island's icon on the sky.
 * node art/splash.mjs   (needs playwright; the sizes are the ones index.html names) */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname, icon = readFileSync(`${root}public/icon-512.png`).toString('base64');
const sizes = [...readFileSync(`${root}index.html`, 'utf8').matchAll(/splash\/(\d+)x(\d+)\.png/g)].map((m) => [Number(m[1]), Number(m[2])]);
mkdirSync(`${root}public/splash`, { recursive: true });
const b = await chromium.launch(), p = await b.newPage();
for (const [width, height] of sizes) {
  const side = Math.round(Math.min(width, height) * 0.3);
  await p.setViewportSize({ width, height });
  await p.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:#a9d4e4"><img src="data:image/png;base64,${icon}" style="width:${side}px;height:${side}px;border-radius:23%">`);
  await p.waitForFunction(() => document.images[0].complete);
  await p.screenshot({ path: `${root}public/splash/${width}x${height}.png` });
}
await b.close();
