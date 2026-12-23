import type { View } from './data/filter';

export type Opening = 'wait' | 'stay' | 'thailand' | 'replay';

/** What the globe does by itself when the page opens. An event from a link, or from the past, turns the globe on its own. */
export function opening({ view, event, count, calm }: { view: View; event: string | null; count: number; calm: boolean }): Opening {
  if (event || view === 'past') return 'stay';
  if (view === 'near') return 'thailand';
  if (count === 0) return 'wait';
  return calm ? 'stay' : 'replay';
}
