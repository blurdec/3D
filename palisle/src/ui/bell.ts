import { BELL_IDS, BELLS, bringBack, clearAll, isCleared, offBells, readAll, readOne, turnBell, unread, type Bell, type Goes, type Ring } from '../bell';
import { ago } from '../group';
import type { Art } from '../road';
import type { Save } from '../save';
import type { StampId } from '../stamps';
import { dayKey } from '../stats';
import { artOf } from './arts';
import { $, esc, icon, swap } from './dom';
import doorbell from './icons/doorbell.webp';
import { shot } from './shots';
import { stampSvg } from './stamps';

/** How many show before someone asks for more. */
const FEW = 24;
const picture = (art: string): string => { const [kind, id] = art.split(':') as [string, string]; return kind === 'art' ? artOf(id as Art) : kind === 'stamp' ? `<i class="shot inked">${stampSvg(id as StampId)}</i>` : shot(`mark_${id}`); };

/** The box by the door: what happened, the newest first, and what someone would rather not hear. */
export function setupBell(h: { save(): Save; commit(next: Partial<Save>): void; list(): readonly Ring[]; /** Takes the welcome present. */ hello(): void; go(to: Goes): void }): { paint(): void; /** Not read, and not counted by another tile. */ news(): number; /** The one to show at the top of the bag. */ first(): { title: string; count: number } | undefined } {
  const box = $('bell'), body = $('bell-body');
  let was = '', many = FEW, choosing = false, expanded = false;
  const fresh = (): Ring[] => { const { things } = h.save(); return h.list().filter((r) => unread(things, r)); };
  const row = (r: Ring, isNew: boolean, now: number): string => `<li${isNew ? ' class="fresh"' : ''}><button type="button" data-k="r-${r.id}" data-ring="${r.id}">${picture(r.art)}<span><b>${isNew ? '<i class="sr">ยังไม่อ่าน</i>' : ''}${esc(r.title)}</b><span class="gist">${esc(r.body)}</span>${r.goes === 'hello' ? '<span class="btn main small">รับเปลือกหอย</span>' : ''}${r.at === undefined ? '' : `<small>${ago(r.at, now)}</small>`}</span></button></li>`;
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const { things } = h.save(), now = Date.now(), all = h.list(), off = offBells(things), count = fresh().length, cleared = isCleared(things), today = dayKey(now);
    const part = (title: string, list: readonly Ring[]): string => (list.length ? `<h3 class="part">${title}</h3><ul class="rings">${list.map((r) => row(r, unread(things, r), now)).join('')}</ul>` : '');
    const gift = all.find((r) => r.id === 'hello:take' || r.id === 'hello:join');
    const notices = all.filter((r) => r !== gift);
    const shown = notices.slice(0, many), wait = shown.filter((r) => r.at === undefined), day = shown.filter((r) => r.at !== undefined && dayKey(r.at) === today), old = shown.filter((r) => r.at !== undefined && dayKey(r.at) !== today);
    const html = `${gift ? `<ul class="rings">${row(gift, unread(things, gift), now)}</ul>` : ''}
<details data-other-rings${expanded ? ' open' : ''}><summary class="btn wide" data-k="other">การแจ้งเตือนอื่น</summary><div class="counter"><img src="${doorbell}" alt="" width="192" height="192"><p><b>${count ? `มีเรื่องใหม่ ${count} เรื่อง` : all.length || !cleared ? 'อ่านครบทุกเรื่องแล้ว' : 'กล่องว่างแล้ว'}</b>รวมทุกอย่างที่เกิดขึ้นบนเกาะ ไม่เด้งกวนตอนโฟกัส</p></div>
${notices.some((r) => !r.keep) ? `<div class="sweep">${count ? '<button type="button" class="btn" data-k="all" data-all>อ่านทั้งหมดแล้ว</button>' : ''}<button type="button" class="btn" data-k="clear" data-clear>เคลียร์กล่อง</button></div>` : ''}${notices.length ? `${part('รอคุณอยู่', wait)}${part('วันนี้', day)}${part('ก่อนหน้านี้', old)}${notices.length > many ? '<button type="button" class="btn wide" data-k="more" data-more>ดูเก่ากว่านี้</button>' : ''}` : cleared ? '<p class="none">มีเรื่องใหม่เมื่อไร จะมาอยู่ตรงนี้</p>' : '<p class="none">ยังไม่มีเรื่องอะไร โฟกัสรอบแรกแล้วกลับมาดูนะ</p>'}${cleared ? '<button type="button" class="btn wide" data-k="back" data-back>เอาเรื่องที่เคลียร์กลับมา</button>' : ''}
<details class="chooser"${choosing ? ' open' : ''}><summary data-k="choose">${icon('bell')}<span>เลือกเรื่องที่อยากรู้</span></summary>${BELL_IDS.map((k) => `<button class="switch" type="button" role="switch" data-k="k-${k}" data-kind="${k}" aria-checked="${!off.has(k)}"><span>${BELLS[k].name}<small>${BELLS[k].say}</small></span><i class="flip"></i></button>`) .join('')}</details></details>`;
    if (html !== was) { was = html; swap(body, html); }
  }
  body.addEventListener('toggle', (e) => { const d = e.target; if (!(d instanceof HTMLDetailsElement) || !body.contains(d)) return;
    if (d.hasAttribute('data-other-rings')) expanded = d.open;
    else if (d.classList.contains('chooser')) choosing = d.open; }, { capture: true });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b) return;
    const d = b.dataset, { things } = h.save(), now = Date.now();
    if ('all' in d) { h.commit({ things: readAll(things, h.list(), now) }); paint(); body.querySelector<HTMLElement>('[data-ring]')?.focus({ preventScroll: true }); }
    else if ('clear' in d) { h.commit({ things: clearAll(things, h.list(), now) }); paint(); body.scrollTop = 0; body.querySelector<HTMLElement>('[data-back]')?.focus({ preventScroll: true }); }
    else if ('back' in d) { h.commit({ things: bringBack(things, now) }); paint(); body.querySelector<HTMLElement>('[data-ring]')?.focus({ preventScroll: true }); }
    else if ('more' in d) { many += FEW; paint(); }
    else if (d.kind) { h.commit({ things: turnBell(things, d.kind as Bell, b.ariaChecked !== 'true', now) }); paint(); }
    else if (d.ring) { const r = h.list().find((x) => x.id === d.ring); if (!r) return; if (r.goes === 'hello') { h.hello(); paint(); body.querySelector<HTMLElement>('[data-ring]')?.focus({ preventScroll: true }); return; } if (unread(things, r)) h.commit({ things: readOne(things, r.id, now) }); if (r.goes) { box.hidePopover(); h.go(r.goes); } else paint(); }
  });
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') { was = ''; many = FEW; choosing = expanded = false; paint(); body.scrollTop = 0; } });
  return { paint, news: () => fresh().filter((r) => !r.twice).length, first() { const f = fresh(); return f[0] && { title: f[0].title, count: f.length }; } };
}
