import { blocks, DOORS, wordsIn, type Door } from '../help';
import { STAGES } from '../ideas';
import { along, readStop, type Stop } from '../road';
import { shelf } from '../shelf';
import { english } from '../tongue';
import { artOf } from './arts';
import { $, esc, icon, swap } from './dom';
import flag from './icons/flag.webp';

const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
/** How many of the finished ones show before someone asks for all. */
const FEW = 6;

export const prose = (body: string): string => blocks(body).map((b) => (b.kind === 'p' ? `<p>${esc(b.lines[0]!)}</p>` : `<${b.kind}>${b.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</${b.kind}>`)).join('');

/** The plan: a path with a stop for each thing we are building, the ones being worked on first. No stop says when it will be there. */
export function setupRoad(on: { idea(id: string): void; go(door: Door): void }): { paint(): void } {
  const box = $('road'), body = $('road-body'), pages = shelf('road', () => import('../../help/road.json'), readStop, () => paint());
  let every = false, was = '';
  function stop(s: Stop): string {
    const w = wordsIn(s, english);
    return `<li>${artOf(s.art)}<div><h4>${esc(w.title)}</h4>${prose(w.body)}${s.part ? `<p class="parts"><progress max="${s.part[1]}" value="${s.part[0]}"></progress><span>เสร็จ ${s.part[0]} จาก ${s.part[1]} ส่วน</span></p>` : ''}${s.day ? `<time datetime="${s.day}">${DAY.format(new Date(`${s.day}T12:00:00`))}</time>` : ''}${s.go ? `<button type="button" class="btn" data-k="g-${s.id}" data-go="${s.go}">${s.go === 'tour' ? 'พาเที่ยวเกาะเลย' : `ไปหน้า${DOORS[s.go]}`}</button>` : ''}${s.idea ? `<button type="button" class="text" data-k="i-${s.id}" data-idea="${s.idea}">ดูไอเดียที่เป็นต้นเรื่อง${icon('right')}</button>` : ''}</div></li>`;
  }
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const all = pages.all && along(pages.all), html = !all ? (pages.failed ? '<p class="none">เปิดแผนไม่ได้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง</p><button type="button" class="btn wide" data-k="again" data-again>ลองอีกครั้ง</button>' : '<p class="none" role="status">กำลังกางแผน</p>')
      : `<div class="counter"><img src="${flag}" alt="" width="192" height="192"><p><b>เกาะนี้กำลังจะมีอะไร</b>เราบอกแค่ว่าถึงไหนแล้ว ยังไม่บอกวัน เพราะไม่อยากให้รอเก้อ</p></div>
${all.map(([stage, list]) => `<section class="leg" data-stage="${stage}"><h3>${STAGES[stage]}</h3><ol class="stops">${(stage === 'done' && !every ? list.slice(0, FEW) : list).map(stop).join('')}</ol>${stage === 'done' && !every && list.length > FEW ? `<button type="button" class="btn wide" data-k="every" data-every>ดูที่เสร็จแล้วทั้งหมด</button>` : ''}</section>`).join('')}`;
    if (html !== was) { was = html; swap(body, html); }
  }
  body.addEventListener('click', (e) => {
    const d = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset; if (!d) return;
    if (d.go) { box.hidePopover(); on.go(d.go as Door); }
    else if (d.idea) { box.hidePopover(); on.idea(d.idea); }
    else if ('every' in d) { every = true; paint(); }
    else if ('again' in d) { void pages.load(); paint(); }
  });
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') { was = ''; every = false; void pages.load(); paint(); } });
  return { paint };
}
