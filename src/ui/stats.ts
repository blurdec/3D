import { mostFelt, strongest } from '../data/filter';
import type { Quake } from '../data/quake';
import { t } from '../i18n';
import { closestToThailand } from '../near';
import { formatCount, formatKm, formatMag } from '../text/format';
import { placeParts } from '../text/place';
import { el } from './dom';

/** The events people look for first. Each one opens on the globe. */
export function showStats(root: HTMLElement, quakes: Quake[], onSelect: (quake: Quake) => void): void {
  const stat = (title: string, value: string, quake: Quake) => {
    const button = el('button', { type: 'button' },
      el('span', { class: 'stat-title' }, title), el('strong', {}, value), el('span', { class: 'stat-place' }, placeParts(quake.place).name));
    button.addEventListener('click', () => onSelect(quake));
    return button;
  };
  // With a single event the three would say the same thing, and the list already shows it.
  if (quakes.length < 2) return root.replaceChildren();
  const top = strongest(quakes);
  const felt = mostFelt(quakes);
  const near = closestToThailand(quakes);
  root.replaceChildren(
    ...(top ? [stat(t().strong, formatMag(top.mag), top)] : []),
    ...(felt ? [stat(t().felt, t().people(formatCount(felt.felt)), felt)] : []),
    ...(near ? [stat(t().near, near.km === 0 ? t().insideThailand : formatKm(near.km), near.quake)] : []),
  );
}
