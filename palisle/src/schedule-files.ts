import { occurs, validLesson, type Lesson, type Week } from './classes';
import { count, plus, weekday } from './jobs';

/** `guess`: the time was worked out from where the words sit, not read. */
export interface ImportPeriod { lesson: Lesson; skipped: string[]; guess?: true }
export interface ScheduleFile { periods: ImportPeriod[]; rejected: number; invalid?: true }
const columns = ['title', 'date', 'start', 'end', 'room', 'teacher', 'credits', 'building', 'repeat', 'until'] as const;
const essential = columns.slice(0, 4);
const quote = (s: string | number): string => {
  const value = String(s);
  const safe = /^['=+@-]/.test(value.trimStart()) || /^[\t\r]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
};

export function weeklyCsv(week: Week): string {
  return '\uFEFF' + [
    columns.join(','),
    ...week.flatMap(({ day, periods }) => periods.map((p) => [p.title, day, p.start, p.end, p.room, p.teacher ?? '', p.credits ?? '', p.building ?? '', 0, ''].map(quote).join(','))),
  ].join('\r\n') + '\r\n';
}

/** Read comma separated rows, including doubled quotes and line breaks inside fields. */
function csvRows(text: string): string[][] | undefined {
  const rows: string[][] = [], finish = () => { row.push(value); rows.push(row); row = []; value = ''; };
  let row: string[] = [], value = '', quoted = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') value += c;
      else if (text[i + 1] === '"') { value += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === ',' || c === '\n' || c === '\r') {
      if (c === ',') { row.push(value); value = ''; }
      else { finish(); if (c === '\r' && text[i + 1] === '\n') i++; }
      closed = false;
    } else if (closed) return;
    else if (c === '"') { if (value) return; quoted = true; }
    else value += c;
  }
  if (quoted) return;
  if (value || row.length || closed) finish();
  return rows;
}

function csv(text: string): ScheduleFile {
  const rows = csvRows(text);
  const head = rows?.shift()?.map((s) => s.trim().toLowerCase());
  if (!rows || !head || !essential.every((key) => head.includes(key)) || head.length !== new Set(head).size) return { periods: [], rejected: 0, invalid: true };
  const result: ScheduleFile = { periods: [], rejected: 0 };
  for (const row of rows) {
    if (!row.some((s) => s.trim())) continue;
    const cell = (name: string): string => (row[head.indexOf(name)] ?? '').trim();
    const field = (name: string): string => cell(name).replace(/^'\s*(?=['=+@-])/, '');
    const lesson = { title: field('title'), day: cell('date'), start: cell('start'), end: cell('end'), room: field('room'), teacher: field('teacher'), building: field('building'),
      ...(cell('credits') && { credits: Number(cell('credits')) }), repeat: Number(cell('repeat')), ...(cell('until') && { until: cell('until') }) };
    if (row.length !== head.length || !validLesson(lesson) || result.periods.length >= 250) result.rejected++;
    else result.periods.push({ lesson, skipped: [] });
  }
  return result;
}

const unfold = (s: string): string => s.replace(/\r?\n[ \t]/g, '');
const decoded = (s: string): string => s.replace(/\\([nN,;\\])/g, (_, c: string) => c.toLowerCase() === 'n' ? ' ' : c).trim();
const weekdays = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
interface Stamp { day: string; time: string; utc: boolean; zone?: string }
interface Field { value: string; params: string[] }
const formats = new Map<string, Intl.DateTimeFormat>();
function zoned(d: Date, zone: string): Stamp | undefined {
  try {
    let format = formats.get(zone);
    if (!format) {
      format = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      if (formats.size < 64) formats.set(zone, format);
    }
    const bits = Object.fromEntries(format.formatToParts(d).map(({ type, value }) => [type, value]));
    return { day: bits.year + '-' + bits.month + '-' + bits.day, time: bits.hour + ':' + bits.minute, utc: false, zone };
  } catch { return; }
}
function stamp(field: Field | undefined): Stamp | undefined {
  if (!field) return;
  const zone = field.params.find((p) => /^TZID=/i.test(p))?.slice(5).replace(/^"|"$/g, '');
  if (field.params.some((p) => !/^(?:TZID=.+|VALUE=DATE-TIME)$/i.test(p))) return;
  const m = /^(\d{4})(\d\d)(\d\d)T([01]\d|2[0-3])([0-5]\d)(?:[0-5]\d)?(Z)?$/.exec(field.value);
  if (!m || (m[6] && zone)) return;
  const day = m[1] + '-' + m[2] + '-' + m[3], time = m[4] + ':' + m[5];
  if (!Number.isFinite(count(day)) || plus(day, 0) !== day || (zone && !zoned(new Date(0), zone))) return;
  return { day, time, utc: !!m[6], ...(zone && { zone }) };
}
const sameZone = (a: Stamp, b: Stamp): boolean => a.utc === b.utc && a.zone === b.zone;
const instant = (s: Stamp): Date => new Date(s.day + 'T' + s.time + ':00Z');
const local = (s: Stamp): Stamp => s.utc ? zoned(instant(s), Intl.DateTimeFormat().resolvedOptions().timeZone) ?? s : s;

