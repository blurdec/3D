/** Isolated guest studio, audio, inventory, and two Study Together members. */
import assert from 'node:assert/strict';
import { chromium, site } from './kit.ts';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--disable-webgl'] });
const screen = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, locale: 'en-GB' };
const studio = (lang = 'en') => site.base + '/play?lang=' + lang + '&open=studio';
const count = (page: any): Promise<number> => page.evaluate(() => (window as any).studioAudio.samples.length);
const ready = (page: any) => page.locator('#music-studio:popover-open').waitFor();
const details = (page: any, id: string) => page.locator(id).evaluate((e: HTMLElement) => (e.closest('details') as HTMLDetailsElement).open = true);
const note = async (page: any, offset: number) => page.locator(`#music-studio [data-note="${offset}"]`).tap();
const pick = (page: any, id: string) => page.locator(`#studio-picks [data-instrument="${id}"]`).tap();
const more = async (page: any) => { if (await page.locator('#studio-more').isHidden()) await page.locator('#studio-more-open').click(); };
const less = async (page: any) => { if (await page.locator('#studio-more').isVisible()) await page.locator('#studio-more-open').click(); };
const pressed = (page: any) => page.locator('#studio-picks [aria-pressed="true"]').getAttribute('data-instrument');

async function meter(page: any): Promise<void> {
  await page.addInitScript(() => {
    const counts = { samples: [] as number[], ticks: 0 };
    Object.assign(window, { studioAudio: counts });
    const create = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function () {
      const source = create.call(this), start = source.start.bind(source);
      source.start = (...args) => {
        const samples = source.buffer?.getChannelData(0);
        if (samples?.length) counts.samples.push(samples.reduce((p, v) => Math.max(p, Math.abs(v)), 0));
        return start(...args);
      };
      return source;
    };
    const oscillator = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const voice = oscillator.call(this), start = voice.start.bind(voice);
      voice.start = (...args) => {
        if ([740,1050].includes(voice.frequency.value)) counts.ticks++;
        return start(...args);
      };
      return voice;
    };
  });
}

