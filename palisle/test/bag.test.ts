import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('no two things in the bag share a picture', () => {
  const tiles = [...readFileSync('src/main.ts', 'utf8').matchAll(/^\s+\{ picture: (\w+), name: '([^']+)'/gm)].map((m) => [m[1]!, m[2]!] as const);
  expect(tiles.length).toBeGreaterThan(20);
  expect(tiles.filter(([p], i) => tiles.findIndex(([q]) => q === p) !== i).map(([, name]) => name)).toEqual([]);
});

test('no two buttons of the top menu share a picture', () => {
  const icons = [...readFileSync('play.html', 'utf8').matchAll(/<button [^>]*class="tool[^>]*>.*?href="#(i-[\w-]+)"/g)].map((m) => m[1]);
  expect(icons.length).toBeGreaterThan(4); expect(new Set(icons).size).toBe(icons.length);
});
