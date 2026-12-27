import { expect, test } from 'vitest';
import { GAMES, isGame, PLAYS } from '../src/play';

test('every game gives both companions something to do and something to say', () => {
  for (const g of GAMES) {
    const { name, steps, each, words } = PLAYS[g];
    expect(name && steps.length && words.length, g).toBeTruthy(); expect(each).toBeGreaterThan(1);
    for (const pair of steps) expect(pair).toHaveLength(2);
  }
});
test('only real games are played, not the other buttons of the visit', () => {
  for (const g of GAMES) expect(isGame(g)).toBe(true);
  for (const no of ['book', 'write', 'like', 'add', 'toString', undefined]) expect(isGame(no)).toBe(false);
});
