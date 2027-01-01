import { spread } from '../revision';
import { toast } from './toast';
import { study } from './study';
import { goalOf } from '../goals';
import { lessons, occurs, collision, schedule, exceptionKey, holidayKey, validLesson, type Week } from '../classes';
import { companion, nameOfPal } from '../pal';
import { put } from '../things';
import { blank, dayList, doneOn, dropExam, examsOf, groups, GROUPS, isFor, jobOf, jobsOf, keep, keepExam, MOST, noon, plus, RANKS, remove, spentOf, tick, until, weekOf, type Exam, type Job } from '../jobs';
import { bookOf, workOf } from '../books';
import { uid } from '../purse';
import type { Save } from '../save';
import { dayKey, daysOf, long } from '../stats';
import type { Things } from '../things';
import { setupBooks } from './books';
import { look } from './charts';
import type { Desk } from './desk';
import { $, esc, icon, say, swap } from './dom';
import notebook from './icons/notebook.webp';
import { GAP } from '../tongue';

const th = (o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat('th-TH', o);
const WHOLE = th({ weekday: 'long', day: 'numeric', month: 'long' }), SHORT = th({ day: 'numeric', month: 'short' }), NARROW = th({ weekday: 'narrow' }), NAMED = th({ weekday: 'long' }), MONTH = th({ month: 'long', year: 'numeric' });
/** The first of February 2026 is a Sunday. */
const SUNDAY = '2026-02-01', WEEK = [1, 2, 3, 4, 5, 6, 0];
const num = (n: number): string => n.toLocaleString('th-TH');
export type Tab = 'day' | 'all' | 'month' | 'books' | 'study';

interface Hands {
  save(): Save; commit(next: Partial<Save>): void;
  /** Start, or go on, with this job. */ focus(id: string): void;
  /** Everything for today has just been finished. */ cheer(): void;
  undo(text: string, run: () => void): void;
  desk: Desk;
  /** Go over these cards with the companion. */ cards(ids: string[], title: string): void;
}
export interface Plan { paint(): void; /** Open at a flap, at a job or a book, or where its cover is chosen. */ open(tab?: Tab, id?: string): void; dress(): void; /** Straight to reading a timetable from a picture. */ scan(): void }

/** The notebook: a page for each day, every job there is, and a calendar with the days that matter. */
export function setupPlan(h: Hands): Plan {
  const box = $('plan'), body = $('plan-body'), tabs = [...$('plan-tabs').querySelectorAll('button')], chip = $('task');
  let tab: Tab = 'day', day = '', open: string | undefined, only: string | undefined, months = 0, was = '', first: { tab: Tab; job?: string; dress?: true } | undefined, all = false;
  let editingLesson = '', once = false;
  const today = (): string => dayKey(Date.now());
  const things = (next: Things): void => { if (next !== h.save().things) h.commit({ things: next }); };
  const school = study(() => h.save().things, things, today, () => paint(), h.undo, () => h.save().subjects, (ids, title) => { $('plan').hidePopover(); h.cards(ids, title); });
  const change = (id: string, next: Partial<Job>): void => { const s = h.save(), j = jobOf(s.things, id); if (j) things(keep(s.things, { ...j, ...next }, Date.now())); };
  /** What was typed is on the page already, so it is only written down. Drawing the page again could swallow the tap that ended the typing. */
  const typed = (id: string, next: Partial<Job>): void => { was = '.'; quiet = true; change(id, next); quiet = false; };
  let quiet = false, dressing = false;
  const books = setupBooks({ save: h.save, paint: () => { paint(); body.scrollTop = 0; }, undo: h.undo, things(next, still = false) { if (still) was = '.'; quiet = still; things(next); quiet = false; } });

  const every = (j: Job): string => (j.every.length === 7 ? 'ทุกวัน' : j.every.length === 5 && !j.every.includes(0) && !j.every.includes(6) ? 'จันทร์ถึงศุกร์' : `ทุก${WEEK.filter((n) => j.every.includes(n)).map((n) => NAMED.format(noon(plus(SUNDAY, n))).replace('วัน', '')).join(GAP)}`);
  /** One line of the book: a box to tick, the name, and a button that starts it. */
  function line(j: Job, on: string, dated: boolean): string {
    const s = h.save(), l = look(s.subjects, j.sub), t = spentOf(s.log).get(j.id), ok = doneOn(j, on), name = esc(j.name), now = today();
    const facts = [
      j.sub ? esc(l.name) : '', j.want ? `${num(t?.rounds ?? 0)}/${num(j.want)} รอบ` : t ? long(t.min) : '', j.steps.length ? `${num(j.steps.filter((x) => x.ok).length)}/${num(j.steps.length)} ข้อ` : '',
      j.every.length ? every(j) : dated && j.day && !ok ? (j.day === now ? '' : SHORT.format(noon(j.day))) : !dated && !ok && j.day && j.day < on ? `จาก ${SHORT.format(noon(j.day))}` : '',
    ].filter(Boolean);
    return `<li class="${[ok && 'done', s.job === j.id && 'on'].filter(Boolean).join(' ')}" style="--c:${j.sub ? l.color : '#b8aca0'}">${j.every.length && dated ? `<i class="box again">${icon('again')}</i>` : `<button type="button" class="box" role="checkbox" aria-checked="${ok}" aria-label="${name}" data-k="t-${j.id}" data-tick="${j.id}">${icon('check')}</button>`}
<button type="button" class="named" data-k="o-${j.id}" data-open="${j.id}"><b>${j.rank ? `<i class="rank" data-rank="${j.rank}">${icon('flag')}<span class="sr">${RANKS[j.rank]}</span></i>` : ''}<span>${name}</span></b>${facts.length ? `<small>${facts.map((f) => `<span>${f}</span>`).join('')}</small>` : ''}</button>
${ok ? '' : `<button type="button" class="play" data-k="p-${j.id}" data-play="${j.id}" aria-label="โฟกัส ${name}">${icon('play')}</button>`}</li>`;
  }
  const lines = (jobs: readonly Job[], on: string, dated = false): string => `<ul class="jobs">${jobs.map((j) => line(j, on, dated)).join('')}</ul>`;
  const soonest = (exams: readonly Exam[], from: string): Exam | undefined => exams.find((e) => e.day >= from);

  function weekFor(s: Save): Week {
    const all = lessons(s.things);
    return weekOf(day).map((date) => {
      const holiday = s.things[holidayKey(date)]?.v === true;
      return { day: date, label: WHOLE.format(noon(date)) + (holiday ? ' · วันหยุด' : ''), holiday, periods: schedule(s.things, date, all) };
    });
  }
  function timetable(s: Save): string {
    const week = weekFor(s), current = week.find((x) => x.day === day)!;
    const original = lessons(s.things).filter((x) => occurs(x, day));
    const edit = (once ? current.periods : original).find((x) => x.id === editingLesson);
    const changed = original.filter((x) => s.things[exceptionKey(x.id, day)]?.v != null);
    const overview = `<details class="weekly"><summary>ตารางรายสัปดาห์</summary>
    ${week.map((x) => `<button type="button" data-day="${x.day}" aria-current="${x.day === day}"><b>${x.label}</b>${x.periods.map((p) => `<span>${p.start}–${p.end} · ${esc(p.title)} ${esc(p.room)}</span>`).join('')}</button>`).join('')}
    <div class="row"><button type="button" class="btn" data-export-week="png">PNG</button><button type="button" class="btn" data-export-week="ics">ICS</button></div><p role="alert"></p></details>
    <button class="text" type="button" data-holiday aria-pressed="${current.holiday}">${current.holiday ? 'ยกเลิกวันหยุด' : 'กำหนดเป็นวันหยุด'}</button>`;
    const scan = '<button type="button" class="btn main wide" data-import-week>สแกนตารางเรียน</button>';
    if (current.holiday) return `<section class="lessons">${scan}${overview}<p>วันหยุด ไม่มีคาบเรียน</p></section>`;
    return `<section class="lessons">${scan}${overview}
    ${current.periods.map((x) => {
      const recurring = original.find((p) => p.id === x.id)?.repeat;
      return `<div class="lesson class-row"><span><b>${x.start} – ${x.end}</b> ${esc(x.title)}<small>${[x.room, x.teacher, x.credits != null ? `${x.credits} หน่วยกิต` : '', x.repeat === 14 ? 'สัปดาห์เว้นสัปดาห์' : x.repeat ? 'ทุกสัปดาห์' : ''].filter(Boolean).map((v) => esc(v!)).join(' · ')}</small></span>
      <div>${recurring ? `<button type="button" class="text" data-once="${x.id}">แก้เฉพาะวันนี้</button><button type="button" class="text" data-skip="${x.id}">งดคาบนี้</button>` : ''}
      <button type="button" class="text" data-edit-class="${x.id}">${recurring ? 'แก้ทั้งชุด' : 'แก้ไข'}</button><button type="button" class="text" data-remove-class="${x.id}">${recurring ? 'ลบทั้งชุด' : 'ลบคาบ'}</button></div></div>`;
    }).join('')}
    ${changed.map((x) => `<button type="button" class="text" data-revert="${x.id}">คืนคาบเดิม · ${esc(x.title)}</button>`).join('')}
<details${edit ? ' open' : ''}><summary>${edit ? 'แก้ไขคาบเรียน' : 'เพิ่มคาบเรียน'} · ${SHORT.format(noon(once ? day : edit?.day ?? day))}</summary>
<form data-lesson="${edit?.id ?? ''}">
<label>ชื่อวิชา<input name="title" required maxlength="80" value="${esc(edit?.title ?? '')}"></label>
<div><label>อาจารย์<input name="teacher" maxlength="80" value="${esc(edit?.teacher ?? '')}"></label><label>หน่วยกิต<input name="credits" type="number" step="0.01" min="0" max="100" value="${edit?.credits ?? ''}"></label></div>
<label>อาคาร<input name="building" maxlength="80" value="${esc(edit?.building ?? '')}"></label>
<label>ห้องเรียน<input name="room" maxlength="80" value="${esc(edit?.room ?? '')}"></label>
<div><label>เริ่ม<input name="start" type="time" required value="${edit?.start ?? '09:00'}"></label><label>สิ้นสุด<input name="end" type="time" required value="${edit?.end ?? '10:00'}"></label></div>
<select${edit && once ? ' hidden' : ''} name="repeat" aria-label="เรียนซ้ำ"><option value="0">ครั้งเดียว</option><option value="7"${edit?.repeat === 7 ? ' selected' : ''}>ทุกสัปดาห์</option><option value="14"${edit?.repeat === 14 ? ' selected' : ''}>สัปดาห์เว้นสัปดาห์</option></select>
<p role="alert"></p><button class="btn main" type="submit">บันทึกคาบเรียน</button>${edit ? '<button class="text" type="button" data-cancel-class>ยกเลิก</button>' : ''}
</form></details></section>`;
  }
  const TODAY = { tip:'คู่หูและเป้าหมาย', exam:'สอบที่กำลังจะมาถึง', class:'ตารางเรียน', tasks:'รายการงาน' };
  type Panel = keyof typeof TODAY;
  const defaultPanels = Object.keys(TODAY) as Panel[];
  let arranging = false;
  function todayLayout(state: Things) {
    const raw = state['planner:today']?.v as { order?: unknown; hidden?: unknown } | undefined;
    const known = (v: unknown): Panel[] => Array.isArray(v)
      ? [...new Set(v.filter((x): x is Panel => typeof x==='string' && Object.hasOwn(TODAY,x)))] : [];
    return { order: [...new Set([...known(raw?.order), ...defaultPanels])], hidden: known(raw?.hidden) };
  }
  function dayPage(): string {
    const s = h.save(), now = today(), jobs = dayList(s.things, day, now), done = jobs.filter((j) => doneOn(j, day)).length, min = daysOf(s.log)[day]?.minutes ?? 0, exam = soonest(examsOf(s.things), now), some = day === now && !jobs.length ? jobsOf(s.things).filter((j) => !j.day && !j.done && !j.every.length).length : 0;
    const strip = weekOf(day).map((d) => { const n = dayList(s.things, d, now).filter((j) => !doneOn(j, d)).length; return `<button type="button" data-k="d-${d}" data-day="${d}" aria-pressed="${d === day}" aria-label="${WHOLE.format(noon(d))}${n ? ` เหลือ ${n} งาน` : ''}"${d === now ? ' class="now"' : ''}><small>${NARROW.format(noon(d))}</small>${noon(d).getDate()}<i${n ? '' : ' hidden'}></i></button>`; });
    const goal = day === now ? goalOf(s.things, 'day') : 0;
    const facts = [jobs.length ? `เสร็จ ${num(done)} จาก ${num(jobs.length)}` : '', goal ? `${long(min)} จาก ${long(goal)}` : min ? `โฟกัส ${long(min)}` : ''].filter(Boolean).join(' · ');
    const layout = todayLayout(s.things);
    const task = jobs.find((j) => !doneOn(j, day)), late = jobsOf(s.things).find((j) => !j.done && !j.every.length && j.day && j.day < now);
    const nextWork = task ?? late, upcoming = schedule(s.things, now, lessons(s.things))[0];
    const suggestion = nextWork
      ? `<button type="button" class="btn" data-play="${nextWork.id}" data-k="today-focus">${icon('play')}โฟกัสกับ “${esc(nextWork.name)}”</button>`
      : exam && exam.day <= plus(now, 7)
        ? `<button type="button" class="btn" data-tab="month">วางแผนทบทวน “${esc(exam.name)}”</button>`
        : upcoming ? `<p class="hint">ลองทบทวนโน้ต “${esc(upcoming.title)}” หลังเรียน</p>` : '';
    const parts: Record<Panel,string> = {
      tip: `${day === now ? `<p class="study-tip"><b>${esc(nameOfPal(s.pals))}</b> ${goal && min >= goal ? 'วันนี้ถึงเป้าแล้ว พักด้วยกันไหม' : done < jobs.length ? `วันนี้เหลือ ${jobs.length - done} งาน ลองเริ่มจาก “${esc(jobs.find(j => !doneOn(j, day))!.name)}” ไหม` : 'วันนี้อ่านอะไรด้วยกันดี'}</p>${goal && min >= goal ? '' : suggestion}<div class="study-links">${goal ? `<progress aria-label="โฟกัส" value="${Math.min(goal, min)}" max="${goal}"></progress>` : ''}<button type="button" class="text" popovertarget="${goal ? 'stats' : 'times'}">${goal ? 'สถิติ' : 'ตั้งเป้าหมายการอ่าน'}</button><button type="button" class="text" popovertarget="group">กลุ่มอ่าน</button><button type="button" class="text" data-tab="study">แฟลชการ์ดและเกรด</button></div>` : ''}`,
      exam: `${exam && day >= now ? `<button type="button" class="tape" data-tab="month" data-k="exam"><b>${esc(exam.name)}</b><span>${until(exam.day, now)}</span></button>` : ''}`,
      class: timetable(s),
      tasks: `${jobs.length ? lines(jobs, day) : `<div class="none"><img src="${notebook}" alt="" width="192" height="192"><p><b>${day < now ? 'วันนั้นไม่มีงาน' : 'หน้านี้ยังว่างอยู่'}</b>${day < now ? '' : 'เขียนงานลงไปสักข้อ แล้วกดปุ่มเล่นเพื่อโฟกัสงานนั้น'}</p>${some ? `<button type="button" class="text" data-tab="all" data-k="some">ดูงานที่ยังไม่กำหนดวัน ${num(some)} ข้อ</button>` : ''}</div>`}`,
    };
    const controls = `<button class="text" type="button" data-today="arrange" aria-expanded="${arranging}">จัดหน้าวันนี้</button>
    ${arranging ? `<section class="today-settings" aria-label="จัดหน้าวันนี้">${layout.order.map((panel,i) => `<div>
      <span>${TODAY[panel]}</span><button class="text" type="button" data-panel="${panel}" data-today="up"${i===0?' disabled':''}>ขึ้น</button>
      <button class="text" type="button" data-panel="${panel}" data-today="down"${i===layout.order.length-1?' disabled':''}>ลง</button>
      <button class="text" type="button" data-panel="${panel}" data-today="visibility" aria-pressed="${!layout.hidden.includes(panel)}">${layout.hidden.includes(panel)?'แสดง':'ซ่อน'}</button></div>`).join('')}
      <button class="text" type="button" data-today="reset">คืนรูปแบบเดิม</button></section>` : ''}`;
    return `<div class="strip"><button type="button" data-k="w-" data-week="-7" >สัปดาห์ก่อน</button>${strip.join('')}<button type="button" data-k="w+" data-week="7" >สัปดาห์ถัดไป</button></div>
<h3 class="day">${day === now ? WHOLE.format(noon(day)) : day === plus(now, 1) ? 'พรุ่งนี้' : WHOLE.format(noon(day))}${facts ? `<small>${facts}</small>` : ''}</h3>
${day===now ? controls : ''}
${(day===now ? layout.order.filter(p=>!layout.hidden.includes(p)) : defaultPanels).map(p=>parts[p]).join('')}
<form class="new" data-new><input data-k="new" type="text" maxlength="${MOST.name}" autocomplete="off" enterkeyhint="done" aria-label="งานใหม่" placeholder="${day === now ? 'เพิ่มงานของวันนี้' : 'เพิ่มงานของวันนั้น'}"><button class="btn main" type="submit">เพิ่ม</button></form>`;
  }

  function allPage(): string {
    const s = h.save(), now = today(), jobs = jobsOf(s.things), subs = s.subjects.filter((x) => jobs.some((j) => j.sub === x.id)), some = only === undefined ? jobs : jobs.filter((j) => j.sub === only);
    if (!jobs.length) return `<div class="none"><img src="${notebook}" alt="" width="192" height="192"><p><b>ยังไม่มีงานในสมุด</b>งานที่เขียนไว้ทุกวันจะมารวมกันตรงนี้</p></div><form class="new" data-new="some"><input data-k="new" type="text" maxlength="${MOST.name}" autocomplete="off" enterkeyhint="done" aria-label="งานใหม่" placeholder="เพิ่มงาน"><button class="btn main" type="submit">เพิ่ม</button></form>`;
    const filter = subs.length ? `<div class="wears slide" data-k="subs" role="group" aria-label="ดูเฉพาะวิชา"><button type="button" data-k="s-" data-only aria-pressed="${only === undefined}">ทั้งหมด</button>${subs.map((x) => `<button type="button" data-k="s-${x.id}" data-only="${x.id}" aria-pressed="${only === x.id}" style="--c:${look(s.subjects, x.id).color}"><i class="swatch"></i>${esc(x.name)}</button>`).join('')}</div>` : '';
    const parts = groups(some, now).map(([g, list]) => (g === 'done'
      ? `<button type="button" class="fold" data-k="fold" data-fold aria-expanded="${all}">${GROUPS[g]} ${num(list.length)}${icon('plus')}</button>${all ? lines(list.slice(0, 60), now, true) : ''}`
      : `<h3 class="part">${GROUPS[g]}</h3>${lines(list, now, true)}`));
    return `${filter}${parts.join('') || '<p class="none">ยังไม่มีงานของวิชานี้</p>'}<form class="new" data-new="some"><input data-k="new" type="text" maxlength="${MOST.name}" autocomplete="off" enterkeyhint="done" aria-label="งานใหม่" placeholder="เพิ่มงาน ยังไม่กำหนดวัน"><button class="btn main" type="submit">เพิ่ม</button></form>`;
  }

  function monthPage(): string {
    const s = h.save(), now = today(), d = noon(now), head = new Date(d.getFullYear(), d.getMonth() + months, 1, 12), firstDay = dayKey(head.getTime()), size = new Date(head.getFullYear(), head.getMonth() + 1, 0).getDate(), jobs = jobsOf(s.things), exams = examsOf(s.things);
    const heads = WEEK.map((n) => `<span class="head">${NARROW.format(noon(plus(SUNDAY, n)))}</span>`), gap = '<span></span>'.repeat((head.getDay() + 6) % 7);
    const cells = Array.from({ length: size }, (_, i) => {
      const key = plus(firstDay, i), here = jobs.filter((j) => isFor(j, key)), exam = exams.find((e) => e.day === key), left = here.filter((j) => !doneOn(j, key));
      const dots = (left.length ? left : here).slice(0, 3).map((j) => `<i style="--c:${j.sub ? look(s.subjects, j.sub).color : '#b8aca0'}"></i>`).join('');
      return `<button type="button" data-k="c-${key}" data-day="${key}" class="${[key === now && 'now', exam && 'exam', here.length && !left.length && 'all'].filter(Boolean).join(' ')}" aria-label="${WHOLE.format(noon(key))}${exam ? ` ${esc(exam.name)}` : ''}${here.length ? ` ${left.length ? `เหลือ ${left.length} งาน` : 'เสร็จครบ'}` : ''}">${i + 1}<span>${dots}</span></button>`;
    });
    const list = exams.filter((e) => e.day >= now);
    return `<div class="when"><button type="button" data-k="m-" data-month="-1" aria-label="เดือนก่อน">ก่อน</button><h3>${MONTH.format(head)}</h3><button type="button" data-k="m+" data-month="1" aria-label="เดือนถัดไป">ถัดไป</button></div>
<div class="sheet-month">${heads.join('')}${gap}${cells.join('')}</div>
<h3 class="part">วันสำคัญ</h3>${list.length ? `<ul class="exams">${list.map((e) => `<li><button type="button" data-k="e-${e.id}" data-day="${e.day}"><b>${esc(e.name)}</b><small>${WHOLE.format(noon(e.day))}</small></button><span>${until(e.day, now)}</span><button type="button" class="close" data-exam="${e.id}" aria-label="ลบ${esc(e.name)}">${icon('close')}</button></li>`).join('')}</ul>` : '<p class="hint flat">ใส่วันสอบหรือวันส่งงานไว้ แล้วจะเห็นว่าเหลืออีกกี่วัน</p>'}
<form class="new exam-new" data-exam-new><input data-k="xn" name="name" type="text" maxlength="${MOST.exam}" autocomplete="off" aria-label="ชื่อวันสำคัญ" placeholder="เช่น สอบปลายภาค" required><input name="parts" type="number" min="1" max="20" placeholder="จำนวนบท (ไม่บังคับ)" aria-label="จำนวนบท (ไม่บังคับ)"><small>ระบุ 1–20 บทเพื่อเพิ่มงานอ่านและทบทวนก่อนสอบลงปฏิทิน</small><input data-k="xd" name="day" type="date" min="${now}" aria-label="วันที่" required><button class="btn main" type="submit">เพิ่ม</button></form>`;
  }

  function jobPage(j: Job): string {
    const s = h.save(), now = today(), t = spentOf(s.log).get(j.id), subs = s.subjects.filter((x) => !x.gone || x.id === j.sub), soon = plus(now, 1), set = (d: string, name: string): string => `<button type="button" data-k="on-${d}" data-on="${d}" aria-pressed="${j.day === d}">${name}</button>`;
    return `<button type="button" class="text back" data-k="back" data-back>${icon('paw')}กลับ</button>
<div class="titled">${j.every.length ? '' : `<button type="button" class="box" role="checkbox" aria-checked="${j.done > 0}" aria-label="ทำเสร็จแล้ว" data-k="t-${j.id}" data-tick="${j.id}" style="--c:${look(s.subjects, j.sub).color}">${icon('check')}</button>`}<input data-k="name" data-name type="text" maxlength="${MOST.name}" autocomplete="off" enterkeyhint="done" aria-label="ชื่องาน" value="${esc(j.name)}"></div>
<ul class="steps">${j.steps.map((x, i) => `<li${x.ok ? ' class="done"' : ''}><button type="button" class="box small" role="checkbox" aria-checked="${x.ok}" aria-label="${esc(x.t)}" data-k="st-${i}" data-step="${i}">${icon('check')}</button><input data-k="sn-${i}" data-word="${i}" type="text" maxlength="${MOST.step}" autocomplete="off" enterkeyhint="done" aria-label="ข้อย่อย ${i + 1}" value="${esc(x.t)}"></li>`).join('')}</ul>
${j.steps.length < MOST.steps ? `<form class="new slim" data-steps><input data-k="step" type="text" maxlength="${MOST.step}" autocomplete="off" enterkeyhint="done" aria-label="ข้อย่อยใหม่" placeholder="แบ่งเป็นข้อย่อย"><button class="btn" type="submit" aria-label="เพิ่มข้อย่อย">${icon('plus')}</button></form>` : ''}
${subs.length ? `<h3 class="part">วิชา</h3><div class="wears" role="group" aria-label="วิชา">${subs.map((x) => `<button type="button" data-k="sub-${x.id}" data-sub="${x.id}" aria-pressed="${j.sub === x.id}" style="--c:${look(s.subjects, x.id).color}"><i class="swatch"></i>${esc(x.name)}</button>`).join('')}</div>` : ''}
<h3 class="part">${j.every.length ? 'เริ่มวันไหน' : 'ทำวันไหน'}</h3><div class="wears" role="group" aria-label="วัน">${set(now, 'วันนี้')}${set(soon, 'พรุ่งนี้')}${set('', 'ยังไม่กำหนด')}<label class="date-field" data-set="${j.day !== '' && j.day !== now && j.day !== soon}"><span>${j.day && j.day !== now && j.day !== soon ? SHORT.format(noon(j.day)) : 'เลือกวัน'}</span><input data-k="date" data-date type="date" value="${j.day}" aria-label="เลือกวัน"></label></div>
<h3 class="part">ทำซ้ำทุก</h3><div class="days" role="group" aria-label="ทำซ้ำทุกวันไหน">${WEEK.map((n) => { const d = noon(plus(SUNDAY, n)); return `<button type="button" data-k="ev-${n}" data-every="${n}" aria-pressed="${j.every.includes(n)}" aria-label="${NAMED.format(d)}">${NARROW.format(d)}</button>`; }).join('')}</div>
<h3 class="part">ความสำคัญ</h3><div class="pick" role="group" aria-label="ความสำคัญ">${RANKS.map((r, i) => `<button type="button" data-k="r-${i}" data-rank="${i}" aria-pressed="${j.rank === i}">${r}</button>`).join('')}</div>
<div class="stepper wide"><span>ตั้งไว้กี่รอบ</span><button type="button" data-k="w-" data-want="-1" aria-label="ลดจำนวนรอบ"${j.want ? '' : ' disabled'}>−</button><output>${j.want ? `${num(j.want)} รอบ` : 'ไม่ตั้ง'}</output><button type="button" data-k="w+" data-want="1" aria-label="เพิ่มจำนวนรอบ"${j.want < MOST.want ? '' : ' disabled'}>+</button></div>
${t ? `<p class="hint">ทำไปแล้ว ${num(t.rounds)} รอบ รวม ${long(t.min)}</p>` : ''}
<label class="field"><span class="part">โน้ต</span><textarea data-k="note" data-note rows="3" maxlength="${MOST.note}" placeholder="หน้าไหน ข้อไหน หรืออะไรที่ไม่อยากลืม">${esc(j.note)}</textarea></label>
<div class="row"><button type="button" class="btn" data-k="pick" data-pick="${j.id}">${s.job === j.id ? 'เลิกเลือกงานนี้' : 'เลือกไว้ก่อน'}</button><button type="button" class="btn main" data-k="p-${j.id}" data-play="${j.id}">${icon('play')}เริ่มโฟกัส</button></div>
<button type="button" class="text drop" data-k="drop" data-drop="${j.id}">ลบงานนี้</button>`;
  }

  function paint(showing = box.matches(':popover-open')): void {
    const s = h.save(), on = workOf(s.things, s.job);
    chip.classList.toggle('unset', !on); say(chip, on ? on.name : 'เลือกงาน'); chip.ariaLabel = on ? `${on.book ? 'หนังสือ##1' : 'งาน##1'} ${on.name} กดเพื่อเปิดสมุดงาน` : 'เลือกงานจากสมุดงาน';
    if (!showing || quiet) return;
    day ||= today();
    const j = open ? jobOf(s.things, open) : undefined; if (!j || j.gone) open = undefined;
    for (const b of tabs) b.ariaPressed = String(b.value === tab);
    const html = dressing ? h.desk.page('plan') : open ? jobPage(j!) : tab === 'study' ? school.page() : tab === 'books' ? books.page() : tab === 'day' ? dayPage() : tab === 'all' ? allPage() : monthPage();
    if (html !== was) { was = html; swap(body, html); if (tab === 'study' && !dressing) school.pictures(body); }
  }
  /** Turn to another page. */
  function turn(next: { tab?: Tab; day?: string; job?: string | undefined }): void {
    const from = open ?? books.at;
    dressing = false; editingLesson = ''; books.reset(); school.reset();
    if (next.tab) { tab = next.tab; if (tab === 'month') months = 0; }
    if (next.day) { day = next.day; tab = 'day'; }
    open = next.job; paint(); body.scrollTop = 0;
    if (from && !open) body.querySelector<HTMLElement>(`[data-k="o-${from}"], [data-k="bk-${from}"]`)?.focus({ preventScroll: true });
    if (open) body.querySelector<HTMLElement>('[data-back]')?.focus({ preventScroll: true });
  }
  for (const b of tabs) b.onclick = () => { if (b.value === 'day') day = today(); turn({ tab: b.value as Tab }); };

  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button'), d = b?.dataset, s = h.save(), now = Date.now();
    if (!b || !d) return;
    if (tab === 'study' && !dressing && school.click(d)) return;
    if (d.today) {
      if (d.today==='arrange') { arranging = !arranging; paint(); return; }
      if (d.today==='reset') { things(put(s.things,'planner:today',null,now)); return; }
      const layout = todayLayout(s.things), panel = layout.order.find(p=>p===d.panel);
      if (!panel) return;
      if (d.today==='visibility') layout.hidden = layout.hidden.includes(panel) ? layout.hidden.filter(p=>p!==panel) : [...layout.hidden,panel];
      else {
        const i=layout.order.indexOf(panel), j=i+(d.today==='up'?-1:1), other=layout.order[j];
        if (!other) return;
        [layout.order[i],layout.order[j]]=[other,panel];
      }
      things(put(s.things,'planner:today',layout,now));
      return;
    }
    if (d.importWeek !== undefined) {
      const selected = day;
      void import('./schedule-import').then(({ scheduleImport }) => scheduleImport(box, () => h.save().things, things, selected, weekOf(selected)[0]!)).catch(() => toast('เปิดการนำเข้าไม่ได้ ลองอีกครั้ง'));
      return;
    }
    if (d.exportWeek) {
      const error = b.closest('details')!.querySelector('p')!;
      void import('./week').then((m) => m.exportWeek(weekFor(s), companion(s.pals), d.exportWeek!)).catch(() => { error.textContent = 'ส่งออกไม่สำเร็จ ลองอีกครั้ง'; });
      return;
    }
    if (d.holiday !== undefined || d.skip || d.revert) {
      const key = d.holiday !== undefined ? holidayKey(day) : exceptionKey((d.skip ?? d.revert)!, day);
      editingLesson = '';
      things(put(s.things, key, d.skip ? false : d.revert || s.things[key]?.v === true ? null : true, now));
      return;
    }
    if (d.once || d.editClass || d.cancelClass !== undefined) {
      once = !!d.once;
      editingLesson = d.once ?? d.editClass ?? ''; paint();
      body.querySelector<HTMLElement>(editingLesson ? '[data-lesson] [name=title]' : 'summary')?.focus();
      return;
    }
    if (d.removeClass) {
      const key = 'lesson:' + d.removeClass, old = s.things[key]?.v;
      if (validLesson(old)) {
        if (editingLesson === d.removeClass) editingLesson = '';
        things(put(s.things, key, null, now));
        h.undo(`ลบ “${old.title}” แล้ว`, () => things(put(h.save().things, key, old, Date.now())));
      }
      return;
    }
    if (dressing && h.desk.pick('plan', d)) return;
    if (d.undress !== undefined) { dressing = false; paint(); body.scrollTop = 0; return; }
    if (d.book) { books.open(d.book); paint(); body.scrollTop = 0; body.querySelector<HTMLElement>('[data-shelf]')?.focus({ preventScroll: true }); return; }
    if (d.shelf !== undefined) { turn({ tab: 'books' }); return; }
    if (tab === 'books' && !open && books.click(d)) return;
    if (d.tick !== undefined) {
      const on = tab === 'day' && !open ? day : today(), j = jobOf(s.things, d.tick)!, next = tick(j, on, now), left = (t: Things): number => dayList(t, on, today()).filter((x) => !doneOn(x, on)).length, before = left(s.things), all = keep(s.things, next, now);
      h.commit({ things: all, ...(doneOn(next, on) && s.job === j.id && s.timer.status === 'idle' && { job: '' }) });
      if (on === today() && before > 0 && !left(all)) h.cheer();
    }
    else if (d.play !== undefined) { box.hidePopover(); h.focus(d.play); }
    else if (d.open !== undefined) turn({ job: d.open });
    else if (d.back !== undefined) turn({ job: undefined });
    else if (d.pick !== undefined) { const off = s.job === d.pick, j = jobOf(s.things, d.pick)!; h.commit({ job: off ? '' : j.id, ...(!off && s.subjects.some((x) => x.id === j.sub && !x.gone) && { subject: j.sub }) }); if (!off) box.hidePopover(); }
    else if (d.drop !== undefined) {
      const j = jobOf(s.things, d.drop)!, chosen = s.job === j.id;
      h.commit({ things: remove(s.things, j, s.log, now), ...(chosen && { job: '' }) }); turn({ job: undefined });
      h.undo(`ลบ “${j.name}” แล้ว`, () => h.commit({ things: keep(h.save().things, j, Date.now()), ...(chosen && !h.save().job && { job: j.id }) }));
    }
    else if (d.tab) turn({ tab: d.tab as Tab });
    else if (d.day) turn({ day: d.day });
    else if (d.week) { day = plus(day, +d.week); editingLesson = ''; paint(); }
    else if (d.month) { months += +d.month; paint(); }
    else if (b.hasAttribute('data-only')) { only = d.only || undefined; paint(); }
    else if (d.fold !== undefined) { all = !all; paint(); }
    else if (d.exam) { const x = examsOf(s.things).find((v) => v.id === d.exam)!; things(dropExam(s.things, x.id, now)); h.undo(`ลบ “${x.name}” แล้ว`, () => things(keepExam(h.save().things, x, Date.now()))); }
    else if (open) {
      const j = jobOf(s.things, open)!;
      if (d.step !== undefined) change(j.id, { steps: j.steps.map((x, i) => (i === +d.step! ? { ...x, ok: !x.ok } : x)) });
      if (d.sub !== undefined) change(j.id, { sub: j.sub === d.sub ? '' : d.sub });
      if (d.on !== undefined) change(j.id, { day: d.on, ...(d.on === '' && { every: [] }) });
      if (d.every !== undefined) { const n = +d.every, next = j.every.includes(n) ? j.every.filter((x) => x !== n) : [...j.every, n].sort(); change(j.id, { every: next, done: 0, ...(next.length && !j.day && { day: today() }) }); }
      if (d.rank !== undefined) change(j.id, { rank: +d.rank });
      if (d.want) change(j.id, { want: Math.min(MOST.want, Math.max(0, j.want + +d.want)) });
    }
  });
  body.addEventListener('change', (e) => {
    const i = e.target as HTMLInputElement | HTMLTextAreaElement, d = i.dataset, j = open ? jobOf(h.save().things, open) : undefined, text = i.value.trim();
    if (tab === 'books' && books.change(i)) return;
    if (!j) return;
    if (d.name !== undefined) { if (text) typed(j.id, { name: text }); else i.value = j.name; }
    if (d.note !== undefined) typed(j.id, { note: text });
    if (d.word !== undefined) { const at = +d.word; if (text) typed(j.id, { steps: j.steps.map((x, n) => (n === at ? { ...x, t: text } : x)) }); else change(j.id, { steps: j.steps.filter((_, n) => n !== at) }); }
    // A phone's date picker stays open while a date is being picked, so its field must stay as well.
    if (d.date !== undefined) { typed(j.id, { day: i.value, ...(!i.value && { every: [] }) }); const l = i.closest<HTMLElement>('.date-field')!; l.dataset.set = String(!!i.value); say(l.querySelector('span')!, i.value ? SHORT.format(noon(i.value)) : 'เลือกวัน'); for (const b of body.querySelectorAll<HTMLElement>('[data-on]')) b.ariaPressed = 'false'; }
  });
  body.addEventListener('focusout', (e) => { if ((e.target as HTMLElement).matches('[data-date]')) setTimeout(paint, 300); });
  body.addEventListener('click', (e) => { const i = e.target as HTMLInputElement; if (i.matches('[data-date]')) try { i.showPicker(); } catch { /* it opens in its own way */ } });
  body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && (e.target as HTMLElement).matches('[data-name], [data-word], [data-f]:not(textarea)')) (e.target as HTMLElement).blur(); });
  body.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    if (tab === 'study' && !dressing && school.submit(form, (e as SubmitEvent).submitter)) return;
    const field = form.querySelector('input')!, text = field.value.trim(), s = h.save(), now = Date.now();
    if (form.hasAttribute('data-lesson')) {
      const data = new FormData(form);
      const id = form.dataset.lesson, list = lessons(s.things), edit = list.find((x) => x.id === id);
      if (id && !edit) { editingLesson = ''; paint(); return; }
      const single = !!edit && once;
      const lesson = { day: single ? day : edit?.day ?? day, teacher: String(data.get('teacher')).trim(), ...(data.get('credits') && { credits: Number(data.get('credits')) }), title: text, building: String(data.get('building')).trim(), subject: edit?.subject, until: !single && Number(data.get('repeat')) ? edit?.until : undefined, room: String(data.get('room')).trim(), start: data.get('start'), end: data.get('end'), repeat: single ? 0 : Number(data.get('repeat')) };
      const error = form.querySelector('p')!;
      if (!text) { field.focus(); return; }
      if (!validLesson(lesson)) { error.textContent = 'เวลาเลิกต้องอยู่หลังเวลาเริ่ม'; return; }
      const conflict = collision(s.things, lesson, id ?? '');
      if (conflict) { error.textContent = `คาบนี้ชนกับ ${conflict.title}`; return; }
      editingLesson = '';
      things(put(s.things, single ? exceptionKey(edit!.id, day) : 'lesson:' + (id || uid()), lesson, now));
      return;
    }
    if (!text) { field.focus(); return; }
    field.value = '';
    if (form.dataset.newBook !== undefined) books.add(text);
    else if (form.dataset.new !== undefined) { const j = { ...blank(uid(), text, now), day: form.dataset.new === 'some' ? '' : day, sub: form.dataset.new === 'some' ? (only ?? '') : '' }; things(keep(s.things, j, now)); body.querySelector(`[data-k="o-${j.id}"]`)?.scrollIntoView({ block: 'nearest' }); }
    else if (form.dataset.examNew !== undefined) {
      const exam = form.querySelector<HTMLInputElement>('[type=date]')!.value;
      const parts = Number(new FormData(form).get('parts'));
      if (parts && (exam <= today() || exam > plus(today(), 400))) {
        field.value = text;
        const date = form.querySelector<HTMLInputElement>('[type=date]')!;
        date.min = plus(today(), 1); date.max = plus(today(), 400);
        date.reportValidity();
        date.min = today(); date.removeAttribute('max');
        return;
      }
      let next = keepExam(s.things, { id: uid(), name: text, day: exam }, now);
      if (parts && exam > today()) {
        const plan = spread([{ name: text, parts, exam }], new Set([0, 1, 2, 3, 4, 5, 6]), today());
        const existing = jobsOf(next);
        for (const [date, slots] of plan) {
          if (date >= exam) continue;
          const chapters = slots.flatMap(([, p]) => typeof p === 'number' ? [p] : []);
          const range = chapters.length > 1 ? chapters[0] + '–' + chapters.at(-1) : chapters[0];
          const name = chapters.length ? `${text} · บทที่ ${range}` : `ทบทวน ${text}`;
          if (!existing.some(j => j.day === date && j.name === name))
            next = keep(next, { ...blank(uid(), name, now), day: date }, now);
        }
      }
      things(next);
    }
    else { const j = open ? jobOf(s.things, open) : undefined; if (j) change(j.id, { steps: [...j.steps, { t: text, ok: false }].slice(0, MOST.steps) }); }
  });
  box.addEventListener('beforetoggle', (e) => {
    if ((e as ToggleEvent).newState !== 'open') { school.reset(); if (document.activeElement instanceof HTMLElement && body.contains(document.activeElement)) document.activeElement.blur(); return; }
    editingLesson = ''; day = today(); tab = first?.tab ?? 'day'; dressing = !!first?.dress; books.reset(); school.reset(); if (tab === 'books') { open = undefined; if (first?.job && bookOf(h.save().things, first.job)) books.open(first.job); } else open = first?.job; only = undefined; all = false; months = 0; first = undefined; was = ''; paint(true);
  });
  box.addEventListener('toggle', () => { body.scrollTop = 0; });
  const show = (at: NonNullable<typeof first>): void => { first = at; if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); };
  $('plan-dress').onclick = () => { dressing = !dressing; paint(); body.scrollTop = 0; };
  return { paint: () => paint(), open: (to = 'day', id) => show({ tab: to, ...(id && { job: id }) }), dress: () => show({ tab: 'day', dress: true }), scan: () => { show({ tab: 'day' }); paint(); body.querySelector<HTMLButtonElement>('[data-import-week]')?.click(); } };
}
