import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../src/i18n';
import { countBefore, timeMarks } from '../src/ui/marks';

afterEach(() => setLang('th'));

const END = Date.UTC(2026, 11, 22, 17, 30); // 00:30 on 23 December in Thailand
const DAY = 86_400_000;

describe('timeMarks', () => {
  it('puts a mark at every midnight in Thailand for a week', () => {
    const marks = timeMarks('week', END);
    expect(marks.map((m) => m.label)).toEqual(['17', '18', '19', '20', '21', '22', '23']);
    expect(marks.at(-1)!.at).toBeCloseTo((7 * DAY - 30 * 60_000) / (7 * DAY), 6);
  });
  it('marks every six hours for one day', () => {
    expect(timeMarks('day', END).map((m) => m.label)).toEqual(['06:00', '12:00', '18:00', '00:00']);
  });
  it('marks every fifth day of a month', () => {
    const marks = timeMarks('month', END);
    expect(marks.length).toBeGreaterThanOrEqual(5);
    expect(marks.length).toBeLessThanOrEqual(7);
    expect(marks.every((m) => m.at > 0 && m.at <= 1)).toBe(true);
  });
  it('uses the clock of the reader in other languages, also when it changes for winter', () => {
    setLang('en', 'America/New_York');
    expect(timeMarks('day', END).map((m) => m.label)).toEqual(['18:00', '00:00', '06:00', '12:00']);
    // New York left summer time on 1 November 2026.
    const marks = timeMarks('week', Date.UTC(2026, 10, 3, 12));
    expect(marks.map((m) => m.label)).toEqual(['28', '29', '30', '31', '1', '2', '3']);
    expect(marks[0]!.at).toBeCloseTo((Date.UTC(2026, 9, 28, 4) - Date.UTC(2026, 9, 27, 12)) / (7 * DAY), 6);
  });
});

describe('countBefore', () => {
  it('counts what had happened by a moment', () => {
    const times = [10, 20, 20, 30];
    expect([5, 10, 20, 29, 99].map((at) => countBefore(times, at))).toEqual([0, 1, 3, 3, 4]);
  });
});
