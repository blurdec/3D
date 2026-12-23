import type { Quake } from './data/quake';
import { distanceKm, type LonLat } from './geo';
import type { Lang } from './i18n';
import thailand from './map/thailand.json';

export type Province = { code: number; rings: number[][][] } & Record<Lang, string>;
export const thaiProvinces = thailand as Province[];

/** Events this close to Thailand's border count as near. */
export const NEAR_KM = 1000;

const RAD = Math.PI / 180;

/** The Thai province an event is in, or the closest one and how far its border is. */
export function nearestProvince(lon: number, lat: number): { province: Province; km: number } {
  const wide = Math.cos(lat * RAD);
  let best = Infinity;
  let point: LonLat = [lon, lat];
  let province = thaiProvinces[0]!;
  for (const candidate of thaiProvinces) {
    let inside = false;
    for (const ring of candidate.rings) {
      for (let i = 1; i < ring.length; i++) {
        const [ax, ay] = ring[i - 1] as [number, number];
        const [bx, by] = ring[i] as [number, number];
        if (ay > lat !== by > lat && lon < ((bx - ax) * (lat - ay)) / (by - ay) + ax) inside = !inside;
        const dx = (bx - ax) * wide;
        const dy = by - ay;
        const long = dx * dx + dy * dy;
        const t = long ? Math.max(0, Math.min(1, ((lon - ax) * wide * dx + (lat - ay) * dy) / long)) : 0;
        const away = ((ax + (bx - ax) * t - lon) * wide) ** 2 + (ay + dy * t - lat) ** 2;
        if (away < best) {
          best = away;
          point = [ax + (bx - ax) * t, ay + dy * t];
          province = candidate;
        }
      }
    }
    if (inside) return { province: candidate, km: 0 };
  }
  return { province, km: distanceKm([lon, lat], point) };
}

/** No point of Thailand is further than this from the middle. */
const MIDDLE: LonLat = [101, 13.2];
const HALF = 950;
/** At least this far from the border. Quick, so thousands of events can be sorted out first. */
const atLeast = (quake: Quake) => distanceKm(MIDDLE, [quake.lon, quake.lat]) - HALF;

const known = new WeakMap<Quake, number>();
/** Distance to Thailand's border, 0 inside it. Far beyond NEAR_KM it is only a lower limit. */
export function thaiDistance(quake: Quake): number {
  let km = known.get(quake);
  if (km === undefined) {
    const rough = atLeast(quake);
    km = rough > NEAR_KM ? rough : nearestProvince(quake.lon, quake.lat).km;
    known.set(quake, km);
  }
  return km;
}

export function closestToThailand(quakes: Quake[]): { quake: Quake; km: number } | null {
  let best: { quake: Quake; km: number } | null = null;
  for (const quake of quakes) {
    if (best && atLeast(quake) >= best.km) continue;
    const { km } = nearestProvince(quake.lon, quake.lat);
    if (!best || km < best.km) best = { quake, km };
  }
  return best;
}
