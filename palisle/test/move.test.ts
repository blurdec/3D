import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { backup, unpack } from '../src/backup';
import { nameAt, OLDHOSTS, WAS } from '../src/ident';
import { HOME, moveIn, OLDS, pack, tripOf, unpackLink, untouched } from '../src/move';
import { empty, parse, type Save } from '../src/save';

const now = Date.UTC(2026, 11, 25, 9), MIN = 60_000;
/** An island with `n` rounds that end at different times. */
const used = (n: number, from = now, more: Partial<Save> = {}): Save => {
  const items = Array.from({ length: n }, (_, i) => ({ kind: 'tree', x: i * 2, z: 1, turn: 0, size: 1, tone: 0, grown: 0 }));
  return { ...parse(JSON.stringify({ seed: 7, rounds: n, items, log: Array.from({ length: n }, (_, i) => ({ at: from - i * 30 * MIN, min: 25, sub: 's1', up: true })), subjects: [{ id: 's1', name: 'ชีววิทยา', tone: 2 }], things: { 'goal:day': { v: 100, t: 5, up: true }, 'diary:2026-12-25': { v: { text: 'วันนี้ดีนะ 🌊' }, t: 9 } }, settings: { focus: 50, short: 7, muted: true } })), ...more };
};
const running = { ...empty().timer, status: 'running' as const, length: 25 * MIN, endsAt: now + 10 * MIN, minutes: 25 };

describe('the link that carries an island', () => {
  test('brings everything back as it was, but not what an account had', async () => {
    const save = used(12, now, { timer: running }), link = await pack(save, { nick: 'มะลิ', lang: 'en' }, 'first'), got = (await unpackLink(link))!;
    expect(link).toMatch(/^#island=[\w-]+$/);
    expect(got.nick).toBe('มะลิ'); expect(got.lang).toBe('en'); expect(got.stuff).toBeUndefined();
    expect(got.save.log).toEqual(save.log.map(({ up: _, ...e }) => e));
    expect(got.save.items).toEqual(save.items); expect(got.save.settings).toEqual(save.settings); expect(got.save.timer).toEqual(save.timer); expect(got.save.subjects).toEqual(save.subjects);
    expect(got.save.things).toEqual({ 'goal:day': { v: 100, t: 5 }, 'diary:2026-12-25': { v: { text: 'วันนี้ดีนะ 🌊' }, t: 9 } });
  });
  test('stays short for a year of rounds', async () => { expect((await pack(used(1200), {}, 'first')).length).toBeLessThan(40_000); });
  test('says whether this is another visit to the old link', async () => {
    expect(tripOf(await pack(used(1), {}, 'again'))).toBe('again'); expect(tripOf(await pack(used(1), {}, 'first'))).toBe('first');
    expect(tripOf('#debug')).toBeUndefined(); expect(tripOf('')).toBeUndefined();
  });
  test('is ignored when it was cut short or is not one', async () => {
    const link = await pack(used(30), {}, 'first');
    for (const bad of [link.slice(0, 60), '#island=', '#island=%%%', '#debug', `#island=${btoa('{"save":{}}')}`]) expect(await unpackLink(bad), bad.slice(0, 20)).toBeUndefined();
  });
});

describe('moving in', () => {
  test('an island nobody used becomes the old one, with its running round and settings', () => {
    const old = used(5, now, { timer: running }), here = empty(), got = moveIn(here, old);
    expect(untouched(here)).toBe(true); expect(untouched(old)).toBe(false);
    expect(got.rounds).toBe(5); expect(got.items).toEqual(old.items); expect(got.timer).toEqual(running); expect(got.settings).toEqual(old.settings); expect(got.near).toBe(old.near);
  });
  test('two used islands keep the rounds of both, once each', () => {
    const old = used(5), here = used(3, now + 9 * 60 * MIN), got = moveIn(here, old);
    expect(got.log).toHaveLength(8); expect(got.rounds).toBe(8);
    expect(moveIn(got, old).log).toHaveLength(8); expect(moveIn(got, old).rounds).toBe(8);
  });
  test('the round that runs here goes on, and one from there does when none runs here', () => {
    const other = { ...running, endsAt: now + 3 * MIN };
    expect(moveIn(used(1, now, { timer: running }), used(2, now, { timer: other })).timer).toEqual(running);
    expect(moveIn(used(1), used(2, now, { timer: other })).timer).toEqual(other);
  });
});

describe('the name everything is kept under', () => {
  test('is the old one only where islands were begun before the move', () => {
    for (const { host } of OLDS.map((o) => new URL(o))) expect(nameAt(host)).toBe(WAS);
    for (const host of ['palisle.blurdec.homes', 'localhost', '', 'x-island.blurdec.homes']) expect(nameAt(host)).toBe('palisle');
    expect(OLDS).not.toContain(HOME);
  });
  test('a backup from before the move still opens', () => {
    const save = used(4), file = backup(save, now); expect(JSON.parse(file).app).toBe('palisle');
    expect(unpack(file)?.rounds).toBe(4); expect(unpack(file.replace('"app":"palisle"', `"app":"${WAS}"`))?.rounds).toBe(4);
  });
  test('the scripts that run before any other code know the same old addresses', () => {
    for (const page of ['play.html', 'shell.html', 'i18n/plugin.ts']) {
      const text = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8').replaceAll('\\', '');
      expect(text, page).toContain(`^(${OLDHOSTS.join('|')})$`);
    }
  });
});
