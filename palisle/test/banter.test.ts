import { describe, expect, test } from 'vitest';
import { banter, SAYINGS, type Moment } from '../src/banter';

const at = (now: number, more: Partial<Moment> = {}): Moment => ({ now, hour: 15, rain: false, snow: false, focusing: false, asleep: false, temper: 'warm', ...more });
/** The same numbers every run. */
const dice = (seed = 7): (() => number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const all: string[] = Object.values(SAYINGS).flat();

describe('what an animal does when tapped', () => {
  test('has well over two hundred lines, none written twice', () => {
    expect(all.length).toBeGreaterThanOrEqual(200);
    expect(new Set(all).size).toBe(all.length);
  });
  test('never says one of its last twenty lines again', () => {
    const b = banter(dice()), said: string[] = [];
    for (let i = 0; i < 600; i++) {
      const line = b.tap('cat', at(i * 20_000, { hour: (i % 24), rain: i % 3 === 0, focusing: i % 7 === 0 })).line;
      if (!line) continue;
      expect(said.slice(-20)).not.toContain(line);
      said.push(line);
    }
    expect(new Set(said).size).toBeGreaterThan(120);
  });
  test('goes from friendly to cheeky to annoyed to sulking, and makes up afterwards', () => {
    const b = banter(dice()), moods = Array.from({ length: 10 }, (_, i) => b.tap('cat', at(i * 800)).mood);
    expect(moods.slice(3, 5)).toEqual(['cheeky', 'cheeky']);
    expect(moods.slice(5, 8)).toEqual(['annoyed', 'annoyed', 'annoyed']);
    expect(moods.slice(8)).toEqual(['sulk', 'sulk']);
    expect(['sulk', 'aloof']).toContain(b.tap('cat', at(20_000)).mood);
    expect(b.tap('dog', at(20_500)).mood).not.toBe('sulk');
    expect(b.tap('cat', at(90_000)).mood).toBe('cuddle');
  });
  test('is forgiven at once when stroked', () => {
    const b = banter(dice());
    for (let i = 0; i < 10; i++) b.tap('cat', at(i * 500));
    expect(SAYINGS.cuddle).toContain(b.pet('cat', []));
    expect(b.tap('cat', at(8_000)).mood).not.toBe('sulk');
  });
  test('knows the first tap after a while', () => {
    const b = banter(dice());
    expect(b.tap('cat', at(0)).fresh).toBe(true);
    expect(b.tap('cat', at(2000)).fresh).toBe(false);
    expect(b.tap('cat', at(200_000)).fresh).toBe(true);
  });
  test('does not always speak, and always does something then', () => {
    const b = banter(dice()), acts = Array.from({ length: 200 }, (_, i) => b.tap('cat', at(i * 20_000)));
    const quiet = acts.filter((a) => !a.line && !a.fresh);
    expect(quiet.length).toBeGreaterThan(10);
    for (const a of quiet) expect(a.gesture).not.toBe('none');
  });
  test('stays still and quiet-voiced during focus', () => {
    const b = banter(dice());
    for (let i = 0; i < 100; i++) {
      const a = b.tap('cat', at(i * 700, { focusing: true }));
      expect(['none', 'nod', 'shake', 'stare']).toContain(a.gesture);
      if (a.line) expect(SAYINGS.focus).toContain(a.line);
    }
  });
  test('startles or yawns when woken', () => {
    const b = banter(dice());
    for (let i = 0; i < 40; i++) expect(['startled', 'sleepy']).toContain(b.tap('cat', at(i * 200_000, { asleep: true })).mood);
  });
  test('leans to sleep at night and to food at meal times', () => {
    const count = (hour: number, mood: string): number => { const b = banter(dice()); return Array.from({ length: 300 }, (_, i) => b.tap('cat', at(i * 20_000, { hour }))).filter((a) => a.mood === mood).length; };
    expect(count(23, 'sleepy')).toBeGreaterThan(count(15, 'sleepy') * 2);
    expect(count(12, 'hungry')).toBeGreaterThan(count(15, 'hungry') * 2);
  });
  test('now and then says something rare', () => {
    const b = banter(dice()), acts = Array.from({ length: 1000 }, (_, i) => b.tap('cat', at(i * 20_000))), rare = acts.filter((a) => a.line && (SAYINGS.rare as readonly string[]).includes(a.line));
    expect(rare.length).toBeGreaterThan(5);
    expect(rare.length).toBeLessThan(80);
  });
  test('does things by itself, but never during focus', () => {
    const b = banter(dice());
    expect(b.muse(at(0, { focusing: true }))).toBeUndefined();
    const acts = Array.from({ length: 100 }, (_, i) => b.muse(at(i * 60_000))!);
    expect(acts.some((a) => a.line)).toBe(true);
    expect(acts.some((a) => !a.line)).toBe(true);
  });
});
