import { cloth$ } from '../clothes';
import { priceOf } from '../economy';
import { good$, stands, type GoodId } from '../goods';
import { owned } from '../purse';
import type { Save } from '../save';
import { coming, daysLeft, FESTIVALS, path, type Fest, type Gift } from '../seasons';
import { long } from '../stats';
import { slotOf } from '../wardrobe';
import type { Slot } from '../clothes';
import { $, icon, swap } from './dom';
import { shot } from './shots';

const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric' }), MONTH = new Intl.DateTimeFormat('th-TH', { month: 'short' }), WHOLE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' });
interface Hands { save(): Save; /** What is on now. */ now(): Fest | undefined; born(): string | undefined; place(g: GoodId): void; wear(slot: Slot): void; shop(g: GoodId): void }

/** The festival that is on: its things on a little hill, and its gifts hanging on a string in the order they come. */
export function setupFeast({ save, now, born, place, wear, shop }: Hands): () => void {
  const box = $('feast'), body = $('feast-body');
  let picked: GoodId | undefined, was = '';
  const capOfGood = (g: GoodId) => g.slice('wear_'.length) as Parameters<typeof cloth$>[0];

  function below(gifts: readonly Gift[], minutes: number): string {
    const g = gifts.find((x) => x.good === picked) ?? gifts.find((x) => x.at === undefined) ?? gifts.at(-1)!, it = good$(g.good), mine = g.at !== undefined, have = mine || owned(save().things).has(g.good);
    const line = mine ? `ได้มาเมื่อ ${WHOLE.format(g.at)}` : `โฟกัสอีก ${long(Math.max(1, Math.ceil(g.need - minutes)))} แล้วจะได้ชิ้นนี้`;
    const act = have ? (stands(g.good) ? ['place', 'วางบนเกาะ'] : ['wear', 'ไปที่ตู้เสื้อผ้า']) : ['shop', 'ดูที่ร้าน'];
    return `<div class="treat">${shot(g.good)}<div><h3>${it.name}</h3><p>${it.say}</p><p class="soft">${line}</p></div><button type="button" class="btn${mine ? ' main' : ''}" data-k="act" data-do="${act[0]}" data-good="${g.good}">${act[1]}</button></div>`;
  }
  function collection(): string {
    const have = owned(save().things), sets = Object.values(FESTIVALS).filter((f) => f.gifts.length);
    return `<details class="season-collection"><summary>คอลเลกชันตามฤดูกาล</summary>${sets.map((f) => {
      const count = f.gifts.filter((g) => have.has(g)).length;
      return `<details><summary>${f.name} · มีแล้ว ${count} จาก ${f.gifts.length} ชิ้น</summary><ul class="tray">${f.gifts.map((g) =>
        `<li><button class="btn" type="button" data-good="${g}" data-do="${have.has(g) ? (stands(g) ? 'place' : 'wear') : 'shop'}">${shot(g)}<span>${good$(g).name}</span></button></li>`).join('')}</ul></details>`;
    }).join('')}</details>`;
  }
  function page(f: Fest): string {
    const at = Date.now(), { name: _, say, show, tones } = FESTIVALS[f.id], { minutes, gifts } = path(f, save()), n = gifts.length, left = daysLeft(f, at), done = gifts.filter((g) => g.at !== undefined).length;
    const chosen = (gifts.find((x) => x.good === picked) ?? gifts.find((x) => x.at === undefined) ?? gifts.at(-1)!).good;
    // The string sags between its two ends, and every gift hangs from it.
    const sag = (x: number): number => 10 + 30 * (1 - (2 * x - 1) ** 2);
    const hang = gifts.map((g, i) => { const x = (i + 0.5) / n; return `<li style="--x:${(x * 100).toFixed(1)}%;--y:${sag(x).toFixed(1)}px;--i:${i}"><button type="button" data-k="g${i}" data-gift="${g.good}" aria-pressed="${g.good === chosen}" class="${g.at !== undefined ? 'got' : ''}" aria-label="${good$(g.good).name} ${g.at !== undefined ? 'ได้แล้ว' : `โฟกัสครบ ${g.need} นาที`}">${shot(g.good)}</button><small>${g.at !== undefined ? icon('check') : long(g.need)}</small></li>`; }).join('');
    const next = coming(at, born(), 3).map((x) => `<li><time datetime="${new Date(x.from).toISOString().slice(0, 10)}"><b>${DAY.format(x.from)}</b>${MONTH.format(x.from)}</time><span>${FESTIVALS[x.id].name}</span></li>`).join('');
    return `<div class="hill" style="--a:${tones?.[0] ?? '#cfe6f7'}">${[...new Set(show)].slice(0, 3).map((g) => shot(g)).join('')}</div>
<p class="motto">${say}</p><p class="soft mid">${left === 1 ? 'วันนี้วันสุดท้าย' : `อีก ${left} วัน`} · โฟกัสช่วงนี้แล้ว ${minutes ? long(minutes) : '0 นาที'} · ได้ ${done} จาก ${n} ชิ้น</p>
<div class="string"><svg viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10Q50 70 100 10" vector-effect="non-scaling-stroke"/></svg><ol>${hang}</ol></div>
${below(gifts, minutes)}
<p class="hint">ไม่ทันก็ไม่เป็นไร ทุกชิ้นมีขายที่ร้านตลอดปี เริ่มที่ ${Math.min(...gifts.map((g) => priceOf(g.good) ?? Infinity))} เปลือกหอย</p>
<h3 class="part">เทศกาลถัดไป</h3><ul class="nexts">${next}</ul>${collection()}`;
  }
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const f = now();
    const name = f ? FESTIVALS[f.id].name : 'เทศกาล'; if ($('feast-title').textContent !== name) $('feast-title').textContent = name;
    const html = f ? page(f) : collection(); if (html !== was) { was = html; swap(body, html); }
  }
  body.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'), g = (b?.dataset.gift ?? b?.dataset.good) as GoodId | undefined;
    if (!b || !g) return;
    if (b.dataset.gift) { picked = g; paint(); return; }
    box.hidePopover();
    if (b.dataset.do === 'place') place(g); else if (b.dataset.do === 'wear') wear(slotOf(capOfGood(g))); else shop(g);
  };
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') { was = ''; picked = undefined; paint(); body.scrollTop = 0; } });
  return paint;
}
