import type { Quake } from '../data/quake';
import type { View } from '../data/filter';
import { dotRadius } from '../geo';
import { t } from '../i18n';
import { thaiDistance } from '../near';
import { quakeName } from '../past';
import { quakeColor } from '../shaking';
import { formatClock, formatCount, formatDate, formatDay, formatDepth, formatKm, formatMag, formatShortDay } from '../text/format';
import { el, glow } from './dom';
import { growWindow, windowFor, type ListWindow } from './window';

export class EventList {
  private quakes: Quake[] = [];
  private view: ListWindow = { from: 0, to: 0 };
  private selected: string | null = null;
  /** The one row that Tab reaches. Arrow keys move it. */
  private current: string | null = null;
  private now = 0;
  private sort: View = 'world';

  constructor(
    private readonly root: HTMLElement,
    onSelect: (quake: Quake) => void,
    /** The row under the mouse or with the keyboard focus. */
    onPoint: (quake: Quake | null) => void,
  ) {
    root.addEventListener('pointerover', (e) => onPoint(this.quakeOf(e.target) ?? null));
    root.addEventListener('pointerleave', () => onPoint(null));
    root.addEventListener('focusin', (e) => onPoint(this.quakeOf(e.target) ?? null));
    root.addEventListener('focusout', () => onPoint(null));
    root.addEventListener('click', (e) => {
      const quake = this.quakeOf(e.target);
      if (!quake) return;
      this.current = quake.id;
      onSelect(quake);
    });
    root.addEventListener('keydown', (e) => this.onKey(e));
  }

  setQuakes(quakes: Quake[], sort: View, now: number, startOver: boolean): void {
    const focused = this.focused();
    this.quakes = quakes;
    this.now = now;
    this.sort = sort;
    if (startOver) {
      this.view = windowFor(null, quakes.length);
      this.root.closest('.events')?.scrollTo({ top: 0 });
    }
    else this.view = { from: Math.min(this.view.from, quakes.length), to: Math.min(quakes.length, Math.max(this.view.to, 80)) };
    this.render();
    if (focused) this.row(focused)?.focus({ preventScroll: true });
  }

  showMessage(title: string, text: string): void {
    this.quakes = [];
    this.root.replaceChildren(el('p', { class: 'empty' }, el('strong', {}, title), text ? el('span', {}, text) : null));
  }

