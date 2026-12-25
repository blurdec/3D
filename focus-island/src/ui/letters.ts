import { letters, unread, wasRead, type Letter } from '../letters';
import { companion, nameOfPal } from '../pal';
import type { Save } from '../save';
import { CLOSING, temperOf } from '../temper';
import { put } from '../things';
import { $, esc, icon } from './dom';
import mail from './icons/mail.webp';
import { BACKS, PHOTOS } from './portraits';

const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });

/** The letter box: a pile of envelopes, and one letter opened out. */
export function setupLetters(current: () => Save, commit: (next: Partial<Save>) => void): { paint(): void; open(id?: string): void } {
  const box = $('letters'), body = $('letters-body');
  let open: string | undefined, was = '', first: string | undefined;
  const face = (l: Letter): string => `<img src="${PHOTOS[l.who]}" alt="" width="552" height="624" style="background:${BACKS[l.who]}">`;

  function pile(all: readonly Letter[], save: Save): string {
    if (!all.length) return `<div class="none"><img src="${mail}" alt="" width="192" height="192"><p><b>ยังไม่มีจดหมาย</b>โฟกัสครบรอบแรกแล้ว ${esc(nameOfPal(save.pals, companion(save.pals)))}จะเขียนมาหา</p></div>`;
    return `<ul class="post">${all.map((l) => { const read = wasRead(save, l); return `<li><button type="button" data-letter="${l.id}"${read ? '' : ' class="new-mail"'}>${face(l)}<span><b>${l.title}</b><small>${esc(nameOfPal(save.pals, l.who))} · ${DAY.format(l.at)}</small></span>${read ? '' : '<i>ใหม่</i>'}</button></li>`; }).join('')}</ul>`;
  }
  const sheet = (l: Letter, save: Save): string => `<button type="button" class="text back" data-back>${icon('left')}จดหมายทั้งหมด</button>
<article class="letter" style="--stamp:${BACKS[l.who]}"><span class="stamp">${face(l)}</span><time datetime="${new Date(l.at).toISOString()}">${DAY.format(l.at)}</time><h3 tabindex="-1">${l.title}</h3>${l.body.map((p) => `<p>${p}</p>`).join('')}<p>${CLOSING[temperOf(save.things, l.who)]}</p><footer>จาก ${esc(nameOfPal(save.pals, l.who))}</footer></article>`;

  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const save = current(), all = letters(save, Date.now()), one = all.find((l) => l.id === open), html = one ? sheet(one, save) : pile(all, save);
    if (html !== was) { was = html; body.innerHTML = html; }
  }
  function show(id: string | undefined): void {
    open = id;
    if (id && !current().things[`read:${id}`]) commit({ things: put(current().things, `read:${id}`, 1, Date.now()) });
    paint(); body.scrollTop = 0;
  }
  body.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'), id = b?.dataset.letter;
    if (!b) return;
    const last = open; show(id);
    (id ? body.querySelector<HTMLElement>('h3') : body.querySelector<HTMLElement>(`[data-letter="${last}"]`))?.focus();
  };
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') { was = ''; show(first); first = undefined; } });
  return { paint, open(id) { first = id; box.showPopover(); } };
}
export const newMail = (save: Save): number => unread(save, Date.now());
