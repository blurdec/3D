import { nextMonday, suggestedMinutes } from '../study-tools';
import { doneIn, goalOf, SPANS, type Span } from '../goals';
import { broughtBy, rankAt } from '../island';
import type { Save } from '../save';
import { back, dayKey, daysOf, long, month, streak, total, week, within, type Dated } from '../stats';
import garden from './garden.webp';
import { table } from '../backup';
import { growth, records, semester, year, type Recap, type Term } from '../recap';
import { allView, dayView, factsView, FULL, gardenView, monthView, subjectView, weekView, yearView } from './charts';
import { $, say } from './dom';
import { icon } from './dom';
import { hand } from './keep';
import { tips } from './tips';

const SHORT = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }), MONTH = new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric' });
const NAME = new Intl.DateTimeFormat('th-TH', { month: 'long' });
const WRAPPED = { week: 'ดูสรุปสัปดาห์', month: 'ดูสรุปเดือน', semester: 'ดูสรุปเทอม', year: 'ดูสรุปทั้งปี' };
const count = (n: number): string => n.toLocaleString('th-TH');
type View = 'day' | 'week' | 'month' | 'semester' | 'year' | 'all';
const YEAR = new Intl.DateTimeFormat('th-TH', { year: 'numeric' }), SINCE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });

/** The statistics window: one day, seven days, a month or a year, any of them earlier, and the whole time. `tell` opens a day, a month or a year as a story. */
export function setupStats(current: () => Save, tell: (span: Recap['span'] | 'day', ago: number, term?: Term) => void, setNext?: (day:string,min:number)=>void): () => void {
  const box = $('stats'), page = $('stats-page'), tip = $('tip'), tabs = [...$('stats-tabs').querySelectorAll('button')];
  let term: Term | undefined;
  page.addEventListener('change', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches('[data-term]') || !input.validity.valid) return;
    const start = page.querySelector<HTMLInputElement>('[data-term=start]')!.value;
    const months = page.querySelector<HTMLInputElement>('[data-term=months]')!.valueAsNumber;
    if (!/^\d{4}-\d{2}$/.test(start) || !(months >= 1 && months <= 6 && Number.isInteger(months))) return;
    term = { start: (Number(start.slice(0,4)) - new Date().getFullYear()) * 12 + Number(start.slice(5)) - 1, months };
    go('semester', 0);
  });
  let view: View = 'month', steps = 0, wanted = '';
  const go = (v: View, n: number): void => { view = v; steps = n; tip.hidden = true; paint(); };
  for (const t of tabs) t.onclick = () => go(t.value as View, 0);
  $('stats-prev').onclick = () => go(view, steps + 1);
  $('stats-next').onclick = () => go(view, steps - 1);
  // A day in the week or the month opens that day.
  page.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-act=share]');
    if (b) { tell('day', steps); return; }
    const act = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'next-week') {
      const now=Date.now(), days=daysOf(current().log);
      setNext?.(nextMonday(now),suggestedMinutes(total(week(days,now)).minutes));paint();return;
    }
    if (act === 'recap') { tell(view as Recap['span'], steps, term); return; }
    if (act === 'table') { void hand(new File([table(current())], `palisle-${dayKey(Date.now())}.csv`, { type: 'text/csv' })); return; }
    const m1 = (e.target as Element).closest<HTMLElement>('[data-month]')?.dataset.month?.split('-').map(Number);
    if (m1) { const now = new Date(); go('month', (now.getFullYear() - m1[0]!) * 12 + now.getMonth() + 1 - m1[1]!); return; }
    const key = (e.target as Element).closest<HTMLElement>('[data-day]')?.dataset.day;
    if (!key) return;
    const [y, m, d] = key.split('-').map(Number), now = new Date();
    go('day', Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y!, m! - 1, d!)) / 86_400_000));
  };
  tips(page, tip);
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
    else if (view === 'semester') { list = semester(days, now, steps, term).flat(); title = `${NAME.format(list[0]!.date)} – ${MONTH.format(list.at(-1)!.date)}`; }
    else if (view === 'year') { list = year(days, now, steps).flat(); title = `ปี ${YEAR.format(list[0]!.date).replace(/\D+/g, '')}`; }
    else { list = [{ date: new Date(all?.since ?? now), minutes: all?.minutes ?? 0, rounds: all ? log.length : 0 }]; title = all ? `ตั้งแต่ ${SINCE.format(all.since)}` : 'ตั้งแต่วันแรก'; }
    const first = list[0]!.date, some = within(log, first, list.at(-1)!.date), sum = total(list);
    say($('stats-title-now'), title);
    say($('stats-sum'), sum.rounds ? `${long(sum.minutes)} · ${count(sum.rounds)} รอบ${view === 'day' ? '' : ` · อ่าน ${count(all ? all.days : list.filter((d) => d.rounds).length)} วัน`}` : 'ยังไม่มีรอบ');
    $('stats-prev').style.visibility = $('stats-next').style.visibility = view === 'all' ? 'hidden' : '';
    $<HTMLButtonElement>('stats-next').disabled = steps === 0;
    $<HTMLButtonElement>('stats-prev').disabled = !log.length || dayKey(log[0]!.at) >= dayKey(first.getTime());
    const controls = view === 'semester' ? `<div class="term-window">
      <label>เดือนเปิดเทอม<input type="month" required data-term="start" value="${dayKey(first.getTime()).slice(0,7)}" max="${dayKey(now).slice(0,7)}"></label>
      <label>จำนวนเดือน<input type="number" required data-term="months" min="1" max="6" value="${term?.months ?? 6}"></label>
      <small>เปรียบเทียบกับช่วงที่เริ่มก่อนหน้า 6 เดือน</small></div>` : '';
    const target=nextMonday(now), suggestion=suggestedMinutes(sum.minutes);
    const advice=view==='week' && steps===0 && setNext ? `<section class="term-window"><p>เป้าหมายที่แนะนำสำหรับสัปดาห์หน้า ${long(suggestion)}</p>
      <button type="button" class="btn" data-act="next-week">${save.things['goal:week:'+target]?.v===suggestion?'ตั้งเป้าสัปดาห์หน้าแล้ว':'ใช้เป้าหมายนี้สัปดาห์หน้า'}</button></section>` : '';
    const html = advice + controls + (view === 'day' ? gardenView(some, subjects, (e) => broughtBy(save, rounds - log.length + log.indexOf(e)), garden) + (some.length ? `<button class="btn wide" type="button" data-act="share">${icon('share')}แชร์สวน${steps ? 'ของวันนั้น' : 'ของวันนี้'}</button>` : '') + dayView(some, log, subjects, first) : view === 'all' ? '' : (view === 'week' ? weekView(list, today) : view === 'year' ? yearView(year(days, now, steps), today) : view === 'semester' ? yearView(semester(days, now, steps, term), today) : monthView(list, today)) + factsView(list) + (sum.rounds ? `<button class="btn wide" type="button" data-act="recap">${icon('play')}${WRAPPED[view]}</button>` : ''))
      + subjectView(all ? log : some, subjects) + (all ? allView(all, save.pals, growth(save), rounds) : '');
    if (page.dataset.was !== html) { page.innerHTML = html; page.dataset.was = html; }
  }
  box.addEventListener('beforetoggle', (e) => { if ((e as ToggleEvent).newState === 'open') go('month', 0); });
  return () => { if (box.matches(':popover-open')) paint(); };
}
