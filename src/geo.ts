const RAD = Math.PI / 180;
export const EARTH_KM = 6371.0088;

export type Unit = readonly [x: number, y: number, z: number];
export type LonLat = readonly [lon: number, lat: number];

/**
 * Coordinates to a point on a globe of radius 1. North is +y, longitude 0 faces +z and
 * east is +x. The land, the borders, the names and the earthquakes all use this one function.
 */
export function toUnit(lon: number, lat: number): Unit {
  const ring = Math.cos(lat * RAD);
  return [ring * Math.sin(lon * RAD), Math.sin(lat * RAD), ring * Math.cos(lon * RAD)];
}

export function toLonLat([x, y, z]: Unit): LonLat {
  return [Math.atan2(x, z) / RAD, Math.asin(Math.max(-1, Math.min(1, y))) / RAD];
}

/** Great-circle distance along the surface. */
export function distanceKm(from: LonLat, to: LonLat): number {
  const dLat = (to[1] - from[1]) * RAD;
  const dLon = (to[0] - from[0]) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(from[1] * RAD) * Math.cos(to[1] * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Size that stands for a magnitude, in CSS pixels. */
export function dotRadius(mag: number | null): number {
  return Math.max(2, 3.5 * 1.42 ** ((mag ?? 0) - 2.5));
}
