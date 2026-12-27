import { describe, expect, test } from 'vitest';
import { frameBudget, pixelSteps } from '../src/world/frame-budget';

describe('island frame budget', () => {
  test('holds the current quality at display cadence, including 59.94Hz', () => {
    const budget = frameBudget();
    expect(Array.from({ length: 120 }, () => budget.lower(1000 / 59.94)).some(Boolean)).toBe(false);
  });

  test('reduces quality for repeated missed frames even when average FPS looks healthy', () => {
    const budget = frameBudget();
    const irregular = Array.from({ length: 48 }, (_, i) => i % 6 ? 1000 / 90 : 34);
    expect(irregular.map((ms) => budget.lower(ms)).some(Boolean)).toBe(true);
  });

  test('reacts before the old 50 FPS threshold and discards stale samples', () => {
    const budget = frameBudget();
    expect(Array.from({ length: 48 }, () => budget.lower(19)).some(Boolean)).toBe(true);
    budget.reset();
    expect(budget.lower(500)).toBe(false);
    budget.reset();
    expect(Array.from({ length: 29 }, () => budget.lower(1000 / 60)).some(Boolean)).toBe(false);
  });

  test('adapts to a GPU that consistently takes hundreds of milliseconds per frame', () => {
    const budget = frameBudget();
    expect([900, 800, 700].map((ms) => budget.lower(ms))).toEqual([false, false, true]);
  });

  test('has lower steps even on 1× displays and limits large viewports', () => {
    expect(pixelSteps(1, 900, 700)).toEqual([1, 0.85, 0.7, 0.6]);
    const [large] = pixelSteps(3, 2560, 1440);
    expect(large! ** 2 * 2560 * 1440).toBeCloseTo(1_800_000);
  });

  const run = (budget: ReturnType<typeof frameBudget>, ms: number, forMs: number): boolean[] => Array.from({ length: Math.ceil(forMs / ms) }, () => budget.lower(ms));

  test('asks for the detail back after a calm spell, not before', () => {
    const budget = frameBudget();
    run(budget, 40, 600);
    run(budget, 1000 / 60, 3000);
    expect(budget.recovered()).toBe(false);
    run(budget, 1000 / 60, 3000);
    expect(budget.recovered()).toBe(true);
    expect(budget.recovered()).toBe(false);
  });

  test('a slow window starts the calm spell again', () => {
    const budget = frameBudget();
    run(budget, 1000 / 60, 4000);
    run(budget, 40, 600);
    run(budget, 1000 / 60, 2000);
    expect(budget.recovered()).toBe(false);
  });

  test('waits longer each time the detail it gave back proves too much', () => {
    const budget = frameBudget();
    run(budget, 1000 / 60, 6000);
    expect(budget.recovered()).toBe(true);
    run(budget, 40, 600);
    run(budget, 1000 / 60, 6000);
    expect(budget.recovered()).toBe(false);
    run(budget, 1000 / 60, 6000);
    expect(budget.recovered()).toBe(true);
  });

  test('never blurs a phone below 1.25 dots, nor a sharp tablet below 1', () => {
    expect(pixelSteps(3, 430, 870)).toEqual([2, 1.5, 1.25]);
    expect(Math.min(...pixelSteps(2, 1024, 1366))).toBe(1);
  });
});
