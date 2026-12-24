import { expect, test } from 'vitest';
import { PARTS, smile, type Part } from '../src/world/mali';
import { cast } from '../src/world/sculpt';

/* What the worker makes is drawn as it is, so a hole or a bad number would show on the island. */
test.each(Object.keys(PARTS) as Part[])('Mali\'s %s is one closed skin with sensible fur', (part) => {
  const c = cast(PARTS[part], true), corners = c.position.length / 3, edges = new Map<string, number>();
  expect(corners).toBeGreaterThan(300);
  for (const a of [c.position, c.normal, c.color, c.hair, c.comb]) expect(a.every(Number.isFinite)).toBe(true);
  for (let i = 0; i < c.index.length; i += 3) for (let k = 0; k < 3; k++) { const a = c.index[i + k]!, b = c.index[i + ((k + 1) % 3)]!; if (a !== b) edges.set(`${a},${b}`, (edges.get(`${a},${b}`) ?? 0) + 1); }
  // Every edge is walked once each way, so no side is missing and none is inside out.
  const open = [...edges].filter(([e, n]) => { const [a, b] = e.split(','); return edges.get(`${b},${a}`) !== n; });
  expect(open.length).toBe(0);
  expect(Math.min(...c.hair)).toBeGreaterThanOrEqual(0); expect(Math.max(...c.hair)).toBeLessThan(0.12);
  // Nothing is cut off by the box it was looked for in.
  const { low, high, coarse } = PARTS[part];
  for (let i = 0; i < corners; i++) for (let k = 0; k < 3; k++) { expect(c.position[i * 3 + k]).toBeGreaterThan(low[k]! + coarse * 0.2); expect(c.position[i * 3 + k]).toBeLessThan(high[k]! + coarse * 6); }
});

test('her smile lies on her face, the same on both sides', () => {
  const [l, r] = [smile(-1), smile(1)];
  expect(l.map(([x, y, z]) => [-x, y, z])).toEqual(r.map(([x, y, z]) => [x + 0, y, z]).map(([x, y, z]) => [x, y, z]));
  for (const [, , z] of r) expect(z).toBeGreaterThan(0.12);
});
