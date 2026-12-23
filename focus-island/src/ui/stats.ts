import type { Save } from '../save';
import { rankAt } from '../island';
import { scale, streak, week } from '../stats';
import { $, say } from './dom';

const name = new Intl.DateTimeFormat('th-TH', { weekday: 'long', day: 'numeric', month: 'short' }), short = new Intl.DateTimeFormat('th-TH', { weekday: 'narrow' });
const num = (n: number): string => Math.round(n).toLocaleString('th-TH');
const chart = $('chart'), tip = $('tip'), table = $('week-table');

/** One column a day. The number shows on today and on the best day; the others show theirs when pointed at. */
const cols = Array.from({ length: 7 }, () => {
  const col = document.createElement('div'), value = document.createElement('b'), bar = document.createElement('i'), day = document.createElement('span');
  col.className = 'col'; col.tabIndex = 0; col.setAttribute('role', 'img');
  col.append(value, bar, day);
  chart.append(col);
  const show = (): void => {
    const [when, what] = [col.dataset.when!, col.dataset.what!], strong = document.createElement('b');
    strong.textContent = what; tip.replaceChildren(strong, when);
    tip.hidden = false;
    const x = col.offsetLeft + col.offsetWidth / 2, half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(chart.offsetWidth - half, Math.max(half, x))}px`;
  };
  const hide = (): void => { tip.hidden = true; };
  col.addEventListener('pointerenter', show); col.addEventListener('focus', show);
  col.addEventListener('pointerleave', hide); col.addEventListener('blur', hide);
  return { col, value, bar, day };
});

export function paintStats(save: Save): void {
  const now = Date.now(), days = week(save.days, now), most = Math.max(...days.map((d) => d.minutes)), top = scale(most);
  say($('s-today'), num(days[6]!.minutes));
  say($('s-rounds'), num(save.rounds));
  say($('s-rank'), rankAt(save.rounds));
  say($('s-streak'), num(streak(save.days, now)));
  say($('y-top'), num(top)); say($('y-mid'), num(top / 2));
  const best = days.findLastIndex((d) => d.minutes === most);
  days.forEach((d, i) => {
    const { col, value, bar, day } = cols[i]!;
    col.dataset.when = name.format(d.date); col.dataset.what = d.rounds ? `${num(d.minutes)} นาที ${num(d.rounds)} รอบ` : 'ยังไม่มีรอบ';
    col.setAttribute('aria-label', `${col.dataset.when} ${col.dataset.what}`);
    col.classList.toggle('today', i === 6);
    bar.style.height = `calc((100% - 22px) * ${d.minutes / top})`;
    bar.toggleAttribute('data-none', !d.minutes);
    say(value, d.minutes && (i === 6 || i === best) ? num(d.minutes) : '');
    value.style.bottom = `calc(22px + (100% - 22px) * ${d.minutes / top} + 3px)`;
    say(day, i === 6 ? 'วันนี้' : short.format(d.date));
  });
  $('no-week').hidden = most > 0;
  table.innerHTML = days.map((d) => `<tr><th scope="row">${name.format(d.date)}</th><td>${num(d.minutes)} นาที</td><td>${num(d.rounds)} รอบ</td></tr>`).join('');
}
