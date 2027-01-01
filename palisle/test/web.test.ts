import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import articles from '../help/articles.json';
import blog from '../help/blog.json';
import news from '../help/news.json';
import road from '../help/road.json';
import list from '../i18n/en.json';
import { isThai } from '../i18n/thai';
import { LOOKS } from '../src/card';
import { CLOTH_IDS } from '../src/clothes';
import { UNLOCKS } from '../src/island';
import { LAYERS } from '../src/sound';
import { SOUNDS } from '../web/gadgets';
import { COVERS, FIT, readMoved, readPost, readTuned } from '../web/kept';
import { PAGES } from '../web/pages';
import { at, LANGS, type Live, type Post } from '../web/parts';
import { bodyOf, ctxOf, headOf, known, ogOf, pageOf, postPage } from '../web/render';
import { spread } from '../web/tools';

const posts = (blog as unknown[]).map((p) => readPost(p)!), live = { isles: [], help: articles, news, road, posts } as unknown as Live;
known(posts.map((p) => p.id));
const every = [...PAGES, ...posts.map((p) => postPage(p, live))].flatMap((page) => LANGS.map((lang) => { const c = ctxOf(lang, live); return { path: at(page.path, lang), page, lang, head: headOf(page, c), body: bodyOf(page, c) }; }));
const text = (html: string): string => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');

