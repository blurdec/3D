import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
export const { chromium, webkit, devices } = createRequire('/usr/')('playwright');
export const S = process.env.OUT ?? '/tmp/palisle-e2e', site = JSON.parse(readFileSync(process.env.SITE ?? S + '/site.json', 'utf8'));
export const phone = { width: 390, height: 844 }, small = { width: 360, height: 640 }, desk = { width: 1280, height: 800 }, tab = { width: 820, height: 1180 };
export const launch = (extra: string[] = []) => chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', ...extra] });
export const token = (sub: string, name: string) => fetch(`${site.google}?sub=${sub}&name=${encodeURIComponent(name)}`).then((r) => r.text());
/* A picture taken only to be looked at goes behind `if (process.env.OUT)`: the checker on GitHub keeps none, and its browser
   now and then cannot take one, which would fail a run over nothing. */
/** Opens a page of its own. seed = the localStorage to begin with; flat = no 3D, which is quick. */
export async function open(b: any, o: { vp?: any; url?: string; seed?: Record<string, string>; flat?: boolean; low?: boolean; name?: string; lang?: string; dsf?: number; ctx?: any; google?: [string, string] } = {}) {
  const c = o.ctx ?? await b.newContext({ viewport: o.vp ?? phone, locale: o.lang ?? 'th-TH', timezoneId: 'Asia/Bangkok', reducedMotion: 'reduce', deviceScaleFactor: o.dsf ?? 1, hasTouch: (o.vp ?? phone).width < 900 });
  const seed = { ...(o.low !== false && { 'palisle:gear': 'low', 'palisle:debug:gear': 'low' }), ...(o.flat && { 'palisle:gear': 'none', 'palisle:debug:gear': 'none' }), ...o.seed };
  await c.addInitScript((s: any) => { if (sessionStorage.seeded) return; sessionStorage.seeded = 1; for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v as string); }, seed);
  // Google itself cannot be reached from here: the same calls, with a button that hands over a token of the stand-in.
  if (o.google) await c.route('https://accounts.google.com/gsi/client', async (r: any) => r.fulfill({ contentType: 'text/javascript', body: `window.google={accounts:{id:{initialize(o){this.o=o},renderButton(el){const b=document.createElement('button');b.type='button';b.id='fake-google';b.textContent='Google';b.onclick=()=>this.o.callback({credential:${JSON.stringify(await token(o.google[0], o.google[1]))}});el.append(b)}}}}` }));
  const p = await c.newPage(), errs: string[] = []; p.errs = errs; p.setDefaultTimeout(15000);
  p.on('pageerror', (e: any) => { errs.push('ERR ' + e.message); console.log(o.name ?? '', 'ERR', e.message); }); p.on('console', (m: any) => { if (m.type() === 'error' && !/accounts\.google/.test(m.text())) { errs.push(m.text()); console.log(o.name ?? '', 'console', m.text().slice(0, 220)); } });
  await p.goto(site.base + (o.url ?? '/play')); if (!o.flat) await p.waitForSelector('#view.on', { timeout: 60000 });
  p.tap1 = (q: string) => p.evaluate((q: string) => { const x = document.querySelector<HTMLElement>(q); if (!x) throw new Error('none: ' + q); x.click(); }, q);
  return p;
}
