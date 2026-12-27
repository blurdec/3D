/*
 * What each animal wears: one thing in each place. Clothes from the boutique are bought once and fit everyone.
 * What friendship brought (pal.ts) hangs in the same wardrobe. No page and no Three.js here.
 */
import type { Species } from './card';
import { cloth$, isCloth, type ClothId, type Slot } from './clothes';
import { DYES, type Dye, type GoodId } from './goods';
import { fitOf, isPlain, type Fit } from './fit';
import { bondOf, LEVELS, together, wearing, WEARS, type Wear } from './pal';
import { owned } from './purse';
import type { Save } from './save';
import { get, put, type Things } from './things';

export interface Worn { id: ClothId | Wear; c?: Dye; /** Where it was moved to, when not where it was made. */ f?: Fit }
export type Outfit = Readonly<Partial<Record<Slot, Worn>>>;
/** Where the gifts of friendship are worn. */
export const GIFTS: Readonly<Record<Wear, Slot>> = { scarf: 'neck', bag: 'back', hat: 'head', glasses: 'face' };
export const slotOf = (id: ClothId | Wear): Slot => (isCloth(id) ? cloth$(id).slot : GIFTS[id]);
export const nameOfWear = (id: ClothId | Wear): string => (isCloth(id) ? cloth$(id).name : WEARS[id]);
export const goodOf = (id: ClothId): GoodId => `wear_${id}`;
type Part = Pick<Save, 'pals' | 'log' | 'things'>;

/** What is written down for one place: something, nothing on purpose, or not decided yet. */
function read(things: Things, who: Species, slot: Slot): Worn | null | undefined {
  const v = get(things, `wear:${who}:${slot}`) as { g?: unknown; c?: unknown } | undefined;
  if (!v || typeof v !== 'object') return undefined;
  if (v.g === '') return null;
  const id = v.g;
  if (!isCloth(id) && !(typeof id === 'string' && Object.hasOwn(WEARS, id))) return undefined;
  return slotOf(id as ClothId | Wear) === slot ? { id: id as ClothId | Wear, ...(typeof v.c === 'string' && Object.hasOwn(DYES, v.c) && { c: v.c as Dye }) } : undefined;
}
/** Everything one animal wears now. Until someone decides, it is the gift it wore before there was a wardrobe. */
export function outfit({ pals, log, things }: Part, who: Species): Outfit {
  const { gifts } = bondOf(together(pals, log)[who]), have = owned(things), old = wearing(pals, who, gifts), out: Partial<Record<Slot, Worn>> = {};
  for (const slot of ['head', 'face', 'neck', 'body', 'back'] as const) {
    const w = read(things, who, slot);
    if (w === null) continue;
    if (w && (isCloth(w.id) ? have.has(goodOf(w.id)) : gifts.includes(w.id))) out[slot] = w;
    else if (old && GIFTS[old] === slot) out[slot] = { id: old };
    const on = out[slot], f = on && fitOf(things, who, slot, on.id);
    if (on && f && !isPlain(f)) out[slot] = { ...on, f };
  }
  return out;
}
/** How many more minutes with this one until friendship brings it. */
export const waitFor = ({ pals, log }: Pick<Save, 'pals' | 'log'>, who: Species, gift: Wear): number => Math.max(0, LEVELS.find((l) => l.gift === gift)!.min - together(pals, log)[who]);
/** Put something on, or take off what is there. */
export const wear = (things: Things, who: Species, slot: Slot, w: Worn | undefined, now: number): Things => put(things, `wear:${who}:${slot}`, w ? { g: w.id, ...(w.c && { c: w.c }) } : { g: '' }, now);