function limitDay(value: string, start: Stamp): string | undefined {
  if (/^\d{8}$/.test(value)) return stamp({ value: value + 'T000000', params: [] })?.day;
  const date = stamp({ value, params: [] });
  if (!date || (date.utc && !start.zone)) return;
  const wall = date.utc ? zoned(instant(date), start.zone!) : date;
  if (!wall) return;
  return wall.time < start.time ? plus(wall.day, -1) : wall.day;
}

function series(rule: string, lesson: Lesson, start: Stamp): Lesson[] | undefined {
  if (!rule) return [lesson];
  if (start.utc) return;
  const parts = rule.toUpperCase().split(';').map((p) => p.split('='));
  const rules = new Map(parts.map(([k, v]) => [k, v]));
  if (parts.some((p) => p.length !== 2) || rules.size !== parts.length || rules.get('FREQ') !== 'WEEKLY' ||
      [...rules.keys()].some((k) => !['FREQ', 'INTERVAL', 'WKST', 'BYDAY', 'COUNT', 'UNTIL'].includes(k!))) return;
  const interval = rules.get('INTERVAL') ?? '1';
  if (interval !== '1' && interval !== '2') return;
  const repeat = interval === '1' ? 7 : 14;
  const weekStart = weekdays.indexOf(rules.get('WKST') ?? 'MO'), firstDay = weekday(start.day);
  const days = [...new Set((rules.get('BYDAY') ?? weekdays[firstDay]!).split(',').map((d) => weekdays.indexOf(d)))];
  if (weekStart < 0 || days.includes(-1) || !days.includes(firstDay)) return;
  const n = rules.get('COUNT'), last = rules.get('UNTIL');
  const max = n === undefined ? Infinity : Number(n), until = last ? limitDay(last, start) : undefined;
  if ((max !== Infinity && (!Number.isInteger(max) || max < 1 || max > 10_000)) || (n !== undefined && !/^\d+$/.test(n)) || (last && (!until || until < start.day)) || (n !== undefined && last)) return;
  const offset = (d: number) => (d + 7 - weekStart) % 7;
  const anchor = plus(start.day, -offset(firstDay));
  const offsets = days.map(offset).sort((a, b) => a - b);
  const initial = offsets.filter((d) => d >= offset(firstDay));
  return offsets.flatMap((d, index) => {
    const firstCycle = initial.includes(d) ? 0 : 1;
    const day = plus(anchor, d + firstCycle * repeat);
    const ordinal = firstCycle === 0 ? initial.indexOf(d) : initial.length + index;
    if (ordinal >= max || (until && day > until)) return [];
    const through = max === Infinity ? until : plus(day, Math.floor((max - 1 - ordinal) / offsets.length) * repeat);
    const row = { ...lesson, day, repeat, ...(through && { until: through }) };
    return validLesson(row) ? [row] : [];
  });
}

