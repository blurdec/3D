import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { distanceKm, type LonLat } from '../src/geo';
import { unpackLines } from '../src/globe/lines';

const plates = unpackLines(new Uint8Array(readFileSync('public/map/plates.bin')));
const closest = (place: LonLat) => Math.min(...plates.flat().map((point) => distanceKm(point, place)));

it('holds every plate boundary, inside the map', () => {
  expect(plates.length).toBe(241);
  for (const [lon, lat] of plates.flat()) if (Math.abs(lon) > 180.01 || Math.abs(lat) > 90) throw new Error(`${lon} ${lat}`);
});

it('runs where the plates are known to meet', () => {
  expect(closest([-19, 64.5]), 'Iceland').toBeLessThan(150);
  expect(closest([142.2, 11.35]), 'Mariana Trench').toBeLessThan(150);
  expect(closest([96, 21.9]), 'Sagaing Fault').toBeLessThan(150);
});

it('stays away from the middle of a plate', () => expect(closest([135, -25]), 'Australia').toBeGreaterThan(1500));
