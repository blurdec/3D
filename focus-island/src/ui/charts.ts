/* The statistics as markup. Pure functions, so any page can draw them. */
import type { Entry, Subject } from '../save';
import { bySubject, dayKey, depth, long, scale, slots, type Dated } from '../stats';
import { esc } from './dom';

const th = (o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat('th-TH', o);
export const FULL = th({ weekday: 'long', day: 'numeric', month: 'short' });
const NARROW = th({ weekday: 'narrow' }), HOUR = th({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const count = (n: number): string => Math.round(n).toLocaleString('th-TH');
const said = (d: Dated): string => (d.rounds ? `${long(d.minutes)} ${count(d.rounds)} รอบ` : 'ยังไม่มีรอบ');

type Look = { name: string; color: string };
export const look = (subjects: readonly Subject[], id: string): Look => { const s = subjects.find((x) => x.id === id); return s ? { name: s.name, color: `var(--s${s.tone})` } : { name: 'ไม่ระบุวิชา', color: 'var(--s-none)' }; };

/** One day: 24 hours across, ten minutes down. */
export function dayView(log: readonly Entry[], all: readonly Entry[], subjects: readonly Subject[], day: Date): string {
  const cells = slots(all, day).map((s, i) => {
    const x = Math.floor(i / 6) * 12.7, y = (i % 6) * 12.7;
    return s ? `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="11" height="11" rx="2.5" style="fill:${look(subjects, s.sub).color}" opacity="${(0.35 + 0.65 * s.full).toFixed(2)}" data-tip="${esc(look(subjects, s.sub).name)}" data-sub="${String(Math.floor(i / 6)).padStart(2, '0')}:${i % 6}0 น."/>` : `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="11" height="11" rx="2.5" class="empty"/>`;
  });
  const marks = [0, 6, 12, 18].map((h) => `<text x="${h * 12.7}" y="91">${String(h).padStart(2, '0')}:00</text>`), vague = log.some((e) => e.vague);
  const rows = log.map((e) => `<tr><th scope="row">${e.vague ? 'ไม่ทราบเวลา' : `${HOUR.format(e.at - e.min * 60_000)}–${HOUR.format(e.at)}`}</th><td>${esc(look(subjects, e.sub).name)}</td><td>${long(e.min)}</td></tr>`);
  return `<svg class="slots" viewBox="0 0 303.1 95" aria-hidden="true">${cells.join('')}${marks.join('')}</svg>${vague ? '<p class="hint">รอบเก่าบางรอบไม่ได้เก็บเวลาไว้ จึงไม่ขึ้นในตาราง</p>' : ''}<table class="sr"><caption>รอบโฟกัสของวัน</caption><tbody>${rows.join('')}</tbody></table>`;
}

/** Seven columns. The number shows on the last day and on the best; the others show theirs when pointed at. */
export function weekView(days: readonly Dated[], today: string): string {
  const most = Math.max(...days.map((d) => d.minutes)), top = scale(most), best = days.findLastIndex((d) => d.minutes === most);
  const cols = days.map((d, i) => {
    const key = dayKey(d.date.getTime()), high = d.minutes / top;
    return `<button type="button" class="col${key === today ? ' today' : ''}" data-day="${key}" data-tip="${said(d)}" data-sub="${FULL.format(d.date)}" aria-label="${FULL.format(d.date)} ${said(d)}">${d.minutes && (i === 6 || i === best) ? `<b style="bottom:calc(22px + (100% - 22px) * ${high} + 3px)">${count(d.minutes)}</b>` : ''}<i style="height:calc((100% - 22px) * ${high})"></i><span>${key === today ? 'วันนี้' : NARROW.format(d.date)}</span></button>`;
  });
  return `<div class="plot"><span class="tick" style="top:0">${count(top)} นาที</span><span class="tick" style="top:calc((100% - 22px) / 2)">${count(top / 2)}</span><div class="chart">${cols.join('')}</div></div>`;
}

/** A calendar page, Sunday first. The longer the day, the darker its square. */
export function monthView(days: readonly Dated[], today: string): string {
  const heads = Array.from({ length: 7 }, (_, i) => `<span class="head">${NARROW.format(new Date(2026, 1, 1 + i, 12))}</span>`), blank = '<span></span>'.repeat(days[0]!.date.getDay());
  const cells = days.map((d) => { const key = dayKey(d.date.getTime()), later = key > today; return `<button type="button" class="date${key === today ? ' today' : ''}" data-depth="${depth(d.minutes)}" data-day="${key}" data-tip="${said(d)}" data-sub="${FULL.format(d.date)}" aria-label="${FULL.format(d.date)} ${said(d)}"${later ? ' disabled' : ''}>${d.date.getDate()}</button>`; });
  return `<div class="month">${heads.join('')}${blank}${cells.join('')}</div><p class="key">น้อย ${[1, 2, 3, 4].map((n) => `<i data-depth="${n}"></i>`).join('')} มาก <span>เข้มสุดคือ 4 ชม. ขึ้นไป</span></p>`;
}

/** Each subject's share. It also names the colours of the day view. */
export function subjectView(log: readonly Entry[], subjects: readonly Subject[]): string {
  const list = bySubject(log), most = list[0]?.minutes ?? 1;
  if (!list.length) return '<p class="none">ครบรอบแรกแล้วจะเห็นว่าอ่านวิชาไหนไปเท่าไร</p>';
  return `<ul class="shares">${list.map(({ sub, minutes }) => { const l = look(subjects, sub); return `<li style="--c:${l.color}"><i class="swatch"></i><span>${esc(l.name)}</span><b>${long(minutes)}</b><i class="share"><i style="width:${Math.max(2, (minutes / most) * 100).toFixed(1)}%"></i></i></li>`; }).join('')}</ul>`;
}
