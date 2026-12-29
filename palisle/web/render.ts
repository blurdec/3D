/* Puts a page together: what search engines read in its head, the way around the site, and the page itself. */
import { cards } from './home';
import { FIT, type Tuned } from './kept';
import { PAGES, thin } from './pages';
import { animal, at, esc, icon, LANGS, longDay, prose, SITE, TAGS, type Ctx, type Lang, type Live, type Page, type Post } from './parts';

export const START = '2026-12-26';
const OG = new Set<string>();
/** The articles that came with the site have a picture of their own for sharing. Others borrow that of the list. */
export const known = (ids: readonly string[]): void => { for (const id of ids) OG.add(id); };

export const ctxOf = (lang: Lang, live: Live): Ctx => ({ lang, live, t: (th, en) => (lang === 'th' ? th : en), to: (path) => at(path, lang), play: lang === 'en' ? '/play?lang=en' : '/play' });

/** The name of the site goes behind a title that leaves room for it. */
const signed = (title: string): string => { const both = `${title} · Palisle`; return both.length > FIT.title ? title : both; };
/** An article as a page. */
export function postPage(p: Post, live: Live): Page {
  const en = p.en ?? p.th, near = live.posts.filter((x) => x.id !== p.id).sort((a, b) => Number(b.tag === p.tag) - Number(a.tag === p.tag)).slice(0, 3);
  return {
    path: `/blog/${p.id}`, kind: 'post', name: { th: p.th.title, en: en.title }, head: { th: { title: signed(p.th.title), desc: p.th.desc }, en: { title: signed(en.title), desc: en.desc } }, h1: { th: p.th.title, en: en.title }, lead: { th: p.th.desc, en: en.desc },
    day: p.upd, cover: p.cover, ...(!p.en && { only: 'th' as const }),
    body: (c) => `<article class="text post"><p class="by">${esc(p.by ?? c.t('ทีม Palisle', 'The Palisle team'))} · <time datetime="${p.day}">${longDay(p.day, c.lang)}</time>${p.upd > p.day ? ` · ${c.t('แก้ไข', 'updated')} <time datetime="${p.upd}">${longDay(p.upd, c.lang)}</time>` : ''} · ${TAGS[p.tag][c.lang]}</p><img class="cover" src="/i/${esc(p.cover)}.webp" alt="" width="840" height="560" fetchpriority="high">${prose((c.lang === 'en' ? en : p.th).body, c.lang)}<p class="end"><a class="btn main" href="${c.play}">${icon('play')}${c.t('เริ่มเกาะของฉัน', 'Start my island')}</a></p></article>${near.length ? `<section class="reads"><h2>${c.t('อ่านต่อ', 'Read next')}</h2>${cards(c, near)}</section>` : ''}`,
    ld: (c, url) => { const w = c.lang === 'en' ? en : p.th; return [{ '@type': 'BlogPosting', '@id': `${url}#post`, headline: w.title, description: w.desc, inLanguage: c.lang, datePublished: p.day, dateModified: p.upd, mainEntityOfPage: url, image: `${SITE}${ogOf(`/blog/${p.id}`, c.lang)}`, author: p.by ? { '@type': 'Person', name: p.by } : { '@id': `${SITE}/#org` }, publisher: { '@id': `${SITE}/#org` } }]; },
  };
}
export function pageOf(path: string, live: Live): Page | undefined {
  const page = PAGES.find((p) => p.path === path); if (page) return page;
  const post = path.startsWith('/blog/') ? live.posts.find((p) => p.id === path.slice(6)) : undefined;
  return post && postPage(post, live);
}
export const ogOf = (path: string, lang: Lang): string => { const [, a = '', b = ''] = path.split('/'); return `/og/${!a ? 'home' : b ? (OG.has(b) ? `blog-${b}` : 'blog') : a}-${lang}.jpg`; };

