import { doneIn, goalOf, SPANS, type Span } from '../goals';
import { broughtBy, rankAt } from '../island';
import type { Save } from '../save';
import { back, dayKey, daysOf, long, month, streak, total, week, within, type Dated } from '../stats';
import garden from './garden.webp';
import { table } from '../backup';
import { growth, records, year, type Recap } from '../recap';
import { allView, dayView, factsView, FULL, gardenView, monthView, subjectView, weekView, yearView } from './charts';
import { $, say } from './dom';
import { companion, nameOfPal } from '../pal';
import { icon } from './dom';
import { hand, keep } from './keep';
import { tips } from './tips';
import { toast } from './toast';

const SHORT = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }), MONTH = new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric' });
const NAME = new Intl.DateTimeFormat('th-TH', { month: 'long' });
const count = (n: number): string => n.toLocaleString('th-TH');
type View = 'day' | 'week' | 'month' | 'year' | 'all';
const YEAR = new Intl.DateTimeFormat('th-TH', { year: 'numeric' }), SINCE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });

/** The statistics window: one day, seven days, a month or a year, any of them earlier, and the whole time. `tell` opens a month or a year as a story. */
export function setupStats(current: () => Save, tell: (span: Recap['span'], ago: number) => void): () => void {
  const box = $('stats'), page = $('stats-page'), tip = $('tip'), tabs = [...$('stats-tabs').querySelectorAll('button')];
  let view: View = 'month', steps = 0, wanted = '';
  const go = (v: View, n: number): void => { view = v; steps = n; tip.hidden = true; paint(); };
  for (const t of tabs) t.onclick = () => go(t.value as View, 0);
  $('stats-prev').onclick = () => go(view, steps + 1);
  $('stats-next').onclick = () => go(view, steps - 1);
  // A day in the week or the month opens that day.
  page.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-act=share]');
    if (b) { void share(b); return; }
    const act = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'recap') { tell(view as Recap['span'], steps); return; }
    if (act === 'table') { void hand(new File([table(current())], `focus-island-${dayKey(Date.now())}.csv`, { type: 'text/csv' })); return; }
    const m1 = (e.target as Element).closest<HTMLElement>('[data-month]')?.dataset.month?.split('-').map(Number);
    if (m1) { const now = new Date(); go('month', (now.getFullYear() - m1[0]!) * 12 + now.getMonth() + 1 - m1[1]!); return; }
    const key = (e.target as Element).closest<HTMLElement>('[data-day]')?.dataset.day;
    if (!key) return;
    const [y, m, d] = key.split('-').map(Number), now = new Date();
    go('day', Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y!, m! - 1, d!)) / 86_400_000));
  };
  tips(page, tip);
  /** The day that is open, as a picture for a story. */
  async function share(b: HTMLButtonElement): Promise<void> {
    const save = current(), { log, subjects, rounds, pals } = save, date = back(Date.now(), steps), some = within(log, date, date), days = daysOf(log), min = some.reduce((n, e) => n + e.min, 0), run = steps ? 0 : streak(days, Date.now());
    b.disabled = true;
    try {
      const { dayPicture } = await import('./picture'), who = companion(pals);
      await keep(await dayPicture({ who, name: nameOfPal(pals), date: `โฟกัส${FULL.format(date)}`, time: long(min), facts: [`${count(some.length)} รอบ ได้ของใหม่ ${count(some.length)} ชิ้น`, ...(run > 1 ? [`ต่อเนื่อง ${count(run)} วัน`] : []), `อ่านกับ${nameOfPal(pals)}`], garden: (plants) => gardenView(some, subjects, (e) => broughtBy(save, rounds - log.length + log.indexOf(e)), plants) }, garden), `focus-island-${dayKey(date.getTime())}.png`);
    } catch (e) { console.error(e); toast('ทำรูปไม่สำเร็จ ลองอีกครั้ง'); } finally { b.disabled = false; }
  }

  function paint(): void {
    const save = current(), { log, subjects, rounds } = save, now = Date.now(), today = dayKey(now), days = daysOf(log);
    say($('s-today'), long(days[today]?.minutes ?? 0));
    say($('s-streak'), `${count(streak(days, now))} วัน`);
    say($('s-rounds'), `${count(rounds)} รอบ`); say($('s-rank'), rankAt(rounds));
    const goals = (Object.keys(SPANS) as Span[]).flatMap((s) => { const want = goalOf(save.things, s), done = doneIn(days, s, now); return want ? [`<div><b>${SPANS[s]}</b><span>${done >= want ? 'ครบแล้ว' : `${long(done)} จาก ${long(want)}`}</span><i class="meter"><i style="width:${Math.min(100, (done / want) * 100).toFixed(1)}%"></i></i></div>`] : []; }).join('') || '<button type="button" class="text" popovertarget="times">ตั้งเป้าหมายการอ่าน</button>';
    if (goals !== wanted) { wanted = goals; $('stats-goals').innerHTML = goals; }
    for (const t of tabs) t.ariaPressed = String(t.value === view);
    const all = view === 'all' ? records(save) : undefined;
    let list: Dated[], title: string;
    if (view === 'day') { const date = back(now, steps); list = [{ date, ...(days[dayKey(date.getTime())] ?? { minutes: 0, rounds: 0 }) }]; title = steps === 0 ? 'วันนี้' : steps === 1 ? 'เมื่อวาน' : FULL.format(date); }
    else if (view === 'week') { list = week(days, now, steps); title = steps ? `${SHORT.format(list[0]!.date)} – ${SHORT.format(list[6]!.date)}` : '7 วันล่าสุด'; }
    else if (view === 'month') { list = month(days, now, steps); title = MONTH.format(list[0]!.date); }
    else if (view === 'year') { list = year(days, now, steps).flat(); title = `ปี ${YEAR.format(list[0]!.date).replace(/\D+/g, '')}`; }
    else { list = [{ date: new Date(all?.since ?? now), minutes: all?.minutes ?? 0, rounds: all ? log.length : 0 }]; title = all ? `ตั้งแต่ ${SINCE.format(all.since)}` : 'ตั้งแต่วันแรก'; }
    const first = list[0]!.date, some = within(log, first, list.at(-1)!.date), sum = total(list);
    say($('stats-title-now'), title);
    say($('stats-sum'), sum.rounds ? `${long(sum.minutes)} · ${count(sum.rounds)} รอบ${view === 'day' ? '' : ` · อ่าน ${count(all ? all.days : list.filter((d) => d.rounds).length)} วัน`}` : 'ยังไม่มีรอบ');
    $('stats-prev').style.visibility = $('stats-next').style.visibility = view === 'all' ? 'hidden' : '';
    $<HTMLButtonElement>('stats-next').disabled = steps === 0;
    $<HTMLButtonElement>('stats-prev').disabled = !log.length || dayKey(log[0]!.at) >= dayKey(first.getTime());
    const html = (view === 'day' ? gardenView(some, subjects, (e) => broughtBy(save, rounds - log.length + log.indexOf(e)), garden) + (some.length ? `<button class="btn wide" type="button" data-act="share">${icon('share')}แชร์สวน${steps ? 'ของวันนั้น' : 'ของวันนี้'}</button>` : '') + dayView(some, log, subjects, first) : view === 'all' ? '' : (view === 'week' ? weekView(list, today) : view === 'year' ? yearView(year(days, now, steps), today) : monthView(list, today)) + factsView(list) + (view !== 'week' && sum.rounds ? `<button class="btn wide" type="button" data-act="recap">${icon('play')}ดูสรุป${view === 'year' ? title : `เดือน${NAME.format(first)}`}</button>` : ''))
      + subjectView(all ? log : some, subjects) + (all ? allView(all, save.pals, growth(save), rounds) : '');
    if (page.dataset.was !== html) { page.innerHTML = html; page.dataset.was = html; }
  }
  box.addEventListener('beforetoggle', (e) => { if ((e as ToggleEvent).newState === 'open') go('month', 0); });
  return () => { if (box.matches(':popover-open')) paint(); };
}
