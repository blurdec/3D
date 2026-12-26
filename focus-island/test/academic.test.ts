import { expect, test } from 'vitest';
import { gradeAverage } from '../web/academic';
import { cards, review, validCard } from '../src/academic';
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
