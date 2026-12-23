import type { LonLat, Unit } from '../geo';

export interface Motion {
  value: number;
  velocity: number;
}

/**
 * One step of a critically damped spring: it eases to the target and never overshoots.
 * This is the exact solution, so the movement does not depend on the frame rate.
 */
export function spring({ value, velocity }: Motion, target: number, speed: number, dt: number): Motion {
  const offset = value - target;
  const push = velocity + speed * offset;
  const fade = Math.exp(-speed * dt);
  return { value: target + (offset + push * dt) * fade, velocity: (velocity - speed * push * dt) * fade };
}

/** The same meridian as `to`, counted in the turn closest to `from`. */
export function nearestLon(from: number, to: number): number {
  return to + Math.round((from - to) / 360) * 360;
}

/** Camera distance at which a globe of radius 1 fills `fill` of the smaller side of the frame. */
export function fitDistance(fov: number, width: number, height: number, fill: number): number {
  const slope = Math.tan((fov * Math.PI) / 360) * fill * (Math.min(width, height) / height);
  return 1 / Math.sin(Math.atan(slope));
}

/** True when a point on the globe is on this side of the horizon, by at least `margin`. */
export function isFacing(point: Unit, camera: Unit, distance: number, margin = 0): boolean {
  return point[0] * camera[0] + point[1] * camera[1] + point[2] * camera[2] > 1 / distance + margin;
}

/** Middle of a label, moved just enough that a label of this width stays between the two edges. */
export function insideFrame(x: number, labelWidth: number, right: number, left = 0): number {
  const half = labelWidth / 2 + 8;
  return half * 2 >= right - left ? (left + right) / 2 : Math.max(left + half, Math.min(right - half, x));
}

export interface Dot {
  x: number;
  y: number;
  radius: number;
}

/** Index of the dot under the pointer, or -1. Small dots are drawn on top of large ones, so they win. */
export function pickDot(dots: ArrayLike<Dot>, x: number, y: number, reach: number): number {
  let inside = -1;
  let near = -1;
  let gap = reach;
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i]!;
    const away = Math.hypot(dot.x - x, dot.y - y) - dot.radius;
    if (away <= 0) {
      if (inside === -1 || dot.radius < dots[inside]!.radius) inside = i;
    } else if (away <= gap) {
      gap = away;
      near = i;
    }
  }
  return inside === -1 ? near : inside;
}

const onEdge = (a: LonLat, b: LonLat) =>
  (Math.abs(a[0]) === 180 && a[0] === b[0]) || (a[1] < -89.9 && b[1] < -89.9);

/**
 * Pairs of points for drawing a border as separate segments. Long edges are split so they
 * stay on the surface, and the cut where the flat map was opened at 180° is left out.
 */
export function borderPoints(line: readonly LonLat[], maxStep: number): LonLat[] {
  const out: LonLat[] = [];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    if (onEdge(a, line[i]!)) continue;
    const b: LonLat = [nearestLon(a[0], line[i]![0]), line[i]![1]];
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / maxStep));
    for (let s = 0; s < steps; s++) {
      for (const t of [s / steps, (s + 1) / steps]) {
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
  }
  return out;
}

/**
 * An outline ready to fill on a flat map. Longitudes run on past 180 instead of jumping to -180,
 * and an outline that circles a pole (Antarctica) is closed along the edge of the map.
 */
export function flatRing(ring: readonly LonLat[]): LonLat[] {
  const out: LonLat[] = [];
  for (const [lon, lat] of ring) out.push([out.length ? nearestLon(out.at(-1)![0], lon) : lon, lat]);
  const first = out[0]!;
  const last = out.at(-1)!;
  if (Math.abs(last[0] - first[0]) > 180) {
    const pole = first[1] < 0 ? -90 : 90;
    out.push([last[0], pole], [first[0], pole]);
  }
  return out;
}

export interface View {
  lon: number;
  lat: number;
  /** Zoom as a logarithm. 0 shows the whole globe, lower is closer. */
  level: number;
}

const travel = (from: View, to: View) => Math.min(180, Math.hypot(to.lon - from.lon, to.lat - from.lat));

export const flightSeconds = (from: View, to: View) =>
  0.7 + 1.5 * Math.sqrt(travel(from, to) / 180) + 0.3 * Math.min(4, Math.abs(to.level - from.level));

/** A point on the way between two views. It speeds up and slows down gently, and rises for a long trip. */
export function flightAt(from: View, to: View, t: number): View {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const ease = t * t * t * (t * (6 * t - 15) + 10);
  const level = from.level + (to.level - from.level) * ease;
  // High enough on the way to see both places at once, as far as that is not higher than the whole globe.
  const top = Math.min(0, Math.log(Math.max(0.001, travel(from, to) / 75)));
  const rise = Math.max(0, top - level) * Math.sin(Math.PI * ease) ** 2;
  return {
    lon: from.lon + (to.lon - from.lon) * ease,
    lat: from.lat + (to.lat - from.lat) * ease,
    level: level + rise,
  };
}

/** Dots shrink with the globe, so a phone does not show a pile of discs. */
export const dotScale = (globeRadius: number) => Math.max(0.6, Math.min(1, globeRadius / 330 + 0.12));

/** Steady movement from 0 to 1 that only eases at the two ends. */
export function cruise(t: number): number {
  const soft = 0.16;
  const full = 1 - soft;
  if (t < soft) return t ** 2 / (2 * soft * full);
  if (t > full) return 1 - (1 - t) ** 2 / (2 * soft * full);
  return (t - soft / 2) / full;
}

interface Box {
  west: number;
  south: number;
  width: number;
  height: number;
}

/** Part of the flat map around a place, for a view of this many degrees, `room` times as large. */
export function windowAround(lon: number, lat: number, wide: number, high: number, room: number): Box {
  const half = (high * room) / 2;
  const south = Math.max(-90, lat - half);
  const north = Math.min(90, lat + half);
  // Meridians come together towards the poles, so the same width spans more degrees there.
  const furthest = Math.min(88, Math.max(Math.abs(south), Math.abs(north)));
  const width = Math.min(360, (wide * room) / Math.cos((furthest * Math.PI) / 180));
  return { west: lon - width / 2, south, width, height: north - south };
}

/** True when `small` lies completely inside `big`. */
export function covers(big: Box, small: Box): boolean {
  const start = (((small.west - big.west) % 360) + 360) % 360;
  return start + small.width <= big.width && small.south >= big.south && small.south + small.height <= big.south + big.height;
}
