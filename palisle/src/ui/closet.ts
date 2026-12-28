import { blip } from '../chime';
import type { Species } from '../card';
import { cloth$, CLOTH_IDS, isCloth, SLOTS, type ClothId, type Slot } from '../clothes';
import { priceOf, RATES } from '../economy';
import { AXES, fitOf, isPlain, keepFit, PLAIN, RANGES, settle, STEP, type Axis, type Fit } from '../fit';
import { DYES, type Dye } from '../goods';
import { bondOf, companion, FOLK, LEVELS, nameOfPal, together, type Wear } from '../pal';
import { buy, owned, purse } from '../purse';
import { debug, type Save } from '../save';
import { get, put as setThing } from '../things';
import { long } from '../stats';
import { GIFTS, goodOf, nameOfWear, outfit, slotOf, waitFor, wear, type Outfit, type Worn } from '../wardrobe';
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
  /* Moving a piece into place: what the sliders say now, and what they said before and after. */
  let adjusting = false, draft: Fit | undefined, undone: Fit[] = [], redone: Fit[] = [];
  let gesture: Fit | undefined, sliding: Fit | undefined, mode: 'move' | 'rotate' | 'scale' = 'move';
  let preview: Outfit | undefined;
  const keyOf = (n: string) => `outfit-preset:${who}:${n}`;
  const readSet = (n: string): Outfit | undefined => {
    const v = get(current().things, keyOf(n));
    if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
    const out: Partial<Record<Slot, Worn>> = {};
    for (const k of Object.keys(SLOTS) as Slot[]) {
      const w = (v as Outfit)[k];
      if (!w) continue;
      if ((!isCloth(w.id) && !Object.hasOwn(GIFTS, w.id)) || slotOf(w.id) !== k || !have(w.id)) return undefined;
      const f = Object.fromEntries((Object.keys(PLAIN) as Axis[]).map((a) => [a, settle(k, a, w.f?.[a] ?? PLAIN[a])])) as unknown as Fit;
      out[k] = { id: w.id, f, ...(w.c && Object.hasOwn(DYES, w.c) && { c: w.c }) };
    }
    return out;
  };
  function presets(): string {
    if (preview) return '<div class="adjust-row"><button type="button" class="btn" data-do="cancel-set">ยกเลิกตัวอย่าง</button><button type="button" class="btn main" data-do="apply-set">ใช้ชุดนี้</button></div>';
    if (trying || adjusting) return '';
    return `<details><summary>ชุดที่บันทึกไว้</summary>${['1', '2', '3'].map((n) => `<div class="adjust-row"><span>ชุด ${n}</span><button type="button" class="btn" data-set="${n}" ${readSet(n) ? '' : 'disabled'}>ดูตัวอย่าง</button><button type="button" class="btn" data-store-set="${n}">${readSet(n) ? 'แทนที่ด้วยชุดที่ใส่อยู่' : 'บันทึกชุดที่ใส่อยู่'}</button></div>`).join('')}</details>`;
  }
  const left = (): number => purse(current(), Date.now(), debug).left;
  const have = (id: Id): boolean => (isCloth(id) ? owned(current().things).has(goodOf(id)) : bondOf(together(current().pals, current().log)[who]).gifts.includes(id));
  const picture = (id: Id): string => shot(isCloth(id) ? `wear_${id}` : id === 'hat' ? `gift_hat_${who}` : `gift_${id}`);
  /** What it has on, with what is being tried laid over it. */
  const piece = (): Worn | undefined => trying ?? outfit(current(), who)[slot];
  const fitted = (id: Id): Fit => draft ?? (trying?.id === id ? trying.f : undefined) ?? fitOf(current().things, who, slotOf(id), id);
  const seen = (): ReturnType<typeof outfit> => {
    if (preview) return preview;
    const now = outfit(current(), who), on = trying ? { ...now, [slotOf(trying.id)]: trying } : now, w = piece();
    return w && (trying || draft) ? { ...on, [slot]: { ...w, f: fitted(w.id) } } : on;
  };
  const read = (a: Axis, v: number): string => a === 'r' ? `${v}°` : a === 's' ? `${Math.round(v * 100)}%` : `${v > 0 ? '+' : ''}${Math.round(v * 1000) / 10}`;
  function tuning(w: Worn): string {
    const f = fitted(w.id), ranges = RANGES[slot];
    const sliders = (Object.keys(AXES) as Axis[]).map((a) => `<label class="adjust-line"><span>${AXES[a]}</span><input type="range" data-axis="${a}" min="${ranges[a][0]}" max="${ranges[a][1]}" step="${STEP[a]}" value="${f[a]}"><output>${read(a, f[a])}</output></label>`).join('');
    return `<div class="fitting"><div><h3>ปรับตำแหน่ง${nameOfWear(w.id)}</h3><p>ลากบนตัวอย่าง หรือใช้แถบปรับ แล้วกดใช้การปรับ</p></div></div><div class="adjust-row">
      <button class="btn" type="button" data-mode="move" aria-pressed="${mode === 'move'}">ย้าย</button>
      <button class="btn" type="button" data-mode="rotate" aria-pressed="${mode === 'rotate'}">หมุน</button>
      <button class="btn" type="button" data-mode="scale" aria-pressed="${mode === 'scale'}">ขนาด</button></div><div class="adjust">${sliders}</div><div class="adjust-row">
      <button type="button" class="btn" data-do="back" ${undone.length ? '' : 'disabled'}>ย้อน</button><button type="button" class="btn" data-do="forth" ${redone.length ? '' : 'disabled'}>ทำใหม่</button>
      <button type="button" class="btn" data-do="reset" ${isPlain(f) ? 'disabled' : ''}>รีเซ็ต</button><button type="button" class="btn" data-do="cancel-fit">ยกเลิก</button><button type="button" class="btn main" data-do="done">ใช้การปรับ</button></div>`;
  }
  function fix(next: Fit, from: 'new' | 'back' | 'forth', previous = draft): void {
    if (!previous || (Object.keys(PLAIN) as Axis[]).every((a) => previous[a] === next[a])) return;
    if (from === 'back') redone.push(previous); else undone.push(previous);
    if (from === 'new') redone = [];
    draft = next;
  }
  const drag: NonNullable<Parameters<Mannequin['edit']>[0]> = (phase, x, y) => {
    if (phase === 'start') { gesture = draft; return; }
    if (!gesture || !draft) return;
    if (phase === 'cancel') { draft = gesture; gesture = undefined; paint(); return; }
    if (phase === 'end') { fix(draft, 'new', gesture); gesture = undefined; paint(); return; }
    const start = gesture;
    draft = mode === 'move' ? { ...start, x: settle(slot, 'x', start.x + x / 680), y: settle(slot, 'y', start.y - y / 680) }
      : mode === 'rotate' ? { ...start, r: settle(slot, 'r', start.r + x * 1.2) }
      : { ...start, s: settle(slot, 's', start.s - y / 190) };
    doll?.edit(adjusting ? drag : undefined); doll?.show(who, seen());
  };
  const leave = (): void => { adjusting = false; draft = gesture = sliding = undefined; undone = []; redone = []; preview = undefined; };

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
    if (preview) return presets();
    const w = piece();
    if (!w) return presets() + '<p class="soft mid">ซื้อครั้งเดียว ใส่ได้ทุกตัว</p>';
    if (adjusting) return tuning(w);
    const id = w.id, dye = isCloth(id) ? cloth$(id).dye : undefined, price = isCloth(id) ? priceOf(goodOf(id))! : 0, short = price - left(), say = isCloth(id) ? cloth$(id).say : 'ของขวัญจากมิตรภาพ', n = (v: number): string => v.toLocaleString('th-TH');
    const dots = dye ? `<div class="dots" role="group" aria-label="สี">${(Object.entries(DYES) as [Dye, readonly [string, string]][]).map(([k, [name, c]]) => `<button type="button" data-dye="${k}" aria-pressed="${k === (w.c ?? dye)}" aria-label="สี${name}" style="--c:${c}"></button>`).join('')}</div>` : '';
    const [title, line, buttons] = !trying ? [nameOfWear(id), say, '']
      : !isCloth(id) ? [`กำลังลอง${nameOfWear(id)}`, `โฟกัสกับ${esc(nameOfPal(current().pals, who))}อีก ${long(waitFor(current(), who, id))} จะได้เป็นของขวัญ`, '']
      : sure ? [`ซื้อ${nameOfWear(id)}ไหม`, `จะเหลือ ${shells(left() - price)}`, `<button type="button" class="btn" data-do="no">ยังก่อน</button><button type="button" class="btn main" data-do="buy">จ่าย ${n(price)}</button>`]
      : short > 0 ? [`กำลังลอง${nameOfWear(id)}`, `โฟกัสอีก ${Math.ceil(short / RATES.minute)} นาทีก็พอแล้ว`, `<button type="button" class="btn main" disabled>ขาดอีก ${n(short)}</button>`]
      : [`กำลังลอง${nameOfWear(id)}`, say, `<button type="button" class="btn main" data-do="sure">ซื้อ ${shells(price)}</button>`];
    return `<div class="fitting"><div><h3>${title}</h3><p>${line}</p></div>${buttons}</div>${dots}<button type="button" class="btn wide" data-do="tune">${icon('brush')}ปรับตำแหน่ง หมุน และขนาด</button>${presets()}`;
  }
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const { pals } = current(), row = FOLK.map((k) => `<button type="button" data-who="${k}" aria-pressed="${k === who}" aria-label="${esc(nameOfPal(pals, k))}" style="--back:${BACKS[k]}"><img src="${PHOTOS[k]}" alt="" width="552" height="624"></button>`).join('');
    if (row !== faces) { faces = row; folk.innerHTML = row; }
    money.innerHTML = shells(left());
    const html = `<div class="signs" role="group" aria-label="ใส่ตรงไหน">${(Object.entries(SLOTS) as [Slot, string][]).map(([k, name]) => `<button type="button" data-slot="${k}" aria-pressed="${k === slot}">${name}</button>`).join('')}</div>${racks()}`;
    if (html !== was) { was = html; rest.innerHTML = html; }
    rest.hidden = adjusting || !!preview; box.classList.toggle('tuning', adjusting);
    const next = below(); if (next !== action) {
      const open = foot.querySelector('details')?.open;
      action = next; foot.innerHTML = next; if (open) foot.querySelector('details')?.setAttribute('open', '');
    }
    doll?.edit(adjusting ? drag : undefined); doll?.show(who, seen());
  }
  const refocus = (name: string, v: string): void => box.querySelector<HTMLElement>(`[data-${name}="${v}"]`)?.focus({ preventScroll: true });
  const put = (w: Worn | undefined): void => commit({ things: wear(current().things, who, slot, w, Date.now()) });
  folk.onclick = (e) => { const k = (e.target as Element).closest<HTMLElement>('[data-who]')?.dataset.who; if (!k || k === who) return; who = k as Species; leave(); trying = undefined; sure = false; paint(); folk.querySelector<HTMLElement>(`[data-who="${k}"]`)?.focus(); };
  rest.onclick = foot.onclick = (e) => {
    const d = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset;
    if (!d) return;
    if (d.storeSet) { commit({ things: setThing(current().things, keyOf(d.storeSet), outfit(current(), who), Date.now()) }); paint(); }
    else if (d.set) { preview = readSet(d.set); paint(); refocus('do', 'apply-set'); }
    else if (d.do === 'cancel-set') { preview = undefined; paint(); }
    else if (d.do === 'apply-set' && preview) {
      let { things } = current();
      const now = Date.now();
      for (const k of Object.keys(SLOTS) as Slot[]) {
        const w = preview[k];
        if (w && !have(w.id)) { preview = undefined; paint(); return; }
        things = wear(things, who, k, w, now);
        if (w?.f) things = keepFit(things, who, w.id, w.f, now);
      }
      preview = undefined; commit({ things }); paint();
    }
    else if (d.mode) { mode = d.mode as typeof mode; paint(); refocus('mode', mode); }
    else if (d.slot) { slot = d.slot as Slot; leave(); trying = undefined; sure = false; doll?.look(slot); paint(); rest.scrollTop = 0; refocus('slot', slot); }
    else if (d.do === 'tune') { const w = piece(); if (!w) return; draft = fitted(w.id); adjusting = true; sure = false; doll?.look(slot); paint(); foot.querySelector<HTMLElement>('input')?.focus({ preventScroll: true }); }
    else if (d.do === 'done' || d.do === 'cancel-fit') {
      const w = piece(), f = draft;
      leave();
      if (d.do === 'done' && f && w) {
        if (trying) trying = { ...trying, f };
        else commit({ things: keepFit(current().things, who, w.id, f, Date.now()) });
      }
      paint(); refocus('do', 'tune');
    }
    else if (d.do === 'reset') { fix({ ...PLAIN }, 'new'); paint(); refocus('do', 'done'); }
    else if (d.do === 'back' || d.do === 'forth') { const to = (d.do === 'back' ? undone : redone).pop(); if (to) fix(to, d.do); paint(); refocus('do', to && !foot.querySelector<HTMLButtonElement>(`[data-do="${d.do}"]`)!.disabled ? d.do : 'done'); }
    else if (d.id !== undefined) {
      const id = d.id as Id | ''; sure = false; trying = undefined;
      if (!id) { if (outfit(current(), who)[slot]) put(undefined); }
      else if (!have(id)) { trying = { id }; doll?.look(slot); }
      else if (outfit(current(), who)[slot]?.id !== id) { put({ id }); doll?.look(slot); }
      paint(); refocus('id', id);
    } else if (d.dye) {
      const w = trying ?? outfit(current(), who)[slot]!, c = d.dye as Dye, next: Worn = { id: w.id, ...(w.f && { f: w.f }), ...(isCloth(w.id) && cloth$(w.id).dye !== c && { c }) };
      if (trying) trying = next; else put(next);
      paint(); refocus('dye', c);
    } else if (d.do === 'sure') { sure = true; paint(); refocus('do', 'buy'); }
    else if (d.do === 'no') { sure = false; paint(); refocus('do', 'sure'); }
    else if (d.do === 'buy' && trying && isCloth(trying.id)) {
      const now = Date.now(), w = trying, things = buy(current(), goodOf(w.id as ClothId), now, debug);
      sure = false; trying = undefined;
      if (!things) { toast('เปลือกหอยไม่พอแล้ว'); paint(); return; }
      blip('coin'); commit({ things: wear(w.f ? keepFit(things, who, w.id, w.f, now) : things, who, slot, w, now) }); doll?.glad(); paint(); refocus('id', w.id);
    }
  };
  // Completing a slider gesture adds one undo step to the preview.
  const slid = (e: Event): void => {
    const el = e.target as HTMLInputElement, a = el.dataset.axis as Axis | undefined, w = piece();
    if (!a || !w) return;
    const initial = sliding ??= fitted(w.id);
    const next = { ...fitted(w.id), [a]: settle(slot, a, Number(el.value)) };
    draft = next; el.nextElementSibling!.textContent = read(a, next[a]);
    if (e.type === 'input') { doll?.show(who, seen()); return; }
    fix(next, 'new', initial); sliding = undefined; paint(); foot.querySelector<HTMLElement>(`[data-axis="${a}"]`)?.focus({ preventScroll: true });
  };
  foot.oninput = foot.onchange = slid;
  async function stand(): Promise<void> {
    const mine = ++calls, plain = (e: unknown): void => { console.error(e); if (mine === calls) mirror.innerHTML = `<img src="${PHOTOS[who]}" alt="" width="552" height="624">`; };
    try {
      const { mannequin } = await import('./mannequin'); if (mine !== calls) return;
      const made = mannequin(plain); made.canvas.role = 'img'; made.canvas.ariaLabel = 'หมุนดูรอบตัวได้'; mirror.replaceChildren(made.canvas);
      doll = made; made.edit(adjusting ? drag : undefined); made.look(slot); made.show(who, seen());
    } catch (e) { plain(e); }
  }
  box.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState === 'open') { was = action = ''; paint(); rest.scrollTop = 0; void stand(); return; }
    calls++; doll?.stop(); doll = undefined; mirror.replaceChildren(); leave(); trying = undefined; sure = false;
  });
  return { paint, open(k, s) { who = k ?? companion(current().pals); slot = s ?? slot; box.showPopover(); } };
}