export interface Mark { google: string; bing: string }
/** The head of a page. `tuned` is what the office wrote for this address. */
export function headOf(page: Page, c: Ctx, tuned?: Tuned, mark?: Mark): string {
  const { lang } = c, own = page.head[lang], title = tuned?.title ?? own.title, desc = tuned?.desc ?? own.desc, url = `${SITE}${c.to(page.path)}`, og = `${SITE}${ogOf(page.path, lang)}`, both = !page.only;
  const org = { '@type': 'Organization', '@id': `${SITE}/#org`, name: 'Palisle', url: `${SITE}/`, logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png?v=3`, width: 512, height: 512 } };
  const trail = page.path === '/' ? [] : [{ '@type': 'BreadcrumbList', itemListElement: trailOf(page, c).map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${path}` })) }];
  const site = { '@type': 'WebSite', '@id': `${SITE}/#site`, url: `${SITE}/`, name: 'Palisle', alternateName: 'เกาะคู่หู', inLanguage: ['th', 'en'], publisher: { '@id': `${SITE}/#org` } };
  const graph = { '@context': 'https://schema.org', '@graph': [org, site, { '@type': page.path === '/about' ? 'AboutPage' : page.kind === 'list' && page.path !== '/faq' ? 'CollectionPage' : 'WebPage', '@id': url, url, name: title, description: desc, inLanguage: lang, isPartOf: { '@id': `${SITE}/#site` }, primaryImageOfPage: og, ...(page.day && { dateModified: page.day }) }, ...trail, ...(page.ld?.(c, url) ?? [])] };
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${tuned?.hide || thin(page.path, c.live) ? 'noindex, follow' : 'index, follow, max-image-preview:large'}">
<link rel="canonical" href="${url}">
${both ? LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE}${at(page.path, l)}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${SITE}${at(page.path, 'en')}">` : ''}
<meta property="og:type" content="${page.kind === 'post' ? 'article' : 'website'}">
<meta property="og:site_name" content="Palisle">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="${lang === 'th' ? 'th_TH' : 'en_US'}">
${both ? `<meta property="og:locale:alternate" content="${lang === 'th' ? 'en_US' : 'th_TH'}">` : ''}
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(page.h1[lang])}">
<meta name="twitter:card" content="summary_large_image">
${page.path === '/' && mark?.google ? `<meta name="google-site-verification" content="${esc(mark.google)}">\n` : ''}${page.path === '/' && mark?.bing ? `<meta name="msvalidate.01" content="${esc(mark.bing)}">\n` : ''}<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>`;
}
const trailOf = (page: Page, c: Ctx): (readonly [string, string])[] => [[c.t('หน้าแรก', 'Home'), c.to('/')], ...(page.kind === 'post' ? [[c.t('บทความ', 'Articles'), c.to('/blog')] as const] : []), [page.name[c.lang], c.to(page.path)]];

const NAV = ['/features', '/companions', '/ambient-sounds', '/pomodoro', '/blog'] as const;
const FOOT = [[['สำรวจเกาะ', 'The island'], ['/features', '/companions', '/islands', '/how-to-play', '/install', '/updates', '/roadmap']], [['เครื่องมือฟรี', 'Free tools'], ['/pomodoro', '/study-timer', '/ambient-sounds', '/rain-sounds', '/ocean-waves', '/study-planner', '/study-companion', '/study-together', '/exam-countdown', '/gpa-calculator', '/schedule-scanner', '/music-studio']], [['เกี่ยวกับ', 'About'], ['/about', '/blog', '/faq', '/privacy', '/terms', '/rules']]] as const;
const nameOf = (path: string, c: Ctx): string => PAGES.find((p) => p.path === path)!.name[c.lang];
const links = (paths: readonly string[], c: Ctx, now: string): string => paths.map((p) => `<li><a href="${c.to(p)}"${p === now ? ' aria-current="page"' : ''}>${nameOf(p, c)}</a></li>`).join('');

/** The waterline between two parts of a page, drawn from the colour below. */
export const shore = (cls: string): string => `<svg class="shore ${cls}" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 46C120 14 240 20 370 44s250 34 390 10 250-44 390-22 190 40 290 20v38H0z" opacity=".5"/><path d="M0 62c130-26 250-18 380 2s260 26 390 4 250-34 380-16 190 30 290 14v24H0z"/></svg>`;