  /** Marks a row and brings it into view, even when it is far down the list. */
  select(id: string | null, scroll: boolean): void {
    this.selected = id;
    if (id) {
      this.current = id;
      const index = this.quakes.findIndex((q) => q.id === id);
      if (index !== -1 && (index < this.view.from || index >= this.view.to)) {
        this.view = windowFor(index, this.quakes.length);
        this.render();
      }
    }
    // Change only the marks on the rows. Rebuilding them would drop the keyboard focus.
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('button[data-id]')) {
      button.toggleAttribute('aria-current', false);
      if (button.dataset.id === id) button.setAttribute('aria-current', 'true');
      button.tabIndex = button.dataset.id === this.current ? 0 : -1;
    }
    if (id && scroll) this.row(id)?.scrollIntoView({ block: 'center' });
  }

  private focused(): string | null {
    return this.root.contains(document.activeElement) ? (this.quakeOf(document.activeElement)?.id ?? null) : null;
  }

  private row(id: string): HTMLButtonElement | null {
    return this.root.querySelector(`button[data-id="${CSS.escape(id)}"]`);
  }

  private quakeOf(target: EventTarget | null): Quake | undefined {
    const id = (target as Element | null)?.closest<HTMLElement>('button[data-id]')?.dataset.id;
    return id ? this.quakes.find((q) => q.id === id) : undefined;
  }

  private grow(side: 'earlier' | 'later'): void {
    this.view = growWindow(this.view, side, this.quakes.length);
    this.render();
  }

  private onKey(e: KeyboardEvent): void {
    const quake = this.quakeOf(e.target);
    if (!quake || e.ctrlKey || e.metaKey || e.altKey) return;
    const index = this.quakes.indexOf(quake);
    const last = this.quakes.length - 1;
    const goal = { ArrowDown: index + 1, ArrowUp: index - 1, PageDown: index + 10, PageUp: index - 10, Home: 0, End: last }[e.key];
    if (goal === undefined) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(last, goal));
    if (next < this.view.from || next >= this.view.to) {
      // Keep the rows already on the page when moving to the next page, jump when it is far away.
      const side = next < this.view.from ? 'earlier' : 'later';
      const grown = growWindow(this.view, side, this.quakes.length);
      this.view = next >= grown.from && next < grown.to ? grown : windowFor(next, this.quakes.length);
    }
    this.current = this.quakes[next]!.id;
    this.render();
    this.row(this.current)?.focus();
  }

  private render(): void {
    const shown = this.quakes.slice(this.view.from, this.view.to);
    if (!shown.some((q) => q.id === this.current)) this.current = shown[0]?.id ?? null;

    const parts: HTMLElement[] = [];
    if (this.view.from > 0) parts.push(this.more('earlier', this.view.from));
    let day = '';
    let rows: HTMLElement | null = null;
    for (const quake of shown) {
      // Days only make sense as headings while the list runs through time.
      const title = this.sort === 'world' ? formatDay(quake.time, this.now) : '';
      if (title !== day || !rows) {
        day = title;
        rows = el('ol', {});
        parts.push(el('section', {}, title ? el('h3', {}, title) : null, rows));
      }
      rows.append(el('li', {}, this.button(quake)));
    }
    const left = this.quakes.length - this.view.to;
    if (left > 0) parts.push(this.more('later', left));
    this.root.replaceChildren(...parts);
  }

  private more(side: 'earlier' | 'later', left: number): HTMLElement {
    const button = el('button', { type: 'button', class: 'more' }, side === 'earlier' ? t().newer(formatCount(left)) : t().older(formatCount(left)));
    button.addEventListener('click', () => {
      const edge = side === 'later' ? this.quakes[this.view.to] : this.quakes[this.view.from - 1];
      this.grow(side);
      if (edge) this.row(edge.id)?.focus({ preventScroll: side === 'later' });
    });
    return button;
  }

  /** The two short facts at the end of a row. The first one is what the list is sorted by. */
  private facts(quake: Quake): [string, string] {
    switch (this.sort) {
      case 'world':
        return [formatClock(quake.time), t().atDepth(formatDepth(quake.depth))];
      case 'near':
        return [thaiDistance(quake) === 0 ? t().insideThailand : formatKm(thaiDistance(quake)), formatShortDay(quake.time)];
      case 'strong':
        return [formatShortDay(quake.time), formatClock(quake.time)];
      case 'felt':
        return [t().people(formatCount(quake.felt)), formatShortDay(quake.time)];
      case 'past':
        return [formatDate(quake.time), ''];
    }
  }

  private button(quake: Quake): HTMLElement {
    const { name, offset } = quakeName(quake);
    const away = thaiDistance(quake);
    // Past events have a name of their own, which leaves room for how far from Thailand they were.
    const under = this.sort !== 'past' ? offset : away === 0 ? t().insideThailand : t().fromThailand(formatKm(away));
    const [first, second] = this.facts(quake);
    return el('button', {
      type: 'button', class: 'event', 'data-id': quake.id,
      tabindex: quake.id === this.current ? '0' : '-1',
      'aria-current': quake.id === this.selected ? 'true' : false,
    },
      glow(quakeColor(quake), Math.min(30, 9 + dotRadius(quake.mag) * 1.7)),
      el('span', { class: 'event-mag' }, el('span', { class: 'unseen' }, `${t().magnitude} `), formatMag(quake.mag)),
      el('span', { class: 'event-place' }, el('strong', {}, name), under ? el('span', {}, under) : null),
      el('span', { class: 'event-facts' }, el('span', {}, first), second ? el('span', {}, second) : null),
    );
  }
}
