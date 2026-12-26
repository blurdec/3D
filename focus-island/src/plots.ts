/* Land someone bought next to the island. The shop sells each plot once. No page and no Three.js here. */
import type { GoodId } from './goods';
import { owned } from './purse';
import type { Things } from './things';
import { dreamy, isleAt, type Where } from './where';
import { landOf, PLOTS, type Plot } from './world/layout';

export { PLOTS };
export type PlotId = Plot['id'];
export const goodOf = (id: PlotId): GoodId => `land_${id}`;
/** Which plot a receipt is for. */
export const plotOf = (g: GoodId): Plot | undefined => (g.startsWith('land_') ? PLOTS.find((p) => goodOf(p.id) === g) : undefined);
export const bitOf = (id: PlotId): number => 1 << PLOTS.findIndex((p) => p.id === id);
/** The plots that belong to someone, one bit each. The dream island has them all. */
export function plotsIn(all: Things, dream = false): number {
  if (dream) return (1 << PLOTS.length) - 1;
  const have = owned(all);
  return PLOTS.reduce((s, p) => s | (have.has(goodOf(p.id)) ? bitOf(p.id) : 0), 0);
}
/** The same land with one more plot, for someone who only tries it. */
export const withPlot = (land: number, id: PlotId): number => land | landOf(0, 0, bitOf(id));
/** All the land of an island someone has: what grew with the rounds, and what they bought. Plots are only for sale next to the first one. */
export const landFor = (rounds: number, all: Things, where: Where = ''): number => (isleAt(where) ? landOf(1, rounds) : landOf(0, rounds, plotsIn(all, dreamy(where))));
