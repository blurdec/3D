import type { View } from '../data/filter';
import { t } from '../i18n';
import { el } from './dom';
import { icon } from './icons';

export const VIEWS: readonly View[] = ['world', 'near', 'strong', 'felt'];

export function mountViews(root: HTMLElement, current: View, onChange: (view: View) => void): void {
  root.replaceChildren(...VIEWS.map((view) => {
    const button = el('button', { type: 'button', 'data-view': view, 'aria-current': view === current ? 'true' : false }, icon(view), el('span', {}, t()[view]));
    button.addEventListener('click', () => {
      for (const other of root.querySelectorAll('button')) other.removeAttribute('aria-current');
      button.setAttribute('aria-current', 'true');
      button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      onChange(view);
    });
    return button;
  }));
}
