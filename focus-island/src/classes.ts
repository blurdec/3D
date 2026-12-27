import { count, plus } from './jobs';
import { under, type Things } from './things';

export interface Lesson {
  title: string; room: string; building?: string; subject?: string; teacher?: string; credits?: number; day: string; start: string; end: string;
  repeat: 0 | 7 | 14; until?: string;
}
const time = /^([01]\d|2[0-3]):[0-5]\d$/;
const validDay = (day: unknown): day is string => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) &&
  Number.isFinite(count(day)) && plus(day, 0) === day;
export function validLesson(value: unknown): value is Lesson {
  const x = value as Lesson | null;
  return !!x && typeof x.title === 'string' && !!x.title.trim() && x.title.length <= 80 &&
    typeof x.room === 'string' && x.room.length <= 80 &&
    (x.building === undefined || (typeof x.building === 'string' && x.building.length <= 80)) &&
    (x.subject === undefined || (typeof x.subject === 'string' && /^[a-z0-9_-]{1,12}$/i.test(x.subject))) &&
    (x.teacher === undefined || (typeof x.teacher === "string" && x.teacher.length <= 80)) &&
    (x.credits === undefined || (Number.isFinite(x.credits) && x.credits >= 0 && x.credits <= 100)) &&
    validDay(x.day) && (x.until === undefined || (x.repeat !== 0 && validDay(x.until) && x.until >= x.day)) &&
    typeof x.start === 'string' && typeof x.end === 'string' && time.test(x.start) &&
    time.test(x.end) && x.start < x.end && [0, 7, 14].includes(x.repeat);
}
export function lessons(all: Things) {
  return under(all, 'lesson:').flatMap(([id, v]) =>
    /^[a-z0-9]{9}$/.test(id) && validLesson(v) ? [{ ...v, id }] : []);
}
export function occurs(x: Lesson, day: string): boolean {
  const gap = count(day) - count(x.day);
  return (!x.until || day <= x.until) && (gap === 0 || (gap > 0 && x.repeat > 0 && gap % x.repeat === 0));
}
export function overlaps(a: Lesson, b: Lesson): boolean {
  if (a.end <= b.start || b.end <= a.start) return false;
  if (!a.repeat) return occurs(b, a.day);
  if (!b.repeat) return occurs(a, b.day);
  const [slower, faster] = a.repeat >= b.repeat ? [a, b] : [b, a];
  const gap = count(faster.day) - count(slower.day);
  if (gap % faster.repeat) return false;
  const first = plus(slower.day, Math.max(0, Math.ceil(gap / slower.repeat)) * slower.repeat);
  return occurs(slower, first) && occurs(faster, first);
}

export const holidayKey = (day: string) => 'holiday:' + day;
export const exceptionKey = (id: string, day: string) => 'exception:' + id + ':' + day;
export type Period = Lesson & { id: string };
export function schedule(all: Things, day: string, list = lessons(all)): Period[] {
  if (all[holidayKey(day)]?.v === true) return [];
  return list.flatMap((x) => {
    if (!occurs(x, day)) return [];
    const change = all[exceptionKey(x.id, day)]?.v;
    if (change === false) return [];
    return [validLesson(change) && change.day === day ? { ...change, id: x.id } : x];
  }).sort((a, b) => a.start.localeCompare(b.start));
}
export function collision(all: Things, candidate: Lesson, id: string): Period | undefined {
  const others = lessons(all).filter((x) => x.id !== id);
  if (!candidate.repeat) return schedule(all, candidate.day, others).find((x) => candidate.start < x.end && candidate.end > x.start);
  const regular = others.find((x) => x.repeat && overlaps(candidate, x));
  if (regular) return regular;
  const dates = new Set(others.filter((x) => !x.repeat).map((x) => x.day));
  for (const key of Object.keys(all)) if (key.startsWith('exception:')) dates.add(key.slice(-10));
  for (const day of dates) {
    if (!occurs(candidate, day)) continue;
    const mine = schedule(all, day, [{ ...candidate, id }])[0];
    if (!mine) continue;
    const hit = schedule(all, day, others).find((x) => mine.start < x.end && mine.end > x.start);
    if (hit) return hit;
  }
  return;
}

export type Week = { day: string; label: string; holiday: boolean; periods: Period[] }[];
const escapeICS = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/[;,]/g, '\\$&');
function fold(line: string): string {
  let out = '', size = 0;
  const encoder = new TextEncoder();
  for (const char of line) {
    const n = encoder.encode(char).length;
    if (size + n > 75) { out += '\r\n '; size = 1; }
    out += char; size += n;
  }
  return out;
}
export function calendar(week: Week, now: Date): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Focus Island//Study week//EN'];
  const stamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  for (const { day, periods } of week) for (const x of periods) {
    const date = day.replaceAll('-', '') + 'T';
    lines.push('BEGIN:VEVENT', 'UID:' + x.id + '-' + day + '@island.blurdec.homes', 'DTSTAMP:' + stamp,
      'DTSTART:' + date + x.start.replace(':', '') + '00', 'DTEND:' + date + x.end.replace(':', '') + '00',
      'SUMMARY:' + escapeICS(x.title), 'LOCATION:' + escapeICS(x.room), 'DESCRIPTION:' + escapeICS(x.teacher ?? ''), 'END:VEVENT');
  }
  return [...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
