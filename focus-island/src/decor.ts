/* What someone changed about the island, ready for the scene. Nothing here changes identity unless it really changed. */
import { arranged, festoon, placed, standing, type Placed, type Standing } from './build';
import { DYES, type Dye, type GoodId } from './goods';
import { owned } from './purse';
import type { Item } from './island';
import { isTheme, THEMES, type ThemeId } from './theme';
import { get, put, type Things } from './things';
import { dreamy, isleAt, type Where } from './where';
import { inland, plan, share, type Isle } from './world/layout';
import { landFor } from './plots';
import { FESTIVALS, type FestId } from './seasons';

export interface Decor { /** Whose names it was read from. */ where: Where; items: readonly Item[]; /** The festival that is on. */ feast?: FestId; /** What someone put there, and then what a festival did. */ placed: readonly Placed[]; /** The land there is (`landOf` in world/layout.ts). */ land: number; town: readonly Standing[]; theme: ThemeId }
const PARTS = /^(two:)?(dream:)?(put|move|site|look|buy|crop|bake|got|gift|town):/;
export function themesOf(all: Things, where: Where = ''): ThemeId[] { const have = owned(all); return (Object.keys(THEMES) as ThemeId[]).filter((t) => t === 'spring' || dreamy(where) || have.has(`theme_${t}` as GoodId)); }
export function themeOf(all: Things, where: Where = ''): ThemeId { const t = get(all, `${where}town:theme`); return isTheme(t) && themesOf(all, where).includes(t) ? t : 'spring'; }
export const TOWN_NAME = 24;
export const townName = (all: Things, isle: Isle = 0): string => { const n = get(all, isle ? 'two:town:name' : 'town:name'); return typeof n === 'string' ? n.trim().slice(0, TOWN_NAME) : ''; };
export const rename = (all: Things, name: string, now: number, isle: Isle = 0): Things => put(all, isle ? 'two:town:name' : 'town:name', name.trim().slice(0, TOWN_NAME) || null, now);
export const colorOf = (d: Dye): string => DYES[d][1];

/** `feast` is on. It leaves the ground `bare` while someone is arranging things. */
export function decorator(): (save: { items: readonly Item[]; rounds: number; things: Things }, where?: Where, feast?: FestId, bare?: boolean) => Decor {
  let things: Things | undefined, key = '', was = '', items: readonly Item[] | undefined, rounds = -1, last: Decor | undefined;
  return (save, where = '', feast, bare = false) => {
    if (save.things !== things) { things = save.things; key = JSON.stringify(Object.entries(things).filter(([k]) => PARTS.test(k)).map(([k, x]) => [k, x.v])); }
    const now = `${where}|${bare}${feast ?? ''}${key}`;
    if (last && now === was && items === save.items && rounds === save.rounds) return last;
    was = now; items = save.items; rounds = save.rounds;
    // Looking back to before some land was there, what stands on it now is not there either.
    const land = landFor(rounds, save.things, where), dry = (o: { x: number; z: number }): boolean => inland(land, o.x, o.z) > 0;
    const own = placed(save.things, where).filter(dry), kept = arranged(items, save.things, where).map((it) => (it.size && !dry(it) ? { ...it, size: 0 } : it));
    return (last = { where, items: kept, ...(feast && { feast }), placed: feast && !bare ? [...own, ...festoon(FESTIVALS[feast].show, { land, items: kept, placed: own })] : own, land, town: standing(plan(isleAt(where)).townAt(share(isleAt(where), rounds)), save.things, where), theme: themeOf(save.things, where) });
  };
}
