/* Listens to the finished site with instruments, because nobody can sit here and hear it: OUT=<folder with site.json from e2e/serve.ts> node e2e/audio.ts */
const { launch, open, S } = await import('./kit.ts');
import { readdirSync } from 'node:fs';
let bad = 0;
const ok = (what: string, good: boolean, more: unknown = ''): void => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', what, more); };
const b = await launch(), wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'th-TH', hasTouch: true, serviceWorkers: 'allow' });
await c.addInitScript(() => {
  const w = window as any; w.starts = []; w.stops = 0;
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (this: AudioNode, to: any, ...r: any[]) {
    if (to instanceof AudioDestinationNode && !(to.context instanceof OfflineAudioContext)) { const a = (w.ear ??= Object.assign(to.context.createAnalyser(), { fftSize: 32768 })); (connect as any).call(this, a); }
    return (connect as any).call(this, to, ...r);
  } as any;
  const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a: any) { w.starts.push(Math.round(this.buffer!.duration)); return (start as any).apply(this, a); };
  w.level = () => { const a = w.ear as AnalyserNode; if (!a) return 0; const x = new Float32Array(a.fftSize); a.getFloatTimeDomainData(x); return Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length); };
});
const p = await open(b, { ctx: c, flat: true, seed: { 'focus-island': JSON.stringify({ seed: 5, rounds: 3, things: { 'tour': { v: 'done', t: 1 } }, settings: { sound: { song: { on: false } } } }) } });
const got: string[] = []; p.on('response', (r: any) => { if (/\.mp3/.test(r.url())) got.push(r.url().split('/').pop().replace(/-[\w-]{8}\.mp3$/, '')); });
await wait(700); await p.mouse.click(5, 400);
ok('no sound file is fetched by opening the site', got.length === 0, got);
await p.evaluate(() => (document.getElementById('sounds') as any).showPopover());
const tap = (name: string, part = 'main'): Promise<void> => p.evaluate(([n, k]: string[]) => { const el = [...document.querySelectorAll('#sound-list section:not([hidden]) .tape')].find((x) => x.querySelector('.main span')!.firstChild!.textContent === n)!; el.querySelector<HTMLElement>('.' + k)!.click(); }, [name, part]);
const level = (): Promise<number> => p.evaluate(() => (window as any).level()), most = async (): Promise<number> => { let m = 0; for (let i = 0; i < 12; i++) { m = Math.max(m, await level()); await wait(150); } return m; };
const NAMES: Record<string, string> = { waves: 'คลื่นทะเล', rain: 'ฝนโปรย', window: 'ฝนริมหน้าต่าง', garden: 'ฝนในสวน', far: 'ฝนไกลๆ', river: 'ลำธาร', aqua: 'ใต้น้ำ', forest: 'ป่าบนเกาะ', birds: 'นกยามเช้า', night: 'คืนฤดูร้อน', wind: 'สายลม', snow: 'เดินบนหิมะ', fire: 'เตาผิง', cafe: 'ร้านกาแฟ', library: 'ห้องสมุด' };
ok('quiet before anything is chosen', (await most()) < 1e-4);
await tap(NAMES.waves!); await p.waitForFunction(() => (window as any).starts.length > 0); const waves = await most();
ok('waves: only that file, and it can be heard', String(got) === 'waves' && waves > 0.005, { got: String(got), waves });
await tap(NAMES.rain!); await p.waitForFunction(() => (window as any).starts.length > 1); await wait(800);
ok('two at once, and the first did not start again', String(await p.evaluate(() => (window as any).starts)) === '92,77', await p.evaluate(() => (window as any).starts));
await p.screenshot({ path: S + '/shots/mixer.png', fullPage: false });
await p.evaluate(() => (document.querySelector('#mix-list li:not([hidden]) .solo') as HTMLElement).click()); await wait(300);
ok('solo is shown', await p.evaluate(() => document.querySelectorAll('.solo[aria-pressed=true]').length === 1)); await p.evaluate(() => (document.querySelector('.solo[aria-pressed=true]') as HTMLElement).click());
await p.evaluate(() => (document.querySelector('#song-row button') as HTMLElement).click()); await wait(3200);
ok('mute all is silent', (await most()) < 1e-3, await level());
await p.evaluate(() => (document.querySelector('#song-row button') as HTMLElement).click()); await wait(1200); ok('and back', (await most()) > 0.003);
await p.evaluate(() => { const s = document.querySelector<HTMLInputElement>('#slides input')!; s.value = '0'; s.dispatchEvent(new Event('input')); }); await wait(2500); ok('the slider for everything at 0 is silent', (await most()) < 1e-3, await level());
await p.evaluate(() => { const s = document.querySelector<HTMLInputElement>('#slides input')!; s.value = '100'; s.dispatchEvent(new Event('input')); });
await p.evaluate(() => { const f = document.querySelector<HTMLFormElement>('#mix-keep')!; f.querySelector('input')!.value = 'ทะเลฝน'; f.requestSubmit(); (document.querySelector('[data-blend=morning]') as HTMLElement).click(); });
await wait(300); ok('a mix takes the place of the other', await p.evaluate(() => [...document.querySelectorAll('#mix-list li:not([hidden]) b')].map((x) => x.textContent).join()) === 'ลำธาร,ป่าบนเกาะ,นกยามเช้า');
await tap(NAMES.fire!, 'mark'); await p.waitForFunction(() => (window as any).starts.length >= 5);
await p.evaluate(() => (document.getElementById('sounds') as any).hidePopover()); await wait(3200); ok('quiet once the window is closed and no round runs', (await most()) < 1e-3, await level());
const n = await p.evaluate(() => (window as any).starts.length); await p.tap1('#go'); await wait(1500); ok('plays while a round runs', (await most()) > 0.002);
const m = await p.evaluate(() => (window as any).starts.length); await p.evaluate(() => { for (const id of ['stats', 'plan', 'group']) { const x = document.getElementById(id) as any; x?.showPopover?.(); x?.hidePopover?.(); } }); await wait(500);
ok('opening other pages starts nothing again', (await p.evaluate(() => (window as any).starts.length)) === m, { before: n, now: m });
await p.reload(); await wait(800);
const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('focus-island')!).settings.sound); ok('mix, favourite and own mix are still there after a reload', kept.on.length === 3 && kept.fond[0] === 'fire' && kept.kept[0].name === 'ทะเลฝน');
await p.mouse.click(5, 400); await wait(500); await c.setOffline(true); got.length = 0; await p.reload().catch(() => {}); await wait(1500); await p.mouse.click(5, 400); await wait(1500);
ok('offline: sounds heard before still play', (await most()) > 0.002, await level()); await c.setOffline(false);
// Every file, as this browser unpacks it: does the end of the loop meet its start, and is any of it silent or cut off?
const { TAPES } = { TAPES: { waves: 90, rain: 75, window: 26, garden: 36, far: 60, river: 60, aqua: 38, forest: 50, birds: 75, night: 42, wind: 60, snow: 30, fire: 75, cafe: 75, library: 75 } as Record<string, number> };
const files = readdirSync('.cloudflare/output', { recursive: true }).map(String).filter((f) => f.endsWith('.mp3')).map((f) => '/assets/' + f.split('/').pop());
const all = await Promise.all(Object.entries(TAPES).map(([name, long]) => p.evaluate(async ([name, long, url]: [string, number, string]) => {
  const d = await new OfflineAudioContext(2, 1, 32000).decodeAudioData(await (await fetch(url)).arrayBuffer()), r = 32000, x = d.getChannelData(0), a = r, z = r + long * r;
  let same = 0, xx = 0, yy = 0; for (let i = -r / 2; i < r / 2; i++) { const u = x[a + i]!, v = x[z + i]!; same += u * v; xx += u * u; yy += v * v; }
  const step: number[] = []; for (let i = 1; i < 3200; i++) step.push(Math.abs(x[a + i]! - x[a + i - 1]!), Math.abs(x[z - i]! - x[z - i - 1]!)); step.sort((p, q) => p - q);
  let gap = 0, run = 0, peak = 0; for (let i = a; i < z; i++) { const v = Math.abs(x[i]!); peak = Math.max(peak, v); if (v < 1e-5) gap = Math.max(gap, ++run); else run = 0; }
  return { name, seconds: +d.duration.toFixed(2), same: +(same / Math.sqrt(xx * yy)).toFixed(3), jump: +(Math.abs(x[a]! - x[z - 1]!) / step.at(-1)!).toFixed(2), gapMs: +(gap / 32).toFixed(1), peak: +peak.toFixed(2) };
}, [name, long, files.find((f) => f.startsWith(`/assets/${name}-`))!])));
// MP3 keeps hiss only roughly, so two copies of one stretch of rain are alike to about 0.85. Out of step by one sample they would not be alike at all.
for (const r of all) ok(`loop ${r.name}`, r.same > 0.8 && r.jump <= 1.2 && r.gapMs < 20 && r.peak < 0.99, JSON.stringify(r));
ok('no errors on the page', p.errs.filter((e: string) => !/ERR_INTERNET|Failed to load|fetch/.test(e)).length === 0, p.errs);
await b.close(); console.log(bad ? `${bad} FAILED` : 'all fine'); process.exit(bad ? 1 : 0);
