import gsap from 'gsap';
import { rankAt, UNLOCKS } from '../island';
import { before, endOf, stops } from '../past';
import type { Save } from '../save';
import { $, icon, say } from './dom';

const DATE = new Intl.DateTimeFormat('th-TH', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const LANDS = new Set(['land1', 'land2', 'land3']);
/** How much faster than usual things rise while it plays. */
const FAST = 2.1;
interface Hands { save(): Save; /** Draw the island as in this save, or as it is. */ show(then: Save | undefined): void; within(box: { x: number; y: number; width: number; height: number } | undefined): void; begin(): void; done(): void; still(): boolean }

/** The island on any day since it began. It is the real one, drawn from the rounds that were there by then. */
export function setupPast(h: Hands): { open(): void; close(): void; readonly on: boolean } {
  const page = $('past'), panel = $('past-panel'), slide = $<HTMLInputElement>('past-at'), play = $<HTMLButtonElement>('past-play'), ticks = $('past-ticks'), milestones = $('past-milestones');
  let on = false, at = 0, timer = 0, playing = false, soon = 0;
  function label(): void {
    const s = h.save(), end = at ? endOf(s, at) : undefined, u = UNLOCKS.find((x) => x.at === at);
    say($('past-day'), at === s.rounds ? 'วันนี้' : at === 0 ? 'ก่อนรอบแรก' : end ? DATE.format(end) : 'ก่อนเริ่มจดวันที่');
    say($('past-more'), at ? `${rankAt(at)} · รอบที่ ${at.toLocaleString('th-TH')}${u ? ` · ได้${u.name}` : ''}` : 'เกาะเปล่ากับต้นอ่อนหนึ่งต้น');
    for (const b of milestones.querySelectorAll<HTMLButtonElement>('button')) b.ariaCurrent = String(Number(b.value) === at);
    slide.value = String(at); slide.style.setProperty('--at', `${s.rounds ? (at / s.rounds) * 100 : 0}%`); slide.ariaValueText = $('past-day').textContent;
  }
  const go = (n: number): void => { at = n; h.show(before(h.save(), n)); label(); };
  function halt(): void { clearTimeout(timer); playing = false; gsap.globalTimeline.timeScale(1); play.innerHTML = icon('again'); play.ariaLabel = 'เล่นตั้งแต่ต้น'; }
  function run(): void {
    const { rounds } = h.save(), all = stops(rounds);
    if (at >= rounds) go(0);
    playing = true; gsap.globalTimeline.timeScale(FAST); play.innerHTML = icon('pause'); play.ariaLabel = 'หยุดเล่น';
    const next = (): void => {
      const n = all.find((x) => x > at);
      if (n === undefined) { halt(); return; }
      go(n);
      const u = UNLOCKS.find((x) => x.at === n);
      // New land takes its time to rise out of the sea, and nothing should be planted on it before.
      timer = window.setTimeout(next, h.still() ? 700 : u && LANDS.has(u.id) ? 7800 / FAST + 500 : u ? 1500 : 620);
    };
    timer = window.setTimeout(next, 900);
  }
  function fit(): void {
    if (!on) return;
    const p = panel.getBoundingClientRect(), aside = p.left > innerWidth * 0.4;
    h.within(aside ? { x: 0, y: 0, width: p.left, height: innerHeight } : { x: 0, y: 0, width: innerWidth, height: p.top });
  }
  function close(): void {
    if (!on) return;
    halt(); cancelAnimationFrame(soon); on = false; page.hidden = true; document.body.classList.remove('bygone'); h.within(undefined); h.show(undefined); h.done();
  }
  play.onclick = () => { if (playing) halt(); else run(); };
  // While a finger drags, only the newest place is drawn.
  slide.oninput = () => { if (playing) halt(); at = Number(slide.value); label(); cancelAnimationFrame(soon); soon = requestAnimationFrame(() => go(at)); };
  milestones.onclick = (event) => {
    const b = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    halt(); go(Number(b.value));
  };
  $('past-close').onclick = close;
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && on) close(); });
  addEventListener('resize', () => requestAnimationFrame(fit));
  $('past-history').addEventListener('toggle', fit);
  return {
    get on() { return on; }, close,
    open() {
      const { rounds } = h.save();
      on = true; at = rounds; page.hidden = false; document.body.classList.add('bygone'); h.begin();
      slide.max = String(rounds); slide.disabled = play.disabled = !rounds;
      ticks.innerHTML = UNLOCKS.filter((u) => u.at <= rounds).map((u) => `<i style="left:${(u.at / rounds) * 100}%"></i>`).join('');
      $('past-history').hidden = !UNLOCKS.some((u) => u.at <= rounds);
      milestones.replaceChildren();
      for (const { at: n, name } of UNLOCKS.filter((u) => u.at <= rounds).reverse()) {
        const button = document.createElement('button'), li = document.createElement('li'), stamp = document.createElement('small');
        button.type = 'button'; button.className = 'btn'; button.value = String(n);
        const stampAt = endOf(h.save(), n);
        stamp.textContent = stampAt ? DATE.format(stampAt) : `รอบที่ ${n}`;
        button.append(name, stamp); li.append(button); milestones.append(li);
      }
      go(rounds); halt(); label(); fit(); play.focus({ preventScroll: true });
    },
  };
}
