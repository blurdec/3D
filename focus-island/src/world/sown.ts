import { PLOTS } from '../plots';
import type { Theme } from '../theme';
import { dice, inland, landOf, noise, outsideTown, PIER, plan } from './layout';

/* What grows and lies on the land that was bought. Plain numbers with no Three.js, like the plan itself. */
/** A colour that follows the theme, or one that never changes. */
export type Tone = (t: Theme) => string;
export interface Bit { x: number; z: number; turn: number; size: number; tone: Tone; room: number }
const { shoal, turf } = plan(0);

/** Where everything small on a plot grows or lies. The same for everyone. */
export function sown(i: number, few = false): Map<string, Bit[]> {
  const p = PLOTS[i]!, land = landOf(0, 0, 1 << i), roll = dice(900 + i), out = new Map<string, Bit[]>(), wide = p.r + 5, taken: Bit[] = [];
  const one = (list: readonly string[]): string => list[Math.floor(roll() * list.length)]!, plain = (...c: string[]) => (): Tone => { const t = one(c); return () => t; }, white = plain('#ffffff');
  const petal = (n = Math.floor(roll() * 5)): Tone => (t) => t.petals[n]!, blade = (): Tone => { const n = Math.floor(roll() * 3); return (t) => t.tufts[n]!; }, leaf = (kind: 'palm' | 'trumpet' | 'raintree' | 'lavender' | 'daisy') => (): Tone => { const n = Math.floor(roll() * 9); return (t) => t.tones[kind][n % t.tones[kind].length]!; };
  /** Only on ground that is new: what was there before has plants of its own. `apart` keeps it clear of other things that need room. */
  const sow = (name: string, count: number, room: number, ok: (d: number, green: number, x: number, z: number) => boolean, size: () => number, tone: () => Tone, apart = false): void => {
    const list: Bit[] = out.get(name) ?? []; out.set(name, list);
    for (let n = 0, tries = 0; n < count && tries < Math.max(400, count * 40); tries++) {
      const x = p.x + (roll() * 2 - 1) * wide, z = p.z + (roll() * 2 - 1) * wide;
      if (inland(0, x, z) > 2.4 || outsideTown(3, x, z) < 1.4 || Math.hypot(x - p.mark.x, z - p.mark.z) < p.mark.r + room || Math.hypot(x - PIER.x, z - PIER.z) < 1.6) continue;
      const d = inland(land, x, z);
      if (d < 0.3 || shoal(p, x, z) < -2.5 || !ok(d, turf(land, x, z, d), x, z) || (apart && taken.some((b) => Math.hypot(b.x - x, b.z - z) < b.room + room))) continue;
      const bit = { x, z, turn: roll() * 6.3, size: size(), tone: tone(), room }; list.push(bit); n++;
      if (apart) taken.push(bit);
    }
  };
  const some = (n: number): number => (few ? Math.round(n * 0.5) : n), about = (a: number, b: number) => (): number => a + roll() * b, green = (_d: number, g: number): boolean => g > 3, sandy = (d: number, g: number): boolean => g < 2.3 && d > 0.5;
  if (p.id === 'beach') {
    sow('palm', 4, 0.8, (d, g) => sandy(d, g) && d > 1.6 && d < 3.4, about(0.95, 0.35), leaf('palm'), true);
    sow('driftwood', 2, 0.7, (d, g) => sandy(d, g) && d > 0.9 && d < 2.2, about(0.75, 0.2), white, true);
    sow('plume', 15, 0.34, (d, g) => sandy(d, g) && d > 2, about(0.85, 0.45), plain('#fff0d8', '#ffdfe0', '#f3e4f7'), true);
    sow('scallop', 46, 0.16, sandy, about(0.8, 0.8), plain('#ffc2cc', '#ffe0b0', '#d9cdf6', '#ffffff', '#ffd0b8'), true);
    sow('seastar', 13, 0.18, (d, g) => sandy(d, g) && d < 3, about(0.8, 0.5), plain('#ffb07f', '#ff9fae', '#ffd27a', '#c9b8f2'), true);
    sow('pebble', 34, 0.1, sandy, about(0.5, 0.9), plain('#efe6e2', '#e2d8e2', '#f8ddd2'));
  } else if (p.id === 'meadow') {
    sow('trumpet', 2, 1.1, (d, g, _x, z) => green(d, g) && d > 3 && z < p.mark.z, about(1.05, 0.25), leaf('trumpet'), true);
    sow('raintree', 1, 1.1, (d, g, x, z) => green(d, g) && d > 3 && z < p.mark.z + 3 && Math.abs(x - p.mark.x) > 2.6, about(1.05, 0.2), leaf('raintree'), true);
    sow('shrub', 9, 0.4, (d, g) => green(d, g) && d < 4.6, about(0.9, 0.5), white, true);
    sow('lavender', 17, 0.34, green, about(0.85, 0.3), leaf('lavender'), true);
    sow('daisy', 17, 0.34, green, about(0.85, 0.3), leaf('daisy'), true);
    sow('tulips', 54, 0.24, green, about(0.9, 0.4), () => petal(1 + Math.floor(roll() * 4)), true);
    // Flowers of one colour keep together, in ribbons that run across the hill.
    sow('bud', some(620), 0.05, green, about(1, 0.9), petal);
    for (const b of out.get('bud')!) b.tone = petal(Math.floor(noise(b.x * 0.42 + 8, b.z * 0.42) * 7.9) % 5);
    sow('tuft', some(620), 0.04, green, about(0.8, 0.7), blade);
  } else {
    sow('palm', 1, 0.7, (d, _g, x) => d > 1.4 && d < 2.6 && Math.abs(x - p.mark.x) > 1.6, about(0.95, 0.1), leaf('palm'), true);
    sow('shrub', 5, 0.34, (d) => d > 2.4, about(0.75, 0.35), white, true);
    sow('tulips', 12, 0.24, (d) => d > 2.6, about(0.8, 0.3), () => petal(1 + Math.floor(roll() * 4)), true);
    sow('scallop', 7, 0.16, (d) => d < 1.9 && d > 0.6, about(0.75, 0.4), plain('#ffc2cc', '#ffe0b0', '#d9cdf6'), true);
    sow('bud', some(80), 0.05, green, about(0.9, 0.8), petal); sow('tuft', some(160), 0.04, green, about(0.8, 0.6), blade);
    sow('pebble', 18, 0.1, (d) => d < 1.8, about(0.5, 0.9), plain('#efe6e2', '#e2d8e2', '#f8ddd2'));
  }
  return out;
}
