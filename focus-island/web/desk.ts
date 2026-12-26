/* The part of the office where the site is made easy to find: what each address says to search engines, addresses that moved,
 * the proof for Google and Bing that the site is ours, and a walk through every page. It is Thai only, like the office. */
import type { Kept } from '../src/help';
import { esc, icon } from '../src/ui/dom';
import type { Found } from './crawl';
import { FIT, idOf, isPath, isPrivate, readMark, type Mark, type Moved, type Tuned } from './kept';
import { SITE } from './parts';

interface Place { path: string; lang: 'th' | 'en'; name: string; title: string; desc: string; og: string; in: boolean }
type Kind = 'seo' | 'move' | 'mark';
interface Room {
  desk: HTMLElement; call: <T>(method: 'GET' | 'PUT', path: string, body?: unknown) => Promise<T>; tell(text: string): void; trouble(e: unknown): string; paint(): void; again(): void;
  field(label: string, name: string, value: string, most: number, more?: string): string; short(label: string, name: string, value: string, fit: number, more?: string): string;
  /** The last things that were changed here, as rows of the book. */ book(): string;
}
export function setupSeek(o: Room) {
  let map: Place[] | undefined, tuned: Kept<Tuned>[] = [], moved: Kept<Moved>[] = [], mark: Kept<Mark> | undefined, asking = false, editing: { what: Kind; id: string } | undefined, wrong = '', sure = '', walk = '', found: Found | undefined;
  const of = <T extends { id: string }>(all: Kept<T>[], id: string): Kept<T> | undefined => all.find((k) => k.page.id === id), pages = <T>(kind: Kind): Promise<Kept<T>[]> => o.call<{ pages: Kept<T>[] }>('GET', `/office/pages?kind=${kind}`).then((r) => r.pages);
  async function load(): Promise<void> {
    asking = true;
    try { const [a, b, c, d] = await Promise.all([o.call<{ map: Place[] }>('GET', '/office/seo'), pages<Tuned>('seo'), pages<Moved>('move'), pages<Mark>('mark')]); map = a.map; tuned = b; moved = c; mark = d[0]; } catch (e) { o.tell(o.trouble(e)); } finally { asking = false; }
    o.paint();
  }
  async function put(kind: Kind, id: string, page: object | null, done: string): Promise<void> {
    const rev = (kind === 'seo' ? of(tuned, id) : kind === 'move' ? of(moved, id) : mark)?.rev ?? 0;
    try { await o.call('PUT', '/office/page', { kind, id, rev, page }); editing = undefined; wrong = ''; o.tell(done); o.again(); await load(); } catch (e) { wrong = o.trouble(e); o.paint(); }
  }
  const back = (more: string): string => `${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}<div class="row">${more ? `<button class="btn" type="button" data-seek="drop">${sure ? 'แน่ใจ ทำเลย' : more}</button>` : ''}<button class="btn" type="button" data-seek="back">ยกเลิก</button><button class="btn main" type="submit">ขึ้นเว็บ</button></div>`;
  const looks = (path: string, title: string, desc: string): string => `<div class="serp" aria-label="ตัวอย่างในผลค้นหา"><small>${esc(SITE.replace('https://', ''))}${esc(path === '/' ? '' : path.replaceAll('/', ' › '))}</small><b>${esc(title)}</b><p>${esc(desc)}</p></div>`;

  function form(): string {
    const { what, id } = editing!;
    if (what === 'mark') return `<form class="written"><h2>ยืนยันว่าเว็บนี้เป็นของเรา</h2><p class="hint">Search Console และ Bing Webmaster ให้ข้อความมายืนยันเว็บ เลือกแบบ “แท็ก HTML” แล้ววางทั้งบรรทัดหรือเฉพาะรหัสก็ได้</p>${o.field('Google Search Console', 'google', mark?.page.google ?? '', 200, ' spellcheck="false"')}${o.field('Bing Webmaster Tools', 'bing', mark?.page.bing ?? '', 200, ' spellcheck="false"')}<p class="hint">แท็กจะอยู่ในหน้าแรกของเว็บภายในหนึ่งนาที จากนั้นกลับไปกดยืนยันที่ Google หรือ Bing</p>${back(mark ? 'เอาออก' : '')}</form>`;
    if (what === 'move') { const m = of(moved, id)?.page; return `<form class="written"><h2>ส่งต่อที่อยู่เก่า</h2>${o.field('ที่อยู่เก่า', 'from', m?.from ?? '', 80, ` required placeholder="/old-page"${m ? ' readonly' : ''}`)}${o.field('ไปที่', 'to', m?.to ?? '', 80, ' required placeholder="/pomodoro"')}<p class="hint">ใช้ได้เฉพาะที่อยู่ในเว็บนี้ คนและ Google จะถูกส่งต่อถาวร (301)</p>${back(m ? 'ลบ' : '')}</form>`; }
    const p = map!.find((x) => idOf(x.path) === id)!, k = of(tuned, id)?.page;
    return `<form class="written"><h2>${esc(p.name)}</h2><p class="hint"><a href="${p.path}" target="_blank">${esc(p.path)}</a> · ${p.lang === 'th' ? 'ภาษาไทย' : 'ภาษาอังกฤษ'}</p>${looks(p.path, k?.title ?? p.title, k?.desc ?? p.desc)}
${o.short('หัวข้อในผลค้นหา (title)', 'title', k?.title ?? p.title, FIT.title)}${o.short('คำอธิบาย (description)', 'desc', k?.desc ?? p.desc, FIT.desc)}
<label class="tickbox"><input type="checkbox" name="hide"${k?.hide ? ' checked' : ''}><span>ไม่ให้ขึ้นในผลค้นหา<small>ใส่ noindex และเอาออกจากแผนผังเว็บ หน้ายังเปิดอ่านได้ตามปกติ</small></span></label>
<p class="hint">ที่อยู่หลัก (canonical) ${esc(SITE + p.path)} ระบบใส่ให้เอง</p><img class="og" src="${p.og}" alt="รูปตอนแชร์ลิงก์" width="1200" height="630" loading="lazy">${back(k ? 'ใช้ของเดิม' : '')}</form>`;
  }
  function report(): string {
    if (walk) return `<p class="hint" role="status">${walk}</p>`;
    if (!found) return '';
    const { faults, dead } = found;
    return `<p class="hint" role="status">เปิดอ่าน ${found.pages} หน้า และลองลิงก์กับรูป ${found.links} รายการ ${faults.length || dead.length ? '' : 'ไม่พบปัญหา'} ลิงก์ที่ออกไปเว็บอื่นไม่ได้ตรวจ</p>${dead.length ? `<h3>ลิงก์หรือรูปที่เสีย</h3><ul class="fests">${dead.map((d) => `<li><span class="name"><b>${esc(d.to)}</b><small>ตอบ ${d.status || 'ไม่ได้'} · อยู่ใน ${d.from.slice(0, 3).map(esc).join(' ')}${d.from.length > 3 ? ` และอีก ${d.from.length - 3} หน้า` : ''}</small></span></li>`).join('')}</ul>` : ''}${faults.length ? `<h3>หน้าที่ควรแก้</h3><ul class="fests">${faults.map((f) => `<li><span class="name"><b>${esc(f.path)}</b><small>${f.say.map(esc).join(' · ')}</small></span>${map!.some((p) => p.path === f.path) ? `<button class="text" type="button" data-seek="seo" data-id="${idOf(f.path)}">แก้</button>` : ''}</li>`).join('')}</ul>` : ''}`;
  }
  function view(): string {
    if (!map) return '<p class="empty">กำลังโหลด</p>';
    if (editing) return form();
    const shown = map.filter((p) => p.in).length, bases = [...new Set(map.map((p) => (p.path === '/en' ? '/' : p.path.replace(/^\/en(?=\/)/, ''))))], book = o.book();
    const row = (base: string): string => { const both = map!.filter((p) => p.path === base || p.path === (base === '/' ? '/en' : `/en${base}`)), tags = [base, ...both.flatMap((p) => { const k = of(tuned, idOf(p.path))?.page, l = p.lang === 'th' ? 'ไทย' : 'อังกฤษ'; return [k?.hide ? `${l}ซ่อนอยู่` : !p.in ? `${l}ยังไม่เข้าแผนผัง` : '', k?.title || k?.desc ? `${l}แก้แล้ว` : '']; })].filter(Boolean).join(' · '); return `<li><span class="name"><b>${esc(both[0]!.name)}</b><small>${esc(tags)}</small></span>${both.map((p) => `<button class="text" type="button" data-k="p-${idOf(p.path)}" data-seek="seo" data-id="${idOf(p.path)}">${p.lang === 'th' ? 'ไทย' : 'EN'}</button>`).join('')}</li>`; };
    return `<p class="hint">แผนผังเว็บมี ${shown} ที่อยู่ จากทั้งหมด ${map.length} · <a href="/sitemap.xml" target="_blank">sitemap.xml</a> · <a href="/robots.txt" target="_blank">robots.txt</a></p>
<p class="hint">จำนวนคนเข้าและอันดับในผลค้นหาไม่ได้อยู่ที่นี่ เพราะเว็บยังไม่ได้ต่อกับระบบวัดผลใด ดูได้ที่ <a href="https://search.google.com/search-console" target="_blank" rel="noopener">Search Console</a> หลังยืนยันเว็บแล้ว</p>
<button class="btn wide" type="button" data-k="walk" data-seek="walk"${walk ? ' aria-busy="true"' : ''}>${icon('search')}ตรวจทุกหน้าและทุกลิงก์</button>${report()}
<h2 class="part">ยืนยันเว็บ</h2><ul class="fests"><li><span class="name"><b>Google และ Bing</b><small>${mark ? [mark.page.google && 'ใส่ของ Google แล้ว', mark.page.bing && 'ใส่ของ Bing แล้ว'].filter(Boolean).join(' · ') : 'ยังไม่ได้ใส่'}</small></span><button class="text" type="button" data-k="mark" data-seek="mark" data-id="site">แก้</button></li></ul>
<h2 class="part">แต่ละหน้า</h2><ul class="fests">${bases.map(row).join('')}</ul>
<h2 class="part">ที่อยู่เก่าที่ส่งต่อ</h2>${moved.length ? `<ul class="fests">${moved.map(({ page: m }) => `<li><span class="name"><b>${esc(m.from)}</b><small>ไป ${esc(m.to)}</small></span><button class="text" type="button" data-seek="move" data-id="${m.id}">แก้</button></li>`).join('')}</ul>` : '<p class="hint">ยังไม่มี เพิ่มเมื่อเปลี่ยนหรือเอาหน้าไหนออก ลิงก์ที่คนแชร์ไปแล้วจะได้ไม่เสีย</p>'}<button class="btn wide" type="button" data-k="m-new" data-seek="move" data-id="">${icon('plus')}ส่งต่อที่อยู่เก่า</button>
${book ? `<h2 class="part">แก้ล่าสุด</h2><ol class="logbook">${book}</ol>` : ''}`;
  }
  return {
    view, close(): void { editing = undefined; wrong = sure = ''; }, need(): void { if (!map && !asking) void load(); },
    told: (kind: string, id: string, act: string, title: string): string => (kind === 'mark' ? (act === 'drop' ? 'เอาแท็กยืนยันเว็บออก' : 'ใส่แท็กยืนยันเว็บ') : kind === 'move' ? (act === 'drop' ? `เลิกส่งต่อ /${esc(id.replaceAll('.', '/'))}` : `ส่งต่อ ${esc(title)}`) : act === 'drop' ? `คืนค่าเดิมในผลค้นหาของ /${esc(id === 'home' ? '' : id.replaceAll('.', '/'))}` : `แก้ผลค้นหาของ ${esc(title)}`),
    click(b: HTMLElement): void {
      const what = b.dataset.seek, id = b.dataset.id ?? '';
      if (what === 'seo' || what === 'move' || what === 'mark') { editing = { what, id }; wrong = sure = ''; o.paint(); o.desk.querySelector<HTMLElement>('input')?.focus(); scrollTo({ top: 0 }); }
      else if (what === 'back') { editing = undefined; wrong = sure = ''; o.paint(); }
      else if (what === 'drop') { if (!sure) { sure = 'drop'; b.textContent = 'แน่ใจ ทำเลย'; return; } sure = ''; void put(editing!.what, editing!.id, null, 'เอาออกแล้ว'); }
      else if (what === 'walk' && !walk) {
        found = undefined; walk = 'กำลังเริ่ม'; o.paint(); let part = 0, last = Infinity;
        void import('./crawl').then(({ crawl }) => crawl(map!.filter((p) => p.in).map((p) => p.path), (done, all) => { if (done < last) part++; last = done; walk = `กำลังตรวจ${part === 1 ? 'หน้า' : 'ลิงก์'} ${done} จาก ${all}`; o.paint(); })).then((f) => { found = f; }, (e: unknown) => { console.error(e); o.tell('ตรวจไม่สำเร็จ ลองอีกครั้ง'); }).finally(() => { walk = ''; o.paint(); });
      }
    },
    submit(at: HTMLFormElement): void {
      const f = new FormData(at), text = (k: string): string => String(f.get(k) ?? '').trim(), { what, id } = editing!, no = (say: string): void => { wrong = say; const p = at.querySelector('.wrong') ?? Object.assign(document.createElement('p'), { className: 'wrong' }); p.setAttribute('role', 'alert'); p.textContent = say; at.querySelector('.row')!.before(p); };
      if (what === 'mark') { const m = readMark({ id: 'site', google: text('google'), bing: text('bing') }); if (!m) { no('รหัสไม่ถูกแบบ วางแท็กทั้งบรรทัดที่ได้จาก Google หรือ Bing อีกครั้ง'); return; } void put('mark', 'site', m, 'ใส่แล้ว กลับไปกดยืนยันที่ Google หรือ Bing ได้ในหนึ่งนาที'); return; }
      if (what === 'move') {
        const from = text('from'), to = text('to');
        if (!isPath(from) || !isPath(to) || from === '/') { no('ที่อยู่ต้องขึ้นต้นด้วย / และใช้ได้เฉพาะ a-z ตัวเลข และขีดกลาง'); return; }
        if (from === to) { no('ที่อยู่เก่ากับใหม่เป็นที่เดียวกัน'); return; }
        if (isPrivate(from) || map!.some((p) => p.path === from)) { no('ที่อยู่เก่านี้ยังมีหน้าใช้งานอยู่ ส่งต่อไม่ได้'); return; }
        if (!map!.some((p) => p.path === to) && to !== '/play') { no('ไม่มีหน้าปลายทางนี้ในเว็บ'); return; }
        void put('move', id || idOf(from), { id: idOf(from), from, to }, 'ส่งต่อแล้ว'); return;
      }
      const p = map!.find((x) => idOf(x.path) === id)!, title = text('title'), desc = text('desc'), page = { id, path: p.path, ...(title && title !== p.title && { title }), ...(desc && desc !== p.desc && { desc }), ...(f.get('hide') === 'on' && { hide: true }) };
      if (Object.keys(page).length === 2) { if (of(tuned, id)) void put('seo', id, null, 'กลับไปใช้ของเดิมแล้ว'); else no('ยังไม่ได้แก้อะไร'); return; }
      void put('seo', id, page, 'ขึ้นเว็บแล้ว เห็นผลภายในหนึ่งนาที');
    },
  };
}
