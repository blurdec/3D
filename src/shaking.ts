import { EARTH_KM } from './geo';
import { hex, rgb } from './theme';

/**
 * How strongly the ground shakes, on the ten-step Modified Mercalli scale that USGS uses.
 * Formula for distance from the source: Allen, Wald and Worden (2012), "Intensity attenuation in active
 * crustal regions", Journal of Seismology 16, 409–433. It knows nothing about soil or buildings, so it is an estimate.
 */
/** USGS writes 10 km when it cannot tell the depth. */
const USUAL_DEPTH = 10;

export const FELT = 3;
/** Where the colour on the globe has faded to nothing. */
export const FADED = 2;
const STRONGEST = 8;

/** The formula was made from events of magnitude 5 to 7.9. Larger ones count as 7.9, or it would guess far too high. */
const LARGEST = 7.9;
const known = (mag: number) => Math.min(LARGEST, mag);
export const beyondFormula = (mag: number | null) => mag !== null && mag > LARGEST;

const downKm = (depth: number | null) => Math.max(2, depth ?? USUAL_DEPTH);
/** Near a large event the shaking levels off within this distance. */
const nearKm = (mag: number) => -0.209 + 2.042 * Math.exp(mag - 5);

/** What the shader needs to work out the same formula: its constant, the near distance squared and the depth in km. */
export const sourceTerms = (mag: number, depth: number | null) =>
  [2.085 + 1.428 * known(mag), nearKm(known(mag)) ** 2, downKm(depth)];

/** Straight-line distance from the source to a point on the surface, `km` away along the ground. */
function fromSource(depth: number | null, km: number): number {
  const down = downKm(depth);
  return Math.sqrt(down ** 2 + 4 * EARTH_KM * (EARTH_KM - down) * Math.sin(km / EARTH_KM / 2) ** 2);
}

export function intensity(mag: number, depth: number | null, km: number): number {
  const away = fromSource(depth, km);
  return 2.085 + 1.428 * known(mag) - 1.402 * Math.log(Math.hypot(away, nearKm(known(mag)))) + 0.078 * Math.log(Math.max(1, away / 50));
}

type Source = { mag: number | null; depth: number | null };

/** The shaking right above the event. 1 means nobody feels it. */
export const peak = ({ mag, depth }: Source) => (mag === null ? 1 : Math.max(1, intensity(mag, depth, 0)));

/** Distance along the ground at which the shaking has dropped to `level`, or 0 when it never reaches it. */
function reach(mag: number | null, depth: number | null, level: number): number {
  if (mag === null || intensity(mag, depth, 0) <= level) return 0;
  let near = 0;
  let far = 6000;
  for (let i = 0; i < 24; i++) {
    const middle = (near + far) / 2;
    if (intensity(mag, depth, middle) > level) near = middle;
    else far = middle;
  }
  return near;
}

export const feltKm = (mag: number | null, depth: number | null) => reach(mag, depth, FELT);
export const glowKm = (mag: number | null, depth: number | null) => reach(mag, depth, FADED);

/** Place on the colour scale, from 0 to 1. */
export const strengthLevel = (mmi: number) => Math.max(0, Math.min(1, (mmi - FADED) / (STRONGEST - FADED)));

/** Index of the word for it: not felt, weak, light, moderate, strong, very strong, severe, violent. */
export const strengthName = (mmi: number) => [0, 0, 1, 1, 2, 3, 4, 5, 6, 7][Math.max(0, Math.min(9, Math.round(mmi)))]!;

/** One red family from light to dark, evenly spaced over the scale. */
export const STRENGTH_COLORS = ['#e8693f', '#d94c31', '#c1322a', '#9c1b27', '#701024', '#42071b'] as const;

export function strengthColor(level: number): string {
  const at = Math.max(0, Math.min(1, level)) * (STRENGTH_COLORS.length - 1);
  const from = Math.min(STRENGTH_COLORS.length - 2, Math.floor(at));
  const [a, b] = [rgb(STRENGTH_COLORS[from]!), rgb(STRENGTH_COLORS[from + 1]!)];
  return hex(a.map((v, i) => v + (b[i]! - v) * (at - from)) as [number, number, number]);
}

export const quakeColor = (quake: Source) => strengthColor(strengthLevel(peak(quake)));
