/* How long something has been growing. On its own, because the server counts it too (worker/friends.ts). */

/** Focus minutes since then. Only the part of a round after the sowing counts; `loose` counts all of it, for five-second test rounds. */
export function since(log: readonly { at: number; min: number; vague?: boolean }[], at: number, loose = false): number {
  let sum = 0;
  for (const e of log) if (e.at > at && !e.vague) sum += loose ? e.min : Math.min(e.min, (e.at - at) / 60_000);
  return sum;
}
