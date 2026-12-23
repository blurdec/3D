/** The part of a long list that is on the page. A 30-day list can hold ten thousand events. */
export interface ListWindow {
  from: number;
  to: number;
}

export const PAGE = 80;

/** First page of the list, or the page around one event. */
export function windowFor(index: number | null, total: number): ListWindow {
  const from = index === null || index < PAGE ? 0 : Math.max(0, Math.min(index - PAGE / 2, total - PAGE));
  return { from, to: Math.min(total, from + PAGE) };
}

export function growWindow({ from, to }: ListWindow, side: 'earlier' | 'later', total: number): ListWindow {
  return side === 'earlier' ? { from: Math.max(0, from - PAGE), to } : { from, to: Math.min(total, to + PAGE) };
}
