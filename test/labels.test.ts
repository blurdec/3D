import { describe, expect, it } from 'vitest';
import countries from '../src/map/countries.json';
import { bigEnough, fit, whole, type Spot } from '../src/globe/labels';
import { unpackLines } from '../src/globe/lines';
import { readFileSync } from 'node:fs';

const spot = (x: number, y: number, width = 40): Spot => ({ x, y, width, height: 14 });

describe('fit', () => {
  it('keeps the first of two names that would overlap', () => {
    expect(fit([spot(100, 100), spot(120, 104), spot(100, 140)])).toEqual([true, false, true]);
  });
  it('leaves a little air between names', () => expect(fit([spot(100, 100), spot(141, 100)])).toEqual([true, false]));
  it('writes nothing under a panel, or where a panel would cover part of it', () => {
    const panel = { x: 100, y: 100, width: 80, height: 40 };
    expect(fit([spot(100, 100), spot(155, 100), spot(100, 150)], [panel])).toEqual([false, false, true]);
  });
  it('finds a panel that is larger than the search grid', () => {
    const panel = { x: 500, y: 300, width: 900, height: 200 };
    expect(fit([spot(500, 300), spot(900, 380), spot(500, 450)], [panel])).toEqual([false, false, true]);
  });
  it('stays quick with hundreds of names', () => {
    const many = Array.from({ length: 3000 }, (_, i) => spot((i * 37) % 1400, (i * 91) % 900));
    const began = performance.now();
    fit(many);
    expect(performance.now() - began).toBeLessThan(60);
  });
});

describe('whole', () => {
  it('is false for a name that the edge would cut off', () => {
    expect(whole(spot(100, 100), 400, 300)).toBe(true);
    expect(whole(spot(15, 100), 400, 300)).toBe(false);
    expect(whole(spot(390, 100), 400, 300)).toBe(false);
    expect(whole(spot(100, 296), 400, 300)).toBe(false);
  });
});

describe('bigEnough', () => {
  it('waits until a province has room for its name', () => {
    expect(bigEnough('province', 90, 60, 8)).toBe(false);
    expect(bigEnough('province', 90, 60, 1.5)).toBe(true);
  });
  it('lets a country show earlier than a province of the same size', () => {
    expect(bigEnough('country', 500, 60, 15)).toBe(true);
    expect(bigEnough('province', 500, 60, 15)).toBe(false);
  });
  it('lets every name show in the closest view, however small the place', () => {
    expect(bigEnough('country', 1, 80, 0.4)).toBe(true);
    expect(bigEnough('province', 1, 80, 0.2)).toBe(true);
  });
});

describe('map files', () => {
  it('has every country once, with a place for its name', () => {
    expect(countries.length).toBeGreaterThan(230);
    expect(new Set(countries.map((c) => c[0])).size).toBe(countries.length);
    for (const code of ['TH', 'VA', 'XK', 'TV', 'SG', 'FJ', 'CV', 'DE', 'VN', 'RS', 'YE', 'ZW', 'VU', 'BJ', 'CW']) expect(countries.some((c) => c[0] === code), code).toBe(true);
  });
  it('has a name in every language for every province', () => {
    const read = (name: string) => JSON.parse(readFileSync(`public/map/${name}.json`, 'utf8')) as unknown[];
    const { length } = read('provinces');
    expect(length).toBeGreaterThan(4500);
    for (const code of ['th', 'en', 'zh', 'ja', 'ko', 'id', 'es', 'fr']) {
      const names = read(`names.${code}`);
      expect(names).toHaveLength(length);
      expect(names.every((n) => typeof n === 'string' && n.trim() !== ''), code).toBe(true);
    }
    expect(read('names.th')).toEqual(expect.arrayContaining(['เชียงใหม่', 'กรุงเทพมหานคร', 'บึงกาฬ', 'แคลิฟอร์เนีย', 'Hokkaidō']));
  });
  it('gives every place a spot of its own, so no name hides another for good', () => {
    const names = JSON.parse(readFileSync('public/map/names.en.json', 'utf8')) as string[];
    const provinces = JSON.parse(readFileSync('public/map/provinces.json', 'utf8')) as [number, number, number][];
    const spots = new Map<string, string>();
    const shared: string[] = [];
    for (const [name, lon, lat] of [...countries.map(([code, lon, lat]) => [code, lon, lat]), ...provinces.map(([lon, lat], i) => [names[i]!, lon, lat])] as [string, number, number][]) {
      const key = `${lon.toFixed(3)} ${lat.toFixed(3)}`;
      if (spots.has(key)) shared.push(`${spots.get(key)} and ${name}`);
      spots.set(key, name);
    }
    expect(shared).toEqual([]);
  });
  it('unpacks the province borders to places on Earth', () => {
    const lines = unpackLines(new Uint8Array(readFileSync('public/map/provinces.bin')));
    expect(lines.length).toBeGreaterThan(9000);
    for (const line of lines) {
      expect(line.length).toBeGreaterThan(1);
      for (const [lon, lat] of line) if (Math.abs(lon) > 180.01 || Math.abs(lat) > 90) throw new Error(`${lon} ${lat}`);
    }
  });
});
