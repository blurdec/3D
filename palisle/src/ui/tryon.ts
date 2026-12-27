/* Trying something where it will stand before it is paid for: on the island (build.ts) and at home (inside.ts). Nothing is written until it is bought. */
import { priceOf } from '../economy';
import { good$, packOf, type GoodId } from '../goods';
import { purse } from '../purse';
import { debug, type Save } from '../save';
import { shells } from './shop';

/** How many shells are missing for one, or 0 and below when there are enough. */
export const missing = (save: Save, g: GoodId): number => priceOf(g)! - purse(save, Date.now(), debug).left;
/** What the panel says about it. */
export function offer(save: Save, g: GoodId, sure: boolean): string {
  const price = priceOf(g)!, name = good$(g).name, pack = packOf(g);
  return sure
    ? `<p class="hint"><b>ซื้อ${name}แล้ววางตรงนี้ไหม</b> จ่าย ${price.toLocaleString('th-TH')} จะเหลือ ${(purse(save, Date.now(), debug).left - price).toLocaleString('th-TH')} เปลือกหอย</p>`
    : `<p class="hint"><b>${name}</b> ลองวางอยู่ ยังไม่ได้ซื้อ${pack > 1 ? ` หนึ่งชุดมี ${pack} ชิ้น` : ''}</p>`;
}
/** The buttons below it. `more` stands between giving it back and buying it. */
export function deal(save: Save, g: GoodId, sure: boolean, more = ''): string {
  const price = priceOf(g)!, short = missing(save, g);
  return sure
    ? '<div class="row"><button type="button" class="btn" data-do="unsure">ยังก่อน</button><button type="button" class="btn main" data-do="pay">ซื้อเลย</button></div>'
    : `<div class="row"><button type="button" class="btn" data-do="untry">ยกเลิก</button>${more}${short > 0 ? `<button type="button" class="btn main" disabled>ขาดอีก ${short.toLocaleString('th-TH')}</button>` : `<button type="button" class="btn main" data-do="sure">ซื้อ ${shells(price)}</button>`}</div>`;
}
