/** Run against the local Worker started by e2e/serve.ts. */
import assert from 'node:assert/strict';
import { chromium, site } from './kit.ts';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--disable-webgl'],
});
const sampleRate = 8_000;
const wave = Buffer.alloc(44 + sampleRate * 8);
wave.write('RIFF', 0);
wave.writeUInt32LE(wave.length - 8, 4);
wave.write('WAVEfmt ', 8);
wave.writeUInt32LE(16, 16);
wave.writeUInt16LE(1, 20);
wave.writeUInt16LE(1, 22);
wave.writeUInt32LE(sampleRate, 24);
wave.writeUInt32LE(sampleRate * 2, 28);
wave.writeUInt16LE(2, 32);
wave.writeUInt16LE(16, 34);
wave.write('data', 36);
wave.writeUInt32LE(wave.length - 44, 40);

try {
  for (const mode of ['native', 'probe-failure', 'write-failure'] as const) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    if (mode !== 'native') await page.addInitScript((mode: string) => {
      function hasBlob(value: unknown): boolean {
        return value instanceof Blob || (
          !!value && typeof value === 'object' && Object.values(value).some(hasBlob)
        );
      }
      for (const method of ['add', 'put'] as const) {
        const write = IDBObjectStore.prototype[method];
        IDBObjectStore.prototype[method] = function (value: unknown, key?: IDBValidKey) {
          if ((mode === 'probe-failure' || this.name !== 'probe') && hasBlob(value)) {
            throw new DOMException('Simulated IndexedDB Blob failure', 'DataCloneError');
          }
          return write.call(this, value, key);
        };
      }
    }, mode);
    await page.goto(site.base + '/play');
    await page.locator('#song').click();
    if (mode === 'native') {
      await page.locator('#radio [data-action=original]').click();
      await page.waitForFunction(() =>
        document.querySelector('#radio [data-radio-title]')?.textContent === 'Quiet Harbor' &&
        document.querySelector('#radio .radio-transport [data-action=toggle]')?.getAttribute('aria-label') === 'พัก'
      );
      await page.locator('#radio .radio-transport [data-action=toggle]').click();
      await page.locator('#radio .radio-own').click();
      await page.locator('#radio-import-from-mixer').click();
      await page.locator('#radio-files').waitFor();
      assert.equal(await page.locator('#radio-files').count(), 1);
      assert.equal(await page.locator('#sounds:popover-open').count(), 0);
    }
    await page.locator('#radio-files').setInputFiles({ name: 'palisle-test.wav', mimeType: 'audio/wav', buffer: wave });
    await page.locator('#radio [data-action=library]').click();
    const imported = page.locator('#radio #radio-tracks [data-action^="track:"]').first();
    const action = await imported.getAttribute('data-action');
    assert.ok(action?.startsWith('track:'));
    await page.reload();
    await page.locator('#song').click();
    await page.locator('#radio [data-action=library]').click();
    const track = page.locator(`#radio .radio-library [data-action="${action}"]`).first();
    await track.click();
    await page.waitForFunction(() =>
      document.querySelector('#radio [data-radio-title]')?.textContent === 'palisle-test' &&
      document.querySelector('#radio .radio-transport [data-action=toggle]')?.getAttribute('aria-label') === 'พัก'
    );
    console.log(`PASS Radio import and play after reload (${mode})`);
    await page.close();
  }
} finally {
  await browser.close();
}
