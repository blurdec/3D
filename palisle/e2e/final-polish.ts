/** Release audit with real WebGL draw calls. Run on an otherwise idle browser host. */
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { launch, S, site } from './kit.ts';

const browser = await launch(['--enable-precise-memory-info']);
const viewports = [
  { name: 'phone-small', width: 320, height: 640 },
  { name: 'phone-landscape', width: 844, height: 390 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'tablet-landscape', width: 1180, height: 820 },
  { name: 'desktop', width: 1440, height: 900 },
];
const measured = [], full = process.env.FULL === '1';
const now = Date.now();
const things = Object.fromEntries([
  ['tour', { t: now, v: 'done' }],
  ...['beach', 'meadow', 'isle'].map((name) => [`buy:${name}abc`, { t: now, v: { g: 'land_' + name, p: 180 } }]),
]);
const fixture = JSON.stringify({ rounds: full ? 500 : 12, near: !full, seed: 42, things: full ? things : { tour: things.tour } });

try {
  for (const { name, width, height } of viewports) {
    if (process.env.VIEW && process.env.VIEW !== name) continue;
    console.log('Checking', name);
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: name !== 'desktop', deviceScaleFactor: full ? 1 : 0.75, reducedMotion: full ? 'no-preference' : 'reduce' });
    page.setDefaultTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (e: Error) => errors.push(e.message));
    await page.addInitScript(({ fixture, low }: { fixture: string; low: boolean }) => {
      localStorage.setItem('palisle:debug', fixture);
      if (low) localStorage.setItem('palisle:debug:gear', 'low');
      const audit = { draws: 0, cue: 0, notes: [] as { fromInput: number; baseMs: number; requestedMs: number }[] };
      Object.assign(window, { polishAudit: audit });
      for (const key of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'] as const) {
        const draw = WebGL2RenderingContext.prototype[key];
        WebGL2RenderingContext.prototype[key] = function (...args: number[]) {
          audit.draws++;
          return Reflect.apply(draw, this, args);
        } as typeof draw;
      }
      window.addEventListener('pointerdown', () => { audit.cue = performance.now(); }, { capture: true });
      const create = AudioContext.prototype.createBufferSource;
      AudioContext.prototype.createBufferSource = function () {
        const source = create.call(this), start = source.start.bind(source), context = this;
        source.start = (when = 0, ...args: number[]) => {
          if (source.buffer?.sampleRate === 32_000 && audit.cue) {
            audit.notes.push({ fromInput: performance.now() - audit.cue, baseMs: context.baseLatency * 1e3, requestedMs: (when - context.currentTime) * 1e3 });
          }
          start(when, ...args);
        };
        return source;
      };
    }, { fixture, low: name !== 'desktop' });
    await page.goto(site.base + '/play?debug=1', { waitUntil: 'domcontentloaded' });
    await page.locator('#view.on').waitFor({ timeout: 90_000 });
    await page.waitForTimeout(2000);
    console.log('WebGL ready', name);
    const sample = await page.evaluate(async () => {
      const audit = (window as any).polishAudit, before = audit.draws;
      const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
      const gl = canvas.getContext('webgl2')!;
      const extension = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      const times: number[] = [];
      await new Promise<void>((resolve) => {
        const start = performance.now();
        function loop(t: number) {
          times.push(t);
          if (t - start < 2500 && times.length < 360) requestAnimationFrame(loop); else resolve();
        }
        requestAnimationFrame(loop);
        setTimeout(resolve, 3300);
      });
      const memory = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return { gpu, rafFps: times.length > 1 ? (times.length - 1) * 1000 / (times.at(-1)! - times[0]!) : null, sampledFrames: times.length, draws: audit.draws - before, lifetimeDraws: audit.draws, jsHeapMiB: memory && memory.usedJSHeapSize / 1048576 };
    });
    assert.ok(sample.lifetimeDraws > 0, `${name} rendered no WebGL draw calls`);
    console.log(full ? 'Full-island sample' : 'Scene sample', name, sample);
    measured.push({ name, width, height, gear: name === 'desktop' ? 'auto' : 'low', ...sample, fixtureRounds: full ? 500 : 12 });
    await writeFile(`${S}/${full ? 'full-island-measurements' : 'measurements'}.json`, JSON.stringify(measured, null, 2) + '\n');
    if (full) {
      await page.screenshot({ path: `${S}/full-island-${name}.png`, timeout: 60_000 });
      await page.close();
      continue;
    }
    await page.evaluate(() => document.getElementById('music-studio')!.showPopover());
    await page.locator('#studio-picks [data-instrument="piano"]').press('Enter');
    await page.waitForTimeout(1900);
    const layout = await page.evaluate(() => {
      const top = document.getElementById('studio-top')!.getBoundingClientRect(), dock = document.getElementById('studio-dock')!.getBoundingClientRect();
      const board = document.getElementById('studio-board')!, picks = document.getElementById('studio-picks')!.getBoundingClientRect();
      return { gap: dock.top - top.bottom, fits: dock.bottom <= innerHeight + 1 && picks.left >= 0 && picks.right <= innerWidth + 1, boardBackground: getComputedStyle(board).backgroundColor };
    });
    assert.ok(layout.fits && layout.gap >= 60, `${name} obscured the stage: ${JSON.stringify(layout)}`);
    assert.equal(layout.boardBackground, 'rgba(0, 0, 0, 0)');
    await page.screenshot({ path: `${S}/studio-${name}.png`, timeout: 60_000 });
    const key = page.locator('#studio-keys [data-note="4"]');
    const rect = (await key.boundingBox())!;
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height - 8);
    const sound = await page.evaluate(() => (window as any).polishAudit.notes.at(-1));
    assert.ok(sound, `${name} did not schedule an instrument note`);
    if (name === 'phone-small') {
      await page.locator('#music-studio [popovertargetaction=hide]').press('Enter');
      await page.locator('#friend').press('Enter');
      const home = page.locator('#pal:popover-open [data-go=home]');
      await home.waitFor();
      await home.press('Enter');
      const insideMusic = page.locator('#inside-music');
      await insideMusic.waitFor();
      await insideMusic.press('Enter');
      const drums = page.locator('#music-studio:popover-open #studio-picks [data-instrument="drums"]');
      await drums.waitFor();
      await drums.press('Enter');
      const snare = page.locator('#music-studio[data-instrument="drums"] #studio-pads [data-drum="snare"]');
      await snare.waitFor();
      await snare.press('Enter');
      await page.waitForFunction(() => Object.values((window as any).palisleStruck()).some((hit: any) => hit.pad === 'snare'));
      await page.screenshot({ path: `${S}/studio-inside-phone.png`, timeout: 60_000 });
      await page.locator('#music-studio [popovertargetaction=hide]').press('Enter');
      await page.locator('#inside-out').waitFor();
    }
    assert.deepEqual(errors, []);
    Object.assign(measured.at(-1)!, layout, { audio: sound });
    await writeFile(`${S}/${full ? 'full-island-measurements' : 'measurements'}.json`, JSON.stringify(measured, null, 2) + '\n');
    await page.close();
    console.log('PASS', name, sample, layout, sound);
  }
} finally { await browser.close(); }
