import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { lightAt, partOf } from '../src/daylight';

describe('time of day', () => {
  it('names day, evening and night', () => {
    expect([7, 12, 16].map(partOf)).toEqual(['day', 'day', 'day']);
    expect([17, 18.5].map(partOf)).toEqual(['evening', 'evening']);
    expect([19.5, 23.9, 0, 5].map(partOf)).toEqual(['night', 'night', 'night', 'night']);
  });
  it('is told the same way by the page before its code has come', () => {
    const [, script] = /<body>[\s\S]*?<script>([\s\S]*?)<\/script>/.exec(readFileSync('play.html', 'utf8'))!;
    for (let m = 0; m < 24 * 60; m += 7) {
      const dataset: Record<string, string> = {}, at = class { getHours(): number { return Math.floor(m / 60); } getMinutes(): number { return m % 60; } };
      new Function('Date', 'document', 'location', 'localStorage', script!)(at, { body: { dataset }, getElementById: () => ({}) }, { search: '' }, { getItem: () => null });
      expect(dataset).toEqual({ sky: partOf(m / 60), opening: '1', first: '' });
    }
  });
  it('lights the windows at night only', () => {
    expect(lightAt(12).glow).toBe(0);
    expect(lightAt(22).glow).toBe(1);
    expect(lightAt(3).glow).toBe(1);
  });
  it('changes smoothly all day, also past midnight', () => {
    for (let h = 0; h < 24; h += 0.05) {
      const a = lightAt(h), b = lightAt((h + 0.05) % 24);
      expect(Math.abs(a.sunPower - b.sunPower)).toBeLessThan(0.25);
      expect(Math.abs(a.glow - b.glow)).toBeLessThan(0.15);
      for (const k of ['top', 'low', 'deep'] as const) for (let i = 0; i < 3; i++) expect(Math.abs(a[k][i]! - b[k][i]!)).toBeLessThan(0.09);
    }
  });
});
