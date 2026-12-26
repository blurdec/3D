import { streak, type Cell } from '../daily';
import type { Save } from '../save';
import { $, icon } from './dom';
import present from './icons/present.webp';
import shell from './icons/shell.webp';
import { shells } from './shop';

/** The card of 28 days in a row, a week on each line. */
export function setupDaily(h: { save(): Save; /** Nobody is signed in, so the days are only counted here. */ guest(): boolean }): () => void {
  const box = $('daily'), body = $('daily-body');
  let was = '';
  const cell = (c: Cell): string => `<li class="${[c.got && 'got', c.today && 'today', c.big && 'rich'].filter(Boolean).join(' ')}"${c.today ? ' aria-current="date"' : ''}><small>${c.n}</small><img src="${c.big ? present : shell}" alt="" width="192" height="192"><b aria-label="${c.got ? `ได้ ${c.pay} เปลือกหอยแล้ว` : `${c.pay} เปลือกหอย`}">${c.pay}</b>${c.got ? `<i>${icon('check')}</i>` : ''}</li>`;
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const s = streak(h.save().things, Date.now());
    const html = `<div class="came"><h3 tabindex="-1">มาต่อเนื่อง ${s.days} วัน</h3><p>วันนี้ได้ ${shells(s.pay)}</p></div>
<ol class="days28" aria-label="รางวัล 28 วัน">${s.cells.map(cell).join('')}</ol>
<p class="soft mid">${s.next.in === 1 ? `พรุ่งนี้ได้ ${s.next.pay} เปลือกหอย` : `อีก ${s.next.in} วันได้ ${s.next.pay} เปลือกหอย`}</p>
<p class="hint">แค่เปิดเกาะก็ได้รางวัลของวันนั้นเลย ครบ 28 วันแล้วเริ่มใบใหม่ ถ้าขาดไปหนึ่งวันจะนับวันที่ 1 อีกครั้ง เปลือกหอยที่ได้แล้วยังอยู่ครบ</p>${h.guest() ? '<p class="hint">ตอนนี้นับไว้ในเครื่องนี้เท่านั้น <button type="button" class="link" popovertarget="me">เข้าสู่ระบบ</button> เพื่อนับต่อบนเครื่องอื่น</p>' : ''}
<div class="row"><button type="button" class="btn" popovertarget="shop">ไปร้านค้า</button><button type="button" class="btn main" popovertarget="daily" popovertargetaction="hide">ไปโฟกัสกัน</button></div>`;
    if (html !== was) { body.innerHTML = html; was = html; }
  }
  box.addEventListener('toggle', paint);
  return paint;
}
