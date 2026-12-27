import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs'; const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const one = async (part, hour, wide) => {
  const p = await (await b.newContext({ serviceWorkers: 'block', deviceScaleFactor: wide ? 1.2 : 2, viewport: wide ? { width: 1366, height: 768 } : { width: 402, height: 844 } })).newPage(); p.on('pageerror', (e) => console.log(String(e)));
  await p.addInitScript(() => { const old = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return old.call(this, k, k.startsWith('webgl') ? { ...o, preserveDrawingBuffer: true } : o); };
    const look = () => { const v = document.getElementById('view'); if (!v) { requestAnimationFrame(look); return; } new MutationObserver(() => { if (window.__pic || !v.classList.contains('on')) return; window.__pic = v.toDataURL('image/png'); }).observe(v, { attributes: true }); }; look(); });
  await p.goto(`${process.argv[2]}/?debug=1&tour=1&hour=${hour}&date=2026-07-15&sky=clear`); await p.waitForFunction(() => window.__pic, null, { timeout: 45000 });
  writeFileSync(`${process.argv[3]}/${part}${wide ? '-wide' : ''}.png`, Buffer.from((await p.evaluate(() => window.__pic)).split(',')[1], 'base64')); await p.close(); };
for (const w of [false, true]) await Promise.all([['day', 10], ['evening', 17.8], ['night', 21]].map(([a, h]) => one(a, h, w))); await b.close();
