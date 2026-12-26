import { bakedOf, cropsOf, purse, uid } from '../purse';
import { spare } from '../build';
import { FOR_SALE, priceOf } from '../economy';
import { ARTS, GIVEN, MOST, payment, type Art, type Friend, type Person } from '../friends';
import { good$, type GoodId } from '../goods';
import type { PlantId } from '../plants';
import { debug, type Save } from '../save';
import type { Befriend } from '../social';
import type { Things } from '../things';
import { $, esc, icon, swap } from './dom';
import { face } from './friends';
import { shells } from './shop';
import { shot } from './shots';
import { SNAGS } from './snags';

const FILES = import.meta.glob<string>('./cards/*.webp', { eager: true, query: '?url', import: 'default' });
export const ART_NAMES: Record<Art, string> = { morning: 'เช้าบนเกาะ', village: 'หมู่บ้านของเรา', castle: 'ปราสาท', lighthouse: 'ประภาคาร', sunset: 'ทะเลยามเย็น', night: 'ไฟในหมู่บ้าน', snow: 'วันหิมะตก', sakura: 'ซากุระบาน', garden: 'บึงเป็ดน้อย', moon: 'คืนพระจันทร์' };
export const artOf = (a: Art): string => FILES[`./cards/${a}.webp`]!;

/** What is in the bag and can be given: it is neither on the island nor someone else's gift already used. */
export function giftable(all: Things): { good: GoodId; n: number }[] {
  const left = spare(all), out: { good: GoodId; n: number }[] = [];
  for (const [g, c] of [...bakedOf(all), ...[...cropsOf(all)].map(([p, c]) => [`pot_${p as PlantId}` as GoodId, c] as const)]) { const n = Math.min(left.get(g) ?? 0, c.n - c.u); if (n > 0 && payment(g)) out.push({ good: g, n }); }
  return out;
}

