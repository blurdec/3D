/*
 * What someone bought in the stationery shop, and what is in use.
 *   cover:plan, cover:diary   the cover each book wears, or none
 *   ink                       the pen in use, or none
 */
import type { GoodId } from './goods';
import { COVER_IDS, INK_IDS, SHEET_IDS, type CoverId, type InkId, type SheetId, type Which } from './paper';
import { owned } from './purse';
import { get, put, type Things } from './things';

export const coversOf = (all: Things): CoverId[] => { const have = owned(all); return COVER_IDS.filter((c) => have.has(c as GoodId)); };
export const inksOf = (all: Things): InkId[] => { const have = owned(all); return INK_IDS.filter((c) => have.has(c as GoodId)); };
export const sheetsOf = (all: Things): SheetId[] => { const have = owned(all); return SHEET_IDS.filter((s) => s === 'basic' || have.has(`sticker_${s}` as GoodId)); };
/** A cover or a pen that went back to the shop is no longer in use. */
export const coverOf = (all: Things, book: Which): CoverId | undefined => { const v = get(all, `cover:${book}`); return coversOf(all).find((c) => c === v); };
export const inkOf = (all: Things): InkId | undefined => { const v = get(all, 'ink'); return inksOf(all).find((c) => c === v); };
export const wrapIn = (all: Things, book: Which, cover: CoverId | undefined, now: number): Things => put(all, `cover:${book}`, cover ?? null, now);
export const write = (all: Things, ink: InkId | undefined, now: number): Things => put(all, 'ink', ink ?? null, now);
