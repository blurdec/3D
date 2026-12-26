import type { Species } from '../card';
import { examsOf, until } from '../jobs';
import { issue, weeksOf, type Issue } from '../news';
import { nextUnlock, type Group } from '../island';
import { nameOfPal } from '../pal';
import type { Save } from '../save';
import { coming, FESTIVALS, oddsFor } from '../seasons';
import type { StampId } from '../stamps';
import { back, dayKey, long } from '../stats';
import { get, put } from '../things';
import { dayKind, KINDS, skyOf } from '../weather';
import { artOf } from './arts';
import { $, esc, icon, swap } from './dom';
import paperIcon from './icons/paper.webp';
import { BACKS, PHOTOS } from './portraits';
import { shot } from './shots';
import { skyShot } from './sky';
import { stampSvg } from './stamps';
import { GAP, english } from '../tongue';
import { wordsIn } from '../help';
import { byDay, SORTS, type Update } from '../road';
import type { Shelf } from '../shelf';
import { prose } from './road';

const TH = (o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat('th-TH', o);
const DAY = TH({ day: 'numeric' }), MONTH = TH({ day: 'numeric', month: 'short' }), YEAR = TH({ day: 'numeric', month: 'long', year: 'numeric' }), WEEKDAY = TH({ weekday: 'short' }), LONG = TH({ weekday: 'long', day: 'numeric', month: 'long' });
const GROUPS: Record<Group, string> = { tree: 'ต้นไม้', flower: 'ดอกไม้##n', rock: 'หิน' };
export const nameOfPaper = (town: string): string => `ข่าว${/^[a-z0-9]/i.test(town) ? ' ' : ''}${town}`;
const SEEN = 'paper:seen';
/** Is there an issue nobody has opened yet? */
export const freshPaper = (save: Save, now: number): boolean => { const last = weeksOf(save, now).at(-1), seen = get(save.things, SEEN); return !!last && !(typeof seen === 'string' && seen >= dayKey(last.getTime())); };

function art(name: string): string {
  const [kind, id] = name.split(':') as [string, string];
  return kind === 'pal' ? `<img src="${PHOTOS[id as Species]}" alt="" width="552" height="624" style="background:${BACKS[id as Species]}">` : kind === 'stamp' ? `<i class="shot inked">${stampSvg(id as StampId)}</i>` : shot(kind === 'mark' ? `mark_${id}` : kind === 'plant' ? `pot_${id}` : id);
}

/** The newspaper, one issue at a time. */
export function setupPaper(h: { save(): Save; commit(next: Partial<Save>): void; born(): string | undefined; town(): string; updates: Shelf<Update> }): { paint(): void; /** The page about the site itself. */ updates(): void } {
  const box = $('paper'), body = $('paper-body');
  let no: number | undefined, was = '', leaf: 'week' | 'new' = 'week', all = false;
  const leaves = [...box.querySelectorAll<HTMLButtonElement>('[data-leaf]')];

  function first(save: Save, now: number): string {
    const n = save.log.length;
    return `<div class="none"><img src="${paperIcon}" alt="" width="192" height="192"><p><b>ฉบับแรกกำลังเข้าแท่นพิมพ์</b>${n ? `ออกวันจันทร์หน้า เล่าเรื่องของสัปดาห์นี้ ตอนนี้มีให้เล่าแล้ว ${n} รอบ` : 'โฟกัสรอบแรกแล้ว ฉบับแรกจะออกในวันจันทร์ถัดไป'}</p>${ahead(save, now, now)}</div>`;
  }
  /** The weather of seven days from here. It is the same for everyone with the same island, so an old issue was right. */
  function ahead(save: Save, from: number, now: number, title = 'อากาศ 7 วันข้างหน้า'): string {
    const odds = oddsFor(h.born()), today = dayKey(now), set = from > now - 7 * 86_400_000 ? skyOf(save.things) : undefined;
    return `<section class="fore"><h4>${title}</h4><ol>${[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = back(from, -i), k = dayKind(d, odds, set); return `<li${dayKey(d.getTime()) === today ? ' class="now"' : ''}><small>${WEEKDAY.format(d)}</small>${skyShot(k)}<span>${KINDS[k]}</span></li>`; }).join('')}</ol></section>`;
  }
  function sheet(i: Issue, save: Save, last: number, now: number): string {
    const days = Math.max(...i.days.map((d) => d.minutes), 1), same = i.from.getMonth() === i.to.getMonth(), newest = i.no === last, name = esc(nameOfPal(save.pals, i.who));
    const next = nextUnlock(save.rounds), feast = coming(now, h.born(), 1)[0], exam = examsOf(save.things).find((e) => e.day >= dayKey(now)), soon = feast && Math.round((feast.from - now) / 86_400_000) <= 30 ? feast : undefined;
    const ads = newest ? [...(exam ? [[esc(exam.name), until(exam.day, dayKey(now))]] : []), ...(next ? [[next.name, `อีก ${next.togo} รอบ`]] : []), ...(soon ? [[FESTIVALS[soon.id].name, `เริ่ม ${MONTH.format(soon.from)}`]] : [])] : [];
    return `<nav class="issues" aria-label="เลือกฉบับ"><button type="button" class="leafing" data-k="back" data-go="${i.no - 1}" aria-label="ฉบับก่อนหน้า"${i.no > 1 ? '' : ' disabled'}>${icon('left')}</button><p>ฉบับที่ ${i.no}${newest ? ' <b>ล่าสุด</b>' : ''}</p><button type="button" class="leafing" data-k="on" data-go="${i.no + 1}" aria-label="ฉบับถัดไป"${newest ? ' disabled' : ''}>${icon('right')}</button></nav>
<article class="gazette">
<header><h3 tabindex="-1">${esc(nameOfPaper(h.town()))}</h3><p><span>${same ? DAY.format(i.from) : MONTH.format(i.from)}–${YEAR.format(i.to)}</span><span>ราคา 0 เปลือกหอย</span></p></header>
<section class="lede"><h4>${esc(i.lead.title)}</h4><figure>${art(i.lead.art)}</figure><p>${esc(i.lead.body)}</p></section>
<section class="hours"><h4>${long(i.minutes)}<small>${i.rounds.toLocaleString('th-TH')} รอบในสัปดาห์นี้</small></h4><ol>${i.days.map((d) => `<li aria-label="${LONG.format(d.date)} ${d.minutes ? long(d.minutes) : 'ไม่มีรอบ'}"${d === i.best ? ' class="most"' : ''}><b>${d === i.best ? long(d.minutes) : ''}</b><i style="height:${d.minutes ? Math.max(5, (d.minutes / days) * 58) : 2}px"></i><small>${WEEKDAY.format(d.date)}</small></li>`).join('')}</ol>${i.grew.length ? `<p>เกาะเขียวขึ้นด้วย${i.grew.map(([g, n]) => `${GROUPS[g]} ${n}`).join(GAP)}</p>` : ''}</section>
${i.also.length ? `<section class="briefs">${i.also.map((s) => `<div>${art(s.art)}<h4>${esc(s.title)}</h4><p>${esc(s.body)}</p></div>`).join('')}</section>` : ''}
<blockquote><img src="${PHOTOS[i.who]}" alt="" width="552" height="624" style="background:${BACKS[i.who]}"><p>“${i.quote}”<cite>${name} คู่หูประจำสัปดาห์</cite></p></blockquote>
${ahead(save, back(i.to.getTime(), -1).getTime(), now, newest ? 'อากาศสัปดาห์นี้' : 'อากาศสัปดาห์ถัดมา')}
${ads.length ? `<section class="ads"><h4>เร็วๆ นี้</h4><ul>${ads.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ul></section>` : ''}
</article>`;
  }
  /** What changed on the site, by the day it did. */
  function changes(): string {
    const list = h.updates.all;
    if (!list) return h.updates.failed ? '<div class="none"><p>เปิดหน้านี้ไม่ได้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง</p><button type="button" class="btn" data-k="again" data-again>ลองอีกครั้ง</button></div>' : '<p class="none" role="status">กำลังพิมพ์</p>';
    const days = byDay(list, dayKey(Date.now())), shown = all ? days : days.slice(0, 5), item = (u: Update): string => { const w = wordsIn(u, english); return `<li>${artOf(u.art)}<div><em data-sort="${u.sort}">${SORTS[u.sort]}</em><h5>${esc(w.title)}</h5>${prose(w.body)}</div></li>`; };
    return `<article class="gazette bulletin"><header><h3 tabindex="-1">มีอะไรใหม่</h3><p><span>${days[0] ? YEAR.format(new Date(`${days[0][0]}T12:00:00`)) : ''}</span><span>โดยคนทำเกาะ</span></p></header>
${shown.map(([day, us]) => `<section class="edition"><h4><time datetime="${day}">${LONG.format(new Date(`${day}T12:00:00`))}</time></h4><ul>${us.map(item).join('')}</ul></section>`).join('')}${days.length > shown.length ? '<button type="button" class="btn wide" data-k="all" data-all>ดูเก่ากว่านี้</button>' : ''}</article>`;
  }
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    for (const b of leaves) b.ariaPressed = String(b.dataset.leaf === leaf);
    if (leaf === 'new') { const html = changes(); if (html !== was) { was = html; swap(body, html); } return; }
    const save = h.save(), now = Date.now(), weeks = weeksOf(save, now), last = weeks.length, i = issue(save, Math.min(no ?? last, last), now, h.born()), html = i ? sheet(i, save, last, now) : first(save, now);
    if (html !== was) { was = html; swap(body, html); }
    if (last && i?.no === last && freshPaper(save, now)) h.commit({ things: put(h.save().things, SEEN, dayKey(weeks[last - 1]!.getTime()), now) });
  }
  const turn = (to: typeof leaf): void => { leaf = to; was = ''; if (to === 'new') void h.updates.load(); paint(); body.scrollTop = 0; };
  for (const b of leaves) b.onclick = () => turn(b.dataset.leaf as typeof leaf);
  body.onclick = (e) => { const own = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset; if (own && 'all' in own) { all = true; paint(); return; } if (own && 'again' in own) { void h.updates.load(); paint(); return; } const to = (e.target as Element).closest<HTMLButtonElement>('[data-go]')?.dataset.go; if (!to) return; no = Number(to); paint(); body.scrollTop = 0; if (document.activeElement === document.body || (document.activeElement as HTMLButtonElement).disabled) body.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true }); };
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') { was = ''; no = undefined; all = false; if (leaf === 'new') void h.updates.load(); paint(); body.scrollTop = 0; } else leaf = 'week'; });
  return { paint, updates() { if (box.matches(':popover-open')) turn('new'); else { leaf = 'new'; box.showPopover(); } } };
}
