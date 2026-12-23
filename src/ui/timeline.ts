import { PERIOD_DAYS, type Period } from '../data/filter';
import type { Quake } from '../data/quake';
import { t } from '../i18n';
import { quakeColor } from '../shaking';
import { formatCount, formatMoment } from '../text/format';
import { byId, el } from './dom';
import { icon } from './icons';
import { countBefore, timeMarks } from './marks';

const STEPS = 1000;
/** Seconds a replay takes. The globe goes round once in that time. */
export const REPLAY_SECONDS: Record<Period, number> = { day: 12, week: 16, month: 20 };

export interface TimelineEvents {
  /** The moment to show, from 0 to 1, or null for everything. `length` is how many seconds the whole strip takes. */
  move(at: number | null, length: number): void;
  play(seconds: number): void;
}

/**
 * Every event as one line, placed by time, with its height set by magnitude and its colour by how strongly it shook.
 * Playing or dragging along it shows the globe, and the number above, as they were at that moment.
 */
export class Timeline {
  private readonly canvas = el('canvas', { 'aria-hidden': 'true' });
  private readonly later = el('div', { class: 'later', 'aria-hidden': 'true' });
  private readonly marks = el('div', { class: 'marks', 'aria-hidden': 'true' });
  private readonly slider = el('input', {
    type: 'range', min: '0', max: String(STEPS), value: String(STEPS),
  });
  private readonly button = el('button', { type: 'button', class: 'round play' });

  private quakes: Quake[] = [];
  /** When they happened, from old to new. */
  private times: number[] = [];
  private title = '';
  private from = 0;
  private to = 1;
  private period: Period = 'week';
  private frame = 0;
  private drawn = '';

  constructor(
    root: HTMLElement,
    private readonly label: HTMLElement,
    private readonly count: HTMLElement,
    private readonly events: TimelineEvents,
  ) {
    const strip = el('div', { class: 'strip' }, this.canvas, this.later, this.slider);
    root.append(this.button, el('div', { class: 'strip-box' }, strip, this.marks));

    this.button.addEventListener('click', () => {
      if (this.frame) this.rest();
      else {
        const seconds = REPLAY_SECONDS[this.period];
        events.play(seconds);
        this.play(seconds);
      }
    });
    this.slider.addEventListener('input', () => {
      this.stop();
      const at = this.slider.valueAsNumber / STEPS;
      if (at >= 1) this.rest();
      else this.show(at, 14);
    });
    new ResizeObserver(() => this.draw()).observe(strip);
  }

  /** `title` says what the number counts while the whole period is shown. */
  setQuakes(quakes: Quake[], period: Period, end: number, title: string): void {
    this.title = title;
    this.times = quakes.map((q) => q.time).sort((a, b) => a - b);
    // Large ones last, so they stay visible in a crowded month.
    this.quakes = [...quakes].sort((a, b) => (a.mag ?? 0) - (b.mag ?? 0));
    this.period = period;
    this.to = end;
    this.from = end - PERIOD_DAYS[period] * 86_400_000;
    this.marks.replaceChildren(
      ...timeMarks(period, end).map(({ at, label }) => el('span', { style: `left:${(at * 100).toFixed(2)}%` }, label)),
    );
    this.drawn = '';
    this.draw();
    this.slider.setAttribute('aria-label', t().scrub);
    this.slider.disabled = this.button.disabled = quakes.length === 0;
    this.name();
    if (this.slider.value === String(STEPS)) this.read(null);
  }

  /** What the button does now: start, or stop. */
  private name(): void {
    const text = this.frame ? t().stop : t().play;
    this.button.setAttribute('aria-label', text);
    this.button.title = text;
    this.button.replaceChildren(icon(this.frame ? 'stop' : 'play'));
  }

  /** The big number, for a moment or for the whole period. */
  private read(moment: number | null): void {
    this.label.textContent = moment === null ? this.title : formatMoment(moment);
    this.count.textContent = t().quakes(formatCount(moment === null ? this.times.length : countBefore(this.times, moment)));
  }

  /** Runs through the whole period once. */
  play(seconds: number): void {
    this.stop();
    let before = performance.now();
    let at = 0;
    const step = (now: number) => {
      // A hidden page pauses the clock. Do not leap ahead when it comes back.
      at += Math.min(0.05, Math.max(0, (now - before) / 1000)) / seconds;
      before = now;
      if (at >= 1 + 1.5 / seconds) {
        this.rest();
        return;
      }
      this.show(at, seconds);
      this.frame = requestAnimationFrame(step);
    };
    this.show(0, seconds);
    this.frame = requestAnimationFrame(step);
    this.name();
  }

  /** Back to showing the whole period. */
  rest(): void {
    this.stop();
    this.slider.value = String(STEPS);
    this.slider.removeAttribute('aria-valuetext');
    this.later.style.transform = 'scaleX(0)';
    this.read(null);
    this.events.move(null, 1);
  }

  private stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.name();
  }

  private show(at: number, length: number): void {
    const shown = Math.min(1, at);
    const moment = this.from + shown * (this.to - this.from);
    this.read(moment);
    this.slider.value = String(Math.round(shown * STEPS));
    this.slider.setAttribute('aria-valuetext', formatMoment(moment));
    this.later.style.transform = `scaleX(${(1 - shown).toFixed(4)})`;
    this.events.move(at, length);
  }

  private draw(): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (width === 0 || this.drawn === `${width} ${height}`) return;
    this.drawn = `${width} ${height}`;
    const density = Math.min(2, window.devicePixelRatio);
    this.canvas.width = Math.round(width * density);
    this.canvas.height = Math.round(height * density);
    const draw = this.canvas.getContext('2d');
    if (!draw) return;
    draw.scale(density, density);
    draw.globalAlpha = 0.9;
    for (const quake of this.quakes) {
      const x = ((quake.time - this.from) / (this.to - this.from)) * width;
      const tall = Math.max(3, Math.min(1, Math.max(0, quake.mag ?? 0) / 8) ** 1.6 * height);
      draw.fillStyle = quakeColor(quake);
      draw.beginPath();
      draw.roundRect(x - 1, height - tall, 2, tall, [1, 1, 0, 0]);
      draw.fill();
    }
  }
}

export const mountTimeline = (events: TimelineEvents) =>
  new Timeline(byId('timeline'), byId('reading-label'), byId('count'), events);
