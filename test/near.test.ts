import { describe, expect, it } from 'vitest';
import { nearestProvince, thaiProvinces } from '../src/near';

describe('nearestProvince', () => {
  it.each([
    ['Chiang Mai city', 98.98, 18.79, 50], ['Bangkok', 100.5, 13.75, 10], ['Phuket town', 98.39, 7.89, 83], ['Bueng Kan', 103.65, 18.36, 38],
    ['Chaiyaphum', 102.03, 15.81, 36], ['Kanchanaburi', 99.53, 14.02, 71],
  ])('%s is inside its province', (_, lon, lat, code) => {
    const { province, km } = nearestProvince(lon, lat);
    expect(province.code).toBe(code);
    expect(km).toBe(0);
  });
  it('measures from the border when the place is abroad', () => {
    // Mandalay is about 290 km from Mae Hong Son.
    const { province, km } = nearestProvince(96.08, 21.97);
    expect(province.code).toBe(58);
    expect(km).toBeGreaterThan(240);
    expect(km).toBeLessThan(340);
  });
  it('knows 77 provinces, each with a Thai name', () => {
    expect(thaiProvinces.length).toBe(77);
    expect(new Set(thaiProvinces.map((p) => p.th)).size).toBe(77);
  });
});
