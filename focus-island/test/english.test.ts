import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import en from '../i18n/en.json';
import { dataTexts, isThai, pageTexts, said } from '../i18n/thai';

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const files = (dir: string): string[] => readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : `${dir}/${f.name}`));
const texts = new Set([
  ...files('src').filter((f) => f.endsWith('.ts') && f !== 'src/tongue.ts' && !f.startsWith('src/office')).flatMap((f) => said(read(f), f).keys),
  ...files('src').filter((f) => f.endsWith('.json')).flatMap((f) => dataTexts(JSON.parse(read(f)))),
  ...pageTexts(read('play.html')), ...pageTexts(read('card.html')), ...pageTexts(read('status.html')),
]);
const list: Record<string, string> = en, holes = (s: string): string[] => [...new Set([...s.matchAll(/\{(\d+)/g)].map((m) => m[1]!))].sort();

describe('the list of English texts', () => {
  test('has every text there is, and nothing else', () => {
    expect([...texts].filter((t) => !(t in list))).toEqual([]);
    expect(Object.keys(list).filter((t) => !texts.has(t))).toEqual([]);
  });
  test('is English, with the values of the Thai text and no markup of its own', () => {
    for (const [thai, text] of Object.entries(list)) {
      expect(isThai(text), text).toBe(false);
      expect(holes(thai), text).toEqual(expect.arrayContaining(holes(text)));
      expect(/["<>&]/.test(text) && !/["<>&]/.test(thai), text).toBe(false);
      expect(text.replace(/\{\d+(\|[^{|}]*\|[^{|}]*)?\}/g, ''), thai).not.toMatch(/[{}|]/);
    }
  });
});

describe('cutting a file', () => {
  const cut = (code: string): string => said(code, 'a.ts').code;
  test('texts, templates and markup', () => {
    expect(cut("const a = 'พัก', b = 'rest';")).toBe('const a = __say("พัก"), b = \'rest\';');
    expect(cut('f(`อีก ${n(`${x} รอบ`)} นาที`)')).toBe('f(__say("อีก {0} นาที", n(__say("{0} รอบ", x))))');
    expect(cut('`<b title="เริ่ม">${x}</b> พักก่อน`')).toBe('`<b title="${__say("เริ่ม")}">${x}</b> ${__say("พักก่อน")}`');
    expect(cut("const o = { เช้า: 1 };")).toBe('const o = { [__say("เช้า")]: 1 };');
    expect(cut("const o = { 'เช้า': 1 }; type T = 'เช้า';")).toBe('const o = { [__say("เช้า")]: 1 }; type T = \'เช้า\';');
  });
});

describe('the app in English', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  const speak = (): void => { vi.stubGlobal('EN', en); vi.resetModules(); };
  test('one and many', async () => {
    speak(); const { __say } = await import('../src/tongue');
    expect(__say('{0} รอบ', 1)).toBe('1 round');
    expect(__say('{0} รอบ', 12)).toBe('12 rounds');
    expect(__say('{0} รอบ', '1,200')).toBe('1,200 rounds');
  });
  test('stays Thai without the list', async () => {
    const { __say } = await import('../src/tongue');
    expect(__say('{0} รอบ', 1)).toBe('1 รอบ');
  });
  test('every name of everything is English', async () => {
    speak();
    const all = await Promise.all([import('../src/goods'), import('../src/plants'), import('../src/stamps'), import('../src/seasons'), import('../src/rooms'), import('../src/island'), import('../src/letters'), import('../src/collection'), import('../src/temper'), import('../src/weather'), import('../src/world/places'), import('../src/world/layout')]);
    const seen = new Set<unknown>(), look = (v: unknown, path: string): void => {
      if (typeof v === 'string') { expect(isThai(v), `${path}: ${v}`).toBe(false); return; }
      if (!v || typeof v !== 'object' || seen.has(v)) return;
      seen.add(v); for (const [k, x] of Object.entries(v)) { expect(isThai(k), `${path}.${k}`).toBe(false); look(x, `${path}.${k}`); }
    };
    all.forEach((m, i) => look({ ...m }, String(i)));
  });
  test('two names in one place never become the same', () => {
    // An object keyed by these would lose one of them.
    for (const keys of [['เช้า', 'บ่าย', 'เย็น', 'ดึก'], ['แดด', 'เมฆ', 'ฝน', 'หิมะ']]) expect(new Set(keys.map((k) => list[k])).size).toBe(keys.length);
  });
  test('the newspaper and the board', async () => {
    speak();
    const { empty } = await import('../src/save'), { issue } = await import('../src/news'), { pins } = await import('../src/bulletin');
    const start = Date.UTC(2026, 0, 5, 9), log = Array.from({ length: 300 }, (_, i) => ({ at: start + i * 8 * 3_600_000, min: 25 })), save = { ...empty(), log, rounds: 300, items: Array.from({ length: 300 }, () => ({ kind: 'daisy' as const, x: 0, z: 0, turn: 0, size: 1 })) };
    let read = 0;
    for (let no = 1; no < 15; no++) {
      const one = issue(save as never, no, start + 110 * 86_400_000, '02-10'); if (!one) continue;
      read++; for (const s of [one.lead, ...one.also]) expect(isThai(s.title + s.body), s.title + s.body).toBe(false);
      expect(isThai(one.quote)).toBe(false);
    }
    expect(read).toBe(14);
    for (let d = 0; d < 366; d += 5) for (const p of pins(empty(), Date.UTC(2026, 0, 1 + d), { fresh: true, born: '05-10' })) expect(isThai(p.title + p.body), p.title).toBe(false);
  });
});
