import { expect, test } from 'vitest';
import { gradeAverage } from '../web/academic';
import { cards, review, validCard, transcript, matchesAnswer, neededGrade } from '../src/academic';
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
  expect(review(card, init.due, true)).toEqual({ ...init, box: 1, due: '2027-01-02', reviews: [['2026-12-31', true]] });
  expect(review({ ...card, box: 4 }, init.due, false)).toEqual({ ...init, due: '2027-01-01', reviews: [['2026-12-31', false]] });
  expect(validCard({ ...init, due: '2026-02-30' })).toBe(false);
});

test('a saved custom deck survives review and can also be assigned a subject', () => {
  const card = { front: 'Question', back: 'Answer', box: 0, due: '2026-12-31', deck: 'abc012345' };
  expect(validCard(card)).toBe(true);
  expect(validCard({ ...card, deck: 'invalid-deck' })).toBe(false);
  expect(review({ ...card, subject: 'biology' }, card.due, true)).toMatchObject({
    deck: 'abc012345', subject: 'biology', reviews: [['2026-12-31', true]],
  });
});

test('cumulative GPA uses course weights rather than the mean of terms', () => {
  expect(transcript([{term:'A',name:'A',credits:3,grade:4},{term:'B',name:'B',credits:1,grade:0}])).toEqual({credits:4,passed:3,gpa:3});
  expect(matchesAnswer('  Foo  BAR ', 'foo bar')).toBe(true);
  expect(matchesAnswer('5', '50')).toBe(false);
});

test('a target GPA accounts for already earned credits and flags invalid scenarios', () => {
  const recorded = [{ term: 'One', name: 'Math', credits: 30, grade: 3 }];
  expect(neededGrade(recorded, 3.25, 10)).toBe(4);
  expect(neededGrade(recorded, 4, 10)).toBeGreaterThan(4);
  expect(neededGrade(recorded, 1, 10)).toBe(0);
  expect(neededGrade(recorded, 3, 0)).toBeUndefined();
});
