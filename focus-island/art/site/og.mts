/* The pictures that go along when a page is shared, 1200 by 630. They read the words from the pages themselves:
 *   node art/site/og.mts http://localhost:43679 public/og          (a running site, see e2e/serve.ts) */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const [base = '', out = 'public/og', only] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)('playwright') as typeof import('playwright');
const map = await (await fetch(`${base}/sitemap.xml`)).text(), paths = [...map.matchAll(/<loc>https:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]!).filter((p) => !only || p.includes(only));
mkdirSync(out, { recursive: true });
const b = await chromium.launch(), TONES = ['#d5edf9', '#fde1ea', '#d9f1e6', '#fdebc8'];
const work = paths.map((path, i) => async (page: import('playwright').Page) => {
  await page.goto(base + path, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async (tone) => {
    const q = <T extends Element>(s: string) => document.querySelector<T>(s), h1 = q('h1')!.innerHTML, home = document.body.classList.contains('home'), who = q<HTMLImageElement>('.intro .who')?.src, cover = q<HTMLImageElement>('.cover')?.src;
    const picture = home ? '/i/isle-1920.webp' : cover ?? '';
    document.body.className = ''; document.body.innerHTML = `<div id="og" style="position:fixed;inset:0;width:1200px;height:630px;overflow:hidden;background:${tone};z-index:99">${home ? `<img src="${picture}" style="position:absolute;left:0;top:92px;width:1200px;height:675px;max-width:none"><div style="position:absolute;inset:0;background:linear-gradient(#dff1fb 15%,#dff1fbd9 32%,#0000 46%)"></div>` : cover ? `<img src="${picture}" style="position:absolute;right:-20px;top:40px;width:640px;height:550px;object-fit:cover;border-radius:44px;rotate:2.5deg;box-shadow:0 0 0 14px #fffdf8,0 20px 50px #0003">` : `<svg viewBox="0 0 1200 200" preserveAspectRatio="none" style="position:absolute;bottom:0;width:100%;height:190px;fill:#fbeed4"><path d="M0 70C200 20 420 20 640 60s380 40 560 0v140H0z"/></svg><img src="${who ?? '/i/cat-wave.webp'}" style="position:absolute;right:60px;bottom:24px;width:auto;height:520px">`}
<div style="position:absolute;left:64px;top:${home ? 44 : 0}px;${home ? 'right:64px;text-align:center' : `bottom:0;width:${cover ? 540 : 660}px;display:flex;flex-direction:column;justify-content:center`}"><p style="display:flex;gap:14px;align-items:center;${home ? 'justify-content:center;' : ''}font-size:30px;font-weight:500"><img src="/icon.svg" width="50" height="50" style="border-radius:13px">Focus Island</p><h1 id="t" style="margin-top:${home ? 4 : 22}px;font-size:${home ? 62 : 76}px;line-height:1.3">${h1}</h1></div></div>`;
    const t = q<HTMLElement>('#t')!; for (let n = home ? 62 : cover ? 60 : 76; n > 34; n -= 2) { t.style.fontSize = `${n}px`; if (t.scrollWidth <= t.clientWidth + 1 && t.offsetHeight < (home ? 170 : 430)) break; }
    await document.fonts.ready; await Promise.all([...document.images].map((x) => x.decode().catch(() => {})));
  }, TONES[Math.floor(i / 2) % TONES.length]!);
  const en = path === '/en' || path.startsWith('/en/'), name = (en ? path.slice(3) : path).split('/').filter(Boolean).join('-') || 'home';
  await page.screenshot({ path: `${out}/${name}-${en ? 'en' : 'th'}.jpg`, type: 'jpeg', quality: 78 });
});
await Promise.all(Array.from({ length: 4 }, async () => { const page = await b.newPage({ viewport: { width: 1200, height: 630 } }); for (let job = work.shift(); job; job = work.shift()) await job(page); }));
await b.close(); console.log(paths.length);
