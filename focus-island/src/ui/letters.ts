import { letters, unread, wasRead, type Letter } from '../letters';
import { companion, nameOfPal } from '../pal';
import type { Save } from '../save';
import { CLOSING, temperOf } from '../temper';
import { put } from '../things';
import { $, esc, icon } from './dom';
import type { Befriend } from '../social';
import mail from './icons/mail.webp';
import type { Cards } from './mail';
import { BACKS, PHOTOS } from './portraits';

const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });

/** The letter box: a pile of envelopes, and one letter opened out. With friends there is a second pile, of their cards. */
export function setupLetters(current: () => Save, commit: (next: Partial<Save>) => void, us: Befriend, cards: () => Cards): { paint(): void; open(id?: string): void; cards(id?: string): void } {
  const box = $('letters'), body = $('letters-body');
  let open: string | undefined, was = '', first: string | undefined, side: 'pals' | 'friends' = 'pals';
  const tabs = (): string => { const s = us.social, n = unread(current(), Date.now()); return s?.code ? `<div class="pick" role="group" aria-label="จดหมายจากใคร">${([['pals', 'จากคู่หู', n], ['friends', 'จากเพื่อน', s.mail]] as const).map(([k, name, many]) => `<button type="button" data-side="${k}" aria-pressed="${side === k}">${name}${many ? ` <i class="count">${many}</i>` : ''}</button>`).join('')}</div>` : ''; };
  const face = (l: Letter): string => `<img src="${PHOTOS[l.who]}" alt="" width="552" height="624" style="background:${BACKS[l.who]}">`;

  function pile(all: readonly Letter[], save: Save): string {
    if (!all.length) return `<div class="none"><img src="${mail}" alt="" width="192" height="192"><p><b>ยังไม่มีจดหมาย</b>โฟกัสครบรอบแรกแล้ว ${esc(nameOfPal(save.pals, companion(save.pals)))}จะเขียนมาหา</p></div>`;
    return `<ul class="post">${all.map((l) => { const read = wasRead(save, l); return `<li><button type="button" data-letter="${l.id}"${read ? '' : ' class="new-mail"'}>${face(l)}<span><b>${l.title}</b><small>${esc(nameOfPal(save.pals, l.who))} · ${DAY.format(l.at)}</small></span>${read ? '' : '<i>ใหม่</i>'}</button></li>`; }).join('')}</ul>`;
  }
  const sheet = (l: Letter, save: Save): string => `<button type="button" class="text back" data-back>${icon('left')}จดหมายทั้งหมด</button>
<article class="letter" style="--stamp:${BACKS[l.who]}"><span class="stamp">${face(l)}</span><time datetime="${new Date(l.at).toISOString()}">${DAY.format(l.at)}</time><h3 tabindex="-1">${l.title}</h3>${l.body.map((p) => `<p>${p}</p>`).join('')}<p>${CLOSING[temperOf(save.things, l.who)]}</p><footer>จาก ${esc(nameOfPal(save.pals, l.who))}</footer></article>`;

  function paint(): void {
    if (!box.matches(':popover-open')) return;
    if (!us.social?.code) side = 'pals';
    const save = current(), all = letters(save, Date.now()), one = side === 'pals' ? all.find((l) => l.id === open) : undefined, card = side === 'friends' && open ? cards().one(open) : undefined;
    const html = one ? sheet(one, save) : card ?? `${tabs()}${side === 'friends' ? cards().pile() : pile(all, save)}`;
    if (html !== was) { was = html; body.innerHTML = html; }
  }
  function show(id: string | undefined): void {
    open = id;
    if (side === 'friends') { cards().reset(); const m = us.mail?.find((x) => x.id === id); if (m && !m.opened) void us.ask('open', { ref: m.id }); }
    else if (id && !current().things[`read:${id}`]) commit({ things: put(current().things, `read:${id}`, 1, Date.now()) });
    paint(); body.scrollTop = 0;
  }
  body.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'), id = b?.dataset.letter;
    if (!b) return;
    const last = open, d = b.dataset;
    if (d.side) { pick(d.side as typeof side); return; }
    if (d.cardDo) { void cards().act(d.cardDo, open).then((gone) => { if (gone) show(undefined); }); return; }
    show(id ?? d.card);
    (open ? body.querySelector<HTMLElement>('h3') : body.querySelector<HTMLElement>(`[data-letter="${last}"], [data-card="${last}"]`))?.focus();
  };
  function pick(to: typeof side, id?: string): void { side = to; open = undefined; was = ''; if (to === 'friends') void us.ask('mail').then(() => { if (id && side === 'friends') show(id); else paint(); }); show(undefined); body.querySelector<HTMLElement>(`[data-side="${to}"]`)?.focus({ preventScroll: true }); }
  box.addEventListener('toggle', (e) => {
    const on = (e as ToggleEvent).newState === 'open';
    us.watch('letters', on);
    if (!on) return;
    was = '';
    // Whoever has only cards waiting sees those first.
    if (!first && us.social?.mail && !unread(current(), Date.now())) side = 'friends'; else if (first) side = 'pals';
    if (side === 'friends' && us.social?.code) pick('friends'); else { show(first); first = undefined; }
  });
  return { paint, open(id) { first = id; box.showPopover(); }, cards(id) { first = undefined; side = 'friends'; if (box.matches(':popover-open')) pick('friends', id); else { box.showPopover(); if (id) pick('friends', id); } } };
}
export const newMail = (save: Save): number => unread(save, Date.now());