function events(text: string) {
  return [...unfold(text).matchAll(/^BEGIN:VEVENT\r?\n([\s\S]*?)^END:VEVENT\s*$/gmi)].map((event) => {
    const fields = new Map<string, Field>(), exclusions: Field[] = [];
    let hidden = 0;
    for (const row of event[1]!.split(/\r?\n/)) {
      const colon = row.indexOf(':');
      if (colon < 0) continue;
      const [name, ...params] = row.slice(0, colon).split(';'), key = name?.toUpperCase(), value = row.slice(colon + 1);
      if (key === 'BEGIN') { hidden++; continue; }
      if (key === 'END') { hidden--; continue; }
      if (hidden || !key) continue;
      if (key === 'EXDATE') exclusions.push(...value.split(',').map((value) => ({ value, params })));
      else fields.set(key, { value, params });
    }
    return { fields, exclusions };
  });
}
function ics(text: string): ScheduleFile {
  if (!/^BEGIN:VCALENDAR\s*$/mi.test(text)) return { periods: [], rejected: 0, invalid: true };
  const result: ScheduleFile = { periods: [], rejected: 0 };
  const parsed = events(text);
  const modified = new Map<string, Field[]>();
  for (const { fields } of parsed) {
    const change = fields.get('RECURRENCE-ID'), id = fields.get('UID')?.value;
    if (change && id) modified.set(id, [...modified.get(id) ?? [], change]);
  }
  for (const { fields, exclusions } of parsed) {
    const value = (key: string) => fields.get(key)?.value ?? '';
    if (value('STATUS').toUpperCase() === 'CANCELLED') continue;
    const start = stamp(fields.get('DTSTART')), end = stamp(fields.get('DTEND'));
    if (!start || !end || !sameZone(start, end) || fields.has('RDATE') || fields.has('EXRULE') ||
        fields.get('RECURRENCE-ID')?.params.some((p) => /^RANGE=/i.test(p))) { result.rejected++; continue; }
    const s = local(start), e = local(end);
    const lesson: Lesson = { title: decoded(value('SUMMARY')), room: decoded(value('LOCATION')), teacher: decoded(value('DESCRIPTION')), day: s.day, start: s.time, end: e.time, repeat: 0 };
    const rows = s.day === e.day && validLesson(lesson) && series(value('RRULE'), lesson, start);
    const except = [...exclusions, ...(fields.has('RECURRENCE-ID') ? [] : modified.get(value('UID')) ?? [])].map(stamp);
    if (!rows || !rows.length || result.periods.length + rows.length > 250 || except.length > 250 ||
        except.some((x) => !x || !sameZone(x, start) || x.time !== start.time)) { result.rejected++; continue; }
    for (const row of rows) result.periods.push({ lesson: row, skipped: [...new Set(except.map((x) => local(x!).day).filter((d) => occurs(row, d)))] });
  }
  return result;
}

export function readSchedule(text: string, format: 'ics' | 'csv'): ScheduleFile {
  return (format === 'csv' ? csv : ics)(text.replace(/^\uFEFF/, ''));
}

/** Day names that may head a part of a timetable, Sunday first. A short Thai one needs its dot. */
const DAY_NAMES: readonly RegExp[] = [
  /^(?:(?:วัน)?อาทิตย์(?![\u0E00-\u0E7F])|อา\.|sun[a-z]*\b)[\s:.|,-]*/i,
  /^(?:(?:วัน)?จันทร์(?![\u0E00-\u0E7F])|จ\.|mon[a-z]*\b)[\s:.|,-]*/i,
  /^(?:(?:วัน)?อังคาร(?![\u0E00-\u0E7F])|อ\.|tue[a-z]*\b)[\s:.|,-]*/i,
  /^(?:(?:วัน)?พุธ(?![\u0E00-\u0E7F])|พ\.|wed[a-z]*\b)[\s:.|,-]*/i,
  /^(?:(?:วัน)?พฤหัส(?:บดี)?(?![\u0E00-\u0E7F])|พฤ\.|thu[a-z]*\b)[\s:.|,-]*/i,
  /^(?:(?:วัน)?ศุกร์(?![\u0E00-\u0E7F])|ศ\.|fri[a-z]*\b)[\s:.|,-]*/i,
  /^(?:(?:วัน)?เสาร์(?![\u0E00-\u0E7F])|ส\.|sat[a-z]*\b)[\s:.|,-]*/i,
];

