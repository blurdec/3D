/*
 * The collection book: everything there is to have on the island, on one page for each kind. Nothing is stored
 * for it but the favourites (`fav:<page>:<id>`); whether something is there, and since when, is read from what
 * the rest of the island knows. No page and no Three.js here.
 */
import { SWEETS } from './bakery';
import { SPECIES, type Species } from './card';
import { cloth$, CLOTH_IDS } from './clothes';
import { priceOf, receipts } from './economy';
import { FLIES, FLY_IDS, findsOf, often, SEA, SEA_IDS, TIDE, type FindShape, type FlyId, type SeaId } from './finds';
import { good$, GOODS, packOf, stands, type GoodId, type Shelf } from './goods';
import { KINDS, UNLOCKS, type Kind } from './island';
import { companion, FOLK, LEVELS, nameOfPal, neighbours, WEARS } from './pal';
import { plant$, PLANT_IDS } from './plants';
import { bakedOf, cropsOf, owned, presents } from './purse';
import { settlers } from './rooms';
import type { Save } from './save';
import { FEST_IDS, FESTIVALS, gotten } from './seasons';
import { marks, stamp$ } from './stamps';
import { get, put, type Things } from './things';
import { homeAt, OWN, SHOPS, townAt, type Shop } from './world/layout';

export const CHAPTERS = {
  pals: ['เพื่อน', 'ทุกตัวที่ย้ายมาอยู่ด้วยกัน'], flies: ['ผีเสื้อ', 'แวะมาเองหลังจบรอบ แต่ละตัวชอบเวลาไม่เหมือนกัน'], sea: ['จากทะเล', 'วันไหนโฟกัสครบหนึ่งชั่วโมง คลื่นจะพัดมาฝากหนึ่งชิ้น'],
  garden: ['ดอกไม้กับผลไม้', 'เก็บจากแปลงแล้วจะมาอยู่หน้านี้'], nature: ['ต้นไม้กับหิน', 'ได้ชิ้นหนึ่งทุกครั้งที่จบรอบ'], places: ['สถานที่', 'เกาะโตขึ้นตามรอบที่สะสม'], sweets: ['ขนม', 'อบเองที่ร้านเบเกอรี่'],
  decor: ['ของบนเกาะ', 'วางตรงไหนก็ได้บนเกาะ'], indoor: ['เฟอร์นิเจอร์', 'แต่งบ้านได้ทุกหลัง'], clothes: ['เสื้อผ้า', 'ใส่ได้ทุกตัว'], charms: ['เครื่องประดับ', 'หมวก แว่น และของเล็กๆ'],
  paper: ['สมุดกับสติกเกอร์', 'ไว้แต่งสมุดงานกับไดอารี่'], feast: ['เทศกาล', 'ของขวัญจากทุกเทศกาลในปี'], stamps: ['ความสำเร็จ', 'ตราจากพาสปอร์ต'],
} as const satisfies Record<string, readonly [name: string, say: string]>;
export type Chapter = keyof typeof CHAPTERS;
export const CHAPTER_IDS = Object.keys(CHAPTERS) as Chapter[];
/** Where something leads: a window, or a place on the island. */
export type Go = 'shop' | 'place' | 'closet' | 'garden' | 'bakery' | 'home' | 'passport' | 'visit' | 'pal' | 'museum';
export interface Piece {
  chapter: Chapter; id: string; name: string; say: string;
  /** How it is had. */
  how: string;
  have: boolean; /** When the first one came, if that is known. */ at?: number; /** How many there are, when it can be more than one. */ n?: number;
  /** What it costs, when a shop has it. */
  price?: number; good?: GoodId; /** The name of its shape, for a find. */ shape?: FindShape;
  /** What can be done with it now, and before it is had. */
  go?: Go; get?: Go;
  fav: boolean;
}
type Mine = Pick<Save, 'log' | 'things' | 'rounds' | 'pals' | 'items'>;
const FAV = 'fav:';
export const keyOf = (p: Pick<Piece, 'chapter' | 'id'>): string => `${p.chapter}:${p.id}`;
export const favour = (all: Things, p: Pick<Piece, 'chapter' | 'id'>, on: boolean, now: number): Things => put(all, FAV + keyOf(p), on ? 1 : null, now);

const DECOR: readonly Shelf[] = ['seat', 'light', 'garden', 'study', 'fun', 'path', 'theme'];
const IDS = Object.keys(GOODS) as GoodId[];
/** The shops of the village that have a door of their own to look for. */
const STALLS = (Object.keys(SHOPS) as Shop[]).map((s) => ({ s, at: (() => { for (let r = 40; r < 400; r++) if (townAt(r).some((b) => OWN.get(b.lot) === s)) return r; return Infinity; })() }));

