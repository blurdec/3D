/* What every public page is made of. Pages are plain text here, written by the Worker (worker/web.ts), so search engines
 * and browsers without scripts get all of it. Nothing here may touch the document. */
import type { Article } from '../src/help';
import type { Stop, Update } from '../src/road';
import sizes from './sizes.json';

export type Lang = 'th' | 'en';
export const LANGS: readonly Lang[] = ['th', 'en'];
export const SITE = 'https://palisle.blurdec.homes';
export type Both<T = string> = Readonly<Record<Lang, T>>;
export interface Head { title: string; desc: string }

export const TAGS = {
  tips: { th: 'เทคนิคอ่านหนังสือ', en: 'Study tips' }, work: { th: 'โฟกัสกับงาน', en: 'Productivity' }, pomodoro: { th: 'โพโมโดโร', en: 'Pomodoro' }, sounds: { th: 'เสียงบรรยากาศ', en: 'Ambient sounds' },
  plan: { th: 'วางแผนอ่าน', en: 'Study planning' }, guide: { th: 'คู่มือเกาะ', en: 'Island guides' }, news: { th: 'ข่าวจากเกาะ', en: 'Updates' },
} as const satisfies Record<string, Both>;
export type Tag = keyof typeof TAGS;
/** One article. Its body is written like the help articles, with "## " for a heading and [words](/page) for a link. */
export interface Post { id: string; tag: Tag; day: string; upd: string; cover: string; by?: string; th: Head & { body: string }; en?: Head & { body: string }; off?: true }

/** What the office may have changed since the site was built. */
/** An island whose owner wants it seen. */
export interface Isle { slug: string; name: string; town: string; species: string; level: number }
export interface Live { isles: readonly Isle[];  news: readonly Update[]; road: readonly Stop[]; help: readonly Article[]; posts: readonly Post[] }
export interface Ctx { lang: Lang; t(th: string, en: string): string; /** The address of a page in the language of this one. */ to(path: string): string; /** Into the game, in this language. */ play: string; live: Live }

export interface Page {
  path: string; name: Both; head: Both<Head>; h1: Both; lead: Both;
  /** The picture beside the title: a name in public/i. */ who?: string;
  kind: 'home' | 'tool' | 'page' | 'legal' | 'post' | 'list';
  /** What to read next. */ near?: readonly string[];
  /** The day its words changed, for the map of the site. */ day?: string;
  /** Only in Thai, so there is no English page to point at. */ only?: Lang;
  cover?: string;
  body(c: Ctx): string; ld?(c: Ctx, url: string): readonly object[];
}

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const at = (path: string, lang: Lang): string => (lang === 'th' ? path : path === '/' ? '/en' : `/en${path}`);
export const icon = (id: string): string => `<svg class="ic" aria-hidden="true"><use href="/i/icons.svg#i-${id}"/></svg>`;
/** How wide and high the pictures are, so that nothing jumps while they load. */
const SIZES = sizes as unknown as Record<string, [number, number]>;
export const animal = (name: string, alt = '', lazy = true, cls = ''): string => `<img${cls ? ` class="${cls}"` : ''} src="/i/${name}.webp" alt="${esc(alt)}" width="${(SIZES[name] ?? [300, 400])[0]}" height="${(SIZES[name] ?? [300, 400])[1]}"${lazy ? ' loading="lazy"' : ''} decoding="async">`;
export const view = (name: string, alt: string, lazy = true): string => `<img src="/i/view-${name}.webp" alt="${esc(alt)}" width="840" height="560"${lazy ? ' loading="lazy"' : ''} decoding="async">`;
export const phone = (c: Ctx, name: string, alt: string): string => `<span class="phone"><img src="/i/app-${name}-${c.lang}.webp" alt="${esc(alt)}" width="560" height="1212" loading="lazy" decoding="async"></span>`;
export const longDay = (day: string, lang: Lang): string => new Intl.DateTimeFormat(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));

/** Links inside a text may only go to pages of this site. */
const links = (s: string, lang: Lang): string => esc(s).replace(/\[([^\]]+)\]\((\/[a-z0-9/-]*)\)/g, (_, words: string, path: string) => `<a href="${path === '/play' ? (lang === 'en' ? '/play?lang=en' : '/play') : at(path, lang)}">${words}</a>`).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
/** Paragraphs, headings, and lists of lines that begin with "- " or a number. */
export function prose(text: string, lang: Lang, h = 'h2'): string {
  const out: string[] = []; let list = '';
  const end = (): void => { if (list) out.push(`</${list}>`); list = ''; };
  for (const row of text.split('\n')) {
    const kind = /^- /.test(row) ? 'ul' : /^\d+\. /.test(row) ? 'ol' : '';
    if (kind !== list) { end(); if (kind) { out.push(`<${kind}>`); list = kind; } }
    if (kind) out.push(`<li>${links(row.replace(/^(-|\d+\.) /, ''), lang)}</li>`);
    else if (/^## /.test(row)) out.push(`<${h}>${links(row.slice(3), lang)}</${h}>`);
    else if (row.trim()) out.push(`<p>${links(row, lang)}</p>`);
  }
  end();
  return out.join('\n');
}
export const ask = (c: Ctx, all: readonly (readonly [q: string, a: string])[]): string => `<div class="asks">${all.map(([q, a]) => `<details><summary>${esc(q)}</summary><div>${prose(a, c.lang)}</div></details>`).join('')}</div>`;
export const asked = (all: readonly (readonly [q: string, a: string])[]): object => ({ '@type': 'FAQPage', mainEntity: all.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') } })) });
/** A tool that can be used on its page, as search engines know them. It costs nothing, and nobody has rated it. */
export const tool = (name: string, desc: string, url: string, lang: Lang): object => ({ '@type': 'WebApplication', name, description: desc, url, inLanguage: lang, applicationCategory: 'EducationalApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'THB' }, publisher: { '@id': `${SITE}/#org` } });

export const PALS = [
  { id: 'cat', th: ['แมว', 'มะลิ', 'ขี้อ้อน'], en: ['Cat', 'Mali', 'affectionate'] }, { id: 'dog', th: ['สุนัข', 'ข้าวตัง', 'ร่าเริง'], en: ['Dog', 'Toasty', 'cheerful'] },
  { id: 'rabbit', th: ['กระต่าย', 'ปุยฝ้าย', 'ขี้อาย'], en: ['Rabbit', 'Cotton', 'shy'] }, { id: 'bear', th: ['หมี', 'คุกกี้', 'ใจดี'], en: ['Bear', 'Cookie', 'kind'] },
  { id: 'fox', th: ['จิ้งจอก', 'ส้มจี๊ด', 'ซุกซน'], en: ['Fox', 'Tangy', 'playful'] }, { id: 'panda', th: ['แพนด้า', 'โมจิ', 'ใจเย็น'], en: ['Panda', 'Mochi', 'easy-going'] },
] as const;
