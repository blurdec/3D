import { rankAt } from '../island';
import type { Save } from '../save';
import { back, dayKey, daysOf, long, month, streak, total, week, within, type Dated } from '../stats';
import { dayView, FULL, monthView, subjectView, weekView } from './charts';
import { $, say } from './dom';

const SHORT = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }), MONTH = new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric' });
const count = (n: number): string => n.toLocaleString('th-TH');
type View = 'day' | 'week' | 'month';

/** The statistics window: one day, seven days or a month, and any of them earlier. */
export function setupStats(current: () => Save): () => void {
  const box = $('stats'), page = $('stats-page'), tip = $('tip'), tabs = [...$('stats-tabs').querySelectorAll('button')];
  let view: View = 'day', steps = 0;
  const go = (v: View, n: number): void => { view = v; steps = n; tip.hidden = true; paint(); };
  for (const t of tabs) t.onclick = () => go(t.value as View, 0);
  $('stats-prev').onclick = () => go(view, steps + 1);
  $('stats-next').onclick = () => go(view, steps - 1);
  // A day in the week or the month opens that day.
  page.onclick = (e) => {
    const key = (e.target as Element).closest<HTMLElement>('[data-day]')?.dataset.day;
    if (!key) return;
    const [y, m, d] = key.split('-').map(Number), now = new Date();
    go('day', Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y!, m! - 1, d!)) / 86_400_000));
  };
  const show = (e: Event): void => {
    const on = (e.target as Element).closest<HTMLElement | SVGElement>('[data-tip]');
    tip.hidden = !on || (e instanceof PointerEvent && e.pointerType === 'touch' && !!on.dataset.day);
    if (tip.hidden || !on) return;
    const strong = document.createElement('b'); strong.textContent = on.dataset.tip!;
    tip.replaceChildren(strong, on.dataset.sub!);
    const a = on.getBoundingClientRect(), b = tip.offsetParent!.getBoundingClientRect(), half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(b.width - half, Math.max(half, a.left + a.width / 2 - b.left))}px`;
    tip.style.top = `${a.top - b.top - 8}px`;
  };
  for (const e of ['pointerover', 'pointerdown', 'focusin'] as const) page.addEventListener(e, show);
  for (const e of ['pointerleave', 'focusout'] as const) page.addEventListener(e, () => { tip.hidden = true; });

  function paint(): void {
    const { log, subjects, rounds } = current(), now = Date.now(), today = dayKey(now), days = daysOf(log);
    say($('s-today'), long(days[today]?.minutes ?? 0));
    say($('s-streak'), `${count(streak(days, now))} วัน`);
    say($('s-rounds'), `${count(rounds)} รอบ`); say($('s-rank'), rankAt(rounds));
    for (const t of tabs) t.ariaPressed = String(t.value === view);
    let list: Dated[], title: string;
    if (view === 'day') { const date = back(now, steps); list = [{ date, ...(days[dayKey(date.getTime())] ?? { minutes: 0, rounds: 0 }) }]; title = steps === 0 ? 'วันนี้' : steps === 1 ? 'เมื่อวาน' : FULL.format(date); }
    else if (view === 'week') { list = week(days, now, steps); title = steps ? `${SHORT.format(list[0]!.date)} – ${SHORT.format(list[6]!.date)}` : '7 วันล่าสุด'; }
    else { list = month(days, now, steps); title = MONTH.format(list[0]!.date); }
    const first = list[0]!.date, some = within(log, first, list.at(-1)!.date), sum = total(list);
    say($('stats-title-now'), title);
    say($('stats-sum'), sum.rounds ? `${long(sum.minutes)} · ${count(sum.rounds)} รอบ${view === 'day' ? '' : ` · อ่าน ${count(list.filter((d) => d.rounds).length)} วัน`}` : 'ยังไม่มีรอบ');
    $<HTMLButtonElement>('stats-next').disabled = steps === 0;
    $<HTMLButtonElement>('stats-prev').disabled = !log.length || dayKey(log[0]!.at) >= dayKey(first.getTime());
    const html = (view === 'day' ? dayView(some, log, subjects, first) : view === 'week' ? weekView(list, today) : monthView(list, today)) + subjectView(some, subjects);
    if (page.dataset.was !== html) { page.innerHTML = html; page.dataset.was = html; }
  }
  box.addEventListener('beforetoggle', (e) => { if ((e as ToggleEvent).newState === 'open') go(view, 0); });
  return () => { if (box.matches(':popover-open')) paint(); };
}
