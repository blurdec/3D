import { expect, test } from 'vitest';
import { line, NAME_LONG, readCard, SPECIES } from '../src/card';
import { cardSvg } from '../src/ui/idcard';

const holder = { name: 'มะลิ', card: readCard({}), created: Date.UTC(2026, 11, 23), rounds: 128, streak: 12, minutes: 3260 };

test('a line keeps whole letters and drops what cannot be seen', () => {
  expect(line('  น้ำ\n\tผึ้ง  ', 20)).toBe('น้ำ ผึ้ง');
  expect(line('ก็ก็ก็', 2)).toBe('ก็ก็');
  expect(line('a\u202eb\u200bc\u0000', 20)).toBe('abc');
  expect(line(5, 20)).toBe('');
  expect(line('ก'.repeat(99), NAME_LONG)).toHaveLength(NAME_LONG);
});
test('every animal and month draws a card', () => {
  for (const species of Object.keys(SPECIES)) for (const month of [0, 1, 12]) {
    const svg = cardSvg({ ...holder, card: readCard({ species, month, color: 'sky' }) });
    expect(svg).not.toMatch(/undefined|NaN/);
    expect(svg).toContain(SPECIES[species as keyof typeof SPECIES]);
  }
});
test('names and signatures are never markup', () => {
  const svg = cardSvg({ ...holder, name: '<script>"x"', card: readCard({ sign: '</svg><img src=x>' }) });
  expect(svg).not.toMatch(/<script>|<img|<\/svg><img/);
});