/** What OCR makes of a day's name is often a letter or two off. */
function apart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) row = row.reduce<number[]>((next, _, j) => [...next, j ? Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + Number(a[i - 1] !== b[j - 1])) : i], []);
  return row[b.length]!;
}
// As patterns, because a text would be turned into English on the English page.
const WHOLE_DAYS = /อาทิตย์ จันทร์ อังคาร พุธ พฤหัสบดี ศุกร์ เสาร์/.source.split(' '), SHORT_DAYS = /อา จ อ พ พฤ ศ ส/.source.split(' ');
/** The day a box of a timetable names, Sunday first, or -1. */
export function dayNamed(text: string): number {
  const bare = text.replace(/(?<=[\u0e00-\u0e7f])\s+(?=[\u0e00-\u0e7f])/g, '').trim();
  if (bare.length > 24) return -1;
  const exact = DAY_NAMES.findIndex((name) => name.test(bare));
  if (exact >= 0) return exact;
  const word = bare.replace(/^วัน/, '').replace(/[^\u0e00-\u0e7f]/g, ''), short = SHORT_DAYS.indexOf(word);
  if (short >= 0) return short;
  return word.length < 4 ? -1 : WHOLE_DAYS.findIndex((d) => apart(word, d) <= (d.length > 5 ? 2 : 1));
}

/** Treat the editable OCR output as suggestions, never as saved classes. A line that begins with a day's name moves what follows to that day of the same week. */
export function readScheduleLines(text: string, day: string): ScheduleFile {
  const result: ScheduleFile = { periods: [], rejected: 0 };
  const digits = Array.from({ length: 10 }, (_, i) => String.fromCharCode(0x0e50 + i)).join('');
  const monday = plus(day, -((weekday(day) + 6) % 7));
  let on = day;
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim();
    const named = DAY_NAMES.findIndex((name) => name.test(line));
    if (named >= 0) { on = plus(monday, (named + 6) % 7); line = line.replace(DAY_NAMES[named]!, ''); }
    if (!line) continue;
    const normalized = line.replace(/[๐-๙]/g, (d) => String(digits.indexOf(d)));
    const match = /^(\d{1,2})\s*[:.]\s*(\d{2})\s*[-–—]\s*(\d{1,2})\s*[:.]\s*(\d{2})\s+(.+)$/.exec(normalized);
    if (!match || result.periods.length >= 250) { result.rejected++; continue; }
    const [, h1, m1, h2, m2, title] = match;
    const lesson: Lesson = { title: title!.trim(), room: '', day: on, start: h1!.padStart(2, '0') + ':' + m1, end: h2!.padStart(2, '0') + ':' + m2, repeat: 0 };
    if (validLesson(lesson)) result.periods.push({ lesson, skipped: [] });
    else result.rejected++;
  }
  return result;
}

/** A piece of text and where OCR saw it. */
export interface Word { text: string; x0: number; y0: number; x1: number; y1: number }

const middle = (values: number[]): number => [...values].sort((a, b) => a - b)[values.length >> 1]!;
// Only real clock times, so a misread one ("E201 - 1530") falls back to the box's position.
export const RANGE = /(?<!\d)([01]?\d|2[0-3])\s*[:.]?\s*([0-5]\d)\s*[-–—~]\s*([01]?\d|2[0-3])\s*[:.]?\s*([0-5]\d)(?!\d)/;
// OCR hands Thai over a few letters at a time; Thai is written without the gaps.
const THAI_GAP = /(?<=[\u0e00-\u0e7f]) +(?=[\u0e00-\u0e7f])/g;
export const clock = (minutes: number): string => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');

