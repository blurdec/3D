import type { Quake } from '../data/quake';
import { lang, t } from '../i18n';
import { nearestProvince } from '../near';
import { feltKm, peak, quakeColor, strengthName } from '../shaking';
import {
  formatAgo, formatCoordinates, formatCount, formatDepth, formatKm, formatMag, formatRough, formatTime, zoneName,
} from '../text/format';
import { placeParts } from '../text/place';
import { el, glow, iconButton } from './dom';

export function showCard(root: HTMLElement, quake: Quake, on: { close(): void; share(): void }): void {
  const { name, offset } = placeParts(quake.place);
  const { province, km } = nearestProvince(quake.lon, quake.lat);
  const felt = feltKm(quake.mag, quake.depth);
  const fact = (title: string, className: string, ...value: (string | Node)[]) =>
    el('div', className ? { class: className } : {}, el('dt', {}, title), el('dd', {}, ...value));

  root.replaceChildren(
    el('div', { class: 'card-top' },
      el('p', { class: 'card-mag' }, el('span', {}, t().magnitude), ' ', el('strong', {}, formatMag(quake.mag))),
      iconButton('share', t().share, on.share),
      iconButton('close', t().close, on.close, 'round close')),
    el('div', { class: 'card-place' },
      el('h2', {}, name),
      offset ? el('p', {}, offset) : null,
      el('p', { class: 'card-time' },
        el('span', {}, formatTime(quake.time)), ' ',
        // Thai pages always use Thai time. Elsewhere it is the reader's own zone, so it is named.
        lang() === 'th' ? null : el('span', { class: 'zone' }, `${zoneName(quake.time)} `),
        el('span', { class: 'ago' }, formatAgo(quake.time, Date.now())))),
    el('dl', {},
      fact(t().depth, '', formatDepth(quake.depth)),
      fact(t().reports, '', quake.felt > 0 ? t().people(formatCount(quake.felt)) : t().noReports),
      fact(t().strongest, '', glow(quakeColor(quake), 16), t().strengths[strengthName(peak(quake))]!),
      fact(t().reaches, '', felt > 0 ? t().about(formatRough(felt)) : t().notFelt),
      fact(t().closestProvince, 'wide', km === 0 ? t().inProvince(province[lang()]) : t().fromProvince(province[lang()], formatKm(km))),
      fact(t().coordinates, 'wide roomy', formatCoordinates(quake.lon, quake.lat))),
    el('p', { class: 'card-foot' },
      el('span', { class: 'roomy' }, quake.reviewed ? t().reviewed : t().automatic), ' ',
      el('a', { href: quake.url, target: '_blank', rel: 'noopener' }, t().openUsgs)),
  );
  root.hidden = false;
}
