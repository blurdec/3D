import { blip } from '../chime';
import type { Species } from '../card';
import { cloth$, CLOTH_IDS, isCloth, SLOTS, type ClothId, type Slot } from '../clothes';
import { priceOf, RATES } from '../economy';
import { DYES, type Dye } from '../goods';
import { bondOf, companion, FOLK, LEVELS, nameOfPal, together, type Wear } from '../pal';
import { buy, owned, purse } from '../purse';
import { debug, type Save } from '../save';
import { long } from '../stats';
import { GIFTS, goodOf, nameOfWear, outfit, slotOf, waitFor, wear, type Worn } from '../wardrobe';
import { $, esc, icon } from './dom';
import type { Mannequin } from './mannequin';
import { BACKS, PHOTOS } from './portraits';
import { shot } from './shots';
import { shells } from './shop';
import { toast } from './toast';

export interface Closet { paint(): void; open(who?: Species, slot?: Slot): void }
type Id = ClothId | Wear;

/** The wardrobe, which is the boutique too: everything can be tried on, whether it is bought or a gift that is still to come. */
export function setupCloset(current: () => Save, commit: (next: Partial<Save>) => void): Closet {
  const box = $('closet'), rest = $('closet-body'), foot = $('closet-foot'), money = $('closet-purse'), folk = $('closet-folk'), mirror = $('closet-mirror');
  let who: Species = 'cat', slot: Slot = 'head', trying: Worn | undefined, sure = false, doll: Mannequin | undefined, calls = 0, was = '', faces = '', action = '';
  const left = (): number => purse(current(), Date.now(), debug).left;
  const have = (id: Id): boolean => (isCloth(id) ? owned(current().things).has(goodOf(id)) : bondOf(together(current().pals, current().log)[who]).gifts.includes(id));
  const picture = (id: Id): string => shot(isCloth(id) ? `wear_${id}` : id === 'hat' ? `gift_hat_${who}` : `gift_${id}`);
  /** What it has on, with what is being tried laid over it. */
  const seen = (): ReturnType<typeof outfit> => { const now = outfit(current(), who); return trying ? { ...now, [slotOf(trying.id)]: trying } : now; };

  function racks(): string {
    const on = outfit(current(), who)[slot], now = trying?.id ?? on?.id;
    const gift = (Object.keys(GIFTS) as Wear[]).filter((w) => GIFTS[w] === slot), all: Id[] = [...gift, ...CLOTH_IDS.filter((id) => cloth$(id).slot === slot)];
    const one = (id: Id): string => {
      const mine = have(id), at = isCloth(id) ? 0 : LEVELS.find((l) => l.gift === id)!.min;
      const note = on?.id === id ? '<small class="on">ใส่อยู่</small>' : mine ? '<small>มีแล้ว</small>' : isCloth(id) ? shells(priceOf(goodOf(id))!) : `<small>${icon('lock')}อยู่ด้วยกัน ${long(at)}</small>`;
      return `<li><button type="button" data-id="${id}" aria-pressed="${now === id}">${picture(id)}<b>${nameOfWear(id)}</b>${note}</button></li>`;
    };
    return `<ul class="racks"><li><button type="button" data-id="" aria-pressed="${!now}"><i class="shot bare">${icon('close')}</i><b>ไม่ใส่</b><small>&nbsp;</small></button></li>${all.map(one).join('')}</ul>`;
  }
  /** What can be done with the piece that is on or being tried. */
  function below(): string {
    const w = trying ?? outfit(current(), who)[slot];
    if (!w) return '<p class="soft mid">ซื้อครั้งเดียว ใส่ได้ทุกตัว</p>';
    const id = w.id, dye = isCloth(id) ? cloth$(id).dye : undefined, price = isCloth(id) ? priceOf(goodOf(id))! : 0, short = price - left(), say = isCloth(id) ? cloth$(id).say : 'ของขวัญจากมิตรภาพ', n = (v: number): string => v.toLocaleString('th-TH');
    const dots = dye ? `<div class="dots" role="group" aria-label="สี">${(Object.entries(DYES) as [Dye, readonly [string, string]][]).map(([k, [name, c]]) => `<button type="button" data-dye="${k}" aria-pressed="${k === (w.c ?? dye)}" aria-label="สี${name}" style="--c:${c}"></button>`).join('')}</div>` : '';
    const [title, line, buttons] = !trying ? [nameOfWear(id), say, '']
      : !isCloth(id) ? [`กำลังลอง${nameOfWear(id)}`, `โฟกัสกับ${esc(nameOfPal(current().pals, who))}อีก ${long(waitFor(current(), who, id))} จะได้เป็นของขวัญ`, '']
      : sure ? [`ซื้อ${nameOfWear(id)}ไหม`, `จะเหลือ ${shells(left() - price)}`, `<button type="button" class="btn" data-do="no">ยังก่อน</button><button type="button" class="btn main" data-do="buy">จ่าย ${n(price)}</button>`]
      : short > 0 ? [`กำลังลอง${nameOfWear(id)}`, `โฟกัสอีก ${Math.ceil(short / RATES.minute)} นาทีก็พอแล้ว`, `<button type="button" class="btn main" disabled>ขาดอีก ${n(short)}</button>`]
      : [`กำลังลอง${nameOfWear(id)}`, say, `<button type="button" class="btn main" data-do="sure">ซื้อ ${shells(price)}</button>`];
    return `<div class="fitting"><div><h3>${title}</h3><p>${line}</p></div>${buttons}</div>${dots}`;
  }
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const { pals } = current(), row = FOLK.map((k) => `<button type="button" data-who="${k}" aria-pressed="${k === who}" aria-label="${esc(nameOfPal(pals, k))}" style="--back:${BACKS[k]}"><img src="${PHOTOS[k]}" alt="" width="552" height="624"></button>`).join('');
    if (row !== faces) { faces = row; folk.innerHTML = row; }
    money.innerHTML = shells(left());
    const html = `<div class="signs" role="group" aria-label="ใส่ตรงไหน">${(Object.entries(SLOTS) as [Slot, string][]).map(([k, name]) => `<button type="button" data-slot="${k}" aria-pressed="${k === slot}">${name}</button>`).join('')}</div>${racks()}`;
    if (html !== was) { was = html; rest.innerHTML = html; }
    const next = below(); if (next !== action) { action = next; foot.innerHTML = next; }
    doll?.show(who, seen());
  }
  const refocus = (name: string, v: string): void => box.querySelector<HTMLElement>(`[data-${name}="${v}"]`)?.focus({ preventScroll: true });
  const put = (w: Worn | undefined): void => commit({ things: wear(current().things, who, slot, w, Date.now()) });
  folk.onclick = (e) => { const k = (e.target as Element).closest<HTMLElement>('[data-who]')?.dataset.who; if (!k || k === who) return; who = k as Species; trying = undefined; sure = false; paint(); folk.querySelector<HTMLElement>(`[data-who="${k}"]`)?.focus(); };
  rest.onclick = foot.onclick = (e) => {
    const d = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset;
    if (!d) return;
    if (d.slot) { slot = d.slot as Slot; trying = undefined; sure = false; doll?.look(slot); paint(); rest.scrollTop = 0; refocus('slot', slot); }
    else if (d.id !== undefined) {
      const id = d.id as Id | ''; sure = false; trying = undefined;
      if (!id) { if (outfit(current(), who)[slot]) put(undefined); }
      else if (!have(id)) { trying = { id }; doll?.look(slot); }
      else if (outfit(current(), who)[slot]?.id !== id) { put({ id }); doll?.look(slot); }
      paint(); refocus('id', id);
    } else if (d.dye) {
      const w = trying ?? outfit(current(), who)[slot]!, c = d.dye as Dye, next: Worn = { id: w.id, ...(isCloth(w.id) && cloth$(w.id).dye !== c && { c }) };
      if (trying) trying = next; else put(next);
      paint(); refocus('dye', c);
    } else if (d.do === 'sure') { sure = true; paint(); refocus('do', 'buy'); }
    else if (d.do === 'no') { sure = false; paint(); refocus('do', 'sure'); }
    else if (d.do === 'buy' && trying && isCloth(trying.id)) {
      const now = Date.now(), w = trying, things = buy(current(), goodOf(w.id as ClothId), now, debug);
      sure = false; trying = undefined;
      if (!things) { toast('เปลือกหอยไม่พอแล้ว'); paint(); return; }
      blip('coin'); commit({ things: wear(things, who, slot, w, now) }); doll?.glad(); paint(); refocus('id', w.id);
    }
  };
  async function stand(): Promise<void> {
    const mine = ++calls, canvas = document.createElement('canvas'), plain = (e: unknown): void => { console.error(e); if (mine === calls) mirror.innerHTML = `<img src="${PHOTOS[who]}" alt="" width="552" height="624">`; };
    canvas.role = 'img'; canvas.ariaLabel = 'หมุนดูรอบตัวได้'; mirror.replaceChildren(canvas);
    try {
      const made = (await import('./mannequin')).buildMannequin(canvas, plain);
      if (mine !== calls) { made.stop(); return; }
      doll = made; made.look(slot); made.show(who, seen());
    } catch (e) { plain(e); }
  }
  box.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState === 'open') { was = action = ''; paint(); rest.scrollTop = 0; void stand(); return; }
    calls++; doll?.stop(); doll = undefined; mirror.replaceChildren(); trying = undefined; sure = false;
  });
  return { paint, open(k, s) { who = k ?? companion(current().pals); slot = s ?? slot; box.showPopover(); } };
}
