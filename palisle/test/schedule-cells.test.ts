import { describe, expect, it } from 'vitest';
import { findBoxes, readScheduleBoxes } from '../src/schedule-cells';
import { dayNamed, type Word } from '../src/schedule-files';

/** A table: a head of hours and a row for each day, 100 wide and 50 high. */
const at = (text: string, col: number, row: number, wide = 1): Word => ({ text, x0: col * 100 + 2, y0: row * 50 + 2, x1: (col + wide) * 100 - 2, y1: (row + 1) * 50 - 2 });
const table = [at('08:30-09:30', 1, 0), at('09:30-10:30', 2, 0), at('??', 3, 0), at('11:30-12:30', 4, 0), at('จันทร์', 0, 1), at('องคาร', 0, 2), at('wธ', 0, 3),
  at('คณิตศาสตร์\nห้อง 402', 1, 1), at('วิทยาศาสตร์', 2, 1, 2), at('พัก', 4, 1), at('ศิลปะ', 4, 2), at('เคมี', 1, 3)];
const said = (words: readonly Word[]) => readScheduleBoxes(words, '2026-12-30')?.periods.map(({ lesson: l, guess }) => [l.day, l.start, l.end, l.title, l.room, !!guess]);
const wanted = [
  ['2026-12-28', '08:30', '09:30', 'คณิตศาสตร์', '402', false],
  ['2026-12-28', '09:30', '11:30', 'วิทยาศาสตร์', '', true],
  ['2026-12-29', '11:30', '12:30', 'ศิลปะ', '', false],
  ['2026-12-30', '08:30', '09:30', 'เคมี', '', false],
];

describe('a timetable read box by box', () => {
  it('takes the day and the hours from where a box stands, also where a head was misread', () => { expect(said(table)).toEqual(wanted); });
  it('reads days across the top as well', () => { expect(said(table.map((w) => ({ ...w, x0: w.y0, x1: w.y1, y0: w.x0, y1: w.x1 })))).toEqual(wanted); });
  it('believes a time written in the box itself', () => { expect(said([...table, at('ฟิสิกส์ 9.40-10.20', 2, 2)])).toContainEqual(['2026-12-29', '09:40', '10:20', 'ฟิสิกส์', '', false]); });
  it('is nothing without days or hours', () => {
    expect(said(table.filter((w) => w.y0 > 50))).toBeUndefined();
    expect(said(table.filter((w) => w.x0 > 100))).toBeUndefined();
  });
  it('knows a day that is a letter or two off, and not a subject', () => {
    expect(['จันทร์', 'วันองคาร', 'พฤหสบดี', 'พฤ', 'ศ.', 'THU', 'ศิลปะ', 'อังกฤษ', 'สังคมศึกษา', 'พลศึกษา'].map(dayNamed)).toEqual([1, 2, 4, 4, 5, 4, -1, -1, -1, -1]);
  });
});

it('finds the boxes between the lines and the coloured blocks', () => {
  const w = 120, h = 80, px = new Uint8ClampedArray(w * h * 4).fill(255);
  const dot = (x: number, y: number, v: number): void => { px.fill(v, (y * w + x) * 4, (y * w + x) * 4 + 3); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x % 40 === 0 || y % 40 === 0) dot(x, y, 90); else if (x > 40 && x < 80 && y < 40) dot(x, y, 200);
  expect(findBoxes(px, w, h)).toHaveLength(6);
});