/** Every piece in the book, in its order. `born` is the birthday, for its festival. */
export function collection(save: Mine, now: number, born?: string): Piece[] {
  const { log, things, rounds, pals, items } = save, have = owned(things), out: Piece[] = [], first = new Map<GoodId, number>();
  const early = (g: GoodId, at: number): void => { const was = first.get(g); if (was === undefined || at < was) first.set(g, at); };
  for (const { g, at } of receipts(things)) early(g, at);
  for (const { good, at } of gotten(things)) early(good, at);
  for (const { g, at } of presents(things)) early(g, at);
  /** Rounds from before they were written down one by one have no date. */
  const day = (round: number): number | undefined => log[round - 1 - (rounds - log.length)]?.at;
  const add = (chapter: Chapter, id: string, name: string, say: string, how: string, has: boolean, more: Omit<Partial<Piece>, 'at' | 'n'> & { at?: number | undefined; n?: number | undefined } = {}): void => {
    const { at, n, ...rest } = more;
    out.push({ chapter, id, name, say, how, have: has, fav: get(things, `${FAV}${chapter}:${id}`) !== undefined, ...rest, ...(has && at !== undefined && { at }), ...(has && n !== undefined && n > 0 && { n }) });
  };
  const ware = (chapter: Chapter, g: GoodId, how: string, go: Go, more: Partial<Piece> = {}): void => { const { name, say } = good$(g), n = have.get(g) ?? 0, price = priceOf(g); add(chapter, g, name, say, how, n > 0, { good: g, go, get: 'shop', ...(price !== undefined && { price }), at: first.get(g), ...(stands(g) && packOf(g) === 1 && n > 1 && { n }), ...more }); };

  // Animals: from the day they were chosen, or moved in.
  const here = settlers(save), others = neighbours(pals), me = companion(pals);
  for (const who of FOLK) {
    const chosen = pals.since.find(([, k]) => k === who)?.[0], house = others.indexOf(who), moved = here.includes(who) ? day(homeAt(house)) : undefined, start = who === 'cat' ? log[0]?.at : undefined;
    const at = [chosen, moved, start].filter((x) => x !== undefined), togo = house < 0 ? 0 : homeAt(house) - rounds;
    add('pals', who, nameOfPal(pals, who), `${SPECIES[who]}${who === me ? ' คู่หูของคุณตอนนี้' : ''}`, `ย้ายมาอยู่เมื่อครบ ${homeAt(Math.max(0, house))} รอบ${togo > 0 ? ` อีก ${togo} รอบ` : ''} หรือเลือกเป็นคู่หูได้เลย`, who === me || chosen !== undefined || here.includes(who) || (who === 'cat' && log.length > 0), { at: at.length ? Math.min(...at) : undefined, go: 'pal', get: 'pal' });
  }
  const finds = findsOf(save, born);
  for (const id of FLY_IDS) { const f = FLIES[id], s = finds.get(id); add('flies', id, f.name, f.say, f.when, !!s, { at: s?.at, n: s?.n, shape: `fly_${id}`, go: 'museum', get: 'museum' }); }
  for (const id of SEA_IDS) { const f = SEA[id], s = finds.get(id); add('sea', id, f.name, f.say, `โฟกัสครบ ${TIDE} นาทีในวันเดียว · ${often(id)}`, !!s, { at: s?.at, n: s?.n, shape: `sea_${id}`, go: 'museum', get: 'museum' }); }
  const crops = cropsOf(things);
  for (const p of PLANT_IDS) {
    const { name, say, from, season } = plant$(p) as ReturnType<typeof plant$>, c = crops.get(p), price = priceOf(`seed_${p}`);
    add('garden', p, from && !c ? 'พันธุ์ลับ' : name, from && !c ? 'ยังไม่มีใครบนเกาะเคยเห็น' : say, from ? 'ผสมดอกไม้สองชนิดในสวน' : season ? 'ปลูกได้บางเดือน หรือปลูกในเรือนกระจก' : 'ปลูกในแปลงแล้วเก็บ', !!c, { at: c?.at, n: c?.n, good: `pot_${p}`, go: 'garden', get: 'garden', ...(price !== undefined && !have.has(`seed_${p}`) && { price }) });
  }
  for (const k of Object.keys(KINDS) as Kind[]) { const mine = items.flatMap((x, i) => (x.kind === k ? [i] : [])), { name, group } = KINDS[k]; add('nature', k, name, { tree: 'ไหวเบาๆ ตอนลมมา', flower: 'บานอยู่ทั้งปี', rock: 'นั่งพักได้ ไม่ร้อน' }[group], 'ได้แบบสุ่มเมื่อจบรอบ', mine.length > 0, { at: mine.length ? day(mine[0]! + 1) : undefined, n: mine.length }); }
  for (const u of UNLOCKS) add('places', u.id, u.name, 'ส่วนหนึ่งของเกาะที่โตขึ้น', `ครบ ${u.at} รอบ${rounds < u.at ? ` อีก ${u.at - rounds} รอบ` : ''}`, rounds >= u.at, { at: day(u.at), go: 'visit' });
  for (const { s, at } of STALLS) add('places', s, SHOPS[s], 'เปิดในหมู่บ้าน', `ครบ ${at} รอบ${rounds < at ? ` อีก ${at - rounds} รอบ` : ''}`, rounds >= at, { at: day(at) });
  for (const g of IDS) if (good$(g).shelf === 'house') ware('places', g, 'ซื้อแล้ววางบนเกาะ', 'place'); else if (good$(g).shelf === 'land') ware('places', g, 'มีขายในร้านค้า', 'visit');
  const oven = bakedOf(things);
  for (const s of SWEETS) { const c = oven.get(s), sent = first.get(s); add('sweets', s, good$(s).name, good$(s).say, 'อบจากของในสวน', !!c || !!sent, { at: c && sent ? Math.min(c.at, sent) : c?.at ?? sent, n: c?.n, good: s, go: 'bakery', get: 'bakery' }); }
  for (const g of IDS) { const { shelf } = good$(g); if (DECOR.includes(shelf)) ware('decor', g, g === 'planter' ? 'มีให้หนึ่งแปลงตั้งแต่วันแรก' : 'มีขายในร้านค้า', shelf === 'theme' || g === 'planter' ? (g === 'planter' ? 'garden' : 'shop') : 'place'); }
  for (const g of IDS) if (good$(g).shelf === 'indoor') ware('indoor', g, 'มีขายในร้านเฟอร์นิเจอร์', 'home');
  const worn = CLOTH_IDS.filter((c) => !(cloth$(c).feast));
  for (const c of worn) { const { slot } = cloth$(c), body = slot === 'body' || slot === 'back'; ware(body ? 'clothes' : 'charms', `wear_${c}`, 'มีขายในร้านเสื้อผ้า', 'closet', { get: 'closet' }); }
  // What friendship brings belongs to whoever reached it first.
  const near = new Map<Species, number>(), given = new Map<string, number>();
  let i = 0, who: Species = 'cat';
  for (const e of log) { while (i < pals.since.length && pals.since[i]![0] <= e.at) who = pals.since[i++]![1]; const sum = (near.get(who) ?? 0) + e.min; near.set(who, sum); for (const l of LEVELS) if (l.gift && sum >= l.min && !given.has(l.gift)) given.set(l.gift, e.at); }
  for (const { gift, min } of LEVELS) if (gift) add('charms', gift, WEARS[gift], 'ของขวัญจากเพื่อน มีให้ทุกตัว', `โฟกัสกับเพื่อนตัวเดียวครบ ${min / 60} ชั่วโมง`, given.has(gift), { at: given.get(gift), go: 'closet', get: 'pal' });
  for (const g of IDS) if (good$(g).shelf === 'paper') ware('paper', g, 'มีขายในร้านเครื่องเขียน', 'shop');
  const seen = new Set<GoodId>();
  for (const f of FEST_IDS) for (const g of FESTIVALS[f].gifts as GoodId[]) if (!seen.has(g)) { seen.add(g); ware('feast', g, `ของขวัญช่วง${FESTIVALS[f].name}`, stands(g) ? 'place' : 'closet'); }
  for (const g of IDS) if (!seen.has(g) && good$(g).shelf === 'feast') ware('feast', g, 'ของตามเทศกาล', 'place');
  for (const m of marks(save, now)) { const s = stamp$(m.id); add('stamps', m.id, s.name, s.say, m.at === undefined ? `ตอนนี้ ${m.have} จาก ${s.need} ${s.unit}` : s.say, m.at !== undefined, { at: m.at, go: 'passport', get: 'passport' }); }
  return out;
}

