/*
 * A timetable as boxes. Each box of a drawn table, or each coloured block of an app, is one patch of nearly even colour,
 * so the boxes are found first and each is read on its own. Where a box stands says its day and its hours. No page here.
 */
import { plus, weekday } from './jobs';
import { validLesson, type Lesson } from './classes';
import { clock, dayNamed, RANGE, tidyTitle, type ScheduleFile, type Word } from './schedule-files';

export interface Box { x0: number; y0: number; x1: number; y1: number }

/** The patches of even colour that could be boxes of a timetable, from `px` (RGBA). */
export function findBoxes(px: Uint8ClampedArray, w: number, h: number): Box[] {
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h), found: Box[] = [];
  const apart = (a: number, b: number): number => Math.abs(px[a * 4]! - px[b * 4]!) + Math.abs(px[a * 4 + 1]! - px[b * 4 + 1]!) + Math.abs(px[a * 4 + 2]! - px[b * 4 + 2]!);
  // Shade over a photo changes slowly from dot to dot. A slanting line does too along its length, but not across it: anything unlike what is three dots away is a wall.
  const near = (a: number, b: number): boolean => apart(a, b) < 24;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if ((x > 2 && apart(i, i - 3) > 36) || (x < w - 3 && apart(i, i + 3) > 36) || (y > 2 && apart(i, i - 3 * w) > 36) || (y < h - 3 && apart(i, i + 3 * w) > 36)) seen[i] = 1;
  }
  for (let from = 0; from < seen.length; from++) {
    if (seen[from]) continue;
    let top = 0, size = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    stack[top++] = from; seen[from] = 1;
    while (top) {
      const i = stack[--top]!, x = i % w, y = (i - x) / w;
      size++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x && !seen[i - 1] && near(i, i - 1)) { seen[i - 1] = 1; stack[top++] = i - 1; }
      if (x + 1 < w && !seen[i + 1] && near(i, i + 1)) { seen[i + 1] = 1; stack[top++] = i + 1; }
      if (y && !seen[i - w] && near(i, i - w)) { seen[i - w] = 1; stack[top++] = i - w; }
      if (y + 1 < h && !seen[i + w] && near(i, i + w)) { seen[i + w] = 1; stack[top++] = i + w; }
    }
    const wide = x1 - x0 + 1, high = y1 - y0 + 1;
    if (wide < w * 0.025 || high < h * 0.015 || high < 10 || wide * high > w * h * 0.4 || size < wide * high * 0.45) continue;
    found.push({ x0, y0, x1: x1 + 1, y1: y1 + 1 });
  }
  const inside = (a: Box, b: Box): boolean => a !== b && a.x0 >= b.x0 && a.x1 <= b.x1 && a.y0 >= b.y0 && a.y1 <= b.y1;
  // A block inside a cell: the cell is the box when it is hardly larger, and only a frame around several otherwise.
  return found.filter((b) => !found.some((a) => inside(b, a)) || !found.some((a) => inside(a, b))).filter((b) => found.filter((a) => inside(a, b)).length < 2);
}

const middle = (v: readonly number[]): number => [...v].sort((a, b) => a - b)[v.length >> 1]!;
const mid = (b: Box, k: 'x' | 'y'): number => (k === 'x' ? b.x0 + b.x1 : b.y0 + b.y1) / 2;
const digits = (s: string): string => s.replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50));
/** The hours a header names: a range, or only where it starts. */
function hours(text: string): { from: number; to?: number } | undefined {
  const t = digits(text).replace(/\s+/g, ' ').trim(), r = RANGE.exec(t);
  if (r) return { from: Number(r[1]) * 60 + Number(r[2]), to: Number(r[3]) * 60 + Number(r[4]) };
  const m = /(?<!\d)(\d{1,2})\s*[:.]\s*(\d{2})(?!\d)/.exec(t) ?? /^(\d{1,2})(00|15|30|45)$/.exec(t), hour = Number(m?.[1]);
  return m && hour >= 6 && hour <= 21 && Number(m[2]) < 60 ? { from: hour * 60 + Number(m[2]) } : undefined;
}

const turned = <T extends Box>(b: T): T => ({ ...b, x0: b.y0, x1: b.y1, y0: b.x0, y1: b.x1 });
/** Those that stand in one line down the page, around `at`. */
const column = (all: readonly Word[], at: Word): Word[] => all.filter((b) => mid(b, 'x') > at.x0 && mid(b, 'x') < at.x1 && mid(at, 'x') > b.x0 && mid(at, 'x') < b.x1).sort((a, b) => a.y0 - b.y0);
const most = (all: readonly Word[], line: (at: Word) => Word[], counts: (b: Word) => boolean): { line: Word[]; n: number } => {
  let best: { line: Word[]; n: number } = { line: [], n: 0 };
  for (const at of all) { if (!counts(at)) continue; const l = line(at), n = l.filter(counts).length; if (n > best.n) best = { line: l, n }; }
  return best;
};

