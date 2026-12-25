/* What someone changed about the island, ready for the scene. Nothing here changes identity unless it really changed. */
import { arranged, placed, standing, type Placed, type Standing } from './build';
import { DYES, type Dye, type GoodId } from './goods';
import { owned } from './purse';
import type { Item } from './island';
import { isTheme, THEMES, type ThemeId } from './theme';
import { get, put, type Things } from './things';
import { townAt } from './world/layout';

export interface Decor { items: readonly Item[]; placed: readonly Placed[]; town: readonly Standing[]; theme: ThemeId }
const PARTS = /^(dream:)?(put|move|site|look|buy|crop|bake|town):/;
export function themesOf(all: Things, dream = false): ThemeId[] { const have = owned(all); return (Object.keys(THEMES) as ThemeId[]).filter((t) => t === 'spring' || dream || have.has(`theme_${t}` as GoodId)); }
export function themeOf(all: Things, dream = false): ThemeId { const t = get(all, `${dream ? 'dream:' : ''}town:theme`); return isTheme(t) && themesOf(all, dream).includes(t) ? t : 'spring'; }
export const TOWN_NAME = 24;
export const townName = (all: Things): string => { const n = get(all, 'town:name'); return typeof n === 'string' ? n.trim().slice(0, TOWN_NAME) : ''; };
export const rename = (all: Things, name: string, now: number): Things => put(all, 'town:name', name.trim().slice(0, TOWN_NAME) || null, now);
export const colorOf = (d: Dye): string => DYES[d][1];

export function decorator(): (save: { items: readonly Item[]; rounds: number; things: Things }, dream?: boolean) => Decor {
  let things: Things | undefined, key = '', was = '', items: readonly Item[] | undefined, rounds = -1, last: Decor | undefined;
  return (save, dream = false) => {
    if (save.things !== things) { things = save.things; key = JSON.stringify(Object.entries(things).filter(([k]) => PARTS.test(k)).map(([k, x]) => [k, x.v])); }
    const now = `${dream}${key}`;
    if (last && now === was && items === save.items && rounds === save.rounds) return last;
    was = now; items = save.items; rounds = save.rounds;
    return (last = { items: arranged(items, save.things, dream), placed: placed(save.things, dream), town: standing(townAt(rounds), save.things, dream), theme: themeOf(save.things, dream) });
  };
}
