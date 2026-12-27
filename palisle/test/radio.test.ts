import { describe, expect, it } from 'vitest';
import { safeCover, stationUrl } from '../src/radio-library';
import { shuffled } from '../src/radio';

describe('Island Radio', () => {
  it('stores valid HTTPS station links and rejects executable URLs and embedded credentials', () => {
    expect(stationUrl(' https://youtube.com/@lofigirl ')).toBe('https://youtube.com/@lofigirl');
    for (const url of ['javascript:alert(1)', 'data:text/html,hello', 'http://example.org', 'https://user@example.org', 'example.org']) {
      expect(stationUrl(url)).toBeUndefined();
    }
  });
  it('accepts supported cover images and caps the cover size', () => {
    expect(safeCover(new Blob(['image data'], { type: 'image/png' }))).toBe(true);
    expect(safeCover(new Blob(['image data'], { type: 'image/svg+xml' }))).toBe(false);
    expect(safeCover(new Blob([new Uint8Array(5_000_001)], { type: 'image/png' }))).toBe(false);
  });
  it('shuffles a copy with exactly the original tracks', () => {
    const tracks = Object.freeze(['morning', 'cafe', 'rain', 'evening']);
    const next = shuffled(tracks);
    expect(next).not.toBe(tracks);
    expect(next.sort()).toEqual([...tracks].sort());
    expect(shuffled([])).toEqual([]);
  });
});
