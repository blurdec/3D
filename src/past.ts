import type { Quake } from './data/quake';
import { parseFeed } from './data/quake';
import { lang } from './i18n';
import { PAST_TEXTS } from './i18n/past';
import saved from './map/past.json';
import { thaiDistance } from './near';
import { intensity } from './shaking';
import { placeParts, type PlaceParts } from './text/place';

/** Earthquakes of the past that affected Thailand, newest first, and when they were copied from the USGS catalogue. */
export const { quakes: PAST, generated: PAST_FROM } = parseFeed(saved);

/** The name to show. Well-known events have one of their own, the others are named after the closest place. */
export function quakeName(quake: Quake): PlaceParts {
  const text = PAST_TEXTS[quake.id];
  return text ? { name: text[lang()][0], offset: '' } : placeParts(quake.place);
}

/** What a past event did in Thailand, or null for any other event. */
export const pastNote = (quake: Quake): string | null => PAST_TEXTS[quake.id]?.[lang()][1] ?? null;

/** The strongest estimated shaking inside Thailand: at the event itself, or at the closest point of the border. */
export const shakingInThailand = (quake: Quake): number =>
  quake.mag === null ? 1 : Math.max(1, intensity(quake.mag, quake.depth, thaiDistance(quake)));
