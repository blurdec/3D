import { expect, test } from 'vitest';
import { ours } from '../src/guard';

test('only a copy of the site sends people away', () => {
  for (const host of ['palisle.blurdec.homes', 'island.blurdec.homes', 'focus-island.blurdec.workers.dev', 'abc-focus-island.blurdec.workers.dev', 'localhost', '127.0.0.1', '192.168.1.5', '[::1]']) expect([host, ours(host)]).toEqual([host, true]);
  for (const host of ['palisle.example', 'palisle.blurdec.homes.example', 'fakeblurdec.homes', 'other.workers.dev', 'island-blurdec-homes.translate.goog', '']) expect([host, ours(host)]).toEqual([host, false]);
});
