import { describe, expect, it, test, vi } from 'vitest';
import { calendar, type Week } from '../src/classes';
import { readSchedule, readScheduleGrid, weeklyCsv } from '../src/schedule-files';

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

/** A word where OCR would report it: left edge, row middle. */
const word = (text: string, x: number, y: number, w = text.length * 14) => ({ text, x0: x, y0: y - 12, x1: x + w, y1: y + 12 });
// Hours head the columns, each label centred on the line it names: 100 apart from x=200 at 08:00. One is misread.
const header = [word('วัน', 20, 30), ...['8:00', '9:00', '1000', 'moo', '1200', '1300', '14:00', '1500', '16:00'].map((text, i) => word(text, 172 + i * 100, 30, 56))];

describe('a timetable drawn as a grid', () => {
  it('takes the day from the row and the time written in the cell', () => {
    const found = readScheduleGrid([...header,
      word('Mon', 20, 130), word('CS101', 300, 115), word('B1405,', 300, 145, 70), word('0900', 380, 145, 45), word('-', 430, 145, 10), word('1100', 445, 145, 45),
      word('Tue', 20, 230), word('MA202', 820, 215), word('1430', 800, 245), word('-', 865, 245, 10), word('1600', 885, 245),
    ], '2026-12-30')!;
    expect(found.periods.map((p) => [p.lesson.day, p.lesson.start, p.lesson.end, p.lesson.title, p.lesson.room, !!p.guess])).toEqual([
      ['2026-12-28', '09:00', '11:00', 'CS101', 'B1405', false],
      ['2026-12-29', '14:30', '16:00', 'MA202', '', false],
    ]);
  });
  it('estimates a time from where the cell sits, and says it is a guess', () => {
    const found = readScheduleGrid([...header, word('จันทร์', 20, 130), word('คณิตศาสตร์', 405, 130, 190), word('ศุกร์', 20, 230), word('อังกฤษ', 805, 230, 90)], '2026-12-30')!;
    expect(found.periods.map((p) => [p.lesson.day, p.lesson.start, p.lesson.end, p.lesson.title, p.guess])).toEqual([
      ['2026-12-28', '10:00', '12:00', 'คณิตศาสตร์', true],
      ['2027-01-01', '14:00', '15:00', 'อังกฤษ', true],
    ]);
  });
  it('does not trust a time that no clock shows, and joins Thai letters back up', () => {
    const found = readScheduleGrid([...header, word('จันทร์', 20, 130), word('ค ณิ ต', 405, 130, 190), word('E201,', 700, 145, 50), word('-', 760, 145, 10), word('1530', 780, 145, 40), word('ศุกร์', 20, 230)], '2026-12-30')!;
    expect(found.periods.map((p) => [p.lesson.title.startsWith('คณิต'), !!p.guess])).toEqual([[true, true], [false, true]]);
  });
  it('is not a grid without days down the side', () => {
    expect(readScheduleGrid([word('จันทร์', 20, 30), word('09:00-10:00', 120, 30), word('คณิต', 320, 30)], '2026-12-30')).toBeUndefined();
  });
});

test('Google Calendar reads past an empty page and preserves the query and cancellation signal', async () => {
  const { fromCalendar } = await import('../src/google-calendar');
  const signal = new AbortController().signal;
  const fetcher = vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ nextPageToken: 'next+page/' }))
    .mockResolvedValueOnce(Response.json({ items: [{ summary: 'Chemistry',
      start: { dateTime: '2027-01-04T09:00:00+07:00' }, end: { dateTime: '2027-01-04T10:00:00+07:00' } }] }));
  try {
    const result = await fromCalendar('test', '2027-01-04', signal);
    expect(result.periods.map((p) => p.lesson.title)).toEqual(['Chemistry']);
    expect(result.limited).toBe(false);
    expect(fetcher.mock.calls.map(([url]) => new URL(String(url)).searchParams.get('pageToken'))).toEqual([null, 'next+page/']);
    for (const [url, init] of fetcher.mock.calls) {
      expect(new URL(String(url)).searchParams.get('orderBy')).toBe('startTime');
      expect(init).toEqual({ headers: { Authorization: 'Bearer test' }, signal });
    }
  } finally { fetcher.mockRestore(); }
});

test('Google Calendar stops when the provider repeats a page token', async () => {
  const { fromCalendar } = await import('../src/google-calendar');
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ nextPageToken: 'repeat' }));
  try {
    expect((await fromCalendar('test', '2027-01-04', new AbortController().signal)).limited).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(2);
  } finally { fetcher.mockRestore(); }
});
