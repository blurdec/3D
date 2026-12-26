/* What someone changed about the island, ready for the scene. Nothing here changes identity unless it really changed. */
import { TOWN_NAME } from './card';
import { arranged, festoon, placed, standing, type Placed, type Standing } from './build';
import { DYES, type Dye, type GoodId } from './goods';
import { owned } from './purse';
import type { Item } from './island';
import { isTheme, THEMES, type ThemeId } from './theme';
import { get, put, type Things } from './things';
import { stageAt, townAt } from './world/layout';
import { FESTIVALS, type FestId } from './seasons';

export interface Decor { items: readonly Item[]; /** The festival that is on. */ feast?: FestId; /** What someone put there, and then what a festival did. */ placed: readonly Placed[]; town: readonly Standing[]; theme: ThemeId }
const PARTS = /^(dream:)?(put|move|site|look|buy|crop|bake|got|gift|town):/;
export function themesOf(all: Things, dream = false): ThemeId[] { const have = owned(all); return (Object.keys(THEMES) as ThemeId[]).filter((t) => t === 'spring' || dream || have.has(`theme_${t}` as GoodId)); }
export function themeOf(all: Things, dream = false): ThemeId { const t = get(all, `${dream ? 'dream:' : ''}town:theme`); return isTheme(t) && themesOf(all, dream).includes(t) ? t : 'spring'; }
export { TOWN_NAME };
export const townName = (all: Things): string => { const n = get(all, 'town:name'); return typeof n === 'string' ? n.trim().slice(0, TOWN_NAME) : ''; };
export const rename = (all: Things, name: string, now: number): Things => put(all, 'town:name', name.trim().slice(0, TOWN_NAME) || null, now);
export const colorOf = (d: Dye): string => DYES[d][1];

/** `feast` is on. It leaves the ground `bare` while someone is arranging things. */
export function decorator(): (save: { items: readonly Item[]; rounds: number; things: Things }, dream?: boolean, feast?: FestId, bare?: boolean) => Decor {
  let things: Things | undefined, key = '', was = '', items: readonly Item[] | undefined, rounds = -1, last: Decor | undefined;
  return (save, dream = false, feast, bare = false) => {
    if (save.things !== things) { things = save.things; key = JSON.stringify(Object.entries(things).filter(([k]) => PARTS.test(k)).map(([k, x]) => [k, x.v])); }
    const now = `${dream}${bare}${feast ?? ''}${key}`;
    if (last && now === was && items === save.items && rounds === save.rounds) return last;
    was = now; items = save.items; rounds = save.rounds;
    const own = placed(save.things, dream), kept = arranged(items, save.things, dream);
    return (last = { items: kept, ...(feast && { feast }), placed: feast && !bare ? [...own, ...festoon(FESTIVALS[feast].show, { stage: stageAt(rounds), items: kept, placed: own })] : own, town: standing(townAt(rounds), save.things, dream), theme: themeOf(save.things, dream) });
  };
}
