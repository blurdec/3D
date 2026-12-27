import type { Species } from '../card';
import { companion, nameOfPal } from '../pal';
import type { Save } from '../save';
import { long } from '../stats';
import { marks, PAGES, paysFor, seen, stamp$, unseen, type Mark, type Page, type StampId } from '../stamps';
import { $, esc, swap } from './dom';
import { PHOTOS } from './portraits';
import { shells } from './shop';
import { stampSvg } from './stamps';

const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }), SHORT = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }), num = (n: number): string => n.toLocaleString('th-TH');

/** The passport: who it belongs to, then a page of stamps for each kind of thing done. */
export function setupPassport(save: () => Save, commit: (next: Partial<Save>) => void, owner: () => { name: string; town: string }): { paint(): void } {
  const box = $('passport'), body = $('passport-body');
  let list: Mark[] = [], open: StampId | undefined, was = '';
  /** What was new when the passport was opened stays marked until it is closed. */
  let fresh = new Set<StampId>();

  const tile = (m: Mark): string => { const s = stamp$(m.id), got = m.at !== undefined; return `<li><button type="button" data-k="${m.id}" data-stamp="${m.id}" aria-expanded="${open === m.id}"${fresh.has(m.id) ? ' class="fresh"' : ''} aria-label="${s.name}${got ? ` ได้เมื่อ ${DATE.format(m.at)}` : ` ยังไม่ได้ ${num(m.have)} จาก ${num(s.need)} ${s.unit}`}">${stampSvg(m.id, m.at)}<span>${s.name}</span>${got ? '' : `<small>${num(m.have)}/${num(s.need)}</small>`}</button></li>`; };
  /** The slip under a row, for the stamp that was tapped. */
  function slip(m: Mark): string {
    const s = stamp$(m.id), pay = paysFor(m.id);
    return `<li class="slip"><b>${s.say}</b><span>${m.at === undefined ? `ตอนนี้ ${num(m.have)} จาก ${num(s.need)} ${s.unit}` : `ได้เมื่อ ${DATE.format(m.at)}`}</span>${m.at === undefined ? `<i class="meter"><i style="width:${((m.have / s.need) * 100).toFixed(1)}%"></i></i>` : ''}${pay ? `<span class="pay">${m.at === undefined ? 'จะได้' : 'ได้รับ'} ${shells(pay)}</span>` : ''}</li>`;
  }
  function sheet(page: Page): string {
    const some = list.filter((m) => stamp$(m.id).page === page), at = some.findIndex((m) => m.id === open), end = Math.floor(at / 3) * 3 + 2, [name, say] = PAGES[page];
    return `<section class="visa" data-page="${page}"><h3><span>${name}</span><small>${num(some.filter((m) => m.at !== undefined).length)}/${num(some.length)}</small></h3>${say ? `<p>${say}</p>` : ''}<ul>${some.map((m, i) => tile(m) + (at >= 0 && i === end ? slip(some[at]!) : '')).join('')}</ul></section>`;
  }
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const s = save(), who: Species = companion(s.pals), { name, town } = owner(), got = list.filter((m) => m.at !== undefined), first = got.length ? Math.min(...got.map((m) => m.at!)) : 0;
    const row = (k: string, v: string): string => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '');
    const html = `<header class="bearer"><img src="${PHOTOS[who]}" alt="" width="180" height="203"><dl>${name ? row('ผู้ถือ', esc(name)) : row('คู่หู', esc(nameOfPal(s.pals)))}${row('เกาะ', esc(town))}${row('เริ่มเดินทาง', s.log.length ? SHORT.format(s.log[0]!.at) : first ? SHORT.format(first) : 'ยังไม่ได้เริ่ม')}${row('โฟกัสมาแล้ว', long(s.log.reduce((n, e) => n + e.min, 0)))}${row('ตราประทับ', `${num(got.length)} / ${num(list.length)} ดวง`)}</dl></header>${(Object.keys(PAGES) as Page[]).map(sheet).join('')}`;
    if (html !== was) { was = html; swap(body, html); }
  }
  body.onclick = (e) => { const id = (e.target as Element).closest<HTMLElement>('[data-stamp]')?.dataset.stamp as StampId | undefined; if (!id) return; open = open === id ? undefined : id; paint(); if (open) body.querySelector('.slip')?.scrollIntoView({ block: 'nearest' }); };
  box.addEventListener('beforetoggle', (e) => { if ((e as ToggleEvent).newState === 'open') { list = marks(save(), Date.now()); fresh = new Set(list.filter((m) => m.fresh && m.at !== undefined).map((m) => m.id)); open = undefined; was = ''; } });
  box.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState !== 'open') return;
    paint(); body.scrollTop = 0;
    const page = [...fresh][0]; if (page && fresh.size < 4) body.querySelector('.fresh')?.scrollIntoView({ block: 'center' });
    if (unseen(save().things)) commit({ things: seen(save().things, Date.now()) });
  });
  return { paint: () => { if (box.matches(':popover-open')) { list = marks(save(), Date.now()); paint(); } } };
}
