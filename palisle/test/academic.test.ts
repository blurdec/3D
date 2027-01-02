import { expect, test } from 'vitest';
import { gradeAverage } from '../web/academic';
import { cards, review, validCard, transcript, matchesAnswer, readCards } from '../src/academic';
import { shuffled } from '../src/ui/review';
import { wrap } from '../src/world/hand';
import { put } from '../src/things';

test('GPA weights credits and accepts fractional points on the chosen scale', () => {
  expect(gradeAverage([[3, 4], [1, 2]], 4)).toBe(3.5);
  expect(gradeAverage([[1.5, 4.5]], 5)).toBe(4.5);
  expect(gradeAverage([[1, 4.5]], 4)).toBeUndefined();
  expect(gradeAverage([[0, 3]], 4)).toBeUndefined();
  expect(gradeAverage([], 4)).toBeUndefined();
});

test('review dates are calendar days and stored cards remain valid without their record ID', () => {
  const init = { front: 'Derivative of x²', back: '2x', box: 0, due: '2026-12-31' };
  const id = 'abc012345', stored = put({}, 'flash:' + id, init, 1);
  const card = cards(stored)[0]!;
  expect(card).toEqual({ ...init, id });
  expect(review(card, init.due, true)).toEqual({ ...init, box: 1, due: '2027-01-02' });
  expect(review({ ...card, box: 4 }, init.due, false)).toEqual({ ...init, due: '2027-01-01' });
  expect(validCard({ ...init, due: '2026-02-30' })).toBe(false);
});

test('cumulative GPA uses course weights rather than the mean of terms', () => {
  expect(transcript([{term:'A',name:'A',credits:3,grade:4},{term:'B',name:'B',credits:1,grade:0}])).toEqual({credits:4,passed:3,gpa:3});
  expect(matchesAnswer('  Foo  BAR ', 'foo bar')).toBe(true);
  expect(matchesAnswer('5', '50')).toBe(false);
});

test('cards come in from a spreadsheet, by tabs or by commas, with quotes where the words hold one', () => {
  expect(readCards('cat\tแมว\n\ndog\tหมา\nonly-a-question\t')).toEqual([{ front: 'cat', back: 'แมว' }, { front: 'dog', back: 'หมา' }]);
  expect(readCards('\ufeff"a, b","say ""hi""\nthen go"\r\nx,y')).toEqual([{ front: 'a, b', back: 'say "hi"\nthen go' }, { front: 'x', back: 'y' }]);
  expect(readCards('q,' + 'a'.repeat(281))).toEqual([]);
  expect(readCards(Array.from({ length: 300 }, (_, i) => `q${i},a`).join('\n'))).toHaveLength(200);
});

test('shuffling keeps every card, and a long answer still fits on the held one', () => {
  expect(shuffled([1, 2, 3, 4], () => 0).sort()).toEqual([1, 2, 3, 4]);
  const { size, lines } = wrap('ก'.repeat(10) + ' word '.repeat(40), 900, 560, (s, n) => s.length * n * .5);
  expect(lines.length * size * 1.3).toBeLessThanOrEqual(560);
});
