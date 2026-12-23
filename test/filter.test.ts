import { describe, expect, it } from 'vitest';
import type { Quake } from '../src/data/quake';
import { arrange, feedFor, filterQuakes, lastHour, strongest } from '../src/data/filter';

const HOUR = 3_600_000;
const NOW = 1_797_960_135_000;
const quake = (id: string, mag: number | null, hoursAgo: number): Quake => ({
  id, mag, time: NOW - hoursAgo * HOUR, place: '', lon: 0, lat: 0, depth: 10, reviewed: true, felt: 0, url: '',
});
const ids = (list: Quake[]) => list.map((q) => q.id);

describe('filterQuakes', () => {
  it('keeps only events inside the time range', () => {
    const list = [quake('new', 5, 1), quake('edge', 5, 24), quake('old', 5, 24.01)];
    expect(ids(filterQuakes(list, { period: 'day', minMag: 0 }, NOW))).toEqual(['new', 'edge']);
  });

  it('uses 7 and 30 days for the longer ranges', () => {
    const list = [quake('a', 5, 24 * 6), quake('b', 5, 24 * 8), quake('c', 5, 24 * 31)];
    expect(ids(filterQuakes(list, { period: 'week', minMag: 0 }, NOW))).toEqual(['a']);
    expect(ids(filterQuakes(list, { period: 'month', minMag: 0 }, NOW))).toEqual(['a', 'b']);
  });

  it('compares the magnitude as shown, one decimal, like USGS does', () => {
    const list = [quake('2.46', 2.46, 1), quake('2.44', 2.44, 1), quake('2.5', 2.5, 1)];
    expect(ids(filterQuakes(list, { period: 'day', minMag: 2.5 }, NOW))).toEqual(['2.46', '2.5']);
  });

  it('shows events with an unknown or negative magnitude only when every size is asked for', () => {
    const list = [quake('unknown', null, 1), quake('tiny', -0.7, 1), quake('one', 1, 1)];
    expect(ids(filterQuakes(list, { period: 'day', minMag: 0 }, NOW))).toEqual(['unknown', 'tiny', 'one']);
    expect(ids(filterQuakes(list, { period: 'day', minMag: 1 }, NOW))).toEqual(['one']);
  });
});

describe('feedFor', () => {
  it.each([
    [{ period: 'day', minMag: 0 }, 'all_day'],
    [{ period: 'week', minMag: 1 }, '1.0_week'],
    [{ period: 'week', minMag: 2.5 }, '2.5_week'],
    [{ period: 'month', minMag: 4.5 }, '4.5_month'],
    [{ period: 'month', minMag: 6 }, '4.5_month'],
  ] as const)('picks the smallest feed that covers %j', (filter, name) => {
    expect(feedFor(filter)).toBe(name);
  });
});

describe('strongest', () => {
  it('finds the largest magnitude, the newest one when tied', () => {
    expect(strongest([quake('a', 5, 1), quake('b', 6.1, 2), quake('c', 6.1, 3), quake('d', null, 0)])?.id).toBe('b');
  });
  it('has no answer for an empty list', () => expect(strongest([])).toBeNull());
});

describe('lastHour', () => {
  it('keeps events up to one hour before the data was made', () => {
    expect(ids(lastHour([quake('new', 3, 0.2), quake('edge', 3, 1), quake('old', 3, 1.01)], NOW))).toEqual(['new', 'edge']);
  });
});

describe('arrange', () => {
  const at = (id: string, lon: number, lat: number, felt = 0, mag: number | null = 5) => ({ ...quake(id, mag, 1), lon, lat, felt });
  const list = [at('myanmar', 96.08, 21.97, 2), at('japan', 142, 38, 900, 6.4), at('chiangrai', 99.8, 19.9, 40, 3.1), at('new', 0, 0, 0, null)];
  it('keeps the order for the whole world', () => expect(ids(arrange(list, 'world'))).toEqual(['myanmar', 'japan', 'chiangrai', 'new']));
  it('starts with the closest near Thailand and leaves out the far ones', () => {
    expect(ids(arrange(list, 'near'))).toEqual(['chiangrai', 'myanmar']);
  });
  it('starts with the largest', () => expect(ids(arrange(list, 'strong'))).toEqual(['japan', 'myanmar', 'chiangrai']));
  it('starts with the most reports and leaves out events without any', () => {
    expect(ids(arrange(list, 'felt'))).toEqual(['japan', 'chiangrai', 'myanmar']);
  });
});
