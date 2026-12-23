import { describe, expect, it } from 'vitest';
import sample from './fixtures/usgs-sample.json';
import { FeedFormatError, parseEvent, parseFeed } from '../src/data/quake';

const copy = () => structuredClone(sample) as any;

describe('parseFeed', () => {
  it('maps a USGS record to the fields the page shows', () => {
    const { quakes } = parseFeed(copy());
    expect(quakes.find((q) => q.id === 'us7000u727')).toEqual({
      id: 'us7000u727',
      mag: 7.1,
      place: 'East of Hokkaido, Japan',
      time: 1797598485853,
      lon: 147.6085,
      lat: 44.0264,
      depth: 79.744,
      reviewed: true,
      felt: 44,
      url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us7000u727',
    });
  });

  it('keeps the time USGS generated the feed', () => {
    expect(parseFeed(copy()).generated).toBe(sample.metadata.generated);
  });

  it('leaves out blasts and explosions', () => {
    const ids = parseFeed(copy()).quakes.map((q) => q.id);
    expect(ids).not.toContain('ci41592864');
    expect(ids).not.toContain('uw714150992');
    expect(ids).toHaveLength(6);
  });

  it('returns the newest first even when the feed is out of order', () => {
    const feed = copy();
    feed.features.reverse();
    const times = parseFeed(feed).quakes.map((q) => q.time);
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it('keeps an event whose magnitude is not known yet', () => {
    const feed = copy();
    feed.features[0].properties.mag = null;
    expect(parseFeed(feed).quakes[0]!.mag).toBeNull();
  });

  it('keeps an event whose depth is missing', () => {
    const feed = copy();
    feed.features[0].geometry.coordinates[2] = null;
    expect(parseFeed(feed).quakes[0]!.depth).toBeNull();
  });

  it.each([
    ['no geometry', (f: any) => (f.geometry = null)],
    ['latitude out of range', (f: any) => (f.geometry.coordinates[1] = 123)],
    ['text instead of longitude', (f: any) => (f.geometry.coordinates[0] = 'x')],
    ['no time', (f: any) => (f.properties.time = null)],
  ])('skips one broken record and keeps the rest: %s', (_name, damage) => {
    const feed = copy();
    damage(feed.features[0]);
    expect(parseFeed(feed).quakes).toHaveLength(5);
  });

  it('builds the event link itself when the feed link is not a USGS page', () => {
    const feed = copy();
    feed.features[0].properties.url = 'javascript:alert(1)';
    expect(parseFeed(feed).quakes[0]!.url).toBe('https://earthquake.usgs.gov/earthquakes/eventpage/nc75481991');
  });

  it.each([null, 'oops', {}, { features: [] }, { metadata: { generated: 1 } }])(
    'rejects something that is not a feed: %j',
    (bad) => expect(() => parseFeed(bad)).toThrow(FeedFormatError),
  );
});

describe('people who felt it', () => {
  it('counts zero when nobody has reported', () => {
    const feed = copy();
    feed.features[0].properties.felt = null;
    feed.features[1].properties.felt = 812;
    const { quakes } = parseFeed(feed);
    expect(quakes.find((q) => q.id === feed.features[0].id)!.felt).toBe(0);
    expect(quakes.find((q) => q.id === feed.features[1].id)!.felt).toBe(812);
  });
});

describe('parseEvent', () => {
  it('reads one event on its own, as an event link needs', () => {
    expect(parseEvent(copy().features[0]).id).toBe(sample.features[0]!.id);
  });
  it('rejects anything else', () => expect(() => parseEvent({ type: 'Feature' })).toThrow(FeedFormatError));
});
