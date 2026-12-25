import { expect, test } from 'vitest';
import { bookOf, booksOf, close, dropBook, goalBooks, keepBook, newBook, pace, pagesOn, readBook, readIn, reopen, resize, setGoal, standOf, start, turnTo, workOf } from '../src/books';
import { blank, keep } from '../src/jobs';
import { fits } from '../src/things';

const at = (d: number, h = 20): number => new Date(2026, 11, d, h).getTime(), T = at(25);
const fresh = resize(newBook('b1', ' ปรัชญาชีวิต ', 2, at(1)), 300);
test('a book goes from wish to being read to finished', () => {
  expect(standOf(fresh)).toBe('wish');
  const half = turnTo(fresh, 120, at(20)); expect([standOf(half), half.page, half.began]).toEqual(['now', 120, at(20)]);
  const end = turnTo(half, 999, T); expect([standOf(end), end.page, end.done]).toEqual(['done', 300, T]);
  expect(standOf(turnTo(end, 280, T))).toBe('now'); expect(standOf(reopen(end))).toBe('now');
  expect(standOf(close(newBook('b2', 'x', 0, T), T))).toBe('done'); expect(close(fresh, T).page).toBe(300);
  expect(standOf(start(fresh, T))).toBe('now');
});
test('it is written down and read back the same', () => {
  const b = { ...turnTo(fresh, 40, T), by: 'คาลิล', stars: 4, note: 'ดี' };
  expect(bookOf(keepBook({}, b, T), 'b1')).toEqual(b);
  expect(readBook('b1', { n: 'x', p: -4, q: 80, r: 9, c: 44, l: [[1, 'a'], [2, 3]] })).toMatchObject({ pages: 0, page: 80, stars: 0, tone: 0, log: [[2, 3]] });
  expect(readBook('b1', { n: ' ' })).toBeUndefined(); expect(readBook('b1', null)).toBeUndefined();
  let long = newBook('b1', 'น'.repeat(200), 0, T); for (let i = 0; i < 400; i++) long = turnTo(long, 9000 + (i % 900), T + i * 86_400_000);
  const all = keepBook({}, { ...long, note: 'ก'.repeat(600), by: 'ข'.repeat(60) }, T); expect(fits('book:b1', all['book:b1']!.v)).toBe(true); expect(bookOf(all, 'b1')!.log.length).toBeGreaterThan(100);
});
test('pages of a day are what was turned that day, over all books', () => {
  const b = turnTo(turnTo(turnTo(fresh, 30, at(23)), 50, at(24, 9)), 70, at(24)), c = turnTo(resize(newBook('b2', 'อีกเล่ม', 0, T), 90), 12, at(24)), all = keepBook(keepBook({}, b, T), c, T);
  expect([pagesOn(all, '2026-12-23'), pagesOn(all, '2026-12-24'), pagesOn(all, '2026-12-25')]).toEqual([30, 52, 0]);
  expect(pagesOn(keepBook({}, turnTo(b, 60, at(25)), T), '2026-12-25')).toBe(0);
});
test('the pace needs two days, and tells when it ends', () => {
  expect(pace(turnTo(fresh, 30, T), T)).toBeUndefined(); expect(pace(fresh, T)).toBeUndefined();
  expect(pace(turnTo(turnTo(fresh, 30, at(23)), 90, T), T)).toEqual({ pages: 30, days: 7 });
  // Three weeks of nothing before the last two days do not count.
  expect(pace(turnTo(turnTo({ ...fresh, log: [[20_000, 10]], page: 10 }, 150, at(24)), 290, T), T)!.pages).toBe(20);
});
test('the year: a goal, and what was finished', () => {
  const all = keepBook(keepBook({}, close(fresh, T), T), close(newBook('b2', 'ปีก่อน', 0, T), new Date(2025, 5, 1).getTime()), T);
  expect(readIn(all, 2026).map((b) => b.id)).toEqual(['b1']); expect(goalBooks(all)).toBe(0);
  expect(goalBooks(setGoal(all, 12, T))).toBe(12); expect(goalBooks(setGoal(all, 9999, T))).toBe(365); expect(goalBooks(setGoal(setGoal(all, 12, T), 0, T + 1))).toBe(0);
});
test('a round can be spent on a book, and its name stays after it is gone', () => {
  const all = keep(keepBook({}, fresh, T), blank('j1', 'การบ้าน', T), T), log = [{ at: T, min: 25, sub: '', job: 'b1' }];
  expect(workOf(all, 'b1')).toMatchObject({ name: 'ปรัชญาชีวิต', book: true }); expect(workOf(all, 'j1')).toMatchObject({ name: 'การบ้าน', book: false }); expect(workOf(all, 'zz')).toBeUndefined();
  const gone = dropBook(all, fresh, log, T + 1); expect(booksOf(gone)).toEqual([]); expect(workOf(gone, 'b1')!.name).toBe('ปรัชญาชีวิต');
  expect(dropBook(all, fresh, [], T + 1)['book:b1']!.v).toBeNull();
});
