import { neededGrade, matchesAnswer, transcript, cards, decks, courses, gradeAverage, review, validCard, validCourse, type Course } from '../academic';
import { uid } from '../purse';
import { LIMIT, put, type Things } from '../things';
import { esc } from './dom';

export function study(save: () => Things, write: (s: Things) => void, today: () => string, paint: () => void, subjects: () => readonly { id: string; name: string; gone?: boolean }[], undo: (text: string, run: () => void) => void) {
  let revealed = '', editor = '', selected = 'all';
  let quiz = '', feedback = '', quizBack = '', right = 0, tried = 0, deck = '', multiple = false;
  let choices: string[] = [], transferred = '';
  const acceptImage = 'image/jpeg,image/png,image/webp';
  const attached = new Map<HTMLImageElement, string>();
  let pictureCard = '', pictureStatus = '', busy = false;
  const image = (id: string): string => `<img class="flash-picture" data-flash-picture="${id}" alt="ภาพประกอบคำถาม" hidden>`;
  function unmount(): void {
    for (const [img, url] of attached) { if (url) URL.revokeObjectURL(url); img.removeAttribute('src'); img.hidden = true; }
    attached.clear();
  }
  function mount(root: HTMLElement): void {
    for (const [img, url] of attached) if (!root.contains(img)) {
      if (url) URL.revokeObjectURL(url);
      attached.delete(img);
    }
    for (const img of root.querySelectorAll<HTMLImageElement>('[data-flash-picture]')) {
      if (attached.has(img)) continue;
      attached.set(img, '');
      void import('../flash-images').then((db) => db.loadFlashImage(img.dataset.flashPicture!)).then((blob) => {
        if (!blob || !attached.has(img) || !root.contains(img)) return;
        const url = URL.createObjectURL(blob);
        attached.set(img, url); img.src = url; img.hidden = false;
      }).catch(() => { if (attached.has(img)) attached.delete(img); });
    }
  }
  async function picture(id: string, file?: File, remove = false): Promise<boolean> {
    busy = true;
    try {
      const db = await import('../flash-images');
      if (file) await db.saveFlashImage(id, file);
      else if (remove) await db.dropFlashImage(id);
      return true;
    } catch {
      pictureStatus = 'บันทึกรูปไม่ได้ เลือกไฟล์ JPG, PNG หรือ WebP ไม่เกิน 8 MB';
      return false;
    } finally { busy = false; }
  }

  const deckFor = (item: { deck?: string }): string => decks(save()).find((d) => d.id === item.deck)?.id ?? '';
  const active = () => cards(save()).filter((c) => (selected === 'all' || deckFor(c) === selected) &&
    (!deck || (deck === '-' ? !subjects().some((s) => !s.gone && s.id === c.subject) : c.subject === deck)));
  const options = (selected: string): string => subjects().filter((s) => !s.gone).map((s) =>
    `<option value="${esc(s.id)}"${s.id === selected ? ' selected' : ''}>${esc(s.name)}</option>`).join('');
  const deckOptions = (value: string): string => [{ id: '', name: 'ไม่อยู่ในสำรับ' }, ...decks(save())].map((d) =>
    `<option value="${d.id}"${value === d.id ? ' selected' : ''}>${esc(d.name)}</option>`).join('');
  const resetQuiz = (): void => { transferred = ''; queue = []; tried = right = 0; revealed = ''; advance(); };
  function deal(c: { back: string }): string[] {
    if (!multiple) return [];
    const answers = [c.back];
    for (const other of active()) {
      if (!answers.some((v) => matchesAnswer(v, other.back))) answers.push(other.back);
      if (answers.length === 4) break;
    }
    if (answers.length < 3) return [];
    for (let i = answers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [answers[i], answers[j]] = [answers[j]!, answers[i]!];
    }
    return answers;
  }
  function practice(): string {
    const all = active(), missed = all.filter((c) => save()['miss:' + c.id]?.v === true);
    const current = all.find((c) => c.id === quiz);
    if (!all.length) return '';
    const score = tried ? `<p role="status">ตอบถูก ${right} จาก ${tried}</p>` : '';
    if (current) return `<div class="review-card">${score}${image(current.id)}<b>${esc(current.front)}</b>
      ${feedback ? `<p role="status">${feedback}</p><p>${esc(quizBack)}</p><button class="btn main" type="button" data-next-quiz>ข้อต่อไป</button>` :
        choices.length ? `<div class="quiz-choices" role="group" aria-label="ตัวเลือกคำตอบ">${choices.map((a, i) => `<button type="button" class="btn" data-answer-choice="${i}">${esc(a)}</button>`).join('')}</div>` :
        `<form data-answer="${current.id}"><label>คำตอบ<input name="answer" autocomplete="off" required maxlength="280"></label><button class="btn main">ตรวจคำตอบ</button></form>`}
      <button class="text" type="button" data-stop-quiz>จบแบบทดสอบ</button></div>`;
    return `${score}<div class="quiz-actions"><button type="button" class="btn" data-quiz="all">ทำแบบทดสอบ</button><button type="button" class="btn" data-quiz="choice">เลือกคำตอบ</button>
      ${missed.length ? `<button type="button" class="btn" data-quiz="miss">ทบทวนข้อผิด ${missed.length} ใบ</button>` : ''}</div>`;
  }
  let queue: string[] = [];
  function advance(): void {
    feedback = quizBack = '';
    const by = new Map(active().map((x) => [x.id, x]));
    do { quiz = queue.shift() ?? ''; } while (quiz && !by.has(quiz));
    choices = quiz ? deal(by.get(quiz)!) : [];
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
    const grades = courses(save()), flash = active(), day = today();
    const total = transcript(grades);
    const due = flash.filter((c) => c.due <= day).sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
    const next = due[0], edit = grades.find((c) => c.id === editor), shown = next?.id === revealed;
    const terms = new Map<string, typeof grades>();
    for (const c of grades) { const group = terms.get(c.term) ?? []; group.push(c); terms.set(c.term, group); }
    return `<section class="lessons review-deck" aria-label="แฟลชการ์ด">
      <h3 class="part">แฟลชการ์ด</h3>
      <div class="pick" aria-label="เลือกสำรับ"><button type="button" data-deck="all" aria-pressed="${selected === 'all'}">ทุกสำรับ</button>
      <button type="button" data-deck="" aria-pressed="${selected === ''}">ไม่อยู่ในสำรับ</button>
      ${decks(save()).map((d) => `<button type="button" data-deck="${d.id}" aria-pressed="${selected === d.id}">${esc(d.name)}</button>`).join('')}</div>
      <details><summary>จัดการสำรับ</summary><form data-new-deck><label>ชื่อสำรับ<input name="deckName" maxlength="48" required value="${esc(decks(save()).find((d) => d.id === selected)?.name ?? '')}"></label>
      <button class="btn" name="addDeck" value="yes">เพิ่มสำรับ</button>
      ${decks(save()).some((d) => d.id === selected) ? '<button class="btn" name="renameDeck" value="yes">เปลี่ยนชื่อสำรับ</button><button class="text" type="button" data-remove-deck>ลบสำรับโดยเก็บบัตรไว้</button>' : ''}</form></details>
      <label>ชุดตามวิชา<select data-flash-deck data-k="flash-deck"><option value="">ทุกวิชา</option><option value="-"${deck === '-' ? ' selected' : ''}>ไม่ระบุวิชา</option>${options(deck)}</select></label>
      ${practice()}
      ${quiz && flash.some((c) => c.id === quiz) ? '' : next ? `<p role="status">เหลือ ${due.length} ใบที่ต้องทบทวนวันนี้</p><div class="review-card">${image(next.id)}<b>${esc(next.front)}</b>
      ${shown ? `<p>${esc(next.back)}</p><div class="row"><button type="button" class="btn" data-forgot="${next.id}">จำไม่ได้</button><button type="button" class="btn main" data-remember="${next.id}">จำได้</button></div>` : `<button type="button" class="btn" data-reveal="${next.id}">ดูคำตอบ</button>`}</div>` : '<p>วันนี้ไม่มีบัตรที่ต้องทบทวน</p>'}
      <details><summary>เพิ่มแฟลชการ์ด</summary><form data-new-flash>
      <label>วิชา<select name="subject"><option value="">ไม่ระบุวิชา</option>${options(deck)}</select></label>
      <label>คำถาม<input name="front" required maxlength="160"></label><label>คำตอบ<input name="back" required maxlength="280"></label>
      <label>สำรับ<select name="deck">${deckOptions(selected)}</select></label>
      <label>รูปประกอบ (ไม่บังคับ)<input name="image" type="file" accept="${acceptImage}"></label><p class="hint">รูปอยู่บนอุปกรณ์นี้ ส่วนข้อความซิงก์ได้ตามปกติ</p><p role="status" data-flash-image-status>${pictureStatus}</p>
      <button class="btn main" type="submit">บันทึกแฟลชการ์ด</button></form></details>
      <details${transferred ? ' open' : ''}><summary>นำเข้าและส่งออกชุดคำศัพท์</summary>
      <form data-flash-import><label>วางคำถามและคำตอบแบบ TSV<textarea name="words" rows="4" maxlength="80000" required></textarea></label>
      <p class="hint">หนึ่งคู่ต่อบรรทัด คั่นคำถามกับคำตอบด้วยแท็บ คำศัพท์ใหม่จะเข้าในสำรับและวิชาที่เลือก</p>
      <div class="row"><button type="submit" class="btn main">นำเข้าคำศัพท์</button><button type="button" class="btn" data-flash-export${flash.length ? '' : ' disabled'}>ส่งออก TSV</button></div>
      <p role="status">${transferred}</p></form></details>
      ${flash.length ? `<details${pictureCard ? ' open' : ''}><summary>แฟลชการ์ดทั้งหมด</summary><ul>${flash.map((c) => `<li class="lesson"><span><b>${esc(c.front)}</b><small>${esc(c.back)}</small>${c.reviews?.length ? `<small>${`ทบทวนล่าสุด ${c.reviews.at(-1)![0]} · ${c.reviews.at(-1)![1] ? 'จำได้' : 'จำไม่ได้'}`}</small>` : ''}</span><button class="text" type="button" data-edit-flash-picture="${c.id}">รูปประกอบ</button><button class="text" type="button" data-drop-flash="${c.id}">ลบ</button>
      <form class="flash-move" data-move-card="${c.id}"><label>สำรับ<select name="deck">${deckOptions(deckFor(c))}</select></label><button class="text">ย้ายบัตร</button></form></li>
      ${pictureCard === c.id ? `<li class="flash-image-editor">${image(c.id)}<form data-replace-picture="${c.id}"><label>เลือกรูปประกอบ<input name="image" required type="file" accept="${acceptImage}"></label>
      <p class="hint">รูปอยู่บนอุปกรณ์นี้ ส่วนข้อความซิงก์ได้ตามปกติ</p><p role="status" data-flash-image-status>${pictureStatus}</p>
      <div class="row"><button type="button" class="text" data-remove-flash-picture="${c.id}">เอารูปออก</button><button type="submit" class="btn">บันทึกรูป</button></div></form></li>` : ''}`).join('')}</ul></details>` : ''}
    </section><section class="lessons grades" aria-label="ผลการเรียน">${grades.length ? `<div class="summary-gpa"><b>GPA สะสม ${total.gpa?.toFixed(2)}</b><p>หน่วยกิตรวม ${total.credits} · เกรดสูงกว่า 0 จำนวน ${total.passed} หน่วยกิต</p></div>` : ''}
      <h3 class="part">GPA รายเทอม</h3>
      ${[...terms].map(([term, rows]) => `<h4 class="part">${esc(term)} · GPA ${gradeAverage(rows.map((c) => [c.credits, c.grade]), 4)?.toFixed(2)}</h4><p>${transcript(rows).credits} หน่วยกิต</p><ul>${rows.map((c) => `<li class="lesson"><span><b>${esc(c.name)}</b><small>${c.credits} × ${c.grade.toFixed(2)}</small></span><button class="text" type="button" data-edit-course="${c.id}">แก้ไข</button><button class="text" type="button" data-drop-course="${c.id}">ลบ</button></li>`).join('')}</ul>`).join('')}
      <details><summary>คำนวณเกรดเป้าหมาย</summary><form data-gpa-target>
      <div><label>GPA เป้าหมาย<input name="target" type="number" min="0" max="4" step="0.01" required></label>
      <label>หน่วยกิตที่วางแผนไว้<input name="credits" type="number" min="0.1" max="1000" step="0.01" required></label></div>
      <button class="btn" type="submit">คำนวณ</button><output role="status"></output></form></details>
      ${edit ? courseForm(edit) : `<details><summary>เพิ่มเกรด</summary>${courseForm()}</details>`}
    </section>`;
  }
  function answer(text: string): void {
    const card = active().find((c) => c.id === quiz);
    if (!card || feedback || !text.trim()) return;
    const ok = matchesAnswer(text, card.back);
    tried++; if (ok) right++;
    feedback = ok ? 'ตอบถูกแล้ว' : 'มาดูคำตอบกัน';
    quizBack = card.back;
    const now = Date.now();
    // An extra successful quiz logs a review without moving a future spaced review sooner.
    const marked = review(card, today(), ok);
    if (ok && card.due > today()) { marked.box = card.box; marked.due = card.due; }
    write(put(put(save(), 'flash:' + quiz, marked, now), 'miss:' + quiz, ok ? null : true, now));
  }
  function click(d: DOMStringMap): boolean {
    if (d.deck !== undefined) { selected = d.deck; resetQuiz(); return true; }
    if (d.removeDeck !== undefined) {
      const deck = decks(save()).find((d) => d.id === selected);
      if (!deck) return true;
      selected = 'all';
      resetQuiz();
      const key = 'flashdeck:' + deck.id;
      write(put(save(), key, null, Date.now()));
      undo('ลบรายการแล้ว', () => { if (save()[key]?.v === null) write(put(save(), key, deck.name, Date.now())); });
      return true;
    }
    if (d.flashExport !== undefined) {
      const cell = (field: string) => field.replace(/[\t\r\n]+/g, ' ').replace(/^([=+@-])/, "'$1");
      const file = '\uFEFF' + active().map((c) => [cell(c.front), cell(c.back)].join('\t')).join('\r\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([file], { type: 'text/tab-separated-values;charset=utf-8' }));
      a.download = 'focus-island-vocabulary.tsv'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      return true;
    }
    if (d.editFlashPicture) { pictureCard = pictureCard === d.editFlashPicture ? '' : d.editFlashPicture; pictureStatus = ''; paint(); return true; }
    if (d.removeFlashPicture && !busy) {
      const id = d.removeFlashPicture;
      void picture(id, undefined, true).then((ok) => {
        if (ok) { pictureStatus = 'เอารูปออกแล้ว'; unmount(); }
        paint();
      });
      return true;
    }
    if (d.answerChoice !== undefined) { answer(choices[Number(d.answerChoice)] ?? ''); return true; }
    if (d.quiz) {
      multiple = d.quiz === 'choice';
      queue = active().filter((x) => d.quiz !== 'miss' || save()['miss:' + x.id]?.v === true).map((x) => x.id);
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
      if (d.dropFlash) {
        const id = d.dropFlash;
        if (pictureCard === id) pictureCard = '';
        // Leave the attachment in place while undo is offered.
        setTimeout(() => { if (save()[drop]?.v === null) void import('../flash-images').then((db) => db.dropFlashImage(id)).catch(() => {}); }, 60_000);
      }
      write(put(save(), drop, null, Date.now()));
      undo('ลบรายการแล้ว', () => { if (save()[drop]?.v === null) write(put(save(), drop, previous, Date.now())); });
    }
    return true;
  }
  function submit(form: HTMLFormElement, submitter?: HTMLElement | null): boolean {
    const data = new FormData(form), text = (k: string): string => String(data.get(k) ?? '').trim();
    if (form.dataset.newDeck !== undefined) {
      const name = text('deckName'), previous = decks(save()).find((d) => d.id === selected);
      if (!name || name.length > 48) return true;
      selected = submitter instanceof HTMLButtonElement && submitter.name === 'renameDeck' && previous ? previous.id : uid();
      resetQuiz();
      write(put(save(), 'flashdeck:' + selected, name, Date.now()));
      return true;
    }
    if (form.dataset.moveCard) {
      const card = cards(save()).find((c) => c.id === form.dataset.moveCard);
      const next = decks(save()).find((d) => d.id === text('deck'))?.id;
      if (card && card.deck !== next) {
        const { id, deck: _prior, ...content } = card;
        write(put(save(), 'flash:' + id, { ...content, ...(next && { deck: next }) }, Date.now()));
      }
      return true;
    }
    if (form.dataset.answer) { if (form.dataset.answer === quiz) answer(text('answer')); return true; }
    if (form.hasAttribute('data-gpa-target')) {
      const g = neededGrade(courses(save()), Number(text('target')), Number(text('credits')));
      form.querySelector('output')!.textContent = g === undefined ? '' : g > 4 + Number.EPSILON ? 'เป้าหมายนี้ต้องใช้เกรดเฉลี่ยเกิน 4.00' : `ต้องได้เฉลี่ยอย่างน้อย ${(Math.ceil((g - 1e-10) * 100) / 100).toFixed(2)}`;
      return true;
    }
    if (form.hasAttribute('data-flash-import')) {
      const subject = subjects().some((s) => s.id === deck && !s.gone) ? deck : undefined;
      const destination = decks(save()).find((d) => d.id === selected)?.id;
      const rows = text('words').replace(/^\uFEFF/, '').split(/\r?\n/).filter((row) => row.trim());
      const existing = save(), day = today(), now = Date.now();
      const key = (front: string, back: string) => JSON.stringify([front.normalize('NFC'), back.normalize('NFC')]);
      const keys = new Set(cards(existing).filter((c) => c.subject === subject && deckFor(c) === (destination ?? '')).map((c) => key(c.front, c.back)));
      let next = existing, added = 0;
      const limit = Math.min(200, LIMIT.count - Object.keys(existing).length);
      for (const row of rows) {
        if (added >= limit) break;
        const parts = row.split('\t').map((v) => v.trim().replace(/^'(?=[=+@-])/, ''));
        if (parts.length !== 2) continue;
        const [front, back] = parts, card = { front, back, box: 0, due: day, ...(subject && { subject }), ...(destination && { deck: destination }) };
        if (!validCard(card) || keys.has(key(card.front, card.back))) continue;
        keys.add(key(card.front, card.back));
        next = put(next, 'flash:' + uid(), card, now); added++;
      }
      transferred = `นำเข้า ${added} ใบ · ข้าม ${rows.length - added} บรรทัด`;
      if (added) write(next);
      else { form.querySelector('[role=status]')!.textContent = transferred; }
      return true;
    }
    if (form.dataset.replacePicture || form.dataset.newFlash !== undefined) {
      if (busy) return true;
      const existing = form.dataset.replacePicture;
      const subject = text('subject'), id = existing ?? uid(), destination = decks(save()).find((d) => d.id === text('deck'))?.id;
      const card = { front: text('front'), back: text('back'), box: 0, due: today(),
        ...(subjects().some((s) => s.id === subject && !s.gone) && { subject }), ...(destination && { deck: destination }) };
      if (existing ? !cards(save()).some((c) => c.id === existing) : !validCard(card)) return true;
      const storeCard = (): void => {
        if (existing) {
          pictureStatus = 'บันทึกรูปแล้ว'; unmount(); paint();
        } else {
          if (deck && deck !== '-' && subject !== deck) deck = card.subject ?? '-';
          if (selected !== 'all') selected = destination ?? '';
          pictureStatus = ''; form.reset(); write(put(save(), 'flash:' + id, card, Date.now()));
        }
      };
      const file = data.get('image');
      if (!(file instanceof File) || !file.name) { if (!existing) storeCard(); return true; }
      const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
      const status = form.querySelector<HTMLElement>('[data-flash-image-status]')!;
      button.disabled = true;
      status.textContent = 'กำลังเตรียมรูปประกอบ';
      void picture(id, file).then((ok) => {
        if (ok) storeCard();
        else status.textContent = pictureStatus;
      }).finally(() => { button.disabled = false; });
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
  function change(select: HTMLSelectElement): boolean {
    if (!select.hasAttribute('data-flash-deck')) return false;
    deck = select.value; resetQuiz();
    return true;
  }
  return { page, click, submit, change, mount, unmount, reset() { unmount(); selected = 'all'; pictureCard = pictureStatus = transferred = ''; queue = []; tried = right = 0; quiz = feedback = quizBack = revealed = editor = ''; } };
}
