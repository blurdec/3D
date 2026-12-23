import { t } from '../i18n';
import { el } from './dom';

export function mountLegend(root: HTMLElement): void {
  root.replaceChildren(
    el('span', { class: 'legend-title' }, t().shaking),
    el('span', { class: 'scale' },
      el('span', {}, t().strengths[1]),
      el('span', { class: 'scale-bar', 'aria-hidden': 'true' }),
      el('span', {}, t().strengths[6])),
    el('span', { class: 'ripple-note', id: 'ripple-note', hidden: true }, el('span', { class: 'ripple', 'aria-hidden': 'true' }), t().lastHour),
  );
}
