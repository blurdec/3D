import type { Filter, MinMag, Period } from '../data/filter';
import { t } from '../i18n';
import { formatFloor } from '../text/format';
import { el } from './dom';

const PERIODS: readonly Period[] = ['day', 'week', 'month'];
const SIZES: readonly MinMag[] = [0, 1, 2.5, 4.5, 6];

export function mountFilters(form: HTMLFormElement, filter: Filter, onChange: (filter: Filter) => void): void {
  const place = (value: string) => `--count:${PERIODS.length};--chosen:${PERIODS.indexOf(value as Period)}`;
  const row = el('div', { class: 'choices', style: place(filter.period) },
    el('span', { class: 'marker', 'aria-hidden': 'true' }),
    ...PERIODS.map((value) =>
      el('label', {},
        el('input', { type: 'radio', name: 'period', value, checked: value === filter.period }),
        el('span', {}, t().periods[value]))));
  const size = el('select', { name: 'size', 'aria-label': t().size },
    ...SIZES.map((value) =>
      el('option', { value: String(value), selected: value === filter.minMag }, value === 0 ? t().everySize : t().sizeFrom(formatFloor(value)))));
  form.replaceChildren(el('fieldset', {}, el('legend', { class: 'unseen' }, t().period), row), size);
  form.onsubmit = (e) => e.preventDefault();
  form.onchange = () => {
    const data = new FormData(form);
    const period = data.get('period') as Period;
    row.setAttribute('style', place(period));
    onChange({ period, minMag: Number(data.get('size')) as MinMag });
  };
}
