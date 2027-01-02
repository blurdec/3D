import { expect, test } from 'vitest';
import { missing } from '../src/flash-sync';

test('each side gets what only the other has, and nothing of cards that are not there', () => {
  expect(missing(['a', 'b', 'c', 'd'], ['a', 'b', 'x'], ['b', 'c', 'y'])).toEqual({ send: ['a'], fetch: ['c'] });
  expect(missing([], ['a'], ['b'])).toEqual({ send: [], fetch: [] });
});
