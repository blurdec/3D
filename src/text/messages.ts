import type { Filter } from '../data/filter';
import type { FailReason } from '../data/source';
import { t } from '../i18n';
import { formatCount, formatFloor, formatMinute } from './format';

/** One sentence for screen readers after the filter changed. */
export const summary = ({ period, minMag }: Filter, count: number) =>
  t().summary(period, minMag === 0 ? null : formatFloor(minMag), formatCount(count), count > 0);

export type FeedState =
  | { kind: 'loading' }
  | { kind: 'ready'; generated: number }
  | { kind: 'stale'; generated: number; reason: FailReason }
  | { kind: 'failed'; reason: FailReason };

export function feedStatus(state: FeedState): string {
  switch (state.kind) {
    case 'loading':
      return t().loading;
    case 'ready':
      return t().updated(formatMinute(state.generated));
    case 'stale':
      return `${t().reasons[state.reason]} ${t().showing(formatMinute(state.generated))}`;
    case 'failed':
      return t().reasons[state.reason];
  }
}

export type LinkName = 'usgs' | 'tmd' | 'ne' | 'plates';
export const LINKS: Record<LinkName, string> = {
  usgs: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php',
  tmd: 'https://earthquake.tmd.go.th/',
  ne: 'https://www.naturalearthdata.com/',
  plates: 'https://github.com/fraxen/tectonicplates',
};

/** Splits "text {name label} text" into plain pieces and links. */
export function richText(text: string): (string | { link: LinkName; text: string })[] {
  return text
    .split(/(\{\w+ [^}]+\})/)
    .filter((piece) => piece !== '')
    .map((piece) => {
      const link = /^\{(\w+) ([^}]+)\}$/.exec(piece);
      return link ? { link: link[1] as LinkName, text: link[2]! } : piece;
    });
}
