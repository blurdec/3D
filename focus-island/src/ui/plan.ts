import { CALENDAR_SCOPE, calendarClient, fromCalendar } from '../google-calendar';
import { gis } from './google';
import { spread } from '../revision';
import { study } from './study';
import { goalOf } from '../goals';
import { lessons, occurs, collision, schedule, exceptionKey, holidayKey, validLesson, type Week } from '../classes';
import { companion, nameOfPal } from '../pal';
import { LIMIT, put } from '../things';
import type { ScheduleFile } from '../schedule-files';
import type { OcrLanguage } from '../schedule-ocr';
import { blank, dayList, doneOn, dropExam, examsOf, groups, GROUPS, isFor, jobOf, jobsOf, keep, keepExam, MOST, noon, plus, RANKS, remove, spentOf, tick, until, weekday, weekOf, type Exam, type Job } from '../jobs';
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
import { english, GAP } from '../tongue';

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
  focusSubject(id: string): void;
  desk: Desk;
}
export interface Plan { paint(): void; /** Open at a flap, at a job or a book, or where its cover is chosen. */ open(tab?: Tab, id?: string): void; dress(): void; add(): void; date(day: string): void }

/** The notebook: a page for each day, every job there is, and a calendar with the days that matter. */
export function setupPlan(h: Hands): Plan {
  const box = $('plan'), body = $('plan-body'), tabs = [...$('plan-tabs').querySelectorAll('button')], chip = $('task');
  let tab: Tab = 'day', day = '', open: string | undefined, only: string | undefined, months = 0, was = '', first: { tab: Tab; job?: string; date?: string; dress?: true } | undefined, all = false;
  let board = false;
  let editingLesson = '', once = false;
  let preview: ScheduleFile | undefined, transfer = '', transferTurn = 0;
  let ocrText = '', ocrDay = '', ocr: AbortController | undefined, calendarRequest: AbortController | undefined;
  let ocrLang: OcrLanguage = english ? 'eng' : 'tha';
  let google: Awaited<ReturnType<typeof gis>>['accounts']['oauth2'], preparingGoogle = false;
  const selectedPeriods = new Set<number>();
  const stopImport = (): void => {
    ocr?.abort(); ocr = undefined; calendarRequest?.abort(); calendarRequest = undefined; ocrText = ocrDay = '';
    preview = undefined; selectedPeriods.clear(); transfer = ''; transferTurn++;
  };
  const today = (): string => dayKey(Date.now());
  const things = (next: Things): void => { if (next !== h.save().things) h.commit({ things: next }); };
  const school = study(() => h.save().things, things, today, () => paint(), () => h.save().subjects, h.undo);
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
  function importing(): string {
    return `<details class="schedule-transfer"${preview || transfer || ocr || ocrText || google ? ' open' : ''}>
    <summary>นำเข้าตารางเรียน</summary>
    <label>เลือกไฟล์ CSV หรือ ICS<input data-import-classes type="file" accept=".csv,.ics,text/csv,text/calendar"></label>
    <p class="hint">CSV ใช้หัวตาราง title,date,start,end ส่วน ICS รองรับคาบครั้งเดียวและคาบรายสัปดาห์หลายวันตามเวลาของปฏิทินต้นฉบับ</p>
    <label>ภาษาในภาพ<select data-ocr-language><option value="tha"${ocrLang === 'tha' ? ' selected' : ''}>ภาษาไทย</option><option value="eng"${ocrLang === 'eng' ? ' selected' : ''}>English</option><option value="tha+eng"${ocrLang === 'tha+eng' ? ' selected' : ''}>ไทยและอังกฤษ</option></select></label>
    <label>อ่านตารางจากภาพ<input data-schedule-image type="file" accept="image/jpeg,image/png,image/webp"></label>
    <p class="hint">ครอบภาพให้เหลือหนึ่งวัน ภาพจะถูกอ่านบนอุปกรณ์นี้</p>
    ${ocr || calendarRequest ? `<button type="button" class="btn" data-cancel-import>ยกเลิก</button>` : ''}
    ${ocrText ? `<form data-ocr-review><label>วันที่ของคาบ<input name="day" type="date" value="${ocrDay || day}" required></label>
      <label>แก้ข้อความที่อ่านได้<textarea name="lines" data-ocr-lines data-k="ocr-lines" rows="6" maxlength="20000" required>${esc(ocrText)}</textarea></label>
      <p class="hint">หนึ่งคาบต่อบรรทัด เช่น 09:00 - 10:30 เคมี</p><button type="submit" class="btn">ตรวจรายการจากภาพ</button></form>` : ''}
    ${calendarClient ? `<div class="calendar-connect"><button class="btn" type="button" data-google-calendar ${preparingGoogle || calendarRequest ? 'disabled' : ''}>${google ? 'อ่านสัปดาห์ที่เลือกจาก Google Calendar' : 'เชื่อม Google Calendar'}</button><p class="hint">อ่านปฏิทินหลักของสัปดาห์ที่เลือก ต้องอนุญาตก่อนทุกครั้งที่เชื่อมต่อ</p></div>` : ''}
    <p role="status">${transfer}</p>
    ${preview && !preview.invalid ? `<form data-class-preview>
      <p>ตรวจรายการก่อนบันทึก เลือกเฉพาะคาบที่ต้องการ</p>
      <ul>${preview.periods.map(({ lesson: l }, i) => `<li><label><input type="checkbox" name="period" value="${i}"${selectedPeriods.has(i) ? ' checked' : ''}><span><b>${esc(l.title)}</b><small>${WHOLE.format(noon(l.day))} · ${l.start}–${l.end}${l.room ? ` · ${esc(l.room)}` : ''}${l.until ? ` · ถึง ${SHORT.format(noon(l.until))}` : ''}</small></span></label></li>`).join('')}</ul>
      <div class="row"><button type="button" class="btn" data-cancel-import>ยกเลิก</button><button type="submit" class="btn main">บันทึกคาบที่เลือก</button></div>
    </form>` : ''}
    </details>`;
  }
  function nextClass(s: Save, day: string): string {
    const clock = new Date();
    const time = `${String(clock.getHours()).padStart(2, '0')}:${String(clock.getMinutes()).padStart(2, '0')}`;
    const all = lessons(s.things);
    for (let i = 0; i <= 14; i++) {
      const date = plus(day, i), next = schedule(s.things, date, all).find((p) => i || p.end > time);
      if (next) return `<button class="tape next-class" type="button" data-day="${date}"><b>คาบถัดไป · ${esc(next.title)}</b><span>${SHORT.format(noon(date))} · ${next.start}–${next.end}</span></button>`;
    }
    return '';
  }
  function timetable(s: Save): string {
    const week = weekFor(s), current = week.find((x) => x.day === day)!;
    const original = lessons(s.things).filter((x) => occurs(x, day));
    const edit = (once ? current.periods : original).find((x) => x.id === editingLesson);
    const changed = original.filter((x) => s.things[exceptionKey(x.id, day)]?.v != null);
    const overview = `<details class="weekly"><summary>ตารางรายสัปดาห์</summary>
    ${week.map((x) => `<button type="button" data-day="${x.day}" aria-current="${x.day === day}"><b>${x.label}</b>${x.periods.map((p) => `<span>${p.start}–${p.end} · ${esc(p.title)} ${esc(p.room)}</span>`).join('')}</button>`).join('')}
    <div class="row"><button type="button" class="btn" data-export-week="png">PNG</button><button type="button" class="btn" data-export-week="ics">ICS</button><button type="button" class="btn" data-export-week="csv">CSV</button></div><p role="alert"></p></details>
    <button class="text" type="button" data-holiday aria-pressed="${current.holiday}">${current.holiday ? 'ยกเลิกวันหยุด' : 'กำหนดเป็นวันหยุด'}</button>`;
    if (current.holiday) return `<section class="lessons">${overview}${importing()}<p>วันหยุด ไม่มีคาบเรียน</p></section>`;
    return `<section class="lessons">${overview}${importing()}
    ${current.periods.map((x) => {
      const recurring = original.find((p) => p.id === x.id)?.repeat;
      return `<div class="lesson class-row"><span><b>${x.start} – ${x.end}</b> ${esc(x.title)}<small>${[x.room, x.building, x.teacher, x.credits != null ? `${x.credits} หน่วยกิต` : '', x.repeat === 14 ? 'สัปดาห์เว้นสัปดาห์' : x.repeat ? 'ทุกสัปดาห์' : ''].filter(Boolean).map((v) => esc(v!)).join(' · ')}</small></span>
      <div>${x.subject && s.subjects.some((p) => p.id === x.subject && !p.gone) ? `<button type="button" class="text" data-class-subject="${esc(x.subject)}">เริ่มโฟกัส</button>` : ''}${recurring ? `<button type="button" class="text" data-once="${x.id}">แก้เฉพาะวันนี้</button><button type="button" class="text" data-skip="${x.id}">งดคาบนี้</button>` : ''}
      <button type="button" class="text" data-edit-class="${x.id}">${recurring ? 'แก้ทั้งชุด' : 'แก้ไข'}</button><button type="button" class="text" data-remove-class="${x.id}">${recurring ? 'ลบทั้งชุด' : 'ลบคาบ'}</button></div></div>`;
    }).join('')}
    ${changed.map((x) => `<button type="button" class="text" data-revert="${x.id}">คืนคาบเดิม · ${esc(x.title)}</button>`).join('')}
<details${edit ? ' open' : ''}><summary>${edit ? 'แก้ไขคาบเรียน' : 'เพิ่มคาบเรียน'} · ${SHORT.format(noon(once ? day : edit?.day ?? day))}</summary>
<form data-lesson="${edit?.id ?? ''}">
<label>ชื่อวิชา<input name="title" required maxlength="80" value="${esc(edit?.title ?? '')}"></label>
<div><label>อาจารย์<input name="teacher" maxlength="80" value="${esc(edit?.teacher ?? '')}"></label><label>หน่วยกิต<input name="credits" type="number" step="0.01" min="0" max="100" value="${edit?.credits ?? ''}"></label></div>
<div><label>อาคาร<input name="building" maxlength="80" value="${esc(edit?.building ?? '')}"></label><label>ห้องเรียน<input name="room" maxlength="80" value="${esc(edit?.room ?? '')}"></label></div>
${s.subjects.some((x) => !x.gone) ? `<label>เชื่อมกับวิชา<select name="subject"><option value="">ไม่ระบุวิชา</option>${s.subjects.filter((x) => !x.gone).map((x) => `<option value="${esc(x.id)}"${x.id === edit?.subject ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : ''}
<div><label>เริ่ม<input name="start" type="time" required value="${edit?.start ?? '09:00'}"></label><label>สิ้นสุด<input name="end" type="time" required value="${edit?.end ?? '10:00'}"></label></div>
<select${edit && once ? ' hidden' : ''} name="repeat" aria-label="เรียนซ้ำ"><option value="0">ครั้งเดียว</option><option value="7"${edit?.repeat === 7 ? ' selected' : ''}>ทุกสัปดาห์</option><option value="14"${edit?.repeat === 14 ? ' selected' : ''}>สัปดาห์เว้นสัปดาห์</option></select>
${once && edit ? '' : `<label>วันสิ้นสุดคาบที่เรียนซ้ำ<input name="until" type="date" min="${edit?.day ?? day}" value="${edit?.until ?? ''}"></label>`}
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
    const parts: Record<Panel,string> = {
      tip: `${day === now ? `<p class="study-tip"><b>${esc(nameOfPal(s.pals))}</b> ${goal && min >= goal ? 'วันนี้ถึงเป้าแล้ว พักด้วยกันไหม' : done < jobs.length ? `วันนี้เหลือ ${jobs.length - done} งาน ลองเริ่มจาก “${esc(jobs.find(j => !doneOn(j, day))!.name)}” ไหม` : 'วันนี้อ่านอะไรด้วยกันดี'}</p><div class="study-links">${goal ? `<progress aria-label="โฟกัส" value="${Math.min(goal, min)}" max="${goal}"></progress>` : ''}<button type="button" class="text" popovertarget="${goal ? 'stats' : 'times'}">${goal ? 'สถิติ' : 'ตั้งเป้าหมายการอ่าน'}</button><button type="button" class="text" popovertarget="group">กลุ่มอ่าน</button><button type="button" class="text" data-tab="study">แฟลชการ์ดและเกรด</button></div>` : ''}`,
      exam: `${exam && day >= now ? `<button type="button" class="tape" data-tab="month" data-k="exam"><b>${esc(exam.name)}</b><span>${until(exam.day, now)}</span></button>` : ''}`,
      class: (day === now ? nextClass(s, now) : '') + timetable(s),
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
    const view = `<div class="pick task-layout" role="group" aria-label="มุมมองงาน"><button type="button" data-task-view="list" aria-pressed="${!board}" data-k="list">รายการงาน</button><button type="button" data-task-view="board" aria-pressed="${board}" data-k="board">กระดานงาน</button></div>`;
    const add = `<form class="new" data-new="some"><input data-k="new" type="text" maxlength="${MOST.name}" autocomplete="off" enterkeyhint="done" aria-label="งานใหม่" placeholder="เพิ่มงาน ยังไม่กำหนดวัน"><button class="btn main" type="submit">เพิ่ม</button></form>`;
    if (board) {
      const lanes = [
        ['ยังไม่ได้เริ่ม', some.filter((j) => !j.every.length && !j.done && !j.inProgress)],
        ['กำลังทำ', some.filter((j) => !j.every.length && !j.done && j.inProgress)],
        ['เสร็จแล้ว', some.filter((j) => !j.every.length && j.done).sort((a, b) => b.done - a.done)],
      ] as const;
      const repeat = some.filter((j) => j.every.length);
      return view + filter + `<div class="task-board">${lanes.map(([title, rows], index) => `<section><h3 class="part">${title} · ${rows.length}</h3>
      ${rows.length ? `<ul>${rows.map((j) => `<li><button type="button" class="text" data-open="${j.id}">${esc(j.name)}</button>
        <label><span class="sr">${`ย้ายงาน ${esc(j.name)}`}</span><select data-board-job="${j.id}" data-k="board-${j.id}">${lanes.map(([name], i) => `<option value="${i}"${i === index ? ' selected' : ''}>${name}</option>`).join('')}</select></label></li>`).join('')}</ul>` : '<p>ไม่มีงานในคอลัมน์นี้</p>'}</section>`).join('')}</div>
      ${repeat.length ? `<h3 class="part">ทำซ้ำ</h3>${lines(repeat, now, true)}` : ''}` + add;
    }
    const parts = groups(some, now).map(([g, list]) => (g === 'done'
      ? `<button type="button" class="fold" data-k="fold" data-fold aria-expanded="${all}">${GROUPS[g]} ${num(list.length)}${icon('plus')}</button>${all ? lines(list.slice(0, 60), now, true) : ''}`
      : `<h3 class="part">${GROUPS[g]}</h3>${lines(list, now, true)}`));
    return `${view}${filter}${parts.join('') || '<p class="none">ยังไม่มีงานของวิชานี้</p>'}${add}`;
  }

  function monthPage(): string {
    const s = h.save(), now = today(), d = noon(now), head = new Date(d.getFullYear(), d.getMonth() + months, 1, 12), firstDay = dayKey(head.getTime()), size = new Date(head.getFullYear(), head.getMonth() + 1, 0).getDate(), jobs = jobsOf(s.things), exams = examsOf(s.things), classes = lessons(s.things);
    const heads = WEEK.map((n) => `<span class="head">${NARROW.format(noon(plus(SUNDAY, n)))}</span>`), gap = '<span></span>'.repeat((head.getDay() + 6) % 7);
    const cells = Array.from({ length: size }, (_, i) => {
      const key = plus(firstDay, i), here = jobs.filter((j) => isFor(j, key)), exam = exams.find((e) => e.day === key), left = here.filter((j) => !doneOn(j, key));
      const periods = schedule(s.things, key, classes).length, holiday = s.things[holidayKey(key)]?.v === true;
      const dots = (left.length ? left : here).slice(0, 3).map((j) => `<i style="--c:${j.sub ? look(s.subjects, j.sub).color : '#b8aca0'}"></i>`).join('');
      return `<button type="button" data-k="c-${key}" data-day="${key}" class="${[key === now && 'now', exam && 'exam', here.length && !left.length && 'all'].filter(Boolean).join(' ')}" aria-label="${WHOLE.format(noon(key))}${exam ? ` ${esc(exam.name)}` : ''}${here.length ? ` ${left.length ? `เหลือ ${left.length} งาน` : 'เสร็จครบ'}` : ''}${periods ? ` · ${periods} คาบเรียน` : ''}${holiday ? ' · วันหยุด' : ''}">${i + 1}<span>${dots}${periods ? '<i class="class-dot"></i>' : holiday ? '<i class="holiday-dot"></i>' : ''}</span></button>`;
    });
    const list = exams.filter((e) => e.day >= now);
    return `<div class="when"><button type="button" data-k="m-" data-month="-1" aria-label="เดือนก่อน">ก่อน</button><h3>${MONTH.format(head)}</h3><button type="button" data-k="m+" data-month="1" aria-label="เดือนถัดไป">ถัดไป</button></div>
<div class="sheet-month">${heads.join('')}${gap}${cells.join('')}</div>
<h3 class="part">วันสำคัญ</h3>${list.length ? `<ul class="exams">${list.map((e) => `<li><button type="button" data-k="e-${e.id}" data-day="${e.day}"><b>${esc(e.name)}</b><small>${WHOLE.format(noon(e.day))}</small></button><span>${until(e.day, now)}</span><button type="button" class="close" data-exam="${e.id}" aria-label="ลบ${esc(e.name)}">${icon('close')}</button></li>`).join('')}</ul>` : '<p class="hint flat">ใส่วันสอบหรือวันส่งงานไว้ แล้วจะเห็นว่าเหลืออีกกี่วัน</p>'}
<form class="new exam-new" data-exam-new><input data-k="xn" name="name" type="text" maxlength="${MOST.exam}" autocomplete="off" aria-label="ชื่อวันสำคัญ" placeholder="เช่น สอบปลายภาค" required><input name="parts" type="number" min="1" max="20" placeholder="จำนวนบท (ไม่บังคับ)" aria-label="จำนวนบท (ไม่บังคับ)"><small>ระบุ 1–20 บทเพื่อเพิ่มงานอ่านและทบทวนก่อนสอบลงปฏิทิน</small>
<fieldset class="exam-days"><legend>วันที่สะดวกอ่านก่อนสอบ</legend>${WEEK.map((n) => `<label><input type="checkbox" name="available" value="${n}" checked><span>${NAMED.format(noon(plus(SUNDAY, n)))}</span></label>`).join('')}</fieldset><input data-k="xd" name="day" type="date" min="${now}" aria-label="วันที่" required><button class="btn main" type="submit">เพิ่ม</button><p role="alert" data-exam-error tabindex="-1"></p></form>`;
  }

  // Balance open work and class hours over the next week. The original date only changes on confirmation.
  function reschedule(s: Save, job: Job, today: string): string {
    const list = lessons(s.things), jobs = jobsOf(s.things);
    let best = plus(today, 1), lightest = Infinity;
    for (let i = 1; i <= 7; i++) {
      const day = plus(today, i);
      const minutes = (time: string): number => +time.slice(0, 2) * 60 + +time.slice(3);
      const classes = schedule(s.things, day, list).reduce((n, l) => n + minutes(l.end) - minutes(l.start), 0);
      const rounds = jobs.filter((j) => j.id !== job.id && isFor(j, day) && !doneOn(j, day)).reduce((n, j) => n + (j.want || 1), 0);
      const load = classes + rounds * s.settings.focus;
      if (load < lightest) { best = day; lightest = load; }
    }
    return best;
  }

  function jobPage(j: Job): string {
    const s = h.save(), now = today(), t = spentOf(s.log).get(j.id), subs = s.subjects.filter((x) => !x.gone || x.id === j.sub), soon = plus(now, 1), set = (d: string, name: string): string => `<button type="button" data-k="on-${d}" data-on="${d}" aria-pressed="${j.day === d}">${name}</button>`;
    const suggested = !j.done && !j.every.length && j.day && j.day < now ? reschedule(s, j, now) : '';
    return `<button type="button" class="text back" data-k="back" data-back>${icon('paw')}กลับ</button>
<div class="titled">${j.every.length ? '' : `<button type="button" class="box" role="checkbox" aria-checked="${j.done > 0}" aria-label="ทำเสร็จแล้ว" data-k="t-${j.id}" data-tick="${j.id}" style="--c:${look(s.subjects, j.sub).color}">${icon('check')}</button>`}<input data-k="name" data-name type="text" maxlength="${MOST.name}" autocomplete="off" enterkeyhint="done" aria-label="ชื่องาน" value="${esc(j.name)}"></div>
<ul class="steps">${j.steps.map((x, i) => `<li${x.ok ? ' class="done"' : ''}><button type="button" class="box small" role="checkbox" aria-checked="${x.ok}" aria-label="${esc(x.t)}" data-k="st-${i}" data-step="${i}">${icon('check')}</button><input data-k="sn-${i}" data-word="${i}" type="text" maxlength="${MOST.step}" autocomplete="off" enterkeyhint="done" aria-label="ข้อย่อย ${i + 1}" value="${esc(x.t)}"></li>`).join('')}</ul>
${j.steps.length < MOST.steps ? `<form class="new slim" data-steps><input data-k="step" type="text" maxlength="${MOST.step}" autocomplete="off" enterkeyhint="done" aria-label="ข้อย่อยใหม่" placeholder="แบ่งเป็นข้อย่อย"><button class="btn" type="submit" aria-label="เพิ่มข้อย่อย">${icon('plus')}</button></form>` : ''}
${subs.length ? `<h3 class="part">วิชา</h3><div class="wears" role="group" aria-label="วิชา">${subs.map((x) => `<button type="button" data-k="sub-${x.id}" data-sub="${x.id}" aria-pressed="${j.sub === x.id}" style="--c:${look(s.subjects, x.id).color}"><i class="swatch"></i>${esc(x.name)}</button>`).join('')}</div>` : ''}
<h3 class="part">${j.every.length ? 'เริ่มวันไหน' : 'ทำวันไหน'}</h3><div class="wears" role="group" aria-label="วัน">${set(now, 'วันนี้')}${set(soon, 'พรุ่งนี้')}${set('', 'ยังไม่กำหนด')}<label class="date-field" data-set="${j.day !== '' && j.day !== now && j.day !== soon}"><span>${j.day && j.day !== now && j.day !== soon ? SHORT.format(noon(j.day)) : 'เลือกวัน'}</span><input data-k="date" data-date type="date" value="${j.day}" aria-label="เลือกวัน"></label></div>
${suggested ? `<div class="reschedule"><p>แนะนำย้ายงานค้างไป ${WHOLE.format(noon(suggested))}</p><button type="button" class="btn" data-suggest-day="${suggested}">ใช้วันที่แนะนำ</button></div>` : ''}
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
    if (html !== was) { was = html; swap(body, html); }
    if (!dressing && tab === 'study' && !open) school.mount(body); else school.unmount();
  }
  /** Turn to another page. */
  function turn(next: { tab?: Tab; day?: string; job?: string | undefined }): void {
    const from = open ?? books.at;
    dressing = false; editingLesson = ''; stopImport(); books.reset(); school.reset();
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
    if (d.taskView) { board = d.taskView === 'board'; paint(); return; }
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

    if (d.googleCalendar !== undefined && calendarClient) {
      if (!google) {
        if (preparingGoogle) return;
        const turn = transferTurn;
        preparingGoogle = true; transfer = 'กำลังเตรียม Google Calendar'; paint();
        void gis().then((g) => {
          google = g.accounts.oauth2;
          if (turn === transferTurn) transfer = google ? 'กดอ่านสัปดาห์นี้เพื่อเลือกบัญชี Google' : 'เชื่อม Google Calendar ไม่สำเร็จ';
        }).catch(() => { if (turn === transferTurn) transfer = 'เชื่อม Google Calendar ไม่สำเร็จ'; }).finally(() => { preparingGoogle = false; paint(); });
        return;
      }
      if (calendarRequest) return;
      stopImport();
      const first = weekOf(day)[0]!, turn = transferTurn;
      const controller = new AbortController();
      calendarRequest = controller; transfer = 'รออนุญาตจาก Google';
      const finish = () => { if (turn === transferTurn) { calendarRequest = undefined; paint(); } };
      const fail = () => { if (turn === transferTurn) { transfer = 'เชื่อม Google Calendar ไม่สำเร็จ'; finish(); } };
      try {
        const client = google.initTokenClient({
          client_id: calendarClient, scope: CALENDAR_SCOPE, error_callback: fail,
          callback({ access_token }) {
            if (turn !== transferTurn) return;
            if (!access_token) { fail(); return; }
            transfer = 'กำลังอ่านตารางเรียน'; paint();
            const timeout = setTimeout(() => controller.abort(), 30_000);
            void fromCalendar(access_token, first, controller.signal).then((result) => {
              if (turn !== transferTurn) return;
              preview = result.periods.length ? result : undefined;
              preview?.periods.forEach((_, i) => selectedPeriods.add(i));
              transfer = `พบ ${result.periods.length} คาบ · ข้าม ${result.rejected} รายการที่ไม่รองรับ` + (result.limited ? ' · ปฏิทินมีรายการเกินขีดจำกัด' : '');
              finish();
            }).catch(fail).finally(() => clearTimeout(timeout));
          },
        });
        client.requestAccessToken(); paint();
      } catch { fail(); }
      return;
    }
    if (d.cancelImport !== undefined) { stopImport(); paint(); return; }
    if (d.classSubject) { box.hidePopover(); h.focusSubject(d.classSubject); return; }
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
    else if (d.week) { stopImport(); day = plus(day, +d.week); editingLesson = ''; paint(); }
    else if (d.month) { months += +d.month; paint(); }
    else if (b.hasAttribute('data-only')) { only = d.only || undefined; paint(); }
    else if (d.fold !== undefined) { all = !all; paint(); }
    else if (d.exam) { const x = examsOf(s.things).find((v) => v.id === d.exam)!; things(dropExam(s.things, x.id, now)); h.undo(`ลบ “${x.name}” แล้ว`, () => things(keepExam(h.save().things, x, Date.now()))); }
    else if (open) {
      const j = jobOf(s.things, open)!;
      if (d.step !== undefined) change(j.id, { steps: j.steps.map((x, i) => (i === +d.step! ? { ...x, ok: !x.ok } : x)) });
      if (d.sub !== undefined) change(j.id, { sub: j.sub === d.sub ? '' : d.sub });
      if (d.suggestDay && !j.done && !j.every.length && j.day && j.day < today()) change(j.id, { day: reschedule(s, j, today()) });
      if (d.on !== undefined) change(j.id, { day: d.on, ...(d.on === '' && { every: [] }) });
      if (d.every !== undefined) { const n = +d.every, next = j.every.includes(n) ? j.every.filter((x) => x !== n) : [...j.every, n].sort(); change(j.id, { every: next, done: 0, ...(next.length && !j.day && { day: today() }) }); }
      if (d.rank !== undefined) change(j.id, { rank: +d.rank });
      if (d.want) change(j.id, { want: Math.min(MOST.want, Math.max(0, j.want + +d.want)) });
    }
  });
  body.addEventListener('input', (e) => {
    const field = e.target;
    if (field instanceof HTMLTextAreaElement && field.hasAttribute('data-ocr-lines')) ocrText = field.value;
    if (field instanceof HTMLInputElement && field.name === 'day' && field.form?.hasAttribute('data-ocr-review')) ocrDay = field.value;
  });
  body.addEventListener('change', (e) => {
    const i = e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, d = i.dataset, j = open ? jobOf(h.save().things, open) : undefined, text = i.value.trim();
    if (tab === 'study' && i instanceof HTMLSelectElement && school.change(i)) return;
    if (i instanceof HTMLSelectElement && d.boardJob) {
      const s = h.save(), j = jobOf(s.things, d.boardJob), now = Date.now(), lane = Number(i.value);
      if (j && !j.gone && !j.every.length && [0, 1, 2].includes(lane)) {
        const { inProgress, ...base } = j;
        const next: Job = { ...base, ...(lane === 1 && { inProgress: true }), done: lane === 2 ? j.done || now : 0 };
        h.commit({ things: keep(s.things, next, now), ...(lane === 2 && s.job === j.id && s.timer.status === 'idle' && { job: '' }) });
      }
      return;
    }
    if (i instanceof HTMLInputElement && i.name === 'period' && i.form?.hasAttribute('data-class-preview')) {
      if (i.checked) selectedPeriods.add(Number(i.value));
      else selectedPeriods.delete(Number(i.value));
      return;
    }
    if (i instanceof HTMLSelectElement && d.ocrLanguage !== undefined) {
      if (i.value === 'tha' || i.value === 'eng' || i.value === 'tha+eng') ocrLang = i.value;
      return;
    }
    if (i instanceof HTMLInputElement && d.scheduleImage !== undefined) {
      const file = i.files?.[0];
      if (!file) return;
      stopImport();
      const controller = new AbortController(), turn = transferTurn;
      ocr = controller; ocrDay = day; transfer = 'กำลังอ่านภาพ'; paint();
      const timeout = setTimeout(() => controller.abort(), 120_000);
      const language = ocrLang;
      void import('../schedule-ocr').then(({ recognizeSchedule }) => recognizeSchedule(file, language, controller.signal, (ratio) => {
        const status = body.querySelector('.schedule-transfer > [role=status]');
        if (turn === transferTurn && status) status.textContent = `กำลังอ่านภาพ ${Math.round(ratio * 100)}%`;
      })).then((text) => {
        if (turn !== transferTurn) return;
        ocrText = text.trim().slice(0, 20_000);
        transfer = ocrText ? 'ตรวจวันที่และข้อความก่อนบันทึกคาบ' : 'ไม่พบข้อความที่อ่านได้ในภาพ';
      }).catch(() => {
        if (turn === transferTurn) transfer = 'อ่านภาพไม่ได้ ลองภาพ JPG, PNG หรือ WebP ไม่เกิน 10 MB';
      }).finally(() => { clearTimeout(timeout); if (turn === transferTurn) { ocr = undefined; paint(); } });
      return;
    }
    if (i instanceof HTMLInputElement && d.importClasses !== undefined) {
      const file = i.files?.[0];
      if (!file) return;
      stopImport();
      const turn = transferTurn;
      const ext = file.name.toLowerCase().split('.').at(-1);
      preview = undefined; selectedPeriods.clear();
      if (file.size > 500_000 || (ext !== 'csv' && ext !== 'ics')) {
        transfer = 'กรุณาเลือกไฟล์ CSV หรือ ICS ขนาดไม่เกิน 500 KB'; paint(); return;
      }
      transfer = 'กำลังอ่านตารางเรียน'; paint();
      void Promise.all([file.text(), import('../schedule-files')]).then(([text, { readSchedule }]) => {
        if (turn !== transferTurn) return;
        preview = readSchedule(text, ext);
        preview.periods.forEach((_, i) => selectedPeriods.add(i));
        transfer = preview.invalid ? 'อ่านรูปแบบไฟล์นี้ไม่ได้' : preview.periods.length ? `พบ ${preview.periods.length} คาบ · ข้าม ${preview.rejected} รายการที่ไม่รองรับ` : 'ไม่มีคาบเรียนที่นำเข้าได้';
        if (!preview.periods.length) preview = undefined;
        paint();
      }).catch(() => { if (turn === transferTurn) { transfer = 'อ่านรูปแบบไฟล์นี้ไม่ได้'; paint(); } });
      return;
    }
    if (tab === 'books' && !(i instanceof HTMLSelectElement) && books.change(i)) return;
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
    if (form.hasAttribute('data-ocr-review')) {
      const data = new FormData(form);
      ocrText = String(data.get('lines') ?? '').slice(0, 20_000);
      ocrDay = String(data.get('day') ?? '');
      const turn = transferTurn;
      void import('../schedule-files').then(({ readScheduleLines }) => {
        if (turn !== transferTurn) return;
        preview = readScheduleLines(ocrText, ocrDay);
        selectedPeriods.clear(); preview.periods.forEach((_, i) => selectedPeriods.add(i));
        transfer = preview.periods.length ? `พบ ${preview.periods.length} คาบ · ข้าม ${preview.rejected} บรรทัด` : 'ไม่พบคาบ ลองแก้เวลาและชื่อวิชา';
        if (!preview.periods.length) preview = undefined;
        paint();
      }).catch(() => { if (turn === transferTurn) { transfer = 'อ่านรูปแบบไฟล์นี้ไม่ได้'; paint(); } });
      return;
    }
    if (form.hasAttribute('data-class-preview')) {
      if (!preview) return;
      const selected = new Set(new FormData(form).getAll('period').map(Number));
      if (!selected.size) { form.querySelector('p')!.textContent = 'เลือกอย่างน้อยหนึ่งคาบ'; return; }
      const now = Date.now(), state = h.save().things, added: string[] = [], created: string[] = [];
      let next = state, conflicts = 0, count = Object.keys(state).length;
      for (const [i, { lesson, skipped }] of preview.periods.entries()) {
        if (!selected.has(i)) continue;
        if (count + skipped.length + 1 > LIMIT.count || collision(next, lesson, '') || lessons(next).some((other) =>
          lesson.day === other.day && lesson.title === other.title && lesson.start === other.start && lesson.end === other.end && lesson.repeat === other.repeat && lesson.until === other.until
        )) { conflicts++; continue; }
        const id = uid();
        next = put(next, 'lesson:' + id, lesson, now);
        created.push('lesson:' + id);
        for (const date of skipped) {
          const key = exceptionKey(id, date);
          next = put(next, key, false, now); created.push(key);
        }
        count += skipped.length + 1; added.push(id);
      }
      stopImport(); transfer = `บันทึก ${added.length} คาบ · ข้าม ${conflicts} คาบที่ซ้ำ ชน หรือพื้นที่ไม่พอ`;
      things(next); paint();
      if (added.length) h.undo(`นำเข้า ${added.length} คาบแล้ว`, () => {
        let current = h.save().things;
        const at = Date.now();
        for (const key of created) if (current[key]?.t === now) current = put(current, key, null, at);
        things(current);
      });
      return;
    }
    const field = form.querySelector('input')!, text = field.value.trim(), s = h.save(), now = Date.now();
    if (form.hasAttribute('data-lesson')) {
      const data = new FormData(form);
      const id = form.dataset.lesson, list = lessons(s.things), edit = list.find((x) => x.id === id);
      if (id && !edit) { editingLesson = ''; paint(); return; }
      const single = !!edit && once;
      const subject = data.get('subject');
      const repeat = single ? 0 : Number(data.get('repeat')), last = data.get('until');
      const lesson = { day: single ? day : edit?.day ?? day,
        ...(repeat && typeof last === 'string' && last && { until: last }),
        ...(typeof subject === 'string' && s.subjects.some((x) => x.id === subject && !x.gone) && { subject }),
        building: String(data.get('building') ?? '').trim(), teacher: String(data.get('teacher')).trim(), ...(data.get('credits') && { credits: Number(data.get('credits')) }), title: text, room: String(data.get('room')).trim(), start: data.get('start'), end: data.get('end'), repeat };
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
    if (form.dataset.examNew === undefined) field.value = '';
    if (form.dataset.newBook !== undefined) books.add(text);
    else if (form.dataset.new !== undefined) { const j = { ...blank(uid(), text, now), day: form.dataset.new === 'some' ? '' : day, sub: form.dataset.new === 'some' ? (only ?? '') : '' }; things(keep(s.things, j, now)); body.querySelector(`[data-k="o-${j.id}"]`)?.scrollIntoView({ block: 'nearest' }); }
    else if (form.dataset.examNew !== undefined) {
      const exam = form.querySelector<HTMLInputElement>('[type=date]')!.value;
      const data = new FormData(form), parts = Number(data.get('parts')), free = new Set(data.getAll('available').map(Number));
      if (parts && (exam <= today() || exam > plus(today(), 400))) {
        field.value = text;
        const date = form.querySelector<HTMLInputElement>('[type=date]')!;
        date.min = plus(today(), 1); date.max = plus(today(), 400);
        date.reportValidity();
        date.min = today(); date.removeAttribute('max');
        return;
      }
      if (parts && !Array.from({ length: Math.min(7, Math.ceil((Date.parse(exam) - Date.parse(today())) / 86_400_000)) }, (_, i) => plus(today(), i)).some((d) => free.has(weekday(d)))) {
        const p = form.querySelector<HTMLElement>('[data-exam-error]')!;
        p.textContent = 'เลือกวันที่สะดวกอย่างน้อยหนึ่งวันก่อนสอบ'; p.focus(); return;
      }
      let next = keepExam(s.things, { id: uid(), name: text, day: exam }, now);
      if (parts && exam > today()) {
        const plan = spread([{ name: text, parts, exam }], free, today());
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
    if ((e as ToggleEvent).newState !== 'open') { stopImport(); school.unmount(); if (document.activeElement instanceof HTMLElement && body.contains(document.activeElement)) document.activeElement.blur(); return; }
    editingLesson = ''; arranging = false; stopImport(); day = first?.date ?? today(); tab = first?.tab ?? 'day'; dressing = !!first?.dress; books.reset(); school.reset(); if (tab === 'books') { open = undefined; if (first?.job && bookOf(h.save().things, first.job)) books.open(first.job); } else open = first?.job; only = undefined; all = false; months = 0; first = undefined; was = ''; paint(true); body.scrollTop = 0;
  });
  const show = (at: NonNullable<typeof first>): void => { first = at; if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); };
  $('plan-dress').onclick = () => { dressing = !dressing; paint(); body.scrollTop = 0; };
  return { paint: () => paint(), open: (to = 'day', id) => show({ tab: to, ...(id && { job: id }) }), dress: () => show({ tab: 'day', dress: true }), date: (date) => show({ tab: 'day', date }), add: () => { show({ tab: 'day' }); body.querySelector<HTMLElement>('[data-new] input')?.focus(); } };
}
