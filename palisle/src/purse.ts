/* The shells of this save: what came in, what went out, and what is left. */
import { BUY, HELLO, hello, income, priceOf, readBought, receipts, sum, WON, type Line } from './economy';
import { paid } from './club';
import { came as visited } from './daily';
import { GAVE, GIFT } from './friends';
import { good$, isGood, packOf, type GoodId } from './goods';
import { gotten } from './seasons';
import { isPlant, type PlantId } from './plants';
import type { Save } from './save';
import { dayKey } from './stats';
import { put, under, type Things } from './things';

export interface Purse { /** Oldest first. */ lines: readonly Line[]; left: number }
let last: { log: Save['log']; things: Things; loose: boolean; day: string; purse: Purse } | undefined;
/** Worked out anew only when a round, a goal or a purchase changed. */
export function purse({ log, things }: Pick<Save, 'log' | 'things'>, now: number, loose = false): Purse {
  const day = dayKey(now);
  if (last && last.log === log && last.things === things && last.loose === loose && last.day === day) return last.purse;
  const came = income(log.map((e) => ({ at: e.at, day: dayKey(e.at), min: Math.round(e.min), vague: !!e.vague })), under(things, WON), now, undefined, loose);
  const went = receipts(things).map((b): Line => ({ at: b.at, what: 'buy', shells: -b.p, good: b.g }));
  const lines = [...came, ...(things[HELLO] ? [hello(things[HELLO].t)] : []), ...visited(things, now), ...went, ...gave(things), ...clubbed(things)].sort((a, b) => a.at - b.at), result = { lines, left: Math.max(0, sum(lines)) };
  last = { log, things, loose, day, purse: result };
  return result;
}
/** What friends sent, once it was taken out of its card. */
export const presents = (all: Things): { g: GoodId; at: number }[] => Object.entries(all).flatMap(([k, x]) => { const g = k.startsWith(GIFT) ? (x.v as { g?: unknown } | null)?.g : undefined; return isGood(g) ? [{ g, at: x.t }] : []; });
const gave = (all: Things): Line[] => Object.entries(all).flatMap(([k, x]) => { const b = k.startsWith(GAVE) ? readBought(x.v) : undefined; return b ? [{ at: x.t, what: 'gift' as const, shells: -b.p, good: b.g }] : []; });
/** What Shell Club paid, each with what it was for. */
const clubbed = (all: Things): Line[] => paid(all).flatMap((p) => (p.shells ? [{ at: p.at, what: 'club' as const, shells: p.shells, of: p.source }] : []));
const id = (): string => Array.from(crypto.getRandomValues(new Uint8Array(9)), (n) => (n % 36).toString(36)).join('');
export const uid = id;
/** Buy one, or as many as asked. Nothing when there are not enough shells. */
export function buy(save: Pick<Save, 'log' | 'things'>, g: GoodId, now: number, loose = false, count = 1): Things | undefined {
  const p = priceOf(g);
  if (p === undefined || purse(save, now, loose).left < p * count) return undefined;
  let { things } = save;
  for (let i = 0; i < count; i++) things = put(things, `${BUY}${id()}`, { g, p }, now);
  return things;
}
/** Picked, used up, and when the first was picked. What a friend sent is used up here too, so more may be gone than was picked. */
export interface Crop { n: number; u: number; at: number }
export const readCrop = (v: unknown): Crop | undefined => { const c = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, whole = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0; return whole(c.n) && whole(c.u) && c.n + c.u > 0 && typeof c.at === 'number' ? { n: c.n, u: c.u, at: c.at } : undefined; };
export const cropsOf = (all: Things): Map<PlantId, Crop> => new Map(under(all, 'crop:').flatMap(([p, v]) => { const c = readCrop(v); return isPlant(p) && c?.n ? [[p, c] as const] : []; }));
/** What came out of the oven (bakery.ts), counted like the harvest. */
export const bakedOf = (all: Things): Map<GoodId, Crop> => new Map(under(all, 'bake:').flatMap(([g, v]) => { const c = readCrop(v); return isGood(g) && good$(g).shelf === 'sweet' && c?.n ? [[g, c] as const] : []; }));
/** How many of each thing someone owns, before any are put somewhere. Every island starts with one planter and one ukulele. */
export function owned(all: Things): Map<GoodId, number> {
  const out = new Map<GoodId, number>([['planter', 1], ['ukulele', 1]]);
  for (const { g } of receipts(all)) out.set(g, (out.get(g) ?? 0) + packOf(g));
  for (const { good } of gotten(all)) out.set(good, (out.get(good) ?? 0) + 1);
  for (const { g } of presents(all)) out.set(g, (out.get(g) ?? 0) + packOf(g));
  for (const p of paid(all)) for (const g of p.goods) if (isGood(g)) out.set(g, (out.get(g) ?? 0) + packOf(g));
  // The harvest and the oven count together with what came in the post, less what was eaten or given away.
  for (const [k, v] of [...under(all, 'crop:').map(([p, v]) => [`pot_${p}`, v] as const), ...under(all, 'bake:')]) {
    const c = readCrop(v);
    if (!c || !isGood(k)) continue;
    const n = (out.get(k) ?? 0) + c.n - c.u;
    if (n > 0) out.set(k, n); else out.delete(k);
  }
  return out;
}
