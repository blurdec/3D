import { NEAR_KM, thaiDistance } from '../near';
import type { Quake } from './quake';

export type Period = 'day' | 'week' | 'month';
/** 0 means every size, including events with no magnitude yet. */
export type MinMag = 0 | 1 | 2.5 | 4.5 | 6;
/** Which events the list and the globe show, and which one comes first. */
export type View = 'world' | 'near' | 'strong' | 'felt' | 'past';
export interface Filter {
  period: Period;
  minMag: MinMag;
}

const DAY_MS = 86_400_000;
export const PERIOD_DAYS: Record<Period, number> = { day: 1, week: 7, month: 30 };

/** USGS counts a 2.46 as a 2.5, so compare the magnitude as it is shown. */
export const shownMag = (mag: number) => Math.round(mag * 10) / 10;

export function filterQuakes(quakes: Quake[], filter: Filter, now: number): Quake[] {
  const since = now - PERIOD_DAYS[filter.period] * DAY_MS;
  return quakes.filter(
    (q) => q.time >= since && (filter.minMag === 0 || (q.mag !== null && shownMag(q.mag) >= filter.minMag)),
  );
}

/** Name of the smallest USGS summary feed that holds everything the filter needs. */
export function feedFor({ period, minMag }: Filter): string {
  const tier = minMag === 0 ? 'all' : minMag === 1 ? '1.0' : minMag === 2.5 ? '2.5' : '4.5';
  return `${tier}_${period}`;
}

/** The newest events, which ripple on the globe. */
export const lastHour = (quakes: Quake[], now: number): Quake[] => quakes.filter((q) => now - q.time <= 3_600_000);

export function strongest(quakes: Quake[]): Quake | null {
  let best: Quake | null = null;
  for (const q of quakes) {
    if (q.mag === null) continue;
    if (!best || q.mag > best.mag! || (q.mag === best.mag && q.time > best.time)) best = q;
  }
  return best;
}

export function arrange(quakes: Quake[], view: View): Quake[] {
  switch (view) {
    case 'world':
    case 'past':
      return quakes;
    case 'near':
      return quakes.filter((q) => thaiDistance(q) <= NEAR_KM).sort((a, b) => thaiDistance(a) - thaiDistance(b));
    case 'strong':
      return quakes.filter((q) => q.mag !== null).sort((a, b) => b.mag! - a.mag! || b.time - a.time);
    case 'felt':
      return quakes.filter((q) => q.felt > 0).sort((a, b) => b.felt - a.felt);
  }
}

export const mostFelt = (quakes: Quake[]): Quake | null => arrange(quakes, 'felt')[0] ?? null;
