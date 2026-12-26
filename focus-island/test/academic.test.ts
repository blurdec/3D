import { expect, test } from 'vitest';
import { gradeAverage } from '../web/academic';

test('GPA weights credits and accepts fractional points on the chosen scale', () => {
  expect(gradeAverage([[3, 4], [1, 2]], 4)).toBe(3.5);
  expect(gradeAverage([[1.5, 4.5]], 5)).toBe(4.5);
  expect(gradeAverage([[1, 4.5]], 4)).toBeUndefined();
  expect(gradeAverage([[0, 3]], 4)).toBeUndefined();
  expect(gradeAverage([], 4)).toBeUndefined();
});
