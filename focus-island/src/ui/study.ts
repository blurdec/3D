import { cards, courses, gradeAverage, review, validCard, validCourse, type Course } from '../academic';
import { uid } from '../purse';
import { put, type Things } from '../things';
import { esc } from './dom';

export function study(save: () => Things, write: (s: Things) => void, today: () => string, paint: () => void, undo: (text: string, run: () => void) => void) {
  let revealed = '', editor = '';
  function courseForm(c?: Course & { id: string }): string {
    return `<form data-course="${c?.id ?? ''}">
      <label>ภาคเรียน<input name="term" required maxlength="40" value="${esc(c?.term ?? '')}" placeholder="เช่น 1/2569"></label>
      <label>ชื่อวิชา<input name="name" required maxlength="80" value="${esc(c?.name ?? '')}"></label>
      <div><label>หน่วยกิต<input name="credits" type="number" min="0.1" max="100" step="0.1" required value="${c?.credits ?? ''}"></label>
      <label>เกรด (เต็ม 4)<input name="grade" type="number" min="0" max="4" step="0.01" required value="${c?.grade ?? ''}"></label></div>
      <button type="submit" class="btn main">บันทึกเกรด</button>
      ${c ? '<button type="button" class="text" data-course-cancel>ยกเลิก</button>' : ''}
    </form>`;
  }
  function page(): string {
    const grades = courses(save()), flash = cards(save()), day = today();
    const due = flash.filter((c) => c.due <= day).sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
    const next = due[0], edit = grades.find((c) => c.id === editor), shown = next?.id === revealed;
    const terms = new Map<string, typeof grades>();
    for (const c of grades) { const group = terms.get(c.term) ?? []; group.push(c); terms.set(c.term, group); }
    return `<section class="lessons review-deck" aria-label="แฟลชการ์ด">
      <h3 class="part">แฟลชการ์ด</h3>
      ${next ? `<p role="status">เหลือ ${due.length} ใบที่ต้องทบทวนวันนี้</p><div class="review-card"><b>${esc(next.front)}</b>
      ${shown ? `<p>${esc(next.back)}</p><div class="row"><button type="button" class="btn" data-forgot="${next.id}">จำไม่ได้</button><button type="button" class="btn main" data-remember="${next.id}">จำได้</button></div>` : `<button type="button" class="btn" data-reveal="${next.id}">ดูคำตอบ</button>`}</div>` : '<p>วันนี้ไม่มีบัตรที่ต้องทบทวน</p>'}
      <details><summary>เพิ่มแฟลชการ์ด</summary><form data-new-flash>
      <label>คำถาม<input name="front" required maxlength="160"></label><label>คำตอบ<input name="back" required maxlength="280"></label>
      <button class="btn main" type="submit">บันทึกแฟลชการ์ด</button></form></details>
      ${flash.length ? `<details><summary>แฟลชการ์ดทั้งหมด</summary><ul>${flash.map((c) => `<li class="lesson"><span><b>${esc(c.front)}</b><small>${esc(c.back)}</small></span><button class="text" type="button" data-drop-flash="${c.id}">ลบ</button></li>`).join('')}</ul></details>` : ''}
    </section><section class="lessons grades" aria-label="ผลการเรียน"><h3 class="part">GPA รายเทอม</h3>
      ${[...terms].map(([term, rows]) => `<h4 class="part">${esc(term)} · GPA ${gradeAverage(rows.map((c) => [c.credits, c.grade]), 4)?.toFixed(2)}</h4><ul>${rows.map((c) => `<li class="lesson"><span><b>${esc(c.name)}</b><small>${c.credits} × ${c.grade.toFixed(2)}</small></span><button class="text" type="button" data-edit-course="${c.id}">แก้ไข</button><button class="text" type="button" data-drop-course="${c.id}">ลบ</button></li>`).join('')}</ul>`).join('')}
      ${edit ? courseForm(edit) : `<details><summary>เพิ่มเกรด</summary>${courseForm()}</details>`}
    </section>`;
  }
  function click(d: DOMStringMap): boolean {
    const id = d.reveal ?? d.remember ?? d.forgot;
    if (id) {
      const c = cards(save()).find((x) => x.id === id && x.due <= today());
      if (!c) return true;
      if (d.reveal) { revealed = id; paint(); }
      else if (revealed === id) { revealed = ''; write(put(save(), 'flash:' + id, review(c, today(), !!d.remember), Date.now())); }
      return true;
    }
    if (d.editCourse || d.courseCancel !== undefined) { editor = d.editCourse ?? ''; paint(); return true; }
    const drop = d.dropFlash ? 'flash:' + d.dropFlash : d.dropCourse ? 'course:' + d.dropCourse : '';
    if (!drop) return false;
    const previous = save()[drop]?.v;
    if (previous) {
      editor = '';
      write(put(save(), drop, null, Date.now()));
      undo('ลบรายการแล้ว', () => { if (save()[drop]?.v === null) write(put(save(), drop, previous, Date.now())); });
    }
    return true;
  }
  function submit(form: HTMLFormElement): boolean {
    const data = new FormData(form), text = (k: string): string => String(data.get(k) ?? '').trim();
    if (form.dataset.newFlash !== undefined) {
      const card = { front: text('front'), back: text('back'), box: 0, due: today() };
      if (validCard(card)) { form.reset(); write(put(save(), 'flash:' + uid(), card, Date.now())); }
      return true;
    }
    if (form.dataset.course !== undefined) {
      const course = { term: text('term'), name: text('name'), credits: Number(text('credits')), grade: Number(text('grade')) };
      const id = form.dataset.course;
      if (text('grade') && validCourse(course) && (!id || courses(save()).some((c) => c.id === id))) {
        form.reset(); editor = ''; write(put(save(), 'course:' + (id || uid()), course, Date.now()));
      }
      return true;
    }
    return false;
  }
  return { page, click, submit, reset() { revealed = editor = ''; } };
}
