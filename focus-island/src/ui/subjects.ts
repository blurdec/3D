import { SHOWN, TONES, type Save, type Subject } from '../save';
import { bySubject, long, within } from '../stats';
import { look } from './charts';
import { $, esc, icon, say } from './dom';

/** The subject button by the task, and the window to choose, add, rename and remove subjects. */
export function setupSubjects(current: () => Save, change: (next: Partial<Save>) => void, undo: (text: string, run: () => void) => void): () => void {
  const box = $('subjects'), list = $('subject-list'), form = $<HTMLFormElement>('subject-new'), field = $<HTMLInputElement>('subject-name'), chip = $('subject'), edit = $('subject-edit');
  let editing = false, was = '';
  const put = (id: string, next: Partial<Subject>): readonly Subject[] => current().subjects.map((s) => { if (s.id !== id) return s; const { gone, ...rest } = { ...s, ...next }; return gone ? { ...rest, gone } : rest; });
  const mine = (): Subject[] => current().subjects.filter((s) => !s.gone);

  form.onsubmit = (e) => {
    e.preventDefault();
    const name = field.value.trim().slice(0, 24), here = mine();
    if (!name) { field.focus(); return; }
    field.value = '';
    const same = current().subjects.find((s) => s.name === name);
    // A name that was used before comes back with its old rounds.
    if (same) { change({ subjects: put(same.id, { gone: undefined }), subject: same.id }); return; }
    const tone = Array.from({ length: TONES }, (_, i) => i).find((t) => !here.some((s) => s.tone === t)) ?? 0, id = Math.random().toString(36).slice(2, 10);
    change({ subjects: [...current().subjects, { id, name, tone }], subject: id });
  };
  edit.onclick = () => { editing = !editing; paint(); };
  list.onclick = (e) => {
    const b = (e.target as Element).closest('button'), id = b?.dataset.id;
    if (!b || id === undefined) return;
    if (!b.hasAttribute('data-drop')) { change({ subject: id }); box.hidePopover(); return; }
    const { subject, subjects } = current(), name = subjects.find((s) => s.id === id)!.name;
    change({ subjects: put(id, { gone: true }), subject: subject === id ? '' : subject });
    undo(`ลบวิชา${name}แล้ว สถิติเดิมยังอยู่`, () => change({ subjects: put(id, { gone: undefined }), subject: current().subject || subject }));
  };
  list.addEventListener('change', (e) => { const i = e.target as HTMLInputElement, name = i.value.trim().slice(0, 24); if (name) change({ subjects: put(i.dataset.id!, { name }) }); else i.value = current().subjects.find((s) => s.id === i.dataset.id)!.name; });
  box.addEventListener('beforetoggle', (e) => { editing = false; if ((e as ToggleEvent).newState === 'open') paint(true); });

  function paint(open = box.matches(':popover-open')): void {
    const { subject, subjects, log } = current(), on = look(subjects, subject);
    chip.style.setProperty('--c', on.color); chip.classList.toggle('unset', !subject);
    say(chip.querySelector('span')!, subject ? on.name : 'เลือกวิชา');
    chip.ariaLabel = subject ? `วิชา ${on.name} กดเพื่อเปลี่ยน` : 'เลือกวิชา';
    if (!open) return;
    const now = new Date(), today = new Map(bySubject(within(log, now, now)).map((s) => [s.sub, s.minutes])), here = mine();
    edit.hidden = !here.length; edit.textContent = editing ? 'เสร็จ' : 'แก้ไข'; if (!here.length) editing = false;
    form.hidden = here.length >= SHOWN; $('subject-full').hidden = !form.hidden;
    const rows = here.map((s) => { const c = look(subjects, s.id).color, name = esc(s.name); return editing
      ? `<li style="--c:${c}"><i class="swatch"></i><input data-id="${s.id}" value="${name}" maxlength="24" aria-label="ชื่อวิชา"><button type="button" data-id="${s.id}" data-drop aria-label="ลบวิชา${name}">${icon('close')}</button></li>`
      : `<li style="--c:${c}"><button type="button" data-id="${s.id}" aria-pressed="${s.id === subject}"><i class="swatch"></i><span>${name}</span><small>${today.has(s.id) ? `วันนี้ ${long(today.get(s.id)!)}` : ''}</small>${icon('check')}</button></li>`; });
    if (!editing && here.length) rows.push(`<li style="--c:var(--s-none)"><button type="button" data-id="" aria-pressed="${!subject}"><i class="swatch"></i><span>ไม่ระบุวิชา</span>${icon('check')}</button></li>`);
    const html = rows.join('');
    if (html !== was || !list.childElementCount) list.innerHTML = was = html;
  }
  return () => paint();
}
