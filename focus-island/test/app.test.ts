import { describe, expect, test } from 'vitest';
import manifest from '../public/manifest.webmanifest?raw';
import { BLANK, changes, readSite } from '../src/site';
import { isReach, isTrial, join, trialKey, tries } from '../src/trials';
import { isPhone, mailOf } from '../src/waiting';
import { existsSync, readFileSync } from 'node:fs';

describe('things still being tried', () => {
  test('joining and leaving is one small thing that syncs', () => {
    expect(tries({})).toBe(false);
    const on = join({}, true, 5); expect(tries(on)).toBe(true); expect(Object.keys(on)).toEqual(['tester']);
    expect(tries(join(on, false, 6))).toBe(false);
  });
  test('what is on stays beside the save, never in it', () => {
    expect(trialKey('focus-island', 'dusk').startsWith('focus-island:')).toBe(true);
    expect(trialKey('focus-island', 'dusk')).not.toBe(trialKey('focus-island', 'float'));
  });
  test('only known names count', () => { expect([isTrial('dusk'), isTrial('constructor'), isTrial(5), isReach('all'), isReach('toString')]).toEqual([true, false, false, true, false]); });
  test('the office opens and closes them, and nonsense is dropped', () => {
    const site = readSite({ ...BLANK, trials: { dusk: 'all', float: 'test', castle: 'all', constructor: 'off' } });
    expect(site.trials).toEqual({ dusk: 'all' });
    expect(readSite({ ...BLANK, trials: { dusk: 'everyone' } }).trials).toEqual({});
    expect(changes(BLANK, site)).toEqual([['trial', 'dusk', 'test', 'all']]);
  });
});

test('an address on the app list is a plain one', () => {
  expect(mailOf('  Mali@Example.com ')).toBe('mali@example.com');
  for (const bad of ['', 'mali', 'a@b', 'a b@c.co', 'a@b.co\nBcc: x@y.z', `${'a'.repeat(200)}@b.co`, 5]) expect([bad, mailOf(bad)]).toEqual([bad, undefined]);
  expect([isPhone('ios'), isPhone('both'), isPhone('valueOf')]).toEqual([true, true, false]);
});

test('every picture that an installed page names is there, in the size it says', () => {
  const m = JSON.parse(manifest) as { icons: { src: string; sizes: string }[]; screenshots: { src: string; sizes: string }[]; shortcuts: { url: string }[] };
  const page = readFileSync('play.html', 'utf8'), main = readFileSync('src/main.ts', 'utf8');
  for (const x of [...m.icons, ...m.screenshots]) expect([x.src, existsSync(`public${x.src.split('?')[0]}`)]).toEqual([x.src, true]);
  const first = [...page.matchAll(/device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\).*?href="(\/splash\/(\d+)x(\d+)\.png)"/g)];
  expect(first.length).toBeGreaterThan(10);
  for (const [, w, h, r, src, x, y] of first) {
    const png = readFileSync(`public${src}`); expect([src, png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([src, Number(x), Number(y)]);
    expect([Number(w) * Number(r), Number(h) * Number(r)]).toEqual([Number(x), Number(y)]);
  }
  for (const s of m.shortcuts) expect(main).toContain(`'${new URL(s.url, 'https://x').searchParams.get('go')}'`);
});
