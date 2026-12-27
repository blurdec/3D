import { describe, expect, test } from 'vitest';
import file from '../help/articles.json';
import list from '../i18n/en.json';
import { isThai } from '../i18n/thai';
import { blocks, readArticle, seek, shelve, TOPICS, type Article } from '../src/help';

const all = (file as unknown[]).map((a) => readArticle(a)!), texts = list as Record<string, string>;
const by = (id: string): Article => all.find((a) => a.id === id)!;
/** Names on buttons of the phone or the browser, which are not ours. */
const THEIRS: Record<string, string> = { เพิ่มไปยังหน้าจอโฮม: 'Add to Home Screen', ติดตั้งแอป: 'Install app', เพิ่มลงในหน้าจอหลัก: 'Add to Home screen', การเร่งด้วยฮาร์ดแวร์: 'hardware acceleration' };

describe('the articles that come with the site', () => {
  test('are whole, in both languages, and each has a name of its own', () => {
    expect(all.every(Boolean)).toBe(true);
    expect(all).toEqual(file);
    expect(new Set(all.map((a) => a.id)).size).toBe(all.length);
    for (const a of all) { expect(a.en, a.id).toBeDefined(); expect(isThai(`${a.en!.title}${a.en!.body}`), a.id).toBe(false); expect(blocks(a.en!.body).map((b) => [b.kind, b.lines.length]), a.id).toEqual(blocks(a.th.body).map((b) => [b.kind, b.lines.length])); }
    for (const t of Object.keys(TOPICS)) expect(all.some((a) => a.topic === t), t).toBe(true);
  });
  test('call every button by the name it has', () => {
    const quoted = (s: string): string[] => [...s.matchAll(/“([^”]+)”/g)].map((m) => m[1]!);
    for (const a of all) {
      const th = quoted(a.th.body), en = quoted(a.en!.body);
      expect(en.length, a.id).toBe(th.length);
      th.forEach((name, i) => { expect(THEIRS[name] ?? texts[name], `${a.id}: ${name}`).toBeDefined(); expect(en[i], `${a.id}: ${name}`).toBe(THEIRS[name] ?? texts[name]); });
      for (const m of a.th.body.matchAll(/กระเป๋า → ([^\s,]+)/g)) { const name = m[1]!; expect(texts[name], `${a.id}: ${name}`).toBeDefined(); expect(a.en!.body, `${a.id}: ${name}`).toContain(`bag → ${texts[name]}`); }
    }
  });
});

describe('looking something up', () => {
  test('finds parts of Thai words, the title first', () => {
    expect(seek(all, 'ล็อกอินไม่ได้', false)[0]!.id).toBe('sign-in-fails');
    expect(seek(all, 'ปิดเสียง', false).map((a) => a.id)).toContain('chime');
    expect(seek(all, 'เปลี่ยน ภาษา', false)[0]!.id).toBe('language');
  });
  test('works in English, and with words that are only kept for looking up', () => {
    expect(seek(all, 'Home Screen', true)[0]!.id).toBe('home-screen');
    expect(seek(all, 'LAG', true)[0]!.id).toBe('slow');
    expect(seek(all, 'zzzz', true)).toEqual([]);
    expect(seek(all, '  ', true)).toEqual([]);
  });
});

describe('what the office writes', () => {
  test('goes in place of the one with the same name, and new ones after', () => {
    const mine = { ...by('slow'), th: { title: 'ใหม่', body: 'ใหม่' } }, extra: Article = { id: 'xabc', topic: 'fix', th: { title: 'เพิ่ม', body: 'เพิ่ม' } }, got = shelve(all, [extra, mine]);
    expect(got).toHaveLength(all.length + 1);
    expect(got.find((a) => a.id === 'slow')).toBe(mine);
    expect(got.at(-1)).toBe(extra);
  });
  test('is only taken whole', () => {
    const good = { id: 'abc', topic: 'fix', th: { title: ' ก ', body: 'ข\r\n\r\n\r\nค' } };
    expect(readArticle(good)).toEqual({ id: 'abc', topic: 'fix', th: { title: 'ก', body: 'ข\n\nค' } });
    for (const bad of [null, {}, { ...good, id: 'A b' }, { ...good, topic: 'constructor' }, { ...good, th: { title: 'ก', body: ' ' } }]) expect(readArticle(bad)).toBeUndefined();
    expect(readArticle({ ...good, go: 'constructor', en: { title: 'a' }, off: 1 })).toEqual(readArticle(good));
  });
  test('becomes paragraphs and lists', () => {
    expect(blocks('หนึ่ง\n\n- ก\n- ข\nสอง\n1. ค\n2. ง')).toEqual([{ kind: 'p', lines: ['หนึ่ง'] }, { kind: 'ul', lines: ['ก', 'ข'] }, { kind: 'p', lines: ['สอง'] }, { kind: 'ol', lines: ['ค', 'ง'] }]);
  });
});