/** Nothing when the boxes do not make a timetable. Days may go down the side or across the top. */
export function readScheduleBoxes(all: readonly Word[], day: string): ScheduleFile | undefined {
  const isDay = (b: Word): boolean => dayNamed(b.text) >= 0, isHour = (b: Word): boolean => !!hours(b.text);
  const look = (boxes: readonly Word[]) => {
    const days = most(boxes, (at) => column(boxes, at), isDay), rowOf = boxes.map(turned);
    const top = most(rowOf, (at) => column(rowOf, at), isHour);
    return { boxes, days, top: top.line.map(turned), score: Math.min(days.n, 3) + Math.min(top.n, 3), ok: days.n > 0 && top.n > 1 };
  };
  const [a, b] = [look(all), look(all.map(turned))], best = b.score > a.score ? b : a;
  if (!best.ok) return;
  const { boxes, days, top } = best, headLow = Math.max(...top.filter(isHour).map((t) => t.y0)), dayRight = Math.max(...days.line.filter(isDay).map((d) => d.x0));

  // Days follow each other, so one that was misread takes its place from the others.
  const side = days.line.filter((d) => d.y0 > headLow), votes = side.flatMap((d, i) => { const n = dayNamed(d.text); return n < 0 ? [] : [(n + 13 - i) % 7]; });
  if (!votes.length) return;
  const lead = [...votes].sort((x, y) => votes.filter((v) => v === y).length - votes.filter((v) => v === x).length)[0]!, monday = plus(day, -((weekday(day) + 6) % 7));
  const rows = side.map((d, i) => ({ ...d, on: plus(monday, (lead + i) % 7) }));

  // The same for the hours: what a column does not say follows from the ones beside it.
  const cols = top.filter((t) => t.x0 > dayRight).sort((x, y) => x.x0 - y.x0).map((t) => ({ ...t, said: hours(t.text) as { from: number; to?: number } | undefined, guess: false }));
  for (let i = 1; i < cols.length; i++) { const before = cols.slice(0, i).findLast((c) => c.said); if (before && cols[i]!.said && cols[i]!.said!.from <= before.said!.from) { cols[i]!.said = undefined; } }
  const lasts = cols.flatMap((c, i) => { const next = cols[i + 1]; return c.said ? [c.said.to !== undefined ? c.said.to - c.said.from : next?.said ? next.said.from - c.said.from : 0] : []; }).filter((n) => n > 0 && n <= 240);
  if (!lasts.length) return;
  const usual = middle(lasts), pace = usual / middle(cols.map((c) => c.x1 - c.x0));
  const known = cols.map((c) => c.said);
  const starts = cols.map((c, i) => {
    if (known[i]) return known[i]!.from;
    const j = known.findLastIndex((k, n) => !!k && n < i), n = known.findIndex((k, x) => !!k && x > i);
    c.guess = true;
    return Math.round((j >= 0 ? known[j]!.from + (c.x0 - cols[j]!.x0) * pace : known[n]!.from - (cols[n]!.x0 - c.x0) * pace) / 5) * 5;
  });
  const ends = cols.map((_, i) => known[i]?.to ?? (i + 1 < cols.length && starts[i + 1]! > starts[i]! && starts[i + 1]! - starts[i]! <= 240 ? starts[i + 1]! : starts[i]! + usual));

  const result: ScheduleFile = { periods: [], rejected: 0 };
  for (const b of boxes) {
    if (side.includes(b) || top.some((t) => t.x0 === b.x0 && t.y0 === b.y0) || b.x0 <= dayRight || b.y0 <= headLow || !/[\p{L}\p{N}]{2}/u.test(b.text.replace(/\p{M}/gu, ''))) continue;
    const row = rows.find((r) => mid(b, 'y') > r.y0 && mid(b, 'y') < r.y1);
    const over = cols.map((c, i) => ({ c, i })).filter(({ c }) => Math.min(b.x1, c.x1) - Math.max(b.x0, c.x0) > (c.x1 - c.x0) / 2);
    if (!row || (!over.length && !RANGE.test(b.text))) { result.rejected++; continue; }
    const own = RANGE.exec(digits(b.text)), lines = b.text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const start = own ? `${own[1]!.padStart(2, '0')}:${own[2]}` : clock(starts[over[0]!.i]!), end = own ? `${own[3]!.padStart(2, '0')}:${own[4]}` : clock(ends[over.at(-1)!.i]!);
    let room = ''; const names: string[] = [];
    for (const l of lines) {
      const bare = digits(l).replace(RANGE, ' ').trim(), place = /^(?:ห้อง|room|rm\.?)\s*[:.]?\s*(.+)$/i.exec(bare)?.[1] ?? /^[A-Za-z]{0,3}[\s-]?\d{3,5}$/.exec(bare)?.[0];
      if (place && !room && names.length) room = place.slice(0, 80); else if (tidyTitle(bare)) names.push(bare);
    }
    const title = tidyTitle(names.join(' '));
    if (/^(?:พัก|lunch|break)/i.test(title)) continue;
    const lesson: Lesson = { title, room, day: row.on, start, end, repeat: 0 };
    if (!validLesson(lesson) || result.periods.length >= 250) { result.rejected++; continue; }
    result.periods.push({ lesson, skipped: [], ...(!own && over.some(({ c }) => c.guess) && { guess: true as const }) });
  }
  result.periods.sort((x, y) => (x.lesson.day + x.lesson.start < y.lesson.day + y.lesson.start ? -1 : 1));
  return result.periods.length ? result : undefined;
}