export const tidyTitle = (s: string): string => s.replace(/(^|\s)\S?["'`“”‘’]+(?=\s|$)/g, ' ').replace(/[|_[\]{}()]+/g, ' ').replace(/\s+/g, ' ').replace(THAI_GAP, '').replace(/^[\s,.:;=~*+•-]+|[\s,.:;=~*•-]+$/g, '').slice(0, 80);

/**
 * A timetable drawn as a grid: days down the side, hours across the top, a class in each box.
 * Nothing when it does not look like one. What comes out is a suggestion to be checked, and a box whose words were not all read may lack a name.
 */
export function readScheduleGrid(words: readonly Word[], day: string): ScheduleFile | undefined {
  if (!words.length) return;
  const width = Math.max(...words.map((w) => w.x1)), tall = middle(words.map((w) => w.y1 - w.y0));
  const cx = (w: Word): number => (w.x0 + w.x1) / 2, cy = (w: Word): number => (w.y0 + w.y1) / 2;
  const sides = words.flatMap((w) => {
    const named = w.x0 < width * 0.25 ? DAY_NAMES.findIndex((name) => name.test(w.text)) : -1;
    return named < 0 ? [] : [{ w, named }];
  }).sort((a, b) => cy(a.w) - cy(b.w));
  if (sides.length < 2) return;
  const row = middle(sides.slice(1).map((s, i) => cy(s.w) - cy(sides[i]!.w)));
  const top = cy(sides[0]!.w) - row / 2;
  // Hours along the top, as points (where, minutes), and the straight line most of them agree on.
  const marks = words.filter((w) => cy(w) < top).flatMap((w) => {
    const m = /^(\d{1,2})(?:[:.](\d{2})|(00|30))$/.exec(w.text), hour = Number(m?.[1]);
    return m && hour >= 6 && hour <= 22 ? [{ x: cx(w), at: hour * 60 + Number(m[2] ?? m[3]) }] : [];
  });
  const slopes = marks.flatMap((a, i) => marks.slice(i + 1).flatMap((b) => Math.abs(b.x - a.x) > tall ? [(b.at - a.at) / (b.x - a.x)] : []));
  const slope = slopes.length ? middle(slopes) : 0, base = slope > 0 ? middle(marks.map((m) => m.at - slope * m.x)) : 0;

  const monday = plus(day, -((weekday(day) + 6) % 7));
  const boxes = sides.flatMap(({ w: side, named }, i) => {
    const from = i ? (cy(sides[i - 1]!.w) + cy(side)) / 2 : top, to = i + 1 < sides.length ? (cy(side) + cy(sides[i + 1]!.w)) / 2 : cy(side) + row / 2;
    const inside = words.filter((w) => w !== side && w.x0 > side.x1 && cy(w) >= from && cy(w) < to).sort((a, b) => a.x0 - b.x0);
    const groups: { words: Word[]; x0: number; x1: number }[] = [];
    for (const w of inside) {
      const last = groups.at(-1);
      if (last && w.x0 <= last.x1 + tall) { last.words.push(w); last.x1 = Math.max(last.x1, w.x1); }
      else groups.push({ words: [w], x0: w.x0, x1: w.x1 });
    }
    return groups.map((g) => ({
      ...g, on: plus(monday, (named + 6) % 7),
      text: g.words.sort((a, b) => Math.abs(cy(a) - cy(b)) > tall / 2 ? cy(a) - cy(b) : a.x0 - b.x0).map((w) => w.text).join(' '),
    }));
  }).filter((b) => /[\p{L}\p{M}\p{N}]{2}/u.test(b.text.replace(THAI_GAP, '')));

  const timed = boxes.map((b) => ({ ...b, range: RANGE.exec(b.text) }));
  // A header may label the start of a column or its middle: boxes that say their own time show which.
  const shift = slope > 0 ? timed.flatMap((b) => b.range ? [(Number(b.range[1]) * 60 + Number(b.range[2]) + Number(b.range[3]) * 60 + Number(b.range[4])) / 2 - (base + slope * (b.x0 + b.x1) / 2)] : []) : [];
  const nudge = shift.length ? middle(shift) : 0;
  const result: ScheduleFile = { periods: [], rejected: 0 };
  for (const b of timed) {
    let start: string, end: string, rest = b.text, room = '', guess = false;
    if (b.range) {
      start = b.range[1]!.padStart(2, '0') + ':' + b.range[2]; end = b.range[3]!.padStart(2, '0') + ':' + b.range[4];
      const before = b.text.slice(0, b.range.index), place = /([A-Za-z]{0,3}\d{3,5})\s*,\s*$/.exec(before);
      room = place?.[1] ?? '';
      rest = (place ? before.slice(0, place.index) : before) + ' ' + b.text.slice(b.range.index + b.range[0].length);
    } else if (slope > 0) {
      // Words seldom fill their box: round outwards to the half hour.
      const at = (x: number, round: (n: number) => number): number => round((base + slope * x + nudge) / 30) * 30;
      const from = at(b.x0, Math.floor), to = Math.max(from + 60, at(b.x1, Math.ceil));
      if (from < 0 || to >= 1440) { result.rejected++; continue; }
      start = clock(from); end = clock(to); guess = true;
    } else { result.rejected++; continue; }
    const title = tidyTitle(rest);
    if (start >= end || result.periods.length >= 250) { result.rejected++; continue; }
    result.periods.push({ lesson: { title, room, day: b.on, start, end, repeat: 0 }, skipped: [], ...(guess && { guess: true as const }) });
  }
  return result.periods.length ? result : undefined;
}
