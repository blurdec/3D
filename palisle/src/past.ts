/* The island as it was after some earlier round, as a save of that moment, so everything that draws the present can draw it. No page here. */
import { UNLOCKS } from './island';
import type { Save } from './save';
import type { Things } from './things';

/** When this round ended, if that was written down. */
export const endOf = ({ rounds, log }: Pick<Save, 'rounds' | 'log'>, round: number): number | undefined => log[round - 1 - (rounds - log.length)]?.at;

/** What belonged to someone at a moment: later purchases, gifts and harvests are not there yet. Things stand where they stand now. */
export function thingsAt(all: Things, at: number): Things {
  const late = (v: unknown): boolean => { const t = (v as { at?: unknown } | null)?.at; return typeof t === 'number' && t > at; };
  return Object.fromEntries(Object.entries(all).filter(([k, x]) => (k.startsWith('buy:') ? x.t <= at : /^(got|crop|bake):/.test(k) ? !late(x.v) : true)));
}
export function before(save: Save, round: number): Save {
  const n = Math.max(0, Math.min(save.rounds, Math.round(round)));
  if (n === save.rounds) return save;
  // Up to the moment the next round ended, so what was done with this one is there too.
  const old = save.rounds - save.log.length, end = endOf(save, n + 1), at = end === undefined ? (save.log[0]?.at ?? 0) - 1 : end - 1;
  return { ...save, rounds: n, items: save.items.slice(0, n).map((i) => (save.rounds > save.items.length ? { ...i, grown: 0 } : i)), log: save.log.slice(0, Math.max(0, n - old)), things: thingsAt(save.things, at), pals: { ...save.pals, since: save.pals.since.filter(([t]) => t <= at) } };
}
/** The rounds to stop at when it all plays from the start: every one that opened something, and enough others in between. */
export function stops(rounds: number, about = 26): number[] {
  const step = Math.max(1, Math.ceil(rounds / about)), out = new Set<number>([0, rounds]);
  for (let n = step; n < rounds; n += step) out.add(n);
  for (const { at } of UNLOCKS) if (at <= rounds) { out.add(at); if (at - 1 > 0) out.add(at - 1); }
  return [...out].sort((a, b) => a - b);
}