try {
  const navigation = await browser.newPage(screen);
  await navigation.goto(studio(), { waitUntil: 'domcontentloaded' });
  await ready(navigation);
  assert.equal(await navigation.locator('#music-studio').count(), 1);
  assert.equal(await navigation.locator('#studio').count(), 1);
  assert.equal(await navigation.locator('#music-studio-title').count(), 1);
  assert.equal(await navigation.locator('#studio-title').count(), 1);
  await navigation.locator('#music-studio [popovertargetaction=hide]').click();
  await navigation.locator('#music-studio:popover-open').waitFor({ state: 'hidden' });
  await navigation.locator('#tool-me').click();
  await navigation.locator('#me [data-do=story]').click();
  await navigation.locator('#studio:popover-open').waitFor();
  await navigation.locator('#studio [popovertargetaction=hide]').click();
  await navigation.locator('#studio:popover-open').waitFor({ state: 'hidden' });
  await navigation.locator('.tool[popovertarget=bag]').click();
  await navigation.getByRole('button', { name: 'Palisle Music Studio', exact: true }).click();
  await ready(navigation);
  await navigation.close();
  console.log('PASS Music Studio and Story Studio open independently from the app menus');

  const page = await browser.newPage(screen);
  await meter(page);
  await page.goto(studio(), { waitUntil: 'domcontentloaded' });
  await ready(page);
  // Nothing is in its paws until the player picks.
  assert.equal(await page.locator('#studio-keys').isVisible(), false);
  await pick(page, 'ukulele');
  await more(page);
  assert.match(await page.locator('#studio-ownership').innerText(), /starter ukulele/);
  await less(page);
  await pick(page, 'guitar');
  await more(page);
  assert.match(await page.locator('#studio-ownership').innerText(), /270 shells/);
  await less(page);
  assert.equal(await page.locator('#studio-record').isDisabled(), true);
  await page.locator('#studio-strum [data-string="0"]').tap();
  // This one wait has timed out on GitHub once and never here. Should it again, say what the page was like.
  await page.waitForFunction(() => (window as any).studioAudio.samples.length === 1).catch(async (e: unknown) => {
    console.log('STRUM', await page.evaluate(() => {
      const r = document.querySelector('#studio-strum [data-string="0"]')!.getBoundingClientRect(), on = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return JSON.stringify({ sounds: (window as any).studioAudio.samples.length, strings: document.querySelector('#studio-strum')!.childElementCount, at: on && `${on.tagName}#${on.id}.${on.className}`, picked: document.querySelector('#studio-picks [aria-pressed="true"]')?.getAttribute('data-instrument') });
    }));
    throw e;
  });
  assert.equal(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('palisle') || '{}').things || {}).filter(k => k.startsWith('buy:')).length), 0);
  const fast = await count(page);
  const firstString = (await page.locator('#studio-strum [data-string="0"]').boundingBox())!;
  const sixthString = (await page.locator('#studio-strum [data-string="5"]').boundingBox())!;
  const x = firstString.x + firstString.width / 2;
  await page.mouse.move(x, firstString.y + firstString.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, sixthString.y + sixthString.height + 3);
  await page.mouse.up();
  await page.waitForFunction((n) => (window as any).studioAudio.samples.length === n + 6, fast);
  await more(page);
  await page.locator('#studio-shop').click();
  await page.locator('#shop [data-do=studio]').click();
  await ready(page);
  for (const id of ['drums', 'kalimba', 'xylophone', 'ukulele', 'piano']) {
    const prior = await count(page);
    await pick(page, id);
    // Drums are played on pads, everything else on keys, strings, bars or tines.
    if (id === 'drums') await page.locator('#studio-pads [data-drum="kick"]').tap();
    else if (id === 'ukulele') {
      // Strings are strummed by the chord that is held, or played note by note on the neck.
      await page.locator('#studio-strum [data-string="0"]').tap();
      await page.locator('#studio-chords [data-chord=""]').tap();
      await note(page, 0);
    } else await note(page, 0);
    await page.waitForFunction((n) => (window as any).studioAudio.samples.length > n, prior);
  }
  assert.ok(await page.evaluate(() => (window as any).studioAudio.samples.every((p: number) => p > .05 && p < 1.2)));

  await page.locator('#studio-octave').selectOption('5');
  await page.locator('#studio-chord').selectOption('major');
  const before = await count(page);
  await page.locator('#studio-chord').blur();
  await page.keyboard.press('a');
  await page.waitForFunction((n) => (window as any).studioAudio.samples.length === n + 3, before);
  await page.locator('#studio-chord').selectOption('');
  const touchStart = await count(page);
  await page.locator('#studio-keys').scrollIntoViewIfNeeded();
  const touchPoints = await Promise.all([0, 2].map(async (i) => {
    const r = await page.locator(`#music-studio [data-note="${i}"]`).boundingBox();
    return { x: r.x + r.width / 2, y: r.y + r.height - 20, id: i + 1 };
  }));
  const input = await page.context().newCDPSession(page);
  await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
  await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction((n) => (window as any).studioAudio.samples.length === n + 2, touchStart);
  await input.detach();
  await more(page);
  await details(page, '#studio-practice');
  await page.locator('#studio-practice').click();
  for (const i of [0,2,4,5,7,9,11,12]) await note(page, i);
  assert.match(await page.locator('#studio-exercise').innerText(), /Scale complete/);
  await more(page);
  await page.locator('#studio-meter').click();
  await page.waitForFunction(() => (window as any).studioAudio.ticks >= 2);
  await page.locator('#studio-meter').click();
  await less(page);

  // Only what is owned can be recorded: the island's own ukulele.
  await less(page);
  await pick(page, 'ukulele');
  await page.locator('#studio-chords [data-chord="C"]').tap();
  assert.equal(await page.locator('#studio-keys').isVisible(), false);
  await more(page);
  await details(page, '#studio-practice');
  await page.locator('#studio-practice').click();
  assert.equal(await page.locator('#studio-keys').isVisible(), true);
  for (const i of [0, 2, 4, 5, 7, 9, 11, 12]) await note(page, i);
  assert.match(await page.locator('#studio-exercise').innerText(), /Scale complete/);
  await page.locator('#studio-record').click();
  await note(page, 0);
  await note(page, 4);
  await page.locator('#studio-record').click();
  await page.locator('#studio-save input').fill('Island theme');
  await page.locator('#studio-save button').click();
  assert.equal(await page.locator('#studio-takes option:checked').innerText(), 'Island theme');
  await page.goto(studio(), {waitUntil:'domcontentloaded'});
  await ready(page);
  await pick(page, 'piano');
  await more(page);
  await page.locator('#studio-load').click();
  await page.waitForFunction(() => (window as any).studioAudio.samples.length >= 2);
  await page.locator('#studio-stop').click();
  await more(page);
  await page.locator('#studio-concert').click();
  await page.locator('#music-studio.concert').waitFor();
  await page.locator('#studio-stop').click();
  await page.locator('#studio-pet').click();
  await page.waitForFunction(() => (window as any).studioAudio.samples.length > 2);
  await page.locator('#studio-stop').click();
  await page.waitForFunction(async () => !!navigator.serviceWorker.controller && !!(await caches.match('/play')), undefined, { timeout: 45_000 });
  await page.context().setOffline(true);
  await page.goto(studio(), { waitUntil: 'domcontentloaded' });
  await ready(page);
  await pick(page, 'piano');
  await more(page);
  assert.equal(await page.locator('#studio-takes option:checked').innerText(), 'Island theme');
  await page.locator('#studio-load').click();
  await page.waitForFunction(() => (window as any).studioAudio.samples.length >= 2);
  await page.context().setOffline(false);
  await page.locator('#studio-stop').click();
  await more(page);
  await page.locator('#studio-volume').fill('32');
  await page.locator('#studio-volume').dispatchEvent('change');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('palisle')!).things['studio:volume'].v === 32);
  await page.locator('#music-studio [data-swap=sounds]').click();
  await page.locator('#sounds:popover-open').waitFor();
  await page.goto(site.base+'/play?lang=en&go=start', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('palisle')!).timer.status === 'running');
  await page.goto(studio(), {waitUntil:'domcontentloaded'});
  await ready(page);
  await pick(page, 'piano');
  assert.match(await page.locator('#studio-status').innerText(), /quiet during focus/);
  await note(page,0);
  assert.equal(await count(page),0);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('palisle')!).timer.status), 'running');
  await page.close();
  console.log('PASS studio on mobile: six sounds, chords, touch and keyboard, practice, metronome, recording, performance, companion mode, mixer, and quiet focus');

  const first = await browser.newPage(screen);
  const second = await browser.newPage(screen);
  await meter(second);
  await first.goto(site.base+'/play?lang=en&open=group');
  await first.locator('#group input[name=who]').fill('First musician');
  await first.locator('#group input[name=name]').fill('A little band');
  await first.locator('#group [data-do=new] button[type=submit]').click();
  await first.locator('.room-qr summary').click();
  const invite = await first.locator('.room-qr a').getAttribute('href');
  assert.ok(invite);
  await second.goto(invite);
  await second.locator('a[href*="join="]').first().click();
  await second.locator('#group input[name=who]').fill('Second musician');
  await second.locator('#group [data-do=join] button[type=submit]').click();
  await second.locator('[data-ready]').waitFor();
  for (const musician of [first, second]) {
    await musician.goto(studio(), {waitUntil:'domcontentloaded'});
    await ready(musician);
    await pick(musician, 'piano');
    await more(musician);
    await details(musician,'#studio-jam');
    await musician.locator('#studio-rooms option').filter({hasText:'A little band'}).waitFor({state:'attached'});
    await musician.locator('#studio-jam').click();
    await musician.waitForFunction(() => document.getElementById('studio-connection')?.textContent === 'You are in the jam.');
  }
  await less(first);
  await note(first,0);
  await second.waitForFunction(() => (window as any).studioAudio.samples.length > 0);
  await second.bringToFront();
  const leave = second.getByRole('button', { name: 'Leave the jam', exact: true });
  await leave.press('Enter');
  await second.getByRole('button', { name: 'Join the jam', exact: true, pressed: false }).waitFor();
  console.log('PASS two members join the studio, exchange a playable note, and leave the jam');
} finally {
  await browser.close();
}
