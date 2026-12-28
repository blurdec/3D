/** The browser flow uses an isolated D1 database and the test Worker's Google token issuer. */
import assert from 'node:assert/strict';
import { launch, open } from './kit.ts';

const browser = await launch(), sub = 'two-devices-' + Date.now();
const guest = JSON.stringify({ seed: 29, things: { tour: { v: 'done', t: Date.now() } } });
const data = (page: any, name: string, uploaded = false) => page.waitForFunction(
  ({ name, uploaded }: { name: string; uploaded: boolean }) => Object.values(JSON.parse(localStorage.getItem('palisle') ?? '{}').things ?? {})
    .some((t: any) => t.v?.n === name && (!uploaded || t.up === true)), { name, uploaded },
);
const logIn = async (page: any): Promise<void> => {
  await page.evaluate(() => document.getElementById('me')!.showPopover());
  await page.locator('#fake-google').click();
  await page.locator('#me [data-do=logout]').waitFor();
  await page.locator('#me .close').click();
};
const task = async (page: any, name: string): Promise<void> => {
  await page.evaluate(() => document.getElementById('plan')!.showPopover());
  const form = page.locator('#plan form[data-new]');
  await form.locator('input').fill(name);
  await form.locator('button').click();
  await data(page, name);
};
try {
  const device = () => open(browser, { flat: true, google: [sub, 'Palisle QA'], seed: { palisle: guest } });
  const first = await device();
  await task(first, 'Guest study notes');
  await logIn(first);
  await data(first, 'Guest study notes', true);

  const second = await device();
  await logIn(second);
  await data(second, 'Guest study notes', true);
  await first.context().setOffline(true);
  await task(first, 'Offline reading list');
  await task(second, 'Online coursework');
  await data(second, 'Online coursework', true);
  await first.context().setOffline(false);
  await data(first, 'Offline reading list', true);
  await data(first, 'Online coursework', true);
  await second.reload();
  await data(second, 'Offline reading list', true);
  const count = await second.evaluate(() => Object.values(JSON.parse(localStorage.getItem('palisle') ?? '{}').things ?? {})
    .filter((t: any) => t.v?.n === 'Guest study notes').length);
  assert.equal(count, 1);
  console.log('PASS guest migration and two devices merge independent offline and online edits once');
} finally {
  await browser.close();
}