describe('every public page', () => {
  test('has a title, a description and a heading of its own', () => {
    const titles = every.map((x) => /<title>(.*?)<\/title>/.exec(x.head)![1]!), descs = every.map((x) => /name="description" content="(.*?)"/.exec(x.head)![1]!);
    expect(new Set(titles).size).toBe(every.length); expect(new Set(descs).size).toBe(every.length);
    for (const { path, page, lang, body } of every) {
      expect(page.head[lang].title.length, path).toBeLessThanOrEqual(page.kind === 'post' ? 85 : 70); expect(page.head[lang].desc.length, path).toBeLessThanOrEqual(175);
      expect(body.match(/<h1[ >]/g), path).toHaveLength(1);
    }
  });
  test('says where it is, and where it is in the other language', () => {
    for (const { path, page, head } of every) {
      expect(head, path).toContain(`<link rel="canonical" href="https://palisle.blurdec.homes${path}">`);
      for (const l of LANGS) expect(head, path).toContain(`hreflang="${l}" href="https://palisle.blurdec.homes${at(page.path, l)}"`);
      expect(head.match(/hreflang="x-default"/g), path).toHaveLength(1);
    }
  });
  test('only leads to pages and pictures that are there', () => {
    for (const { path, body, page, lang } of every) {
      for (const [, to] of body.matchAll(/href="(\/[^"#?]*)/g)) {
        if (['/play', '/i/icons.svg', '/i/icons', '/robots.txt', '/status'].includes(to!)) continue;
        const base = to === '/en' ? '/' : to!.replace(/^\/en\//, '/'); expect(pageOf(base, live), `${path} -> ${to}`).toBeDefined();
      }
      for (const [, src] of body.matchAll(/(?:src|srcset)="(\/i\/[^" ]+)/g)) expect(existsSync(`public${src}`), `${path}: ${src}`).toBe(true);
      expect(existsSync(`public${ogOf(page.path, lang)}`), ogOf(page.path, lang)).toBe(true);
      // Every picture has its size, so that nothing jumps, and says what it shows or that it shows nothing new.
      for (const [img] of body.matchAll(/<img[^>]*>/g)) expect(/ alt="/.test(img) && / width="/.test(img) && / height="/.test(img), `${path}: ${img}`).toBe(true);
      for (const [, id] of body.matchAll(/icons\.svg#(i-[a-z]+)/g)) expect(readFileSync('public/i/icons.svg', 'utf8').includes(`id="${id}"`), `${path}: ${id}`).toBe(true);
    }
  });
  test('tells search engines what is true, and nothing about ratings', () => {
    for (const { path, head } of every) {
      const [, json] = /ld\+json">([\s\S]*?)<\/script>/.exec(head)!, all = (JSON.parse(json!) as { '@graph': Record<string, unknown>[] })['@graph'];
      expect(json, path).not.toMatch(/aggregateRating|"Review"|ratingValue/); expect(json, path).not.toContain('<');
      expect(all.map((x) => x['@type']), path).toContain('Organization');
      if (path !== '/' && path !== '/en') expect(all.some((x) => x['@type'] === 'BreadcrumbList'), path).toBe(true);
    }
  });
  test('identifies the official Palisle site and app on both home pages', () => {
    for (const { path, head, body } of every.filter((entry) => entry.page.kind === 'home')) {
      const [, json] = /ld\+json">([\s\S]*?)<\/script>/.exec(head)!;
      const graph = (JSON.parse(json!) as { '@graph': Record<string, unknown>[] })['@graph'];
      const site = 'https://palisle.blurdec.homes';
      expect(graph.filter((node) => node['@type'] === 'WebSite')).toEqual([
        expect.objectContaining({ name: 'Palisle', '@id': site + '/#site', url: site + '/' }),
      ]);
      expect(graph).toContainEqual(expect.objectContaining({ '@id': site + path, mainEntity: { '@id': site + '/#app' } }));
      expect(graph).toContainEqual(expect.objectContaining({ '@id': site + '/#app', '@type': 'WebApplication', name: 'Palisle', mainEntityOfPage: { '@id': site + path } }));
      expect(body).toContain('<p>Palisle ');
    }
  });
  test('is written in one language', () => {
    for (const { path, body, lang } of every) if (lang === 'en') expect(isThai(text(body).replaceAll('ภาษาไทย', '')), path).toBe(false);
    for (const { path, body } of every) expect(text(body), path).not.toContain('undefined');
  });
  test('closes what it opens', () => {
    const alone = /^(img|input|source|br|meta|link|path|use|hr)$/;
    for (const { path, body } of every) { const open: string[] = []; for (const [, end, name, self] of body.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/<(\/?)([a-z][a-z0-9]*)[^>]*?(\/?)>/g)) { if (alone.test(name!) || self) continue; if (!end) open.push(name!); else expect(open.pop(), `${path}: </${name}>`).toBe(name); } expect(open.filter((x) => x !== 'li' && x !== 'p'), path).toEqual([]); }
  });
});

describe('what the pages say about the game', () => {
  test('is what the game does', () => {
    const page = PAGES.find((p) => p.path === '/how-to-play')!, c = ctxOf('th', live), steps = [...page.body(c).matchAll(/<li><b>(\d+)<\/b>/g)].map((m) => Number(m[1]));
    expect(steps).toEqual(UNLOCKS.map((m) => m.at));
    expect(PAGES.map((p) => p.body(c)).join('')).toContain(`${CLOTH_IDS.length} แบบ`);
    expect(LOOKS).toHaveLength(14);
    expect(Object.keys(SOUNDS).sort()).toEqual(LAYERS.filter((l) => l !== 'beat' && l !== 'music').sort()); expect(Object.keys(SOUNDS)).toHaveLength(18);
  });
  test('calls every button by its name', () => {
    const texts = list as Record<string, string>, names = new Set([...Object.keys(texts), ...Object.values(texts)].map((s) => s.replace(/\{\d\}/g, '').trim()));
    /** Buttons of phones and browsers, and words that are not on a button. */
    const other = new Set(['เพิ่มไปยังหน้าจอโฮม', 'Add to Home Screen', 'เพิ่ม', 'Add', 'ติดตั้งแอป', 'Install app', 'เพิ่มลงในหน้าจอหลัก', 'Add to Home screen', 'เพิ่มหน้าไปยัง', 'Add page to', 'เปิดใน Chrome', 'open in Chrome', 'open in browser']);
    for (const p of posts.filter((x) => x.tag === 'guide')) for (const w of [p.th, p.en!]) for (const [, name] of w.body.matchAll(/“([^”]+)”/g)) expect(names.has(name!) || other.has(name!) || /^(อ่าน|read)/.test(name!), `${p.id}: ${name}`).toBe(true);
    for (const path of ['/how-to-play', '/install']) for (const lang of LANGS) for (const [, name] of text(PAGES.find((p) => p.path === path)!.body(ctxOf(lang, live))).matchAll(/“([^”]+)”/g)) expect(names.has(name!) || other.has(name!), `${path}: ${name}`).toBe(true);
  });
});

describe('articles', () => {
  test('are whole, in both languages, with a picture', () => {
    expect(posts).toEqual(blog); expect(posts.length).toBeGreaterThanOrEqual(12);
    for (const p of posts) { expect(p.en, p.id).toBeDefined(); expect(COVERS).toContain(p.cover); expect(p.th.body.length, p.id).toBeLessThan(FIT.body); }
  });
  test('from the office are checked, and cannot bring anything but words', () => {
    const good = { id: 'new-post', tag: 'tips', day: '2026-12-26', upd: '2026-12-26', cover: 'view-night', th: { title: 'ชื่อ', desc: 'คำอธิบาย', body: 'หนึ่ง\n<script>alert(1)</script> [x](javascript:alert(1)) [y](https://evil.example) [z](/faq)' } };
    const p = readPost(good) as Post; expect(p).toBeDefined();
    for (const bad of [{ ...good, id: '../x' }, { ...good, tag: 'other' }, { ...good, day: '2026-02-31' }, { ...good, th: { title: 'x' } }]) expect(readPost(bad)).toBeUndefined();
    expect(readPost({ ...good, cover: 'https://evil.example/x.png' })!.cover).toBe(COVERS[0]);
    const html = bodyOf(postPage(p, { ...live, posts: [p] }), ctxOf('th', live)); expect(html).not.toContain('<script>alert'); expect(html).not.toMatch(/href="(javascript|https:\/\/evil)/); expect(html).toContain('<a href="/faq">z</a>');
    // Only in Thai: there is no English page to point at.
    expect(headOf(postPage(p, live), ctxOf('th', live))).not.toContain('hreflang');
  });
  test('and what the office says about an address', () => {
    expect(readTuned({ id: 'features', path: '/features', title: 'x' })).toEqual({ id: 'features', path: '/features', title: 'x' }); expect(readTuned({ id: 'home', path: '/', hide: true })).toEqual({ id: 'home', path: '/', hide: true });
    for (const bad of [{ id: 'x', path: '/features', title: 'x' }, { id: 'features', path: '/features' }, { id: '..', path: '//evil.example', title: 'x' }]) expect(readTuned(bad)).toBeUndefined();
    expect(readMoved({ id: 'old', from: '/old', to: '/faq' })).toEqual({ id: 'old', from: '/old', to: '/faq' });
    for (const to of ['https://evil.example', '//evil.example', '/old', '/a b']) expect(readMoved({ id: 'old', from: '/old', to })).toBeUndefined();
    expect(readMoved({ id: 'home', from: '/', to: '/faq' })).toBeUndefined();
    const p = PAGES[1]!, c = ctxOf('th', live), head = headOf(p, c, { id: 'features', path: '/features', title: '<b>ใหม่</b>', hide: true }); expect(head).toContain('<title>&lt;b&gt;ใหม่'); expect(head).toContain('noindex, follow');
  });
});

describe('the study planner', () => {
  const all = new Set([0, 1, 2, 3, 4, 5, 6]);
  test('puts in every chapter once and in order, before the exam', () => {
    for (const [parts, exam] of [[8, '2026-12-20'], [40, '2026-12-08'], [3, '2027-02-01'], [1, '2026-12-02'], [5, '2026-12-03']] as const) {
      const plan = spread([{ name: 'a', parts, exam }], all, '2026-12-01'), days = [...plan].flatMap(([day, s]) => s.map(([, p]) => [day, p] as const)), nums = days.filter(([, p]) => typeof p === 'number');
      expect(nums.map(([, p]) => p)).toEqual(Array.from({ length: parts }, (_, i) => i + 1)); expect(nums.every(([d]) => d < exam)).toBe(true); expect(days.at(-1)).toEqual([exam, 'exam']);
    }
  });
  test('keeps to the chosen days, leaves days for review, and shares the load', () => {
    const plan = spread([{ name: 'b', parts: 10, exam: '2026-12-31' }, { name: 'a', parts: 10, exam: '2026-12-21' }], new Set([1, 2, 3, 4, 5]), '2026-12-01');
    for (const [day, s] of plan) if (s.some(([, p]) => p !== 'exam')) expect([0, 6]).not.toContain(new Date(`${day}T00:00:00Z`).getUTCDay());
    expect([...plan.values()].flat().filter(([n, p]) => n === 'a' && p === 'review').length).toBe(3);
    expect(Math.max(...[...plan.values()].map((s) => s.filter(([, p]) => typeof p === 'number').length))).toBeLessThanOrEqual(2);
    // No free day before the exam at all: it still says something useful.
    expect([...spread([{ name: 'a', parts: 2, exam: '2026-12-03' }], new Set(), '2026-12-02').values()].flat()).toHaveLength(3);
  });
});

test('the six companions lead to the notebook and study groups in both languages', () => {
  for (const lang of LANGS) {
    const { body } = every.find((x) => x.page.path === '/' && x.lang === lang)!;
    expect(body.match(/data-say=/g)).toHaveLength(6);
    const play = ctxOf(lang, live).play;
    for (const target of ['plan', 'group']) {
      expect(body).toContain(`href="${play}${play.includes('?') ? '&' : '?'}open=${target}"`);
    }
  }
});
