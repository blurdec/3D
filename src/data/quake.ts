/** One earthquake, with only the fields this page uses. */
export interface Quake {
  id: string;
  /** USGS sometimes publishes an event before its magnitude is known. */
  mag: number | null;
  /** English place text exactly as USGS wrote it. */
  place: string;
  /** Milliseconds since 1970, UTC. */
  time: number;
  lon: number;
  lat: number;
  /** Kilometres below the reference level. Slightly negative means above it. */
  depth: number | null;
  /** False while the numbers come from an automatic system only. */
  reviewed: boolean;
  /** People who told USGS that they felt it. */
  felt: number;
  url: string;
}

export interface Feed {
  /** When USGS generated this feed. */
  generated: number;
  quakes: Quake[];
}

export class FeedFormatError extends Error {}

const EVENT_PAGE = 'https://earthquake.usgs.gov/earthquakes/eventpage/';

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const record = (v: unknown): Record<string, unknown> | null =>
  typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null;

function parseFeature(raw: unknown): Quake | null {
  const feature = record(raw);
  const props = record(feature?.properties);
  const coordinates = record(feature?.geometry)?.coordinates;
  if (!feature || !props || !Array.isArray(coordinates)) return null;
  // The feed also lists quarry blasts, explosions, ice quakes and landslides.
  if (props.type !== 'earthquake') return null;

  const [lon, lat, depth] = coordinates as unknown[];
  if (typeof feature.id !== 'string' || !isNumber(props.time)) return null;
  if (!isNumber(lon) || !isNumber(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) return null;

  const link = typeof props.url === 'string' && props.url.startsWith(EVENT_PAGE) ? props.url : null;
  return {
    id: feature.id,
    mag: isNumber(props.mag) ? props.mag : null,
    place: typeof props.place === 'string' ? props.place : '',
    time: props.time,
    lon,
    lat,
    depth: isNumber(depth) ? depth : null,
    reviewed: props.status === 'reviewed',
    felt: isNumber(props.felt) ? props.felt : 0,
    url: link ?? EVENT_PAGE + encodeURIComponent(feature.id),
  };
}

/** Turns a USGS GeoJSON summary feed into earthquakes, newest first. */
export function parseFeed(raw: unknown): Feed {
  const feed = record(raw);
  const generated = record(feed?.metadata)?.generated;
  if (!Array.isArray(feed?.features) || !isNumber(generated)) {
    throw new FeedFormatError('The response is not a USGS earthquake feed');
  }
  const quakes = feed.features.map(parseFeature).filter((q) => q !== null);
  quakes.sort((a, b) => b.time - a.time);
  return { generated, quakes };
}

/** Reads the file USGS keeps for a single event. */
export function parseEvent(raw: unknown): Quake {
  const quake = parseFeature(raw);
  if (!quake) throw new FeedFormatError('The response is not a USGS earthquake');
  return quake;
}
