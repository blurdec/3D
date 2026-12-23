import { expect, test } from 'vitest';
import { opening } from '../src/opening';

const usual = { view: 'world', event: null, count: 40, calm: false } as const;

test('the page opens with a replay of the events', () => {
  expect(opening(usual)).toBe('replay');
  expect(opening({ ...usual, view: 'felt' })).toBe('replay');
});

test('without events the replay waits for some', () => {
  expect(opening({ ...usual, count: 0 })).toBe('wait');
});

test('the near view goes to Thailand even when nothing happened there', () => {
  expect(opening({ ...usual, view: 'near' })).toBe('thailand');
  expect(opening({ ...usual, view: 'near', count: 0 })).toBe('thailand');
  expect(opening({ ...usual, view: 'near', count: 0, calm: true })).toBe('thailand');
});

test('a linked event decides where the globe goes', () => {
  expect(opening({ ...usual, event: 'us7000pn9s' })).toBe('stay');
  expect(opening({ ...usual, view: 'near', event: 'us7000pn9s' })).toBe('stay');
});

test('the past view shows one event, so nothing plays first', () => {
  expect(opening({ ...usual, view: 'past' })).toBe('stay');
});

test('nothing plays by itself for people who asked for less motion', () => {
  expect(opening({ ...usual, calm: true })).toBe('stay');
});
