import { expect, test } from 'vitest';
import { calendar, type Week } from '../src/classes';
import { readSchedule, weeklyCsv } from '../src/schedule-files';

const one = { id: 'abcdefghi', title: '=Math, "Calculus"', room: 'Room 2', building: 'North', teacher: 'Taylor', credits: 3, day: '2026-12-14', start: '13:00', end: '14:00', repeat: 7 as const };
const week: Week = [{ day: '2026-12-21', label: 'Monday', holiday: false, periods: [one] }];

test('weekly CSV round trips the resolved date, credits, escaped text, and building', () => {
  const exported = weeklyCsv(week);
  expect(exported).toContain(`"'=Math, ""Calculus"""`);
  expect(readSchedule(exported, 'csv')).toEqual({
    periods: [{ lesson: { title: one.title, room: one.room, building: one.building, teacher: one.teacher, credits: one.credits, day: '2026-12-21', start: one.start, end: one.end, repeat: 0 }, skipped: [] }], rejected: 0,
  });
  expect(readSchedule('other,name\na,b', 'csv').invalid).toBe(true);
  expect(readSchedule('title,date,start,end\nExam,2026-02-30,09:00,10:00', 'csv').rejected).toBe(1);
  expect(readSchedule('title,date,start,end\n"Exam,2026-01-01,09:00,10:00', 'csv').invalid).toBe(true);
});

test('ICS reads floating events, folded fields, and exclusions in supported series', () => {
  expect(readSchedule(calendar(week, new Date('2026-12-21T00:00:00Z')), 'ics').periods[0]?.lesson).toMatchObject({ title: one.title, day: '2026-12-21', teacher: one.teacher });
  const rows = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'SUMMARY:Discrete', '  Math', 'DTSTART:20261221T130000', 'DTEND:20261221T140000', 'RRULE:INTERVAL=2;FREQ=WEEKLY', 'EXDATE:20270104T130000', 'END:VEVENT',
    'BEGIN:VEVENT', 'SUMMARY:Lesson', 'DTSTART;TZID=Asia/Bangkok:20261221T130000', 'DTEND;TZID=Asia/Bangkok:20261221T140000', 'END:VEVENT', 'END:VCALENDAR'];
  expect(readSchedule(rows.join('\r\n'), 'ics')).toEqual({
    periods: [{ lesson: { title: 'Discrete Math', room: '', teacher: '', day: '2026-12-21', start: '13:00', end: '14:00', repeat: 14 }, skipped: ['2027-01-04'] },
      { lesson: { title: 'Lesson', room: '', teacher: '', day: '2026-12-21', start: '13:00', end: '14:00', repeat: 0 }, skipped: [] }], rejected: 0,
  });
});

test('imports a Google-style weekly series across several days with an inclusive cutoff and an overridden occurrence', () => {
  const rows = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:course-1', 'SUMMARY:Lab',
    'DTSTART;TZID=Asia/Bangkok:20270104T090000', 'DTEND;TZID=Asia/Bangkok:20270104T100000',
    'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270120T020000Z', 'EXDATE;TZID=Asia/Bangkok:20270106T090000',
    'END:VEVENT', 'BEGIN:VEVENT', 'UID:course-1', 'RECURRENCE-ID;TZID=Asia/Bangkok:20270111T090000',
    'SUMMARY:Lab moved', 'DTSTART;TZID=Asia/Bangkok:20270112T110000', 'DTEND;TZID=Asia/Bangkok:20270112T120000',
    'END:VEVENT', 'END:VCALENDAR'];
  const result = readSchedule(rows.join('\r\n'), 'ics');
  expect(result.rejected).toBe(0);
  expect(result.periods.map(({ lesson, skipped }) => [lesson.day, lesson.start, lesson.until, skipped])).toEqual([
    ['2027-01-04', '09:00', '2027-01-20', ['2027-01-11']],
    ['2027-01-06', '09:00', '2027-01-20', ['2027-01-06']],
    ['2027-01-12', '11:00', undefined, []],
  ]);
});

test('COUNT is shared across days even in the first partial week', () => {
  const result = readSchedule('BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Class\nDTSTART:20270106T090000\nDTEND:20270106T100000\nRRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4\nEND:VEVENT\nEND:VCALENDAR', 'ics');
  expect(result.periods.map(({ lesson }) => [lesson.day, lesson.until])).toEqual([
    ['2027-01-11', '2027-01-18'], ['2027-01-06', '2027-01-13'],
  ]);
});

test('OCR suggestions handle Thai digits and leave unrecognized lines for review', async () => {
  const { readScheduleLines } = await import('../src/schedule-files');
  const result = readScheduleLines('๙.๓๐ - ๑๐.๔๕ เคมี\nLunch\n14:00–13:05 Wrong', '2027-01-04');
  expect(result.periods).toHaveLength(1);
  expect(result.periods[0]?.lesson).toMatchObject({ start: '09:30', end: '10:45', title: 'เคมี' });
  expect(result.rejected).toBe(2);
});

test('Google Calendar previews preserve wall time and ignore events outside the selected week', async () => {
  const { calendarPeriods } = await import('../src/google-calendar');
  const event = { summary: 'Chemistry', location: 'Room 1', start: { dateTime: '2027-01-04T08:00:00+07:00' }, end: { dateTime: '2027-01-04T09:00:00+07:00' } };
  const result = calendarPeriods([
    event,
    { ...event, status: 'cancelled' },
    { ...event, start: { dateTime: '2027-01-11T08:00:00+07:00' }, end: { dateTime: '2027-01-11T09:00:00+07:00' } },
    { ...event, start: { date: '2027-01-04' } },
  ], '2027-01-04');
  expect(result.periods).toHaveLength(1);
  expect(result.periods[0]?.lesson).toMatchObject({ title: 'Chemistry', start: '08:00', end: '09:00', day: '2027-01-04', repeat: 0 });
  expect(result.rejected).toBe(1);
});

test('OCR lines under day names land on those days of the same week', async () => {
  const { readScheduleLines } = await import('../src/schedule-files');
  const days = readScheduleLines('จันทร์\n09:00-10:00 คณิต\nวันพุธ 13:00-14:00 ฟิสิกส์\nพฤ. 09:00-10:00 เคมี\nFri 10:00-11:00 Art\nอาทิตย์ 08:00-09:00 ว่ายน้ำ', '2027-01-06')
    .periods.map(({ lesson }) => [lesson.title, lesson.day]);
  expect(days).toEqual([['คณิต', '2027-01-04'], ['ฟิสิกส์', '2027-01-06'], ['เคมี', '2027-01-07'], ['Art', '2027-01-08'], ['ว่ายน้ำ', '2027-01-10']]);
});
