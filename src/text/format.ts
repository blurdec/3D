import { shownMag } from '../data/filter';
import { lang, locale, t, timeZone } from '../i18n';

const dates = new Map<string, Intl.DateTimeFormat>();
function date(options: Intl.DateTimeFormatOptions, as = locale()): Intl.DateTimeFormat {
  const key = `${as}|${timeZone()}|${JSON.stringify(options)}`;
  let format = dates.get(key);
  if (!format) dates.set(key, (format = new Intl.DateTimeFormat(as, { timeZone: timeZone(), ...options })));
  return format;
}

const numbers = new Map<string, Intl.NumberFormat>();
function number(value: number, digits: number): string {
  const key = `${locale()}|${digits}`;
  let format = numbers.get(key);
  if (!format) numbers.set(key, (format = new Intl.NumberFormat(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits })));
  return format.format(value).replace('-', '−');
}

/** Thai times end with "น.", and the full date is put together by hand to leave out "พ.ศ.". */
const thai = () => lang() === 'th';
const clock = (time: number, seconds: boolean) =>
  date({ hour: '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}), hourCycle: 'h23' }, 'en-GB').format(time) + (thai() ? ' น.' : '');

function fullDate(time: number): string {
  const parts = date({ day: 'numeric', month: 'long', year: 'numeric' });
  if (!thai()) return parts.format(time);
  const { day, month, year } = Object.fromEntries(parts.formatToParts(time).map((p) => [p.type, p.value]));
  return `${day} ${month} ${year}`;
}

function both(time: number, seconds: boolean): string {
  if (thai()) return `${fullDate(time)} เวลา ${clock(time, seconds)}`;
  return lang() === 'en' ? `${fullDate(time)} at ${clock(time, seconds)}` : `${fullDate(time)} ${clock(time, seconds)}`;
}

/** Full date and time, for example "23 ธันวาคม 2569 เวลา 00:12:35 น." */
export const formatTime = (time: number) => both(time, true);
/** The same without seconds, for the age of the data. */
export const formatMinute = (time: number) => both(time, false);
export const formatClock = (time: number) => clock(time, false);

const dayMonth = (time: number) => date({ day: 'numeric', month: 'long' }).format(time);
/** Day and month in short, for rows that are not grouped by day. */
export const formatShortDay = (time: number) => date({ day: 'numeric', month: 'short' }).format(time);
/** The same with the year, for events of long ago. */
export function formatDate(time: number): string {
  const parts = date({ day: 'numeric', month: 'short', year: 'numeric' });
  if (!thai()) return parts.format(time);
  const { day, month, year } = Object.fromEntries(parts.formatToParts(time).map((p) => [p.type, p.value]));
  return `${day} ${month} ${year}`;
}
/** Day and time without the year, for the time strip. */
export const formatMoment = (time: number) => `${dayMonth(time)} ${formatClock(time)}`;

/** The reader's offset from UTC, for example "GMT+7". */
export const zoneName = (time: number) =>
  date({ timeZoneName: 'shortOffset' }, 'en-GB').formatToParts(time).find((p) => p.type === 'timeZoneName')?.value ?? timeZone();

/** Heading for a day in the list. */
export function formatDay(time: number, now: number): string {
  const calendar = date({}, 'en-CA');
  const day = calendar.format(time);
  if (day === calendar.format(now)) return t().today;
  if (day === calendar.format(now - 86_400_000)) return t().yesterday;
  return dayMonth(time);
}

export function formatAgo(time: number, now: number): string {
  const words = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' });
  const minutes = Math.floor((now - time) / 60_000);
  if (minutes < 1) return words.format(0, 'second');
  if (minutes < 60) return words.format(-minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return words.format(-hours, 'hour');
  const days = Math.floor(hours / 24);
  if (days < 60) return words.format(-days, 'day');
  // Counted, not named: "last year" would be wrong for an event of 21 months ago.
  const counted = new Intl.RelativeTimeFormat(locale(), { numeric: 'always' });
  return days < 366 ? counted.format(-Math.min(11, Math.round(days / 30.44)), 'month') : counted.format(-Math.floor(days / 365.25), 'year');
}

export const formatMag = (mag: number | null) => (mag === null ? '–' : number(shownMag(mag), 1));
export const formatDepth = (depth: number | null) =>
  depth === null ? t().unknown : t().km(number(Math.round(depth * 10) / 10, 1));
export const formatCount = (n: number) => number(n, 0);
export const formatKm = (km: number) => t().km(number(km, 0));
/** For estimates: two digits that count, no more. */
export function formatRough(km: number): string {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, km))) - 1);
  return formatKm(Math.round(km / step) * step);
}
/** A smallest magnitude as people write it: 2.5, but 6 rather than 6.0. */
export const formatFloor = (mag: number) => number(mag, Number.isInteger(mag) ? 0 : 1);

/** Rounds a half up, as USGS does. Plain formatting turns 147.6085 into 147.608. */
const degrees = (value: number) => number(Math.round(Math.abs(value) * 1000) / 1000, 3);
export function formatCoordinates(lon: number, lat: number): string {
  const [north, south, east, west] = t().directions;
  return `${degrees(lat)}° ${lat < 0 ? south : north}, ${degrees(lon)}° ${lon < 0 ? west : east}`;
}
