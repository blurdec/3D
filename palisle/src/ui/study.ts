import { matchesAnswer, transcript, cards, decks, courses, gradeAverage, readCards, review, validCard, validCourse, type Course } from '../academic';
import type { Subject } from '../save';
import { loadFlashImage, saveFlashImage } from '../flash-images';
import { uid } from '../purse';
import { put, type Things } from '../things';
import { look } from './charts';
import { esc } from './dom';

export function study(save: () => Things, write: (s: Things) => void, today: () => string, paint: () => void, undo: (text: string, run: () => void) => void, subjects: () => readonly Subject[], withPal: (ids: string[], title: string) => void) {
  let urls: string[] = [], generation = 0;
  let sheet: HTMLElement | undefined, full = false;
  addEventListener('flashpictures', (e) => { const d = (e as CustomEvent<{ full: boolean; came: number }>).detail; full = d.full; if (d.came && sheet?.isConnected) pictures(sheet); });
  function release(): void { urls.forEach((url) => URL.revokeObjectURL(url)); urls = []; generation++; }
  function pictures(root: HTMLElement): void {
    release(); sheet = root;
    const render = generation;
    root.querySelectorAll<HTMLImageElement>('[data-flash-picture]').forEach(async (img) => {
      try {
        const blob = await loadFlashImage(img.dataset.flashPicture!);
        if (render !== generation || !img.isConnected || !blob) return;
        const url = URL.createObjectURL(blob);
        urls.push(url); img.src = url; img.hidden = false;
      } catch { /* Keep the original text usable when local storage is unavailable. */ }
    });
  }
  const picture = (id: string): string => `<img class="flash-picture" data-flash-picture="${esc(id)}" alt="ภาพประกอบคำถาม" hidden>`;
  let revealed = '', editor = '', selected = 'all';
  const deckFor = (item: {deck?:string}) => decks(save()).some(d => d.id===item.deck) ? item.deck! : '';
  const filtered = () => cards(save()).filter(c => selected === 'all' || deckFor(c) === selected);
  const options = (value: string) => [ {id:'',name:'ไม่อยู่ในสำรับ'}, ...decks(save()) ].map(d =>
    `<option value="${d.id}"${value===d.id ? ' selected' : ''}>${esc(d.name)}</option>`).join('');

  /** The subject a deck belongs to, if it is still there. */
  const subjectOf = (deck: string): Subject | undefined => subjects().find((s) => !s.gone && s.id === save()['flashsub:' + deck]?.v);
  let imported = '';
  /** The decks, each under its subject. Inside one of them: its name and the way back. */
  function groups(): string {
    const every = decks(save()), all = cards(save()), now = today();
    if (selected !== 'all') return `<div class="deck-open"><h4>${selected ? esc(every.find((d) => d.id === selected)?.name ?? '') : 'ไม่อยู่ในสำรับ'}</h4><button type="button" class="btn" data-deck="all">ดูทุกสำรับ</button></div>`;
    if (!every.length) return '';
    const row = (id: string, name: string): string => {
      const mine = all.filter((c) => deckFor(c) === id), due = mine.filter((c) => c.due <= now).length;
      return `<li><button type="button" data-deck="${id}"><b>${name}</b><small>${mine.length} ใบ</small>${due ? `<i>ทบทวน ${due}</i>` : ''}</button></li>`;
    };
    const bySubject = subjects().flatMap((s) => { const mine = every.filter((d) => subjectOf(d.id)?.id === s.id); return mine.length ? [[esc(s.name), look(subjects(), s.id).color, mine] as const] : []; });
    const rest = every.filter((d) => !subjectOf(d.id)), loose = all.some((c) => !deckFor(c));
    return `<div class="deck-groups">${bySubject.map(([name, color, mine]) => `<section style="--c:${color}"><h4>${name}</h4><ul>${mine.map((d) => row(d.id, esc(d.name))).join('')}</ul></section>`).join('')}
      ${rest.length || loose ? `<section>${bySubject.length ? '<h4>ไม่ผูกกับวิชา</h4>' : ''}<ul>${rest.map((d) => row(d.id, esc(d.name))).join('')}${loose ? row('', 'ไม่อยู่ในสำรับ') : ''}</ul></section>` : ''}</div>`;
  }
  /** The way in to going over them with the companion: what is due, or all of them when nothing is. */
  function together(): string {
    const all = filtered(), due = all.filter((c) => c.due <= today()), box = (from: number, to: number) => all.filter((c) => c.box >= from && c.box <= to).length;
    if (!all.length) return '';
    return `<button type="button" class="btn main wide" data-with-pal>${due.length ? `ทบทวนกับน้อง ${due.length} ใบ` : 'ฝึกกับน้องอีกรอบ'}</button>
      <dl class="card-sums"><div><dt>ทั้งหมด</dt><dd>${all.length}</dd></div><div><dt>ใหม่</dt><dd>${box(0, 0)}</dd></div><div><dt>กำลังจำ</dt><dd>${box(1, 3)}</dd></div><div><dt>แม่นแล้ว</dt><dd>${box(4, 4)}</dd></div></dl>`;
  }
  let quiz = '', feedback = '', quizBack = '', right = 0, tried = 0;
  function practice(): string {
    const all = filtered(), missed = all.filter((c) => save()['miss:' + c.id]?.v === true);
    const current = all.find((c) => c.id === quiz);
    if (!all.length) return '';
    const score = tried ? `<p role="status">ตอบถูก ${right} จาก ${tried}</p>` : '';
    if (current) return `<div class="review-card">${score}<b>${esc(current.front)}</b>${picture(current.id)}
      ${feedback ? `<p role="status">${feedback}</p><p>${esc(quizBack)}</p><button class="btn main" type="button" data-next-quiz>ข้อต่อไป</button>` :
        `<form data-answer="${current.id}"><label>คำตอบ<input name="answer" autocomplete="off" required maxlength="280"></label><button class="btn main">ตรวจคำตอบ</button></form>`}
      <button class="text" type="button" data-stop-quiz>จบแบบทดสอบ</button></div>`;
    return `${score}<div class="quiz-actions"><button type="button" class="btn" data-quiz="all">ทำแบบทดสอบ</button>
      ${missed.length ? `<button type="button" class="btn" data-quiz="miss">ทบทวนข้อผิด ${missed.length} ใบ</button>` : ''}</div>`;
  }
  let queue: string[] = [];
  function advance(): void {
    feedback = quizBack = '';
    const ids = new Set(cards(save()).map((x) => x.id));
    do { quiz = queue.shift() ?? ''; } while (quiz && !ids.has(quiz));
    paint();
  }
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
    const grades = courses(save()), flash = filtered(), day = today();
    const total = transcript(grades);
    const due = flash.filter((c) => c.due <= day).sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
    const next = due[0], edit = grades.find((c) => c.id === editor), shown = next?.id === revealed;
    const terms = new Map<string, typeof grades>();
    for (const c of grades) { const group = terms.get(c.term) ?? []; group.push(c); terms.set(c.term, group); }
    return `<section class="lessons review-deck" aria-label="แฟลชการ์ด">
      <h3 class="part">แฟลชการ์ด</h3>
      ${groups()}
      ${together()}
      <details><summary>จัดการสำรับ</summary><form data-new-deck><label>ชื่อสำรับ<input name="deckName" maxlength="48" required value="${esc(decks(save()).find(d=>d.id===selected)?.name??'')}"></label>
      <label>วิชา<select name="subject"><option value="">ไม่ผูกกับวิชา</option>${subjects().filter((s) => !s.gone).map((s) => `<option value="${s.id}"${subjectOf(selected)?.id === s.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      <button class="btn" name="addDeck" value="yes">เพิ่มสำรับ</button>
      ${decks(save()).some(d=>d.id===selected) ? '<button class="btn" name="renameDeck" value="yes">เปลี่ยนชื่อสำรับ</button><button class="text" type="button" data-remove-deck>ลบสำรับโดยเก็บบัตรไว้</button>' : ''}</form></details>
      ${practice()}
      ${quiz && flash.some((c) => c.id === quiz) ? '' : next ? `<p role="status">เหลือ ${due.length} ใบที่ต้องทบทวนวันนี้</p><div class="review-card"><b>${esc(next.front)}</b>${picture(next.id)}
      ${shown ? `<p>${esc(next.back)}</p><div class="row"><button type="button" class="btn" data-forgot="${next.id}">จำไม่ได้</button><button type="button" class="btn main" data-remember="${next.id}">จำได้</button></div>` : `<button type="button" class="btn" data-reveal="${next.id}">ดูคำตอบ</button>`}</div>` : '<p>วันนี้ไม่มีบัตรที่ต้องทบทวน</p>'}
      <details><summary>เพิ่มแฟลชการ์ด</summary><form data-new-flash>
      <label>คำถาม<input name="front" required maxlength="160"></label><label>คำตอบ<input name="back" required maxlength="280"></label>
      <label>สำรับ<select name="deck">${options(selected)}</select></label>
      <label>รูปประกอบ<input type="file" name="picture" accept="image/png,image/jpeg,image/webp"></label><p class="hint">${full ? 'ที่เก็บรูปในบัญชีเต็มแล้ว รูปใหม่จะอยู่ในเครื่องนี้เท่านั้น' : 'ถ้าล็อกอินอยู่ รูปจะขึ้นบนเครื่องอื่นของคุณด้วย'}</p><p role="status" data-picture-status></p>
      <button class="btn main" type="submit">บันทึกแฟลชการ์ด</button></form></details>
      <details><summary>นำเข้าจาก CSV หรือ TSV</summary><form data-import><label>ไฟล์ หนึ่งบรรทัดต่อหนึ่งบัตร คำถามแล้วคำตอบ<input type="file" name="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" required></label><label>สำรับ<select name="deck">${options(selected)}</select></label><button class="btn main" type="submit">นำเข้าบัตร</button></form></details>
      ${imported ? `<p role="status">${imported}</p>` : ''}
      ${flash.length && (selected !== 'all' || !decks(save()).length) ? `<details><summary>แฟลชการ์ดทั้งหมด</summary><ul>${flash.map((c) => `<li class="lesson"><span><b>${esc(c.front)}</b><small>${esc(c.back)}</small><form data-move-card="${c.id}"><label>สำรับ<select name="deck">${options(deckFor(c))}</select></label><button class="text">ย้ายบัตร</button></form></span><button class="text" type="button" data-drop-flash="${c.id}">ลบ</button></li>`).join('')}</ul></details>` : ''}
    </section><section class="lessons grades" aria-label="ผลการเรียน">${grades.length ? `<div class="summary-gpa"><b>GPA สะสม ${total.gpa?.toFixed(2)}</b><p>หน่วยกิตรวม ${total.credits} · เกรดสูงกว่า 0 จำนวน ${total.passed} หน่วยกิต</p></div>` : ''}
      <h3 class="part">GPA รายเทอม</h3>
      ${[...terms].map(([term, rows]) => `<h4 class="part">${esc(term)} · GPA ${gradeAverage(rows.map((c) => [c.credits, c.grade]), 4)?.toFixed(2)}</h4><p>${transcript(rows).credits} หน่วยกิต</p><ul>${rows.map((c) => `<li class="lesson"><span><b>${esc(c.name)}</b><small>${c.credits} × ${c.grade.toFixed(2)}</small></span><button class="text" type="button" data-edit-course="${c.id}">แก้ไข</button><button class="text" type="button" data-drop-course="${c.id}">ลบ</button></li>`).join('')}</ul>`).join('')}
      ${edit ? courseForm(edit) : `<details><summary>เพิ่มเกรด</summary>${courseForm()}</details>`}
    </section>`;
  }
  function click(d: DOMStringMap): boolean {
    if (d.withPal !== undefined) {
      const all = filtered(), due = all.filter((c) => c.due <= today());
      withPal((due.length ? due : all).map((c) => c.id), decks(save()).find((x) => x.id === selected)?.name ?? 'แฟลชการ์ด');
      return true;
    }
    if (d.deck !== undefined) {
      selected = d.deck; queue = []; right = tried = 0; revealed = ''; advance(); return true;
    }
    if (d.removeDeck !== undefined) {
      const deck = decks(save()).find(d=>d.id===selected);
      if (!deck) return true;
      selected = 'all';
      write(put(save(),'flashdeck:'+deck.id,null,Date.now()));
      undo('ลบรายการแล้ว',()=>{ if (save()['flashdeck:'+deck.id]?.v===null) write(put(save(),'flashdeck:'+deck.id,deck.name,Date.now())); });
      return true;
    }
    if (d.quiz) {
      queue = filtered().filter((x) => d.quiz === 'all' || save()['miss:' + x.id]?.v === true).map((x) => x.id);
      right = tried = 0; advance(); return true;
    }
    if (d.stopQuiz !== undefined) { queue = []; advance(); return true; }
    if (d.nextQuiz !== undefined) { advance(); return true; }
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
  function submit(form: HTMLFormElement, submitter?: HTMLElement | null): boolean {
    const data = new FormData(form), text = (k: string): string => String(data.get(k) ?? '').trim();
    if (form.dataset.newDeck !== undefined) {
      const name = text('deckName'), previous = decks(save()).find(d=>d.id===selected);
      if (!name || name.length>48) return true;
      selected = submitter instanceof HTMLButtonElement && submitter.name==='renameDeck' && previous ? previous.id : uid();
      const sub = subjects().find((s) => s.id === text('subject') && !s.gone);
      write(put(put(save(),'flashdeck:'+selected,name,Date.now()), 'flashsub:'+selected, sub?.id ?? null, Date.now()));
      return true;
    }
    if (form.dataset.moveCard) {
      const card = cards(save()).find(c=>c.id===form.dataset.moveCard);
      const deck = decks(save()).find(d=>d.id===text('deck'));
      if (card) {
        const { id, deck: oldDeck, ...item } = card;
        if ((oldDeck??'') !== (deck?.id??'')) write(put(save(),'flash:'+id,{ ...item, ...(deck && {deck:deck.id}) },Date.now()));
      }
      return true;
    }
    if (form.dataset.answer) {
      const card = cards(save()).find((c) => c.id === quiz && quiz === form.dataset.answer);
      if (!card || feedback || !text('answer')) return true;
      const ok = matchesAnswer(text('answer'), card.back);
      tried++; if (ok) right++;
      feedback = ok ? 'ตอบถูกแล้ว' : 'มาดูคำตอบกัน';
      quizBack = card.back;
      const now = Date.now();
      const next = card.due <= today() || !ok ? put(save(), 'flash:' + quiz, review(card, today(), ok), now) : save();
      write(put(next, 'miss:' + quiz, ok ? null : true, now));
      return true;
    }
    if (form.dataset.import !== undefined) {
      const file = data.get('file'), deck = decks(save()).find((d) => d.id === text('deck'))?.id;
      if (!(file instanceof File) || file.size > 1_000_000) { imported = 'ไฟล์ใหญ่เกินไป ใช้ไม่เกิน 1 MB'; paint(); return true; }
      void file.text().then((body) => {
        const rows = readCards(body), now = Date.now();
        let next = save();
        for (const row of rows) next = put(next, 'flash:' + uid(), { ...row, box: 0, due: today(), ...(deck && { deck }) }, now);
        imported = rows.length ? `นำเข้าแล้ว ${rows.length} ใบ` : 'ไม่พบบัตรในไฟล์นี้';
        if (rows.length) write(next); else paint();
      });
      return true;
    }
    if (form.dataset.newFlash !== undefined) {
      const card = { front: text('front'), back: text('back'), box: 0, due: today(), ...((decks(save()).find(d=>d.id===text('deck'))?.id) && {deck:text('deck')}) };
      if (!validCard(card)) return true;
      const id = uid(), file = data.get('picture');
      const keep = () => { form.reset(); write(put(save(), 'flash:' + id, card, Date.now())); };
      if (!(file instanceof File) || !file.size) { keep(); return true; }
      const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!, status = form.querySelector<HTMLElement>('[data-picture-status]')!;
      if (button.disabled) return true;
      button.disabled = true; status.textContent = 'กำลังบันทึกรูป';
      void saveFlashImage(id, file).then(keep, () => {
        button.disabled = false; status.textContent = 'บันทึกรูปไม่ได้ ใช้ PNG, JPEG หรือ WebP ไม่เกิน 8 MB';
      });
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
  return { page, click, submit, pictures, reset() { release(); selected = 'all'; queue = []; tried = right = 0; quiz = feedback = quizBack = revealed = editor = imported = ''; } };
}
