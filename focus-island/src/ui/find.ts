import { booksOf } from '../books';
import { lessons } from '../classes';
import { examsOf, jobsOf } from '../jobs';
import type { Save } from '../save';
import { $, esc } from './dom';

export interface Action { title: string; detail?: string; aliases?: string; open(): void }

const plain = (s: string): string => s.normalize('NFKC').toLocaleLowerCase();
function search(all: readonly Action[], query: string): Action[] {
  const tokens = plain(query).trim().split(/\s+/).filter(Boolean);
  return all.flatMap((a, i) => {
    const title = plain(a.title), details = plain([a.detail, a.aliases].filter(Boolean).join(' '));
    if (tokens.some((word) => !title.includes(word) && !details.includes(word))) return [];
    return [{ a, i, rank: tokens.reduce((n, word) => n + (title.startsWith(word) ? 0 : title.includes(word) ? 1 : 2), 0) }];
  }).sort((a, b) => a.rank - b.rank || a.i - b.i).slice(0, 18).map(({ a }) => a);
}

export function setupFind(h: {
  save(): Save;
  quick(): Action[];
  tools(): Action[];
  job(id: string): void;
  book(id: string): void;
  date(day: string): void;
  subject(id: string): void;
}): void {
  const box = $('finder'), list = $('find-list'), field = $<HTMLInputElement>('find-field'), status = $('find-status');
  let shown: Action[] = [];
  function paint(): void {
    const { things, subjects } = h.save();
    const query = field.value.trim();
    shown = query ? search([...h.quick(), ...h.tools(),
      ...jobsOf(things).map((j) => ({ title: j.name, detail: 'งาน', aliases: j.note, open: () => h.job(j.id) })),
      ...lessons(things).map((l) => ({ title: l.title, detail: 'ตารางเรียน', aliases: [l.room, l.teacher].join(' '), open: () => h.date(l.day) })),
      ...examsOf(things).map((e) => ({ title: e.name, detail: 'วันสำคัญ', open: () => h.date(e.day) })),
      ...booksOf(things).map((b) => ({ title: b.name, detail: 'หนังสือ', aliases: b.by, open: () => h.book(b.id) })),
      ...subjects.filter((s) => !s.gone).map((s) => ({ title: s.name, detail: 'เริ่มโฟกัส', open: () => h.subject(s.id) })),
    ], query) : h.quick();
    list.innerHTML = shown.map((a, i) => `<li><button type="button" data-found="${i}"><b>${esc(a.title)}</b>${a.detail ? `<small>${esc(a.detail)}</small>` : ''}</button></li>`).join('');
    status.textContent = query ? (shown.length ? `พบ ${shown.length} รายการ` : 'ไม่พบรายการที่ตรงกัน') : 'ทางลัด';
  }
  function choose(i: number): void {
    const action = shown[i];
    if (!action) return;
    box.hidePopover();
    action.open();
  }
  field.addEventListener('input', paint);
  list.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-found]');
    if (b) choose(Number(b.dataset.found));
  });
  box.addEventListener('beforetoggle', (e) => {
    if ((e as ToggleEvent).newState !== 'open') return;
    field.value = '';
    paint();
  });
  box.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter' && e.target === field && shown.length) { e.preventDefault(); choose(0); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const buttons = [...list.querySelectorAll('button')], current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.target !== field && current < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && current <= 0) field.focus();
    else buttons[Math.min(buttons.length - 1, current + (e.key === 'ArrowDown' ? 1 : -1))]?.focus();
  });
  addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k' || e.isComposing || document.body.matches('.touring')) return;
    if (!($('door').hidden && $('tour').hidden)) return;
    e.preventDefault();
    if (box.matches(':popover-open')) field.focus();
    else box.showPopover();
  });
}
