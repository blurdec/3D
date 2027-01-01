import { collision, exceptionKey, lessons, validLesson } from '../classes';
import { CALENDAR_SCOPE, calendarClient, fromCalendar } from '../google-calendar';
import { uid } from '../purse';
import { readSchedule, readScheduleGrid, readScheduleLines, type ScheduleFile } from '../schedule-files';
import { readScheduleBoxes } from '../schedule-cells';
import type { OcrLanguage } from '../schedule-ocr';
import { put, type Things } from '../things';
import { broke } from '../faults';
import { esc } from './dom';
import { gis } from './google';

/** One preview for files, recognized text and calendar results. Only checked lessons are written. */
export function scheduleImport(host: HTMLElement, current: () => Things, save: (next: Things) => void, day: string, monday: string): void {
  const box = document.createElement('dialog');
  box.className = 'schedule-import';
  box.setAttribute('aria-labelledby', 'schedule-import-title');
  box.innerHTML = `<h2 id="schedule-import-title" tabindex="-1" autofocus>นำเข้าตารางเรียน</h2>
    <p class="hint">ถ่ายรูปหรือเลือกรูปตารางเรียน ได้ทั้งตารางแบบช่อง (วันอยู่ซ้าย เวลาอยู่บน) และแบบบรรทัด เช่น “จันทร์ 09:00-10:30 คณิต” ถ่ายตรงๆ ให้เห็นแถวเวลา แล้วตรวจแก้ก่อนเพิ่ม รูปอ่านในเครื่องนี้ ไม่ถูกส่งออกไป</p>
    <div class="scan"><label class="btn main">ถ่ายรูปตาราง<input type="file" data-schedule-image accept="image/png,image/jpeg,image/webp" capture="environment"></label>
    <label class="btn">เลือกรูปในเครื่อง<input type="file" data-schedule-image accept="image/png,image/jpeg,image/webp"></label></div>
    <p role="status" data-import-status></p><div data-import-preview></div>
    <details><summary>ตั้งค่าการอ่านรูป</summary><label class="field">ภาษาบนภาพ<select data-language><option value="tha+eng">ไทยและอังกฤษ</option><option value="tha">ไทย</option><option value="eng">อังกฤษ</option></select></label>
    <label class="field">วันที่ของตาราง (ใช้เมื่อในรูปไม่มีชื่อวัน)<input type="date" data-ocr-date value="${esc(day)}"></label></details>
    <details><summary>ข้อความที่อ่านได้</summary><label class="field">แก้แล้วกดตรวจอีกครั้ง<textarea data-ocr-text rows="5"></textarea></label><button type="button" class="btn" data-ocr-preview>ตรวจคาบจากข้อความ</button></details>
    <div class="other"><p class="hint">หรือนำเข้าจากที่อื่น</p><label class="btn">เลือกไฟล์ CSV หรือ ICS<input type="file" data-schedule-file accept=".csv,.ics,text/calendar,text/csv"></label>
    ${calendarClient ? '<button type="button" class="btn" data-calendar-import>อ่านสัปดาห์นี้จาก Google Calendar</button><p role="status" data-calendar-status></p>' : ''}</div>
    <div class="row"><button type="button" class="btn" data-import-close>ปิด</button><button type="button" class="btn main" data-import-save disabled>เพิ่มคาบที่เลือก</button></div>`;
  if (!host.matches(':popover-open') || host.querySelector('dialog.schedule-import')) return;
  host.append(box);
  const status = box.querySelector<HTMLElement>('[data-import-status]')!, list = box.querySelector<HTMLElement>('[data-import-preview]')!;
  const text = box.querySelector<HTMLTextAreaElement>('[data-ocr-text]')!, date = box.querySelector<HTMLInputElement>('[data-ocr-date]')!;
  const add = box.querySelector<HTMLButtonElement>('[data-import-save]')!;
  let result: ScheduleFile | undefined, active: AbortController | undefined;
  const start = (): AbortController => {
    active?.abort();
    active = new AbortController();
    result = undefined; list.replaceChildren(); add.disabled = true;
    return active;
  };
  /** `weekly` asks whether these repeat: a picture of a timetable does not say. */
  function preview(value: ScheduleFile, weekly = false, calendarWeek = false): void {
    result = value;
    const n = value.periods.length, out = value.rejected;
    status.textContent = value.invalid ? 'อ่านไฟล์นี้ไม่ได้ ตรวจชนิดไฟล์แล้วลองอีกครั้ง'
      : calendarWeek ? `จาก Google Calendar สัปดาห์นี้ พบ ${n} คาบ ข้าม ${out} รายการที่เป็นกิจกรรมทั้งวันหรือข้ามวัน`
      : `พบ ${n} คาบ ข้าม ${out} รายการ`;
    list.innerHTML = value.periods.map(({ lesson: l }, i) => `<div class="period" role="group" data-row="${i}"><label class="keep"><input type="checkbox" data-period value="${i}" checked> เพิ่มคาบนี้</label>${value.periods[i]!.guess ? '<p class="guess">เวลาประมาณจากตำแหน่งช่อง ตรวจอีกครั้ง</p>' : ''}
<label class="field">ชื่อวิชา<input data-f="title" maxlength="80" value="${esc(l.title)}"></label><label class="field">วันที่<input type="date" data-f="day" value="${esc(l.day)}"></label>
<div class="times"><label class="field">เริ่ม<input type="time" data-f="start" value="${esc(l.start)}"></label><label class="field">สิ้นสุด<input type="time" data-f="end" value="${esc(l.end)}"></label></div>
<label class="field">ห้อง<input data-f="room" maxlength="80" value="${esc(l.room)}"></label></div>`).join('');
    if (weekly && value.periods.length) list.insertAdjacentHTML('afterbegin', '<label class="keep"><input type="checkbox" data-weekly checked> เรียนแบบนี้ทุกสัปดาห์</label>');
    add.disabled = !value.periods.length;
    status.scrollIntoView({ block: 'nearest' });
  }
  list.onchange = () => { add.disabled = !list.querySelector('[data-period]:checked'); };
  box.querySelector<HTMLButtonElement>('[data-import-close]')!.onclick = () => box.close();
  box.onclose = () => { active?.abort(); box.remove(); };
  box.querySelector<HTMLInputElement>('[data-schedule-file]')!.onchange = async (event) => {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const operation = start(), format = file.name.toLowerCase().endsWith('.ics') ? 'ics' : 'csv';
    try {
      if (file.size > 2_000_000) throw new Error('file too large');
      const parsed = readSchedule(await file.text(), format);
      if (!operation.signal.aborted) preview(parsed);
    } catch { if (!operation.signal.aborted) status.textContent = 'อ่านไฟล์นี้ไม่ได้ ตรวจชนิดไฟล์แล้วลองอีกครั้ง'; }
  };
  const read = async (input: HTMLInputElement): Promise<void> => {
    const file = input.files?.[0];
    // So that taking the same picture again is noticed.
    input.value = '';
    if (!file) return;
    const operation = start();
    text.value = ''; status.textContent = 'กำลังอ่านภาพในเครื่อง';
    try {
      const { recognizeSchedule } = await import('../schedule-ocr');
      const lang = box.querySelector<HTMLSelectElement>('[data-language]')!.value as OcrLanguage;
      const value = await recognizeSchedule(file, lang, operation.signal, (n) => { status.textContent = `กำลังอ่านภาพในเครื่อง ${Math.round(n * 100)}%`; },
        (boxes) => !!readScheduleBoxes(boxes, date.value), (t) => readScheduleLines(t, date.value).periods.length > 0);
      if (operation.signal.aborted) return;
      text.value = value.text;
      const lines = readScheduleLines(value.text, date.value);
      const found = value.boxes ? readScheduleBoxes(value.boxes, date.value) : lines.periods.length ? lines : readScheduleGrid(value.words, date.value);
      if (found) preview(found, true);
      else { status.textContent = 'ยังอ่านคาบเรียนไม่เจอ แก้ข้อความด้านล่างให้เป็นบรรทัดละคาบ หรือถ่ายใหม่ให้ชัด'; text.closest('details')!.open = true; }
    } catch { if (!operation.signal.aborted) status.textContent = 'อ่านรูปไม่ได้ ลองใช้ภาพที่ชัดขึ้น'; }
  };
  for (const input of box.querySelectorAll<HTMLInputElement>('[data-schedule-image]')) input.onchange = () => void read(input);
  box.querySelector<HTMLButtonElement>('[data-ocr-preview]')!.onclick = () => { start(); preview(readScheduleLines(text.value, date.value), true); };
  const calendar = box.querySelector<HTMLButtonElement>('[data-calendar-import]');
  if (calendar) {
    const near = box.querySelector<HTMLElement>('[data-calendar-status]')!;
    /** What went wrong, next to the button, and told to the office in our own words: Google's answer names nobody. */
    const failed = (why: string): void => {
      calendar.disabled = false;
      near.textContent = why === 'popup_failed_to_open' ? 'เบราว์เซอร์ไม่ให้เปิดหน้าต่าง Google กดปุ่มอีกครั้ง หรืออนุญาตป๊อปอัปของเว็บนี้'
        : why === 'popup_closed' ? 'หน้าต่าง Google ปิดก่อนเสร็จ ถ้า Google แจ้งว่าบล็อกการเข้าถึง แปลว่าบัญชีนี้ยังไม่ได้รับอนุญาตให้ใช้กับ Palisle'
        : why === 'access_denied' ? 'ยังไม่ได้อนุญาตให้อ่านปฏิทิน กดอีกครั้ง แล้วติ๊กช่องดูกิจกรรมในปฏิทิน'
        : /accessNotConfigured|SERVICE_DISABLED/.test(why) ? 'ฝั่ง Palisle ยังไม่ได้เปิดใช้ Google Calendar แจ้งผู้ดูแลได้เลย'
        : why === 'gsi' ? 'เปิดระบบของ Google ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง' : 'เชื่อม Google Calendar ไม่สำเร็จ ลองอีกครั้ง';
      near.scrollIntoView({ block: 'nearest' });
      if (why !== 'popup_closed' && why !== 'gsi') broke(new Error('Google Calendar: ' + why));
    };
    const ask = (oauth: NonNullable<Awaited<ReturnType<typeof gis>>['accounts']['oauth2']>): void => {
      const reading = start();
      calendar.disabled = true; near.textContent = 'เลือกบัญชีในหน้าต่าง Google';
      const wrong = (why: string): void => { if (!reading.signal.aborted) failed(why); };
      try {
        oauth.initTokenClient({
          client_id: calendarClient, scope: CALENDAR_SCOPE, include_granted_scopes: false, error_callback: (e) => wrong(e?.type ?? 'unknown'),
          callback({ access_token, error, scope }) {
            if (!access_token) { wrong(error ?? 'no token'); return; }
            // Google lets people leave the box for the calendar empty and still go on.
            if (scope !== undefined && !scope.split(' ').includes(CALENDAR_SCOPE)) { wrong('access_denied'); return; }
            if (reading.signal.aborted) return;
            near.textContent = 'กำลังอ่านปฏิทิน';
            void fromCalendar(access_token, monday, AbortSignal.any([reading.signal, AbortSignal.timeout(30_000)])).then((value) => {
              if (reading.signal.aborted) return;
              calendar.disabled = false;
              near.textContent = value.periods.length ? '' : 'อ่านปฏิทินหลักได้แล้ว แต่สัปดาห์ที่เปิดอยู่ไม่มีรายการที่มีเวลา ลองเลื่อนไปสัปดาห์ที่มีเรียน';
              preview(value, false, true);
              if (value.limited) status.append(' ', 'รายการเยอะเกินขีดจำกัด แสดงเฉพาะคาบที่อ่านได้ในครั้งนี้');
              if (!value.periods.length) near.scrollIntoView({ block: 'nearest' });
            }, (e: unknown) => wrong(e instanceof Error ? e.message : 'unknown'));
          },
        }).requestAccessToken();
      } catch { wrong('request'); }
    };
    let google: Awaited<ReturnType<typeof gis>> | undefined;
    calendar.onclick = async () => {
      if (google?.accounts.oauth2) { ask(google.accounts.oauth2); return; }
      calendar.disabled = true; near.textContent = 'กำลังเปิด Google';
      try { google = await gis(); } catch { failed('gsi'); return; }
      calendar.disabled = false;
      if (!box.isConnected) return;
      if (!google.accounts.oauth2) { failed('no oauth2'); return; }
      // The browser only lets a window open soon after a tap. When Google took too long, one more is needed.
      if (navigator.userActivation?.isActive) { ask(google.accounts.oauth2); return; }
      near.textContent = 'พร้อมแล้ว กดปุ่มอีกครั้งเพื่อเลือกบัญชี';
    };
  }
  add.onclick = () => {
    if (!result) return;
    let next = current(), kept = 0, skipped = 0, wrong = 0;
    const now = Date.now(), weekly = !!list.querySelector<HTMLInputElement>('[data-weekly]')?.checked;
    for (const row of list.querySelectorAll<HTMLElement>('[data-row]')) {
      const item = result.periods[Number(row.dataset.row)];
      if (!item || !row.querySelector<HTMLInputElement>('[data-period]')!.checked) continue;
      const field = (name: string): string => row.querySelector<HTMLInputElement>(`[data-f="${name}"]`)!.value.trim();
      const l = { ...item.lesson, title: field('title'), day: field('day'), start: field('start'), end: field('end'), room: field('room'), ...(weekly && { repeat: 7 as const }) };
      if (!validLesson(l)) { wrong++; row.classList.add('wrong'); continue; }
      if (lessons(next).some((x) => x.day === l.day && x.start === l.start && x.end === l.end && x.title === l.title) || collision(next, l, '')) { skipped++; continue; }
      const id = uid();
      next = put(next, 'lesson:' + id, l, now);
      for (const day of item.skipped) next = put(next, exceptionKey(id, day), false, now);
      kept++;
    }
    // Nothing is lost when one row is wrong: it stays on the screen to be put right.
    if (wrong) { status.textContent = `ตรวจชื่อวิชา วันที่ และเวลาของ ${wrong} คาบที่มีกรอบแดง แล้วกดเพิ่มอีกครั้ง`; if (!kept) return; }
    if (kept) save(next);
    if (wrong) { for (const row of list.querySelectorAll<HTMLElement>('[data-row]:not(.wrong)')) row.remove(); return; }
    result = undefined; list.replaceChildren(); add.disabled = true;
    status.textContent = `เพิ่มแล้ว ${kept} คาบ ข้ามคาบซ้ำหรือชนกัน ${skipped} คาบ`;
  };
  box.showModal();
}
