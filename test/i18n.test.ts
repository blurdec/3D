import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANGS, TEXTS } from '../src/i18n';

const links = (value: unknown) => [...JSON.stringify(value).matchAll(/\{(\w+) /g)].map((m) => m[1]).sort();

describe.each(LANGS.map(({ code }) => code))('texts in %s', (code) => {
  const texts = TEXTS[code];
  it('has every text the page markup asks for', () => {
    const html = readFileSync('index.html', 'utf8');
    const keys = [...html.matchAll(/data-(?:t|label)="(\w+)"/g)].map((m) => m[1]!);
    expect(keys.length).toBeGreaterThan(10);
    for (const key of keys) expect(texts[key as keyof typeof texts], key).toEqual(expect.stringMatching(/\S/));
  });
  it('leaves nothing empty', () => expect(JSON.stringify(texts)).not.toMatch(/""/));
  it('has 16 compass points and 8 strengths, all different', () => {
    expect(new Set(texts.compass).size).toBe(16);
    expect(new Set(texts.strengths).size).toBe(8);
  });
  it('keeps the same links as Thai', () => {
    expect(links(texts.aboutText)).toEqual(links(TEXTS.th.aboutText));
    expect(links(texts.nearNote)).toEqual(['tmd']);
  });
  it('says where the plates and the past events come from', () => {
    expect(links(texts.aboutText)).toContain('plates');
    expect(texts.pastFrom('23 December')).toContain('USGS');
    expect(texts.aboutText.join(' ')).toMatch(/7[.,]9/);
  });
  it('says plainly that this is not a warning system', () => expect(texts.caution.length).toBeGreaterThan(8));
});
