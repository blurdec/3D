import { expect, test } from 'vitest';
import { calendar, collision, schedule, holidayKey, exceptionKey, lessons, occurs, overlaps, validLesson, type Lesson } from '../src/classes';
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

test('a changed occurrence, a cancellation and a holiday leave the series intact', () => {
  const day = '2027-01-11', id = '123456789';
  const series = put({}, 'lesson:' + id, a, 1);
  const changed = put(series, exceptionKey(id, day), { ...a, repeat: 0, day, room: 'Hall' }, 2);
  expect(schedule(changed, day)[0]?.room).toBe('Hall');
  expect(schedule(changed, '2027-01-25')[0]?.room).toBe(a.room);
  expect(schedule(put(changed, holidayKey(day), true, 3), day)).toHaveLength(0);
  const cancelled = put(changed, exceptionKey(id, day), false, 4);
  expect(collision(cancelled, { ...a, day, repeat: 0 }, '')).toBeUndefined();
  expect(schedule(put(cancelled, exceptionKey(id, day), null, 5), day)).toHaveLength(1);
});
test('calendar exports local occurrences with UTF-8 line folding and escaped text', () => {
  const file = calendar([{ day: a.day, label: '', holiday: false, periods: [{ ...a, id: 'abc012345', title: 'คณิต'.repeat(16), room: 'A,B\nEND:VEVENT' }] }], new Date(0));
  expect(file).toContain('DTSTART:20261228T090000');
  expect(file).toContain('LOCATION:A\\,B\\nEND:VEVENT');
  expect(file.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
});

test('bounded recurring classes stop on their inclusive end date without phantom conflicts', () => {
  const bounded = { ...a, until: '2027-01-11' };
  expect(validLesson(bounded)).toBe(true);
  expect(validLesson({ ...bounded, until: '2026-12-01' })).toBe(false);
  expect(occurs(bounded, '2027-01-11')).toBe(true);
  expect(occurs(bounded, '2027-01-25')).toBe(false);
  expect(overlaps(bounded, { ...a, day: '2027-01-18', repeat: 7 })).toBe(false);
  expect(overlaps(bounded, { ...a, day: '2027-01-04', repeat: 7 })).toBe(true);
});
