/* The statistics as markup. Pure functions, so any page can draw them. */
import type { Entry, Subject } from '../save';
import { KINDS, type Kind } from '../island';
import { bySubject, dayKey, depth, long, scale, slots, type Dated } from '../stats';
import { esc } from './dom';

const th = (o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat('th-TH', o);
export const FULL = th({ weekday: 'long', day: 'numeric', month: 'short' });
const DAY = th({ day: 'numeric', month: 'short' });
const NARROW = th({ weekday: 'narrow' }), HOUR = th({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const count = (n: number): string => Math.round(n).toLocaleString('th-TH');
const said = (d: Dated): string => (d.rounds ? `${long(d.minutes)} ${count(d.rounds)} รอบ` : 'ยังไม่มีรอบ');

type Look = { name: string; color: string };
export const look = (subjects: readonly Subject[], id: string): Look => { const s = subjects.find((x) => x.id === id); return s ? { name: s.name, color: `var(--s${s.tone})` } : { name: 'ไม่ระบุวิชา', color: 'var(--s-none)' }; };

/** 80 → "1:20", hours and minutes, short enough for a square on the calendar. */
const clock = (minutes: number): string => { const m = Math.round(minutes); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

/** The garden of one day: every round planted something, first at the back. A longer round grew larger. */
export function gardenView(log: readonly Entry[], subjects: readonly Subject[], kindOf: (e: Entry) => Kind, picture: string): string {
  const n = Math.max(3, Math.ceil(Math.sqrt(log.length))), a = 150 / n, b = a * 0.56, names = Object.keys(KINDS) as Kind[], top = 66;
  const at = (i: number, j: number): [number, number] => [160 + (i - j) * a, top + (i + j + 1) * b], path = (d: number, y: number): string => `M160 ${top - d * 0.56 + y}L${310 + d} ${top + n * b + y}L160 ${top + 2 * n * b + d * 0.56 + y}L${10 - d} ${top + n * b + y}z`;
  // From the middle outwards, so a short day stands together, then drawn from the back to the front.
  const mid = (n - 1) / 2, cells = Array.from({ length: n * n }, (_, k) => [Math.floor(k / n), k % n] as const).sort((p, q) => Math.hypot(p[0] - mid, p[1] - mid) - Math.hypot(q[0] - mid, q[1] - mid) || p[0] + p[1] - q[0] - q[1]).slice(0, log.length);
  const plants = log.map((e, k) => ({ e, i: cells[k]![0], j: cells[k]![1] })).sort((p, q) => p.i + p.j - q.i - q.j).map(({ e, i, j }) => {
    const [x, y] = at(i, j), kind = kindOf(e), w = a * 1.62 * Math.min(1.25, Math.max(0.72, 0.62 + e.min / 65)), h = w * 1.18;
    return `<g data-tip="${esc(KINDS[kind].name)} ${long(e.min)}" data-sub="${esc(look(subjects, e.sub).name)}${e.vague ? '' : ` ${HOUR.format(e.at - e.min * 60_000)}–${HOUR.format(e.at)}`}"><ellipse cx="${x}" cy="${y}" rx="${a * 0.42}" ry="${b * 0.4}" fill="#5f9a4e" opacity=".28"/><svg x="${(x - w / 2).toFixed(1)}" y="${(y - h * 0.84).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" viewBox="${names.indexOf(kind) * 200} 0 200 236"><image href="${picture}" width="1800" height="236"/></svg></g>`;
  });
  const grid = Array.from({ length: n - 1 }, (_, k) => { const [x1, y1] = [160 + (k + 1) * a, top + (k + 1) * b], [x2, y2] = [160 - (k + 1) * a, top + (k + 1) * b]; return `M${x1} ${y1}l${-150} ${n * b}M${x2} ${y2}l150 ${n * b}`; }).join('');
  const empty = log.length ? '' : `<text x="160" y="${top + n * b + 4}" text-anchor="middle">ครบ 1 รอบ ได้ของใหม่ 1 ชิ้น</text>`;
  return `<svg class="garden" viewBox="0 0 320 ${top + 2 * n * b + 26}" role="img" aria-label="สวนของวัน มี ${log.length} ชิ้น"><g stroke-linejoin="round" stroke-width="16"><path d="${path(-8, 16)}" fill="#d9b48f" stroke="#d9b48f"/><path d="${path(-8, 8)}" fill="#e8cba6" stroke="#e8cba6"/><path d="${path(-8, 0)}" fill="#bfe3a0" stroke="#bfe3a0"/></g><path d="${grid}" stroke="#aad68b" stroke-width="1.5" fill="none"/>${plants.join('')}${empty}</svg>`;
}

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
  const cells = days.map((d) => { const key = dayKey(d.date.getTime()), later = key > today; return `<button type="button" class="date${key === today ? ' today' : ''}" data-depth="${depth(d.minutes)}" data-day="${key}" data-tip="${said(d)}" data-sub="${FULL.format(d.date)}" aria-label="${FULL.format(d.date)} ${said(d)}"${later ? ' disabled' : ''}>${d.date.getDate()}${d.minutes ? `<b>${clock(d.minutes)}</b>` : ''}</button>`; });
  return `<div class="month">${heads.join('')}${blank}${cells.join('')}</div><p class="key">น้อย ${[1, 2, 3, 4].map((n) => `<i data-depth="${n}"></i>`).join('')} มาก <span>ตัวเลขคือ ชม.:นาที เข้มสุดตั้งแต่ 4 ชม.</span></p>`;
}

/** What the days say together: the usual day, and the best one. */
export function factsView(days: readonly Dated[]): string {
  const on = days.filter((d) => d.minutes > 0);
  if (!on.length) return '';
  const best = on.reduce((a, d) => (d.minutes > a.minutes ? d : a)), sum = on.reduce((n, d) => n + d.minutes, 0);
  return `<dl class="facts"><div><dt>เฉลี่ยวันที่อ่าน</dt><dd>${long(sum / on.length)}</dd></div><div><dt>มากสุด ${DAY.format(best.date)}</dt><dd>${long(best.minutes)}</dd></div></dl>`;
}

/** Each subject's share. It also names the colours of the day view. */
export function subjectView(log: readonly Entry[], subjects: readonly Subject[]): string {
  const list = bySubject(log), most = list[0]?.minutes ?? 1;
  if (!list.length) return '<p class="none">ครบรอบแรกแล้วจะเห็นว่าอ่านวิชาไหนไปเท่าไร</p>';
  return `<ul class="shares">${list.map(({ sub, minutes }) => { const l = look(subjects, sub); return `<li style="--c:${l.color}"><i class="swatch"></i><span>${esc(l.name)}</span><b>${long(minutes)}</b><i class="share"><i style="width:${Math.max(2, (minutes / most) * 100).toFixed(1)}%"></i></i></li>`; }).join('')}</ul>`;
}
