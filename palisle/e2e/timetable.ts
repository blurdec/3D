/* A drawn timetable is read into classes, and the opening page lets people in before the island has come. */
import assert from 'node:assert/strict';
import { launch, open } from './kit.ts';

const browser = await launch();
try {
  const page = await open(browser, { flat: true, url: '/play?open=scan' });
  const draw = await browser.newPage({ viewport: { width: 1000, height: 420 } });
  const row = (day: string, cells: string): string => `<tr><th>${day}</th>${cells}</tr>`;
  await draw.setContent(`<style>body{margin:20px;font:22px sans-serif}table{border-collapse:collapse;width:900px}td,th{border:2px solid #888;height:80px;text-align:center}</style><table>
    ${row('', ['09:00', '10:00', '11:00', '12:00', '13:00'].map((h) => `<th>${h}</th>`).join(''))}
    ${row('Monday', '<td style="background:#ffd3dc">Physics</td><td></td><td colspan=2 style="background:#cfe3fb">History</td><td></td>')}
    ${row('Tuesday', '<td></td><td style="background:#cdf0dd">English</td><td></td><td></td><td style="background:#ffeab0">Music</td>')}
    ${row('Wednesday', '<td></td><td></td><td></td><td style="background:#e2d6fb">Chemistry</td><td></td>')}</table>`);
  await page.locator('[data-schedule-image]').nth(1).setInputFiles({ name: 'table.png', mimeType: 'image/png', buffer: await draw.screenshot() });
  await page.locator('[data-row]').first().waitFor({ timeout: 60_000 });
  assert.deepEqual(await page.locator('[data-row]').evaluateAll((rows: Element[]) => rows.map((r) => ['start', 'end', 'title'].map((f) => r.querySelector<HTMLInputElement>(`[data-f=${f}]`)!.value).join(' '))),
    ['09:00 10:00 Physics', '11:00 13:00 History', '10:00 11:00 English', '13:00 14:00 Music', '12:00 13:00 Chemistry']);
  console.log('PASS a drawn timetable is read box by box');

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'th-TH', serviceWorkers: 'block' }), slow = await context.newPage();
  await context.route('**/*.glb', () => { /* the island never comes */ });
  await slow.goto(new URL('/play', page.url()).href);
  await slow.locator('#opening').waitFor();
  await slow.locator('#opening-skip').click();
  assert.equal(await slow.locator('#opening').isVisible(), false);
  console.log('PASS the opening page lets people in without the island');
} finally {
  await browser.close();
}
