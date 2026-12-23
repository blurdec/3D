import { describe, expect, it } from 'vitest';
import { distanceKm, dotRadius, toLonLat, toUnit } from '../src/geo';

const near = (got: readonly number[], want: readonly number[]) =>
  want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));

describe('toUnit', () => {
  it('puts the reference points of the globe where they belong', () => {
    near(toUnit(0, 0), [0, 0, 1]); // Gulf of Guinea faces +z
    near(toUnit(90, 0), [1, 0, 0]); // east is to the right
    near(toUnit(-90, 0), [-1, 0, 0]);
    near(toUnit(180, 0), [0, 0, -1]);
    near(toUnit(-180, 0), [0, 0, -1]);
    near(toUnit(33, 90), [0, 1, 0]); // north is up
    near(toUnit(33, -90), [0, -1, 0]);
  });

  it('places Bangkok from its coordinates', () => { // values worked out separately in Python
    near(toUnit(100.5018, 13.7563), [0.9550456, 0.2377927, -0.1770383]);
  });

  it('comes back to the same coordinates', () => {
    for (const [lon, lat] of [[147.6085, 44.0264], [-173.463, -18.7536], [-3.8537, 37.0406], [179.99, -65]] as const) {
      near(toLonLat(toUnit(lon, lat)), [lon, lat]);
    }
  });
});

describe('distanceKm', () => {
  it('matches a known route: Bangkok to Tokyo, about 4,600 km', () => {
    expect(distanceKm([100.5018, 13.7563], [139.6917, 35.6895])).toBeGreaterThan(4590);
    expect(distanceKm([100.5018, 13.7563], [139.6917, 35.6895])).toBeLessThan(4620);
  });
  it('goes the short way across the date line', () => {
    expect(distanceKm([179.5, 0], [-179.5, 0])).toBeCloseTo(111.2, 0);
  });
});

describe('dotRadius', () => {
  it('grows with every step of magnitude', () => {
    const sizes = [1, 2.5, 4.5, 6, 7, 8, 9].map(dotRadius);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(new Set(sizes).size).toBe(sizes.length);
  });
  it('keeps tiny and unknown events visible', () => {
    expect(dotRadius(-1)).toBeGreaterThanOrEqual(2);
    expect(dotRadius(null)).toBeGreaterThanOrEqual(2);
  });
});
