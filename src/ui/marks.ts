import { PERIOD_DAYS, type Period } from '../data/filter';
import { timeZone } from '../i18n';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const STEP: Record<Period, number> = { day: 6 * HOUR, week: DAY, month: 5 * DAY };

export interface TimeMark {
  /** 0 is the start of the period, 1 is its end. */
  at: number;
  label: string;
}

/** How far the chosen time zone is ahead of UTC at a moment. */
function ahead(time: number): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timeZone(), year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(time);
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')) - Math.floor(time / 60_000) * 60_000;
}

/** Labels under the time strip, on round hours or days in the chosen time zone. */
export function timeMarks(period: Period, end: number): TimeMark[] {
  const length = PERIOD_DAYS[period] * DAY;
  const step = STEP[period];
  const marks: TimeMark[] = [];
  for (let local = Math.floor((end + ahead(end)) / step) * step; ; local -= step) {
    // The offset can differ by an hour on the other side of a change to or from summer time.
    const time = local - ahead(local - ahead(local));
    if (time <= end - length) return marks;
    if (time > end) continue;
    const date = new Date(local);
    const label = period === 'day' ? `${String(date.getUTCHours()).padStart(2, '0')}:00` : String(date.getUTCDate());
    marks.unshift({ at: (time - (end - length)) / length, label });
  }
}

/** How many of these times, sorted from old to new, are not after `at`. */
export function countBefore(times: readonly number[], at: number): number {
  let [from, to] = [0, times.length];
  while (from < to) {
    const middle = (from + to) >> 1;
    if (times[middle]! <= at) from = middle + 1;
    else to = middle;
  }
  return from;
}
