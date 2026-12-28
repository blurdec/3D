/** Verify that a study room resumes its live updates after the socket is interrupted. */
import assert from 'node:assert/strict';
import { chromium, site } from './kit.ts';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--disable-webgl'] });
const options = { viewport: { width: 390, height: 844 }, hasTouch: true };
try {
  const leader = await browser.newPage(options);
  const friend = await browser.newPage(options);
  let connections = 0, disconnect: (() => Promise<void>) | undefined;
  await friend.routeWebSocket('**/api/groups/live*', (route: any) => {
    connections++;
    const server = route.connectToServer();
    disconnect = async () => { await route.close({ code: 1012, reason: 'Test interruption' }); await server.close(); };
  });

  await leader.goto(site.base + '/play?open=group');
  await leader.locator('#group input[name=who]').fill('First reader');
  await leader.locator('#group input[name=name]').fill('Pal study');
  await leader.locator('#group [data-do=new] button[type=submit]').click();
  await leader.locator('.room-qr summary').click();
  const invite = await leader.locator('.room-qr a').getAttribute('href');
  assert.ok(invite);
  await friend.goto(invite);
  await friend.locator('a[href*="join="]').first().click();
  await friend.locator('#group input[name=who]').fill('Second reader');
  await friend.locator('#group [data-do=join] button[type=submit]').click();
  await friend.locator('[data-ready]').waitFor();
  assert.ok(disconnect);
  const first = connections;
  await disconnect();
  for (let i = 0; connections <= first && i < 40; i++) await new Promise((resolve) => setTimeout(resolve, 100));
  assert.ok(connections > first, 'socket should reconnect before the ordinary poll');
  await leader.locator('[data-focus-length="25"]').click();
  await friend.locator('[data-shared-clock]').waitFor({ timeout: 7000 });
  console.log('PASS a study room reconnects and gets the shared timer without a reload');
} finally {
  await browser.close();
}
