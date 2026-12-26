import { describe, expect, test } from 'vitest';
import { came, mark, streak } from '../src/daily';
import { dayAfter, RATES, sum, visitPay, visits } from '../src/economy';
import { purse } from '../src/purse';
import { dayKey } from '../src/stats';
import type { Things } from '../src/things';

const noon = (n: number): number => new Date(2027, 0, n, 12).getTime();
/** Marks for these days of January 2027 and on. */
const on = (...days: number[]): Things => days.reduce<Things>((t, d) => mark(t, noon(d)) ?? t, {});
const upTo = (n: number, first = 1): number[] => Array.from({ length: n }, (_, i) => first + i);
const paid = (n: number): number => sum(came(on(...upTo(n)), noon(n)));

describe('coming by every day', () => {
  test('no day pays more than 100, and days 7, 14, 21 and 28 pay more than the days around them', () => {
    const pays = upTo(28).map((n) => visitPay(n)), big = [7, 14, 21, 28];
    expect(Math.max(...pays)).toBe(100);
    expect(big.map((n) => visitPay(n))).toEqual([40, 60, 80, 100]);
    expect(Math.max(...pays.filter((_, i) => !big.includes(i + 1)))).toBeLessThan(40);
    expect(paid(28)).toBe(580);
  });
  test('a day pays once, however often the island is opened', () => {
    const t = mark({}, noon(1))!;
    expect(mark(t, noon(1) + 3_600_000)).toBeUndefined();
    expect(sum(came(t, noon(1)))).toBe(10);
    expect(purse({ log: [], things: t }, noon(1)).left).toBe(10);
  });
  test('a missed day begins the card again, and takes nothing back', () => {
    const t = on(...upTo(6), 8, 9);
    expect(came(t, noon(9)).map((l) => l.n)).toEqual([1, 2, 3, 4, 5, 6, 1, 2]);
    expect(streak(t, noon(9))).toMatchObject({ days: 2, pay: 10, next: { in: 5, pay: 40 } });
    expect(sum(came(t, noon(9)))).toBe(80);
  });
  test('after 28 days a new card begins and the row goes on', () => {
    const last = streak(on(...upTo(28)), noon(28)), next = streak(on(...upTo(29)), noon(29));
    expect(last).toMatchObject({ days: 28, pay: 100, next: { in: 7, pay: 40 } });
    expect([last.cells.filter((c) => c.got).length, last.cells.at(-1)!.today]).toEqual([27, true]);
    expect(next).toMatchObject({ days: 29, pay: 10 });
    expect([next.cells.filter((c) => c.got).length, next.cells[0]!.today]).toEqual([0, true]);
  });
  test('before today has its mark the row up to yesterday still stands', () => {
    expect(streak(on(1, 2, 3), noon(4))).toMatchObject({ days: 3, pay: 0, next: { in: 4, pay: 40 } });
    expect(streak(on(1, 2, 3), noon(5)).days).toBe(0);
    expect(streak(on(...upTo(28)), noon(29)).cells.some((c) => c.got || c.today)).toBe(false);
  });
  test('days of the future, days before there was a card and days that do not exist pay nothing', () => {
    const now = noon(1), bad = ['2027-01-05', '2026-12-25', '2027-02-30', 'soon', ''].map((d) => [d, 1] as const);
    expect(visits(bad, now)).toEqual([]);
    expect(visits([[RATES.visit.from, 1]], now)).toHaveLength(1);
    // Someone further east is a day ahead of the server's clock.
    expect(visits([['2027-01-02', 1]], Date.UTC(2027, 0, 1, 11))).toHaveLength(1);
  });
  test('a mark that was taken away does not count', () => {
    expect(came({ [`came:${dayKey(noon(1))}`]: { v: null, t: 1 } }, noon(1))).toEqual([]);
  });
  test('days that arrive late from another device never cost any shells', () => {
    for (let a = 1; a < 60; a++) for (let b = 1; b < 60; b++) expect(paid60[a + b + 1]!, `${a} ${b}`).toBeGreaterThanOrEqual(paid60[a]! + paid60[b]!);
  });
  test('daylight saving and the end of a year do not break a row', () => {
    let d = '2027-03-10'; const days: string[] = [];
    for (let i = 0; i < 400; i++) { days.push(d); d = dayAfter(d, 1); }
    expect(visits(days.map((x) => [x, 1] as const), Date.UTC(2029, 0, 1)).at(-1)!.n).toBe(400);
  });
});
const paid60 = Array.from({ length: 121 }, (_, n) => sum(visits(upTo(n).map((i) => [dayAfter('2027-01-01', i - 1), 1] as const), Date.UTC(2028, 0, 1))));