export function frame(inner: string, c: Ctx, now: string, other: string | undefined, cls: string): string {
  const change = `<a class="tongue" href="${other ?? (c.lang === 'th' ? '/en' : '/')}" hreflang="${c.lang === 'th' ? 'en' : 'th'}" lang="${c.lang === 'th' ? 'en' : 'th'}">${c.lang === 'th' ? 'English' : 'ภาษาไทย'}</a>`;
  return `<body class="${cls}"><a class="skip" href="#main">${c.t('ข้ามไปที่เนื้อหา', 'Skip to the page')}</a>
<header class="top"><a class="logo" href="${c.to('/')}"><img src="/icon.svg?v=3" alt="" width="36" height="36">Palisle</a><nav aria-label="${c.t('เมนูหลัก', 'Main')}"><ul>${links(NAV, c, now)}</ul></nav>${change}<a class="btn main go" href="${c.play}">${c.t('เล่นฟรี', 'Play free')}</a><details class="menu"><summary aria-label="${c.t('เมนู', 'Menu')}"><i></i></summary><div><ul>${links([...NAV, '/how-to-play', '/install', '/faq'], c, now)}</ul>${change}</div></details></header>
<main id="main">${inner}</main>
<footer class="foot">${shore('sand')}<div class="wide"><p class="bye">${animal('cat-wave', '', true)}<span>${c.t('ไว้เจอกันบนเกาะนะ', 'See you on the island')}<a class="btn main" href="${c.play}">${icon('play')}${c.t('เริ่มเล่นฟรี', 'Play free')}</a></span></p><div class="cols">${FOOT.map(([[th, en], paths]) => `<nav aria-label="${c.t(th, en)}"><h2>${c.t(th, en)}</h2><ul>${links(paths, c, now)}</ul></nav>`).join('')}</div><p class="small">© 2026 Palisle · ${c.t('ไม่มีโฆษณา ไม่มีตัวติดตาม', 'No ads and no trackers')} · ${change}</p></div></footer></body>`;
}

export function bodyOf(page: Page, c: Ctx): string {
  const other = page.only ? undefined : at(page.path, c.lang === 'th' ? 'en' : 'th');
  if (page.kind === 'home') return frame(page.body(c), c, page.path, other, 'home');
  const trail = trailOf(page, c), near = page.near?.length ? `<nav class="near" aria-label="${c.t('ไปต่อ', 'Next')}"><h2>${c.t('ไปต่อที่ไหนดี', 'Where next?')}</h2><ul>${page.near.map((p) => { const to = pageOf(p, c.live); return to ? `<li><a href="${c.to(p)}"><b>${esc(to.name[c.lang])}</b><span>${esc(to.lead[c.lang])}</span></a></li>` : ''; }).join('')}</ul></nav>` : '';
  return frame(`<div class="intro"><div class="wide"><div><nav class="trail" aria-label="${c.t('ตำแหน่ง', 'You are here')}"><ol>${trail.map(([name, path], i) => `<li>${i === trail.length - 1 ? `<span aria-current="page">${esc(name)}</span>` : `<a href="${path}">${esc(name)}</a>`}</li>`).join('')}</ol></nav><h1>${esc(page.h1[c.lang])}</h1><p>${esc(page.lead[c.lang])}</p></div>${page.who ? animal(page.who, '', false, 'who') : ''}</div>${shore('paper')}</div>${page.body(c)}${near}`, c, page.path, other, `inner ${page.kind}`);
}
/** `why` is said when there is nothing at an address. */
export function lost(c: Ctx): { head: string; body: string } {
  return {
    head: `<title>${c.t('ไม่พบหน้านี้ · Palisle', 'Page not found · Palisle')}</title>\n<meta name="robots" content="noindex">`,
    body: frame(`<section class="lost">${animal('fox-sleep', '', false)}<h1>${c.t('หน้านี้ไม่ได้อยู่บนเกาะ', 'This page is not on the island')}</h1><p>${c.t('ลิงก์อาจเก่า หรือพิมพ์ผิดไปนิด', 'The link may be old, or a letter is off.')}</p><p class="acts"><a class="btn main" href="${c.to('/')}">${c.t('กลับหน้าแรก', 'Back to the first page')}</a><a class="btn" href="${c.to('/faq')}">${c.t('คำถามที่พบบ่อย', 'FAQ')}</a></p></section>`, c, '', undefined, 'inner'),
  };
}
export const fill = (shell: string, lang: Lang, head: string, body: string): string => shell.replace('<html lang="th">', () => `<html lang="${lang}">`).replace('<!--HEAD-->', () => head).replace(/<body>[\s\S]*<\/body>/, () => body);
