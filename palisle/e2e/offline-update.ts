/** Exercise the real Service Worker through two releases on the same origin. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';

const { chromium } = createRequire('/usr/')('playwright');
const worker = await readFile(new URL('../src/sw.js', import.meta.url), 'utf8');
let version = 1;
const entry = () => `/assets/play-${version}.js`;
const server = createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  const reply = (type: string, text: string) => response.writeHead(200, { 'Content-Type': type }).end(text);
  if (request.url === '/sw.js') {
    reply('application/javascript', worker.replace('self.__ASSETS__', JSON.stringify([entry()])));
  } else if (request.url === '/play') {
    reply('text/html', `<script src="${entry()}"></script>`);
  } else if (request.url === entry()) {
    reply('application/javascript', `document.documentElement.dataset.booted = '${version}';`);
  } else if (request.url === '/bootstrap') {
    reply('text/html', '<title>Offline update fixture</title>');
  } else {
    response.writeHead(404).end();
  }
});
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const site = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
async function until(check: () => Promise<boolean>): Promise<void> {
  const end = Date.now() + 15_000;
  while (!(await check())) {
    assert.ok(Date.now() < end, 'Timed out waiting for the Service Worker or offline cache');
    await delay(50);
  }
}
try {
  const context = await browser.newContext();
  const old = await context.newPage();
  await old.goto(site + '/play');
  await old.evaluate(async () => {
    localStorage.setItem('palisle', '{"seed":42}');
    await navigator.serviceWorker.register('/sw.js');
    const { active } = await navigator.serviceWorker.ready;
    active!.postMessage({ keep: ['/assets/play-1.js'] });
  });
  await until(() => old.evaluate(async () => !!(await caches.match('/play')) && !!(await caches.match('/assets/play-1.js'))));
  version = 2;
  await old.evaluate(async () => (await navigator.serviceWorker.ready).update());
  await until(() => old.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting));
  await old.close();

  const page = await context.newPage();
  await page.goto(site + '/bootstrap');
  await until(() => page.evaluate(async () => !!navigator.serviceWorker.controller && !(await navigator.serviceWorker.getRegistration())?.waiting));
  await context.setOffline(true);
  await page.goto(site + '/play');
  assert.equal(await page.locator('html').getAttribute('data-booted'), '1');

  await context.setOffline(false);
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-booted'), '2');
  await page.evaluate(() => navigator.serviceWorker.controller!.postMessage({ keep: ['/assets/play-2.js'] }));
  await until(() => page.evaluate(async () => !!(await caches.match('/assets/play-2.js')) && !(await caches.match('/assets/play-1.js'))));
  await context.setOffline(true);
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-booted'), '2');
  assert.equal(await page.evaluate(() => localStorage.getItem('palisle')), '{"seed":42}');
  console.log('PASS the offline game survives activation and switches bundles after an online visit');
} finally {
  await browser.close();
  server.close();
}
