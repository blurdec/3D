/*
 * The island that is on the screen. Everything that draws takes the land, the lanes and the lots from here, and
 * `sail` changes all of them at once. What is built from them is built after that, and built again on the next trip.
 * Rules never look here: they say which island they mean (where.ts).
 */
import { ownerOf, plan, type Isle, type Plan, type Shop } from './layout';

export let isle: Isle = 0;
export let { PLOTS, turf, BRIDGE, HOUSE, ISLET, KEEP_Y, LANES, LANTERNS, LOTS, MAIN, PATH, PIER, SEATS, SQUARE, SPECIAL, STAGES, TOWN, WALK, FULL, GRAND, fromTown, inPond, meadow, offLane, outsideTown, stageAt, toTown, townAt, partsAt }: Plan = plan(0);
export function sail(to: Isle): void {
  isle = to;
  ({ PLOTS, turf, BRIDGE, HOUSE, ISLET, KEEP_Y, LANES, LANTERNS, LOTS, MAIN, PATH, PIER, SEATS, SQUARE, SPECIAL, STAGES, TOWN, WALK, FULL, GRAND, fromTown, inPond, meadow, offLane, outsideTown, stageAt, toTown, townAt, partsAt } = plan(to));
}
/** The land of this island before anything grew. */
export const seabed = (): number => isle << 8;
export const owner = (lot: number): Shop | number | undefined => ownerOf(isle, lot);
