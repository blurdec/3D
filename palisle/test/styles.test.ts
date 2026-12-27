/* One name, one thing: a class that is laid out twice makes the later one spoil the earlier one somewhere else. */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test.each(['src/styles.css', 'web/site.css'])('no class in %s is laid out twice', (file) => {
  const s = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), seen = new Map<string, number>();
  let deep = 0, from = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '{') {
      const name = s.slice(from, i).trim();
      if (!deep && /^\.[\w-]+$/.test(name) && /display:/.test(s.slice(i, s.indexOf('}', i)))) seen.set(name, (seen.get(name) ?? 0) + 1);
      deep++; from = i + 1;
    } else if (s[i] === '}') { deep--; from = i + 1; }
  }
  // `.field` is the same thing both times.
  expect([...seen].filter(([name, n]) => n > 1 && name !== '.field').map(([name]) => name)).toEqual([]);
});
