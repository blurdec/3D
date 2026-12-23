import type { FailReason } from '../data/source';
import type { Period } from '../data/filter';
import en from './en';
import es from './es';
import fr from './fr';
import id from './id';
import ja from './ja';
import ko from './ko';
import th from './th';
import zh from './zh';

export type Lang = 'th' | 'en' | 'zh' | 'ja' | 'ko' | 'id' | 'es' | 'fr';

/** Every text on the page. Text in {braces} becomes a link. */
export interface Messages {
  title: string;
  caution: string;
  description: string;
  skip: string;
  language: string;

  world: string;
  near: string;
  strong: string;
  felt: string;
  past: string;
  views: string;

  period: string;
  periods: Record<Period, string>;
  size: string;
  everySize: string;
  sizeFrom(size: string): string;

  /** Small line above the big number. */
  counted(period: Period): string;
  quakes(count: string): string;
  /** Sentence for screen readers after the filter changed. */
  summary(period: Period, size: string | null, count: string, any: boolean): string;
  nearRange(km: string): string;
  pastCounted: string;

  shaking: string;
  /** Not felt, weak, light, moderate, strong, very strong, severe, violent. */
  strengths: readonly [string, string, string, string, string, string, string, string];
  lastHour: string;

  globe: string;
  globeHelp: string;
  globeLoading: string;
  noWebGL: string;
  globeFailed: string;
  globeLost: string;
  controls: string;
  zoomIn: string;
  zoomOut: string;
  goThailand: string;
  plates: string;
  platesFailed: string;

  timeline: string;
  play: string;
  stop: string;
  scrub: string;

  list: string;
  today: string;
  yesterday: string;
  newer(count: string): string;
  older(count: string): string;
  empty: string;
  emptyHint: string;
  noData: string;
  /** {tmd} is the Thai Meteorological Department. */
  nearNote: string;
  pastNote: string;

  details: string;
  close: string;
  share: string;
  copied: string;
  magnitude: string;
  localTime(zone: string): string;
  depth: string;
  atDepth(km: string): string;
  strongest: string;
  inThailand: string;
  reaches: string;
  about(km: string): string;
  /** For events beyond what the formula covers, where the distance is a lower limit. */
  over(km: string): string;
  notFelt: string;
  reports: string;
  people(count: string): string;
  noReports: string;
  closestProvince: string;
  inProvince(name: string): string;
  fromProvince(name: string, km: string): string;
  fromThailand(km: string): string;
  insideThailand: string;
  coordinates: string;
  /** North, south, east, west after a coordinate. */
  directions: readonly [string, string, string, string];
  reviewed: string;
  automatic: string;
  openUsgs: string;
  unknown: string;

  loading: string;
  updated(time: string): string;
  /** When the past events were copied from USGS. */
  pastFrom(date: string): string;
  showing(time: string): string;
  reasons: Record<FailReason, string>;
  retry: string;
  retrying: string;
  linkFailed: string;

  aboutTitle: string;
  /** {usgs}, {tmd}, {ne} and {plates} mark links. */
  aboutText: readonly string[];

  km(n: string): string;
  /** The 16 compass points from north, clockwise, as they appear in `offset`. */
  compass: readonly string[];
  offset(km: string, direction: string): string;
  beside(direction: string): string;
  region(name: string): string;
  noPlace: string;
}

export const LANGS: readonly { code: Lang; name: string; locale: string }[] = [
  { code: 'th', name: 'ไทย', locale: 'th-TH-u-ca-buddhist-nu-latn' },
  { code: 'en', name: 'English', locale: 'en-GB' },
  { code: 'zh', name: '中文', locale: 'zh-CN' },
  { code: 'ja', name: '日本語', locale: 'ja-JP' },
  { code: 'ko', name: '한국어', locale: 'ko-KR' },
  { code: 'id', name: 'Bahasa Indonesia', locale: 'id-ID' },
  { code: 'es', name: 'Español', locale: 'es-ES' },
  { code: 'fr', name: 'Français', locale: 'fr-FR' },
];

export const TEXTS: Record<Lang, Messages> = { th, en, zh, ja, ko, id, es, fr };

const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

let current: Lang = 'th';
let zone = 'Asia/Bangkok';

export const lang = () => current;
/** Texts in the chosen language. */
export const t = () => TEXTS[current];
export const locale = () => LANGS.find((l) => l.code === current)!.locale;
/** Thai pages always use Thai time. Other languages use the time where the reader is. */
export const timeZone = () => zone;

export function setLang(next: Lang, readerZone = browserZone()): void {
  current = next;
  zone = next === 'th' ? 'Asia/Bangkok' : readerZone;
}
