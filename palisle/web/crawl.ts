/* Walks through the public pages the way a search engine does, from the browser of whoever looks after the site: every page
 * of the map is read as it is really sent, and every link and picture on it is asked for once. */
import { FIT, langOf } from './kept';
import { at, SITE } from './parts';

export interface Read { title: string; desc: string; links: string[]; faults: string[] }
/** What is wrong with one page, from its HTML alone. */
export function readHtml(html: string, path: string): Read {
  const doc = new DOMParser().parseFromString(html, 'text/html'), meta = (q: string): string => doc.querySelector(q)?.getAttribute('content')?.trim() ?? '', faults: string[] = [], bad = (is: boolean, say: string): void => { if (is) faults.push(say); };
  const title = doc.title.trim(), desc = meta('meta[name=description]'), [lang, base] = langOf(path), langs = [...doc.querySelectorAll('link[rel=alternate][hreflang]')].map((l) => [l.getAttribute('hreflang'), l.getAttribute('href')]);
  bad(!title, 'ไม่มี title'); bad(title.length > FIT.title, `title ยาว ${title.length} ตัวอักษร`); bad(!desc, 'ไม่มี description'); bad(desc.length > FIT.desc, `description ยาว ${desc.length} ตัวอักษร`);
  bad(doc.querySelectorAll('h1').length !== 1, `มี h1 ${doc.querySelectorAll('h1').length} อัน`); bad(doc.documentElement.lang !== lang, 'ภาษาของหน้าไม่ตรงกับที่อยู่');
  bad(doc.querySelector('link[rel=canonical]')?.getAttribute('href') !== `${SITE}${path}`, 'canonical ไม่ตรงกับที่อยู่'); bad(/noindex/.test(meta('meta[name=robots]')), 'อยู่ในแผนผังแต่ตั้ง noindex');
  bad(langs.length > 0 && !['th', 'en'].every((l) => langs.some(([h, to]) => h === l && to === `${SITE}${at(base, l as 'th')}`)), 'hreflang ไม่ครบคู่');
  const og = meta('meta[property="og:image"]'); bad(!og, 'ไม่มีรูปตอนแชร์'); bad([...doc.images].some((i) => !i.hasAttribute('alt')), 'มีรูปที่ไม่มี alt');
  const data = [...doc.querySelectorAll('script[type="application/ld+json"]')]; bad(!data.length || data.some((s) => { try { return !JSON.parse(s.textContent); } catch { return true; } }), 'structured data อ่านไม่ได้');
  const own = (u: string): string => { const x = new URL(u, SITE + path); return x.origin === SITE ? x.pathname + x.search : ''; };
  for (const a of doc.querySelectorAll('a[href^="#"]')) bad(!doc.getElementById(a.getAttribute('href')!.slice(1)), `ลิงก์ ${a.getAttribute('href')} ไม่มีที่ไป`);
  return { title, desc, faults, links: [...new Set([...[...doc.querySelectorAll('a[href], link[rel~=icon], link[rel=manifest]')].map((a) => a.getAttribute('href')!), ...[...doc.images].map((i) => i.getAttribute('src') ?? ''), ...(og ? [og] : [])].filter((h) => h && !h.startsWith('#')).map(own))].filter(Boolean) };
}
export interface Found { pages: number; links: number; faults: { path: string; say: string[] }[]; dead: { to: string; status: number; from: string[] }[] }
/** `get` is there for the tests. It answers with the status and, for a page, its text. */
export async function crawl(paths: readonly string[], step: (done: number, all: number) => void, get = async (path: string, head: boolean): Promise<{ status: number; text: string }> => { const r = await fetch(path, { method: head ? 'HEAD' : 'GET', cache: 'no-store' }); return { status: r.status, text: head ? '' : await r.text() }; }): Promise<Found> {
  const read = new Map<string, Read>(), faults = new Map<string, string[]>(), from = new Map<string, string[]>(), dead: Found['dead'] = [], add = (path: string, say: string): void => { faults.set(path, [...(faults.get(path) ?? []), say]); };
  let done = 0; const all = async (list: readonly string[], work: (x: string) => Promise<void>): Promise<void> => { const left = [...list], total = list.length; done = 0; await Promise.all(Array.from({ length: 6 }, async () => { for (let x = left.shift(); x !== undefined; x = left.shift()) { await work(x); step(++done, total); } })); };
  await all(paths, async (path) => {
    const r = await get(path, false).catch(() => ({ status: 0, text: '' })); if (r.status !== 200) { add(path, `ตอบ ${r.status || 'ไม่ได้'}`); return; }
    const page = readHtml(r.text, path); read.set(path, page); for (const f of page.faults) add(path, f); for (const l of page.links) from.set(l, [...(from.get(l) ?? []), path]);
  });
  for (const what of ['title', 'desc'] as const) { const seen = new Map<string, string>(); for (const [path, p] of read) { if (!p[what]) continue; const twin = seen.get(p[what]); if (twin) add(path, `${what === 'title' ? 'title' : 'description'} ซ้ำกับ ${twin}`); else seen.set(p[what], path); } }
  const links = [...from.keys()].filter((l) => !read.has(l));
  await all(links, async (to) => { const { status } = await get(to, true).catch(() => ({ status: 0 })); if (status !== 200) dead.push({ to, status, from: from.get(to)! }); });
  return { pages: paths.length, links: from.size, faults: [...faults].map(([path, say]) => ({ path, say })).sort((a, b) => a.path.localeCompare(b.path)), dead };
}
