import type { Species } from '../card';
import { CHAPTER_IDS, CHAPTERS, collection, favour, keyOf, leaf, type Chapter, type Go, type Order, type Piece, type Show } from '../collection';
import { freshFinds, looked } from '../finds';
import { stands } from '../goods';
import { companion } from '../pal';
import type { Save } from '../save';
import type { StampId } from '../stamps';
import { $, esc, icon, swap } from './dom';
import { BACKS, PHOTOS } from './portraits';
import { shells } from './shop';
import { shot } from './shots';
import { stampSvg } from './stamps';
import { tabletop } from './tabletop';

interface Hands { save(): Save; commit(next: Partial<Save>): void; born(): string | undefined; /** Is the museum on the island? */ museum(): boolean; go(to: Go, p: Piece): void }
export interface Collect { paint(): void; /** Open at one piece, as `page:id`, or at a page. */ open(at?: string): void }

const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }), SHORT = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }), DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }), YEAR = new Intl.DateTimeFormat('th-TH', { year: 'numeric' });
/** The paper of each index tab. */
const TABS: Record<Chapter, string> = { pals: '#fbd3da', flies: '#dcd0f7', sea: '#c6e4f5', garden: '#cfeac3', nature: '#dfe9b4', places: '#fde2a6', sweets: '#f9cfe0', decor: '#c5ead9', indoor: '#fbd8bd', clothes: '#cfdcfa', charms: '#f7e3f3', paper: '#fdf0b8', feast: '#f8c9c4', stamps: '#e3dccf' };
const SHOW: Record<Show, string> = { all: 'ทั้งหมด', have: 'มีแล้ว', lack: 'ยังไม่มี', fav: 'ของโปรด' }, ORDER: Record<Order, string> = { book: 'ตามสมุด', new: 'ใหม่สุดก่อน', name: 'ตามชื่อ' };
const ACT: Record<Go, [had: string, not: string]> = {
  shop: ['ดูในร้านค้า', 'ดูในร้านค้า'], place: ['วางบนเกาะ', 'ดูในร้านค้า'], closet: ['เปิดตู้เสื้อผ้า', 'ลองในตู้เสื้อผ้า'], garden: ['ไปที่สวน', 'ไปที่สวน'], bakery: ['ไปร้านเบเกอรี่', 'ไปร้านเบเกอรี่'],
  home: ['แต่งบ้าน', 'ดูในร้านค้า'], passport: ['เปิดพาสปอร์ต', 'เปิดพาสปอร์ต'], visit: ['ไปดูบนเกาะ', ''], pal: ['ไปหาเพื่อน', 'ไปหาเพื่อน'], museum: ['ไปพิพิธภัณฑ์', 'ไปพิพิธภัณฑ์'],
};

