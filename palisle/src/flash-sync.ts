/* Which pictures of flashcards the account and this browser still have to give each other. A picture never changes, so its card is all there is to compare. */

/** One picture, how many, and how much they may take together. */
export const FLASH_FITS = { picture: 400_000, many: 300, room: 24_000_000 } as const;
export const isCard = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{9}$/.test(v);

/** Only for cards that are there: this browser may still hold pictures of someone else's, or of cards taken away. */
export function missing(cards: readonly string[], here: readonly string[], there: readonly string[]): { send: string[]; fetch: string[] } {
  const h = new Set(here), t = new Set(there);
  return { send: cards.filter((c) => h.has(c) && !t.has(c)), fetch: cards.filter((c) => t.has(c) && !h.has(c)) };
}
