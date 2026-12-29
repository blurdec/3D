import { occurs, validLesson, type Lesson, type Week } from './classes';
import { count, plus, weekday } from './jobs';

export interface ImportPeriod { lesson: Lesson; skipped: string[] }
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