/** The collection book: index tabs, a page of paper with everything taped to it, and one piece at a time up close. */
export function setupCollect(h: Hands): Collect {
  const box = $('collect'), body = $('collect-body'), list = $('collect-list'), one = $('collect-one'), top = tabletop(one);
  let chapter: Chapter = 'pals', words = '', show: Show = 'all', order: Order = 'book', at: string | undefined, was = '', from = 0, all: Piece[] = [], known: Pick<Save, 'log' | 'things' | 'pals' | 'rounds'> | undefined;
  /** What was new when the book was opened stays marked until it is closed. */
  let fresh = new Set<string>();

  const face = (who: Species): string => `<img class="mate" src="${PHOTOS[who]}" alt="" width="552" height="624" style="background:${BACKS[who]}">`;
  function picture(p: Piece): string {
    if (p.chapter === 'pals') return face(p.id as Species);
    if (p.chapter === 'stamps') return `<i class="shot inked">${stampSvg(p.id as StampId, p.at)}</i>`;
    if (p.chapter === 'places') return shot(p.good ?? `mark_${p.id}`);
    if (p.chapter === 'charms' && !p.good) return shot(p.id === 'hat' ? `gift_hat_${companion(h.save().pals)}` : `gift_${p.id}`);
    return shot(p.good ?? p.shape ?? p.id);
  }
  const tile = (p: Piece): string => { const k = keyOf(p), isNew = fresh.has(k); return `<li><button type="button" data-k="${k}" data-piece="${k}" class="${p.have ? 'got' : 'lack'}${isNew ? ' fresh' : ''}">${picture(p)}<b>${esc(p.name)}</b><small>${p.have ? (isNew ? 'ใหม่' : p.at ? SHORT.format(p.at) : 'มีแล้ว') : 'ยังไม่มี'}</small>${p.fav ? `<i class="loved">${icon('heart')}<span class="sr">ของโปรด</span></i>` : ''}</button></li>`; };
  const options = (o: Record<string, string>, on: string): string => Object.entries(o).map(([v, t]) => `<option value="${v}"${v === on ? ' selected' : ''}>${t}</option>`).join('');
  function book(): string {
    const some = leaf(all, { chapter, words, show, order }), found = words.trim(), page = all.filter((p) => p.chapter === chapter), have = page.filter((p) => p.have).length, [name, say] = CHAPTERS[chapter];
    const tabs = CHAPTER_IDS.map((c) => { const mine = all.filter((p) => p.chapter === c), n = mine.filter((p) => p.have).length, on = c === chapter && !found; return `<button type="button" data-k="tab-${c}" data-chapter="${c}" style="--t:${TABS[c]}"${on ? ' aria-current="page"' : ''}${mine.some((p) => fresh.has(keyOf(p))) ? ' class="fresh"' : ''}>${CHAPTERS[c][0]}<small>${n}</small></button>`; }).join('');
    const head = found ? `<header><h3>${some.length ? `เจอ ${some.length} ชิ้น` : 'ไม่เจอชื่อนี้'}</h3><p>${some.length ? 'จากทุกหน้าในสมุด' : 'ลองพิมพ์สั้นลง หรือเปิดดูทีละหน้า'}</p></header>`
      : `<header><h3>${name}</h3><p>${say}</p><span class="tally" role="img" aria-label="มี ${have} จาก ${page.length}">${page.length <= 20 ? page.map((p) => `<i${p.have ? ' class="on"' : ''}></i>`).join('') : ''}<b>${have}</b>/${page.length}</span></header>`;
    const none = found ? '' : show === 'fav' ? 'ยังไม่มีของโปรดในหน้านี้ แตะชิ้นที่ชอบแล้วกดหัวใจ' : show === 'have' ? 'หน้านี้ยังว่าง ชิ้นแรกกำลังจะมา' : 'มีครบทุกชิ้นในหน้านี้แล้ว';
    return `<div class="finder"><label>${icon('search')}<span class="sr">ค้นหาในสมุด</span><input type="text" data-k="words" value="${esc(words)}" placeholder="ค้นหา" autocomplete="off" enterkeyhint="search"></label><label><span class="sr">แสดง</span><select data-k="show" data-set="show">${options(SHOW, show)}</select></label><label><span class="sr">เรียง</span><select data-k="order" data-set="order">${options(ORDER, order)}</select></label></div>
<nav class="tabs" data-k="tabs" aria-label="หน้าในสมุด">${tabs}</nav>
<section class="folio${found ? ' loose' : ''}" style="--t:${found ? '#efe6d8' : TABS[chapter]}">${head}${some.length ? `<ul>${some.map(tile).join('')}</ul>` : none ? `<p class="none">${none}</p>` : ''}</section>`;
  }
  const paintList = (): void => { const html = book(); if (html === was) return; was = html; swap(list, html); };

  function upClose(p: Piece): string {
    const some = leaf(all, { chapter, words, show, order }), i = some.findIndex((x) => keyOf(x) === keyOf(p)), before = some[i - 1], after = i < 0 ? undefined : some[i + 1];
    const model = (p.shape && p.have) || (p.good && (stands(p.good) || p.chapter === 'indoor' || p.chapter === 'garden') && p.have), turn = (x: Piece | undefined, side: 'left' | 'right', w: string): string => `<button type="button" class="leafing" data-piece="${x ? keyOf(x) : ''}"${x ? '' : ' disabled'} aria-label="${w}">${icon(side)}</button>`;
    const act = p.have ? p.go : p.get, act_ = act === 'museum' && !h.museum() ? undefined : act, label = act_ && ACT[act_][p.have ? 0 : 1];
    const facts = [p.have ? '' : `<li>${p.how}${p.price !== undefined ? ` · ${shells(p.price)}` : ''}</li>`, p.have && p.n ? `<li>${p.chapter === 'flies' ? `แวะมาแล้ว ${p.n} ครั้ง` : p.chapter === 'sea' ? `คลื่นพัดมาแล้ว ${p.n} ครั้ง` : p.chapter === 'garden' ? `เก็บแล้ว ${p.n} กระถาง` : p.chapter === 'sweets' ? `อบแล้ว ${p.n} ชิ้น` : `มี ${p.n} ชิ้น`}</li>` : '', p.have && p.chapter !== 'stamps' ? `<li>${p.how}</li>` : ''].join('');
    return `<button type="button" class="text back" data-go="back">${icon('left')}กลับไปที่หน้า${CHAPTERS[p.chapter][0]}</button>
<div class="mount" style="--t:${TABS[p.chapter]}">${turn(before, 'left', 'ชิ้นก่อนหน้า')}<div class="${model ? 'stand' : 'plain'}${p.have ? '' : ' lack'}">${model ? `<canvas aria-label="${esc(p.name)} หมุนดูรอบๆ ได้"></canvas>` : picture(p)}</div>${turn(after, 'right', 'ชิ้นถัดไป')}${p.have && p.at ? `<time class="postmark" datetime="${new Date(p.at).toISOString()}" aria-label="ได้เมื่อ ${DATE.format(p.at)}"><b>${DAY.format(p.at)}</b><small>${YEAR.format(p.at).replace(/[^\d]/g, '')}</small></time>` : ''}</div>
<div class="ware mid"><h3 tabindex="-1">${esc(p.name)}</h3><p>${p.say}</p></div><ul class="tells">${facts}</ul>
<div class="row"><button type="button" class="btn adore" data-go="love" aria-pressed="${p.fav}">${icon('heart')}${p.fav ? 'ของโปรด' : 'ตั้งเป็นของโปรด'}</button>${label ? `<button type="button" class="btn main" data-act="${act_}">${label}</button>` : ''}</div>
${act === 'museum' && !act_ ? '<p class="hint">ซื้อพิพิธภัณฑ์ที่ร้านค้าแล้วจะได้เห็นของจริงจัดแสดงอยู่ในนั้น</p>' : ''}`;
  }
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const s = h.save();
    if (known?.log !== s.log || known.things !== s.things || known.pals !== s.pals || known.rounds !== s.rounds) { known = s; all = collection(s, Date.now(), h.born()); }
    const p = at ? all.find((x) => keyOf(x) === at) : undefined;
    if (!p) { if (!one.hidden) { one.hidden = true; top.clear(); } list.hidden = false; paintList(); return; }
    list.hidden = true; one.hidden = false; top.fill(upClose(p), p.shape ?? p.good);
  }
  function pick(key: string | undefined): void {
    const was_ = at; if (!was_ && key) from = body.scrollTop;
    at = key; paint(); body.scrollTop = key ? 0 : from;
    if (key) one.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true }); else if (was_) list.querySelector<HTMLElement>(`[data-k="${CSS.escape(was_)}"]`)?.focus({ preventScroll: true });
  }
  body.onclick = (e) => {
    const d = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset, p = at ? all.find((x) => keyOf(x) === at) : undefined;
    if (!d) return;
    if (d.piece) pick(d.piece);
    else if (d.chapter) { chapter = d.chapter as Chapter; words = ''; paint(); list.querySelector('.tabs [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); const y = list.querySelector<HTMLElement>('.tabs')!.offsetTop; if (body.scrollTop > y) body.scrollTop = y; }
    else if (d.go === 'back') pick(undefined);
    else if (d.go === 'love' && p) { h.commit({ things: favour(h.save().things, p, !p.fav, Date.now()) }); one.querySelector<HTMLElement>('.adore')?.focus({ preventScroll: true }); }
    else if (d.act && p) { box.hidePopover(); h.go(p.have || d.act !== p.get ? (d.act as Go) : p.get!, p); }
  };
  body.oninput = (e) => { const f = e.target as HTMLInputElement | HTMLSelectElement; if (f.dataset.k === 'words') words = f.value; else if (f.dataset.set === 'show') show = f.value as Show; else if (f.dataset.set === 'order') order = f.value as Order; paint(); };
  body.onkeydown = (e) => {
    if (at && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(e.target instanceof HTMLInputElement)) one.querySelector<HTMLButtonElement>(`.leafing[aria-label="${e.key === 'ArrowLeft' ? 'ชิ้นก่อนหน้า' : 'ชิ้นถัดไป'}"]:not(:disabled)`)?.click();
  };
  // The first Escape leaves the piece, the next one closes the book.
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && at && box.matches(':popover-open')) { e.preventDefault(); e.stopPropagation(); pick(undefined); } }, true);
  box.addEventListener('beforetoggle', (e) => {
    if ((e as ToggleEvent).newState !== 'open') { at = undefined; words = ''; top.clear(); return; }
    const got = freshFinds(h.save().things); known = undefined; was = '';
    all = collection(h.save(), Date.now(), h.born());
    fresh = new Set(all.filter((p) => (p.chapter === 'flies' || p.chapter === 'sea') && got.some((id) => id === p.id)).map(keyOf));
    if (!at && fresh.size) chapter = [...fresh][0]!.startsWith('flies') ? 'flies' : 'sea';
  });
  box.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState !== 'open') return;
    paint(); if (!at) { body.scrollTop = 0; list.querySelector('.tabs [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }
    if (fresh.size) h.commit({ things: looked(h.save().things, Date.now()) });
  });
  return { paint, open(key) { at = key?.includes(':') ? key : undefined; if (key) chapter = key.split(':')[0] as Chapter; if (box.matches(':popover-open')) paint(); else box.showPopover(); } };
}
