import { describe, expect, it } from 'vitest';
import { beyondFormula, feltKm, glowKm, intensity, peak, sourceTerms, strengthColor, strengthLevel, strengthName } from '../src/shaking';

describe('intensity', () => {
  // Worked out separately in Python from the published coefficients.
  it('gives the published formula', () => {
    expect(intensity(7.4, 10, 0)).toBeCloseTo(8.17, 1);
    expect(intensity(7.1, 79.744, 0)).toBeCloseTo(6.07, 1);
    expect(intensity(5, 10, 0)).toBeCloseTo(5.97, 1);
  });
  it('gets weaker with distance and with depth', () => {
    expect(intensity(6, 10, 50)).toBeLessThan(intensity(6, 10, 5));
    expect(intensity(6, 300, 0)).toBeLessThan(intensity(6, 30, 0));
  });
  it('treats an unknown depth as the 10 km USGS uses by default', () => {
    expect(intensity(5, null, 0)).toBe(intensity(5, 10, 0));
  });
  // The formula was made from events of magnitude 5 to 7.9. Beyond that it would only guess higher.
  it('counts every larger event as the largest the formula knows', () => {
    expect(intensity(9.1, 30, 500)).toBe(intensity(7.9, 30, 500));
    expect(intensity(7.8, 30, 500)).toBeLessThan(intensity(7.9, 30, 500));
    expect(sourceTerms(9.1, 30)).toEqual(sourceTerms(7.9, 30));
    expect([7.9, 8.6, null].map(beyondFormula)).toEqual([false, true, false]);
  });
  it('stays finite for an event above sea level', () => expect(intensity(1, -2, 0)).toBeLessThan(3));
});

describe('how far it reaches', () => {
  it('stops where the shaking drops to weak', () => {
    const km = feltKm(5.8, 10);
    expect(intensity(5.8, 10, km)).toBeCloseTo(3, 1);
    expect(km).toBeGreaterThan(100);
    expect(km).toBeLessThan(300);
  });
  it('is zero when even the closest point barely shakes', () => {
    expect(feltKm(6.4, 571)).toBe(0);
    expect(feltKm(1.2, 8)).toBe(0);
    expect(feltKm(null, 10)).toBe(0);
  });
  it('fades out further away than it is felt', () => expect(glowKm(5.8, 10)).toBeGreaterThan(feltKm(5.8, 10)));
});

describe('strength', () => {
  it('runs from 0 to 1 over the scale', () => {
    expect(strengthLevel(1)).toBe(0);
    expect(strengthLevel(8)).toBe(1);
    expect(strengthLevel(12)).toBe(1);
    expect(strengthLevel(5)).toBeCloseTo(0.5);
  });
  it('has a name for every step of the USGS scale', () => {
    expect([1.2, 2.4, 3.4, 4.2, 5, 6, 7, 8, 9.6].map(strengthName)).toEqual([0, 1, 1, 2, 3, 4, 5, 6, 7]);
  });
  it('turns a level into a colour between the stops', () => {
    expect(strengthColor(0)).toMatch(/^#[0-9a-f]{6}$/);
    expect(strengthColor(0)).not.toBe(strengthColor(1));
  });
  it('uses the shaking right above the event', () => {
    expect(peak({ mag: 7.4, depth: 10 })).toBe(intensity(7.4, 10, 0));
    expect(peak({ mag: null, depth: 10 })).toBe(1);
  });
});
