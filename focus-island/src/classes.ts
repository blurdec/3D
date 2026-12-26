import { count, plus } from './jobs';
import { under, type Things } from './things';

export interface Lesson {
  title: string; room: string; day: string; start: string; end: string;
  repeat: 0 | 7 | 14;
}
const time = /^([01]\d|2[0-3]):[0-5]\d$/;
export function validLesson(value: unknown): value is Lesson {
  const x = value as Lesson | null;
  return !!x && typeof x.title === 'string' && !!x.title.trim() && x.title.length <= 80 &&
    typeof x.room === 'string' && x.room.length <= 80 &&
    typeof x.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.day) &&
    Number.isFinite(count(x.day)) && plus(x.day, 0) === x.day &&
    typeof x.start === 'string' && typeof x.end === 'string' && time.test(x.start) &&
    time.test(x.end) && x.start < x.end && [0, 7, 14].includes(x.repeat);
}
export function lessons(all: Things) {
  return under(all, 'lesson:').flatMap(([id, v]) =>
    /^[a-z0-9]{9}$/.test(id) && validLesson(v) ? [{ ...v, id }] : []);
}
export function occurs(x: Lesson, day: string): boolean {
  const gap = count(day) - count(x.day);
  return gap === 0 || (gap > 0 && x.repeat > 0 && gap % x.repeat === 0);
}
export function overlaps(a: Lesson, b: Lesson): boolean {
  if (a.end <= b.start || b.end <= a.start) return false;
  // For these periods a common occurrence must fall on the start of the less frequent series.
  if (!a.repeat) return occurs(b, a.day);
  if (!b.repeat) return occurs(a, b.day);
  return (count(a.day) - count(b.day)) % Math.min(a.repeat, b.repeat) === 0;
}