export type Show = 'all' | 'have' | 'lack' | 'fav';
export type Order = 'book' | 'new' | 'name';
/** One page of the book, or everything that has these letters in its name. */
export function leaf(all: readonly Piece[], ask: { chapter?: Chapter; words?: string; show?: Show; order?: Order }): Piece[] {
  const words = (ask.words ?? '').trim().toLocaleLowerCase('th').replaceAll('\u2060', ''), { show = 'all', order = 'book' } = ask;
  const some = all.filter((p) => (words ? p.name.replaceAll('\u2060', '').toLocaleLowerCase('th').includes(words) : !ask.chapter || p.chapter === ask.chapter) && (show === 'all' || (show === 'fav' ? p.fav : p.have === (show === 'have'))));
  return order === 'book' ? some : [...some].sort(order === 'name' ? (a, b) => a.name.localeCompare(b.name, 'th') : (a, b) => Number(b.have) - Number(a.have) || (b.at ?? 0) - (a.at ?? 0));
}
/** What was really found, for the glass house and the shelves. */
export const caught = (save: Mine, born?: string): { flies: FlyId[]; sea: SeaId[] } => { const f = findsOf(save, born); return { flies: FLY_IDS.filter((id) => f.has(id)), sea: SEA_IDS.filter((id) => f.has(id)) }; };
/** What stands on the three stands of the museum: favourites, and until there are three, whatever came last. */
export function onShow(all: readonly Piece[]): Piece[] {
  const can = all.filter((p) => p.have && (p.shape || (p.good && stands(p.good)))), fav = can.filter((p) => p.fav), rest = leaf(can.filter((p) => !p.fav && p.good !== 'planter' && p.at !== undefined), { order: 'new' });
  return [...fav, ...rest].slice(0, 3);
}