interface Hands { save(): Save; friends(): readonly Friend[]; /** Both sides know the same again. */ sync(): Promise<boolean>; tell(text: string): void }
/** Writing a card: a picture, some words, and something nice tied to it. */
export function setupPostcard(us: Befriend, h: Hands): { open(to?: Person, words?: string): void; paint(): void } {
  const box = $('postcard'), body = $('postcard-body');
  let to: Person | undefined, art: Art = 'morning', text = '', gift: GoodId | undefined, view: 'card' | 'gift' = 'card', id = '', was = '', busy = false, wrong = '';

  const cost = (g: GoodId): number | undefined => (payment(g)?.with === 'shells' ? priceOf(g) : 0);
  const purseLeft = (): number => purse(h.save(), Date.now(), debug).left;
  function card(): string {
    const all = h.friends(), price = gift ? cost(gift) ?? 0 : 0;
    if (!all.length) return `<div class="door"><div class="crowd">${(['bear', 'rabbit', 'cat'] as const).map(face).join('')}</div><h3>ยังไม่มีเพื่อนให้เขียนถึง</h3><p>เพิ่มเพื่อนก่อน แล้วส่งโปสการ์ดหากันได้เลย</p></div>`;
    const whom = to ? `<p class="to"><span class="mug">${face(to.species)}</span>ถึง <b>${esc(to.name)}</b>${all.length > 1 ? '<button type="button" class="text" data-k="who" data-do="who">เปลี่ยน</button>' : ''}</p>` : `<h3 class="part first">ส่งให้ใครดี</h3><div class="faces-row" data-k="folk">${all.map((f) => `<button type="button" data-k="t${f.id}" data-to="${f.id}"><span class="mug">${face(f.species)}</span>${esc(f.name)}</button>`).join('')}</div>`;
    return `${whom}<figure class="postcard-front"><img src="${artOf(art)}" alt="${ART_NAMES[art]}" width="720" height="480"></figure>
<div class="arts" role="radiogroup" aria-label="ภาพหน้าโปสการ์ด" data-k="arts">${ARTS.map((a) => `<button type="button" role="radio" data-k="a${a}" data-art="${a}" aria-checked="${a === art}" aria-label="${ART_NAMES[a]}"><img src="${artOf(a)}" alt="" width="720" height="480" loading="lazy"></button>`).join('')}</div>
<label class="postcard-back"><span class="sr">ข้อความในโปสการ์ด</span><textarea name="text" data-k="text" rows="4" maxlength="${MOST.text}" placeholder="เขียนถึงเพื่อนสักหน่อย"></textarea><small id="postcard-count" aria-hidden="true"></small></label>
${gift ? `<div class="parcel">${shot(gift)}<div><b>${good$(gift).name}</b><small>${price ? shells(price) : 'จากกระเป๋าของคุณ'}</small></div><button type="button" class="text" data-k="untie" data-do="untie">เอาออก</button></div>` : `<button type="button" class="btn wide" data-k="tie" data-do="tie">${icon('gift')}ผูกของขวัญไปด้วย</button>`}
${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}<button type="button" class="btn main wide send" data-k="send" data-do="send"${busy || !to ? ' disabled' : ''}>${busy ? 'กำลังส่ง' : gift ? 'ส่งพร้อมของขวัญ' : 'ส่งโปสการ์ด'}</button>`;
  }
  function gifts(): string {
    const mine = giftable(h.save().things), left = purseLeft(), wares = GIVEN.flatMap((g) => { const p = priceOf(g); return p !== undefined && FOR_SALE.includes(g) ? [{ g, p }] : []; }).sort((a, b) => a.p - b.p);
    const tile = (g: GoodId, small: string, off = false): string => `<li><button type="button" data-k="g${g}" data-gift="${g}"${off ? ' disabled' : ''}>${shot(g)}<b>${good$(g).name}</b><small>${small}</small></button></li>`;
    return `<div class="till"><button type="button" class="text back" data-do="card">${icon('left')}กลับไปที่โปสการ์ด</button><span class="purse">${shells(left)}</span></div>
<h3 class="part first" tabindex="-1">จากกระเป๋า</h3>${mine.length ? `<ul class="gifts">${mine.map(({ good, n }) => tile(good, `มี ${n}`)).join('')}</ul>` : '<p class="hint flat">ขนมที่อบกับดอกไม้ที่เก็บจากสวนจะอยู่ตรงนี้</p>'}
<h3 class="part">จากร้านค้า</h3><ul class="gifts">${wares.map(({ g, p }) => tile(g, shells(p), p > left)).join('')}</ul>`;
  }
  const count = (): void => { const n = document.getElementById('postcard-count'); if (n) n.textContent = `${text.length}/${MOST.text}`; };
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const all = h.friends();
    if (to && !all.some((f) => f.id === to!.id)) to = undefined;
    if (!to && all.length === 1) to = all[0];
    if (gift && payment(gift)?.with === 'bag' && !giftable(h.save().things).some((x) => x.good === gift)) gift = undefined;
    const html = view === 'gift' ? gifts() : card();
    if (html === was) return;
    was = html; swap(body, html);
    const area = body.querySelector('textarea'); if (area && area.value !== text) area.value = text;
    count();
  }
  const show = (v: typeof view): void => { view = v; paint(); body.scrollTop = v === 'gift' ? 0 : body.scrollHeight; (v === 'gift' ? body.querySelector<HTMLElement>('h3') : body.querySelector<HTMLElement>('[data-do="untie"], [data-do="tie"]'))?.focus({ preventScroll: true }); };

  async function send(): Promise<void> {
    if (busy || !to) return;
    if (!text.trim() && !gift) { wrong = 'เขียนอะไรสักหน่อย หรือผูกของขวัญไปก็ได้'; paint(); return; }
    const who = to, price = gift ? cost(gift) ?? 0 : 0;
    busy = true; wrong = ''; paint();
    // The account has to know the newest shells and the newest harvest before it can take a gift out of them.
    if (gift && !(await h.sync())) { busy = false; wrong = SNAGS.offline; paint(); return; }
    const r = await us.ask('send', { card: id, id: who.id, art, text: text.trim(), ...(gift && { good: gift, price }) });
    if (r.error) { busy = false; wrong = r.error === 'gone' ? 'ของชิ้นนี้ไม่อยู่ในกระเป๋าแล้ว เลือกชิ้นอื่นนะ' : SNAGS[r.error]; if (r.error === 'gone') gift = undefined; paint(); return; }
    if (gift) await h.sync();
    busy = false; reset(); box.hidePopover(); h.tell(`ส่งโปสการ์ดถึง ${who.name} แล้ว`);
  }
  function reset(): void { text = ''; gift = undefined; wrong = ''; view = 'card'; id = uid() + uid(); was = ''; }
  body.addEventListener('input', (e) => { if (e.target instanceof HTMLTextAreaElement) { text = e.target.value; count(); } });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'), d = b?.dataset;
    if (!d) return;
    wrong = '';
    if (d.art) { art = d.art as Art; paint(); }
    else if (d.to) { to = h.friends().find((f) => f.id === d.to); paint(); }
    else if (d.gift) { gift = d.gift as GoodId; show('card'); }
    else if (d.do === 'who') { to = undefined; paint(); }
    else if (d.do === 'tie') show('gift');
    else if (d.do === 'card') show('card');
    else if (d.do === 'untie') { gift = undefined; show('card'); }
    else if (d.do === 'send') void send();
  });
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'closed') us.watch('postcard', false); });
  reset();
  return {
    paint,
    open(who, words) {
      // Words that were not sent yet stay for the same friend.
      if (who && who.id !== to?.id) { reset(); to = who; }
      if (words) text = words;
      view = 'card'; was = ''; us.watch('postcard', true); box.showPopover(); paint(); body.scrollTop = 0;
    },
  };
}
