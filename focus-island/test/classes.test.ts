import { expect, test } from 'vitest';
import { lessons, occurs, overlaps, validLesson, type Lesson } from '../src/classes';
import { put } from '../src/things';
const a: Lesson = { title: 'Math', room: '201', start: '09:00', end: '10:00', day: '2026-12-28', repeat: 14 };
test('biweekly recurrence starts on the chosen date across years', () => {
  expect(occurs(a, '2026-12-14')).toBe(false);
  expect(occurs(a, '2027-01-04')).toBe(false);
  expect(occurs(a, '2027-01-11')).toBe(true);
});
test('distinguishes adjacent slots, opposite weeks and future conflicts', () => {
  expect(overlaps(a, { ...a, start: '10:00', end: '11:00' })).toBe(false);
  expect(overlaps(a, { ...a, day: '2027-01-04' })).toBe(false);
  expect(overlaps(a, { ...a, day: '2027-01-04', repeat: 7 })).toBe(true);
  expect(overlaps(a, { ...a, day: '2027-01-11', repeat: 0 })).toBe(true);
});
test('invalid or deleted lessons never render', () => {
  for (const x of [null, { ...a, day: '2026-02-31' }, { ...a, end: a.start }, { ...a, start: '99:00' }]) expect(validLesson(x)).toBe(false);
  const saved = put({}, 'lesson:123456789', a, 1);
  expect(lessons(saved)).toHaveLength(1);
  expect(lessons(put(saved, 'lesson:123456789', null, 2))).toEqual([]);
});
