import { collision, exceptionKey, lessons } from '../classes';
import { CALENDAR_SCOPE, calendarClient, fromCalendar } from '../google-calendar';
import { uid } from '../purse';
import { readSchedule, readScheduleLines, type ScheduleFile } from '../schedule-files';
import type { OcrLanguage } from '../schedule-ocr';
import { put, type Things } from '../things';
import { esc } from './dom';
import { gis } from './google';

/** One preview for files, recognized text and calendar results. Only checked lessons are written. */
export function scheduleImport(host: HTMLElement, current: () => Things, save: (next: Things) => void, day: string, monday: string): void {
  const box = document.createElement('dialog');
  box.className = 'schedule-import';
  box.setAttribute('aria-labelledby', 'schedule-import-title');
  box.innerHTML = `<h2 id="schedule-import-title">นำเข้าตารางเรียน</h2>
    <label class="field">เลือกไฟล์ CSV หรือ ICS<input type="file" data-schedule-file accept=".csv,.ics,text/calendar,text/csv"></label>
    <details><summary>อ่านจากรูปภาพ</summary><label class="field">ภาษาบนภาพ<select data-language><option value="tha+eng">ไทยและอังกฤษ</option><option value="tha">ไทย</option><option value="eng">อังกฤษ</option></select></label>
    <p>ใช้ภาพตารางหนึ่งวัน อ่านและแก้ข้อความก่อนบันทึก</p><label class="field">เลือกรูป<input type="file" data-schedule-image accept="image/png,image/jpeg,image/webp"></label>
    <label class="field">วันที่ของตาราง<input type="date" data-ocr-date value="${esc(day)}"></label>
    <label class="field">ข้อความที่อ่านได้<textarea data-ocr-text rows="4"></textarea></label><button type="button" class="btn" data-ocr-preview>ตรวจคาบจากข้อความ</button></details>
    ${calendarClient ? '<button type="button" class="btn" data-calendar-import>อ่านสัปดาห์นี้จาก Google Calendar</button>' : ''}
    <p role="status" data-import-status></p><div data-import-preview></div>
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
  function preview(value: ScheduleFile): void {
    result = value;
    status.textContent = value.invalid ? 'อ่านไฟล์นี้ไม่ได้ ตรวจชนิดไฟล์แล้วลองอีกครั้ง' : `พบ ${value.periods.length} คาบ ข้าม ${value.rejected} รายการ`;
    list.innerHTML = value.periods.map(({ lesson: l }, i) => `<label><input type="checkbox" data-period value="${i}" checked><span><b>${esc(l.title)}</b><small>${l.day} · ${l.start}–${l.end} ${esc(l.room)}</small></span></label>`).join('');
    add.disabled = !value.periods.length;
  }
  list.onchange = () => { add.disabled = !list.querySelector(':checked'); };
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
  box.querySelector<HTMLInputElement>('[data-schedule-image]')!.onchange = async (event) => {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const operation = start();
    text.value = ''; status.textContent = 'กำลังอ่านภาพในเครื่อง';
    try {
      const { recognizeSchedule } = await import('../schedule-ocr');
      const lang = box.querySelector<HTMLSelectElement>('[data-language]')!.value as OcrLanguage;
      const value = await recognizeSchedule(file, lang, operation.signal, () => {});
      if (!operation.signal.aborted) { text.value = value; status.textContent = 'ตรวจข้อความแล้วกดตรวจคาบจากข้อความ'; }
    } catch { if (!operation.signal.aborted) status.textContent = 'อ่านรูปไม่ได้ ลองใช้ภาพที่ชัดขึ้น'; }
  };
  box.querySelector<HTMLButtonElement>('[data-ocr-preview]')!.onclick = () => { start(); preview(readScheduleLines(text.value, date.value)); };
  const calendar = box.querySelector<HTMLButtonElement>('[data-calendar-import]');
  if (calendar) {
    calendar.onclick = async () => {
      const operation = start();
      calendar.disabled = true;
      try {
        const oauth = (await gis()).accounts.oauth2;
        if (operation.signal.aborted) return;
        if (!oauth) throw new Error('calendar unavailable');
        // A fresh click keeps the consent popup within a user gesture after GIS finishes loading.
        status.textContent = 'กดอ่านสัปดาห์นี้อีกครั้งเพื่อเลือกบัญชี';
        calendar.onclick = () => {
          const reading = start();
          calendar.disabled = true;
          const failed = () => {
            if (!reading.signal.aborted) { calendar.disabled = false; status.textContent = 'เชื่อม Google Calendar ไม่สำเร็จ'; }
          };
          const done = (value: Awaited<ReturnType<typeof fromCalendar>>) => {
            if (!reading.signal.aborted) { calendar.disabled = false; preview(value); }
          };
          try {
            oauth.initTokenClient({
              client_id: calendarClient, scope: CALENDAR_SCOPE, error_callback: failed,
              callback({ access_token }) {
                if (!access_token) { failed(); return; }
                if (reading.signal.aborted) return;
                void fromCalendar(access_token, monday, AbortSignal.any([reading.signal, AbortSignal.timeout(30_000)])).then(done, failed);
              },
            }).requestAccessToken();
          } catch { failed(); }
        };
      } catch { if (!operation.signal.aborted) status.textContent = 'เชื่อม Google Calendar ไม่สำเร็จ'; }
      finally { calendar.disabled = false; }
    };
  }
  add.onclick = () => {
    if (!result) return;
    let next = current(), kept = 0, skipped = 0;
    const now = Date.now();
    const checked = Array.from(list.querySelectorAll<HTMLInputElement>('input:checked'));
    for (const field of checked) {
      const item = result.periods[Number(field.value)];
      if (!item) continue;
      const l = item.lesson;
      if (lessons(next).some((x) => x.day === l.day && x.start === l.start && x.end === l.end && x.title === l.title) || collision(next, l, '')) { skipped++; continue; }
      const id = uid();
      next = put(next, 'lesson:' + id, l, now);
      for (const day of item.skipped) next = put(next, exceptionKey(id, day), false, now);
      kept++;
    }
    if (kept) save(next);
    result = undefined; list.replaceChildren(); add.disabled = true;
    status.textContent = `เพิ่มแล้ว ${kept} คาบ ข้ามคาบซ้ำหรือชนกัน ${skipped} คาบ`;
  };
  box.showModal();
}
