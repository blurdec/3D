/* The page of a shared card. The Worker puts the person's numbers into it; there is no 3D and no account here. */
import '@fontsource/mitr/thai-400.css';
import '@fontsource/mitr/thai-500.css';
import '@fontsource/mitr/latin-400.css';
import '@fontsource/mitr/latin-500.css';
import './styles.css';
import './public.css';
import type { Shown } from './card';
import { dayKey, long, month, streak, total, week, type Days } from './stats';
import { cardFonts } from './ui/cardfonts';
import { monthView, weekView } from './ui/charts';
import { $, say } from './ui/dom';
import { cardSvg } from './ui/idcard';
import { tips } from './ui/tips';
import { guard } from './guard';

guard();
const shown = JSON.parse($('shown').textContent) as Shown | 'shut' | null;
if (shown === 'shut') { $('card').hidden = true; $('shut').hidden = false; } else if (shown) {
  const now = Date.now(), days: Days = Object.fromEntries(Object.entries(shown.days).map(([k, [minutes, rounds]]) => [k, { minutes, rounds }])), first = Object.keys(days).sort()[0];
  void cardFonts();
  $('card').innerHTML = cardSvg({ ...shown, streak: streak(days, now), minutes: total(Object.values(days)).minutes });
  say($('title'), `บัตรชาวเกาะของ ${shown.name}`);

  const SHORT = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }), MONTH = new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric' });
  const page = $('page'), tabs = [...$('tabs').querySelectorAll('button')];
  let view = 'week', steps = 0;
  const go = (v: string, n: number): void => {
    view = v; steps = n; $('tip').hidden = true;
    const list = view === 'week' ? week(days, now, steps) : month(days, now, steps), from = list[0]!.date, sum = total(list), today = dayKey(now);
    for (const t of tabs) t.ariaPressed = String(t.value === view);
    say($('now'), view === 'month' ? MONTH.format(from) : steps ? `${SHORT.format(from)} – ${SHORT.format(list[6]!.date)}` : '7 วันล่าสุด');
    say($('sum'), sum.rounds ? `${long(sum.minutes)} · ${sum.rounds.toLocaleString('th-TH')} รอบ` : 'ยังไม่มีรอบ');
    $<HTMLButtonElement>('next').disabled = !steps;
    $<HTMLButtonElement>('prev').disabled = !first || first >= dayKey(from.getTime());
    page.innerHTML = view === 'week' ? weekView(list, today) : monthView(list, today);
  };
  for (const t of tabs) t.onclick = () => go(t.value, 0);
  $('prev').onclick = () => go(view, steps + 1);
  $('next').onclick = () => go(view, steps - 1);
  tips(page, $('tip'));
  go('week', 0);
  $('times').hidden = false;
} else { $('card').hidden = true; $('gone').hidden = false; }
