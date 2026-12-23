import type { MinMag, Period, View } from './data/filter';
import { LANGS, type Lang } from './i18n';

/** What an address like ?period=month&event=us7000u727 can hold. */
export interface PageState {
  period: Period;
  minMag: MinMag;
  view: View;
  event: string | null;
  /** Null when the link does not ask for a language. */
  lang: Lang | null;
  /** The boundaries between tectonic plates are drawn on the globe. */
  plates: boolean;
}

const PERIODS: readonly Period[] = ['day', 'week', 'month'];
const SIZES: readonly MinMag[] = [0, 1, 2.5, 4.5, 6];
const VIEWS: readonly View[] = ['world', 'near', 'strong', 'felt', 'past'];
export const USUAL = { period: 'week', minMag: 2.5, view: 'world' } as const;

export function readLink(search: string): PageState {
  const query = new URLSearchParams(search);
  const one = <T>(name: string, known: readonly T[], usual: T): T => known.find((v) => String(v) === query.get(name)) ?? usual;
  const event = query.get('event');
  return {
    period: one('period', PERIODS, USUAL.period),
    minMag: one('min', SIZES, USUAL.minMag),
    view: one('view', VIEWS, USUAL.view),
    event: event && /^[a-z0-9_-]{4,40}$/i.test(event) ? event : null,
    lang: one<Lang | null>('lang', LANGS.map((l) => l.code), null),
    plates: query.get('plates') === '1',
  };
}

/** The other way round. Only what differs from the usual view is written, so addresses stay short. */
export function writeLink({ period, minMag, view, event, lang, plates }: PageState): string {
  const query = new URLSearchParams();
  if (period !== USUAL.period) query.set('period', period);
  if (minMag !== USUAL.minMag) query.set('min', String(minMag));
  if (view !== USUAL.view) query.set('view', view);
  if (event) query.set('event', event);
  if (plates) query.set('plates', '1');
  if (lang) query.set('lang', lang);
  const text = query.toString();
  return text && `?${text}`;
}
