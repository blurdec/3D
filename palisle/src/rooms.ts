/*
 * The rooms someone can walk into, and how a home is furnished.
 *   room:<who>:<spot>  the piece that stands there { g, c? }, or { g: '' } for nothing
 *   room:<who>:paint   the colour of the walls and of the floor { w?, f? }
 *   cozy               the room where the timer runs, instead of out on the island { r, w? }
 * No page and no Three.js here.
 */
import type { Species } from './card';
import { DYES, good$, isGood, type Dye, type GoodId } from './goods';
import { companion, FOLK, nameOfPal, neighbours } from './pal';
import { owned } from './purse';
import type { Save } from './save';
import { get, put, type Things } from './things';
import { FULL_TOWN, homeAt, OWN, settled, STAGES, townAt, type Shop } from './world/layout';

interface About { name: string; /** One line about it. */ say: string; /** The timer can run in here. */ focus?: true; /** Rounds it takes, the shop of the village it is in, or the building that is bought. */ by: { at: number } | { shop: Shop } | { good: GoodId } | { /** Hours of focus in all. */ hours: number }; /** Who likes to work here, best first. */ keepers: readonly Species[] }
export const ROOMS = {
  home: { name: 'บ้าน', say: 'แต่งห้องได้ตามใจ', focus: true, by: { at: 5 }, keepers: [] },
  lighthouse: { name: 'ประภาคาร', say: 'เห็นเกาะได้ทั้งเกาะ', focus: true, by: { at: 20 }, keepers: ['panda', 'fox'] },
  cafe: { name: 'คาเฟ่', say: 'กลิ่นโกโก้กับเสียงเบาๆ', focus: true, by: { shop: 'cafe' }, keepers: ['bear', 'cat'] },
  bakery: { name: 'ร้านเบเกอรี่', say: 'อบขนมจากของในสวน', by: { shop: 'bakery' }, keepers: ['rabbit', 'bear'] },
  florist: { name: 'ร้านดอกไม้', say: 'เมล็ดพันธุ์กับข่าวจากสวน', focus: true, by: { shop: 'florist' }, keepers: ['rabbit', 'cat'] },
  library: { name: 'หอสมุด', say: 'เงียบที่สุดบนเกาะ', focus: true, by: { at: 85 }, keepers: ['fox', 'panda'] },
  hall: { name: 'ศาลากลาง', say: 'เรื่องราวของเกาะนี้', by: { good: 'townhall' }, keepers: ['dog', 'fox'] },
  boutique: { name: 'ร้านเสื้อผ้า', say: 'ลองชุดก่อนซื้อได้ทุกตัว', by: { good: 'dresser' }, keepers: ['cat', 'rabbit'] },
  furniture: { name: 'ร้านเฟอร์นิเจอร์', say: 'ของแต่งบ้านกับของวางบนเกาะ', by: { good: 'joiner' }, keepers: ['bear', 'dog'] },
  post: { name: 'ไปรษณีย์', say: 'จดหมายจากเพื่อนบนเกาะ', by: { good: 'mailhouse' }, keepers: ['dog', 'rabbit'] },
  stationer: { name: 'ร้านเครื่องเขียน', say: 'สมุด ปากกา กับสติกเกอร์', focus: true, by: { shop: 'stationer' }, keepers: ['fox', 'rabbit'] },
  bookshop: { name: 'ร้านหนังสือ', say: 'ชั้นหนังสือของคุณอยู่ที่นี่', focus: true, by: { shop: 'bookshop' }, keepers: ['panda', 'bear'] },
  studio: { name: 'สตูดิโอถ่ายรูป', say: 'ฉากพระจันทร์พร้อมถ่าย', by: { good: 'camerahouse' }, keepers: ['fox', 'cat'] },
  secret: { name: 'เกาะจันทร์เสี้ยว', say: 'มีบ่อน้ำอุ่น เปลญวน และแสงดาว', focus: true, by: { hours: 50 }, keepers: ['cat', 'panda'] },
  museum: { name: 'พิพิธภัณฑ์', say: 'ทุกอย่างที่คุณเคยเจอ', focus: true, by: { good: 'museumhouse' }, keepers: ['dog', 'panda'] },
} as const satisfies Record<string, About>;
export type RoomId = keyof typeof ROOMS;
export const ROOM_IDS = Object.keys(ROOMS) as RoomId[];
/** In the order of the picture sheet. */
export const ROOM_PICTURES: readonly RoomId[] = ['home', 'hall', 'cafe', 'library', 'bakery', 'florist', 'boutique', 'furniture', 'post', 'studio', 'lighthouse', 'bookshop', 'stationer', 'museum', 'secret'];
export const room$ = (id: RoomId): About => ROOMS[id];
export const isRoom = (v: unknown): v is RoomId => typeof v === 'string' && Object.hasOwn(ROOMS, v);
/** A door: a room, and whose home it is. Without anyone it is the companion's. */
export interface Door { room: RoomId; who?: Species }

/** Rounds until the village has this shop. */
const opens = new Map<Shop, number>();
for (let r: number = STAGES[0]!.at; r <= FULL_TOWN; r++) for (const b of townAt(r)) { const own = OWN.get(b.lot); if (typeof own === 'string' && !opens.has(own)) opens.set(own, r); }
type Mine = Pick<Save, 'rounds' | 'things' | 'pals' | 'log'>;
export const hoursOf = (log: Save['log']): number => log.reduce((n, e) => n + e.min, 0) / 60;
/** What is still missing before someone can walk in. Nothing when the door is open. */
export function shut({ rounds, things, pals, log }: Mine, { room, who }: Door): { togo: number } | { good: GoodId } | { /** Hours that are missing. */ hours: number } | undefined {
  const { by } = room$(room), n = who && who !== companion(pals) ? neighbours(pals).indexOf(who) : -1;
  if ('hours' in by) { const left = by.hours - hoursOf(log); return left > 0 ? { hours: Math.ceil(left) } : undefined; }
  if ('good' in by) return owned(things).has(by.good) ? undefined : { good: by.good };
  const at = room === 'home' && n >= 0 ? homeAt(n) : 'at' in by ? by.at : opens.get(by.shop)!;
  return rounds >= at ? undefined : { togo: at - rounds };
}
/** Everyone who has moved in. */
export const settlers = ({ rounds, pals }: Mine): Species[] => neighbours(pals).slice(0, settled(townAt(rounds)));
/** Who minds the shop: somebody who lives here and is not the companion. */
export const keeperOf = (s: Mine, room: RoomId): Species | undefined => { const here = settlers(s); return room$(room).keepers.find((k) => here.includes(k)); };
export const nameOfRoom = ({ pals }: Pick<Save, 'pals'>, { room, who }: Door): string => (room === 'home' ? `บ้านของ${nameOfPal(pals, who)}` : room$(room).name);
/** Where the timer runs, if someone chose a room for it and may still walk in. */
export function cozyOf(s: Mine): Door | undefined {
  const v = (get(s.things, 'cozy') ?? {}) as { r?: unknown; w?: unknown };
  if (!isRoom(v.r) || !room$(v.r).focus) return undefined;
  const door: Door = { room: v.r, ...(v.r === 'home' && FOLK.some((k) => k === v.w) && { who: v.w as Species }) };
  return shut(s, door) ? undefined : door;
}
export const settleIn = (all: Things, door: Door | undefined, now: number): Things => put(all, 'cozy', door ? { r: door.room, ...(door.who && { w: door.who }) } : null, now);

/* ---- a home ---- */
export const SPOTS = { bed: 'เตียง', table: 'โต๊ะ', rug: 'พรม', lamp: 'โคมไฟ##1', shelf: 'ชั้นวาง', wall: 'ผนัง', corner: 'มุมห้อง' } as const;
export type Spot = keyof typeof SPOTS;
export const SPOT_IDS = Object.keys(SPOTS) as Spot[];
/** Everything that fits a spot starts with its name. The first of each comes with the house. */
const FIRST: Readonly<Record<Spot, GoodId>> = { bed: 'bed_wood', table: 'table_round', rug: 'rug_round', lamp: 'lamp_floor', shelf: 'shelf_low', wall: 'wall_picture', corner: 'corner_plant' };
/** Each of them has brought along one thing it would not live without, and painted its walls. */
const BROUGHT: Readonly<Record<Species, readonly [piece: GoodId, paint: Dye]>> = { cat: ['corner_climb', 'pink'], dog: ['rug_paw', 'blue'], rabbit: ['lamp_mushroom', 'mint'], bear: ['table_warm', 'butter'], fox: ['shelf_house', 'peach'], panda: ['bed_cloud', 'lilac'] };
export const spotOf = (g: GoodId): Spot | undefined => (good$(g).shelf === 'indoor' ? SPOT_IDS.find((s) => g.startsWith(`${s}_`)) : undefined);
/** What someone may put on a spot in this home. */
export function piecesFor(all: Things, who: Species, spot: Spot): GoodId[] {
  const have = owned(all), own = BROUGHT[who][0];
  return [FIRST[spot], ...(spotOf(own) === spot ? [own] : []), ...[...have.keys()].filter((g) => g !== own && spotOf(g) === spot)];
}
export interface RoomPose { x: number; z: number; r: number }
export const ROOM_DEFAULT: Readonly<RoomPose> = { x: 0, z: 0, r: 0 };
export function roomPose(spot: Spot, value: unknown): RoomPose | undefined {
  if (!value || typeof value !== 'object' || spot === 'wall') return undefined;
  const v = value as Partial<RoomPose>;
  const limits: Readonly<Record<Spot, readonly [number, number, number, number]>> = {
    bed: [-.2, 1.9, -.3, 1.05], table: [-2.2, .45, -1.5, .7], rug: [-.65, 1.25, -1.75, .25],
    lamp: [-1.5, 1.7, -.1, 2.75], shelf: [-2.8, .15, -.05, 1.8], wall: [0, 0, 0, 0], corner: [-.2, 3.1, -2.7, .1],
  };
  const [minX, maxX, minZ, maxZ] = limits[spot];
  const snap = (n: unknown, a: number, b: number, step: number) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.round(Math.max(a, Math.min(b, Math.round(n / step) * step)) * 100) / 100 : 0;
  const fit = { x: snap(v.x, minX, maxX, .05), z: snap(v.z, minZ, maxZ, .05), r: snap(v.r, -180, 180, 15) };
  return fit.x || fit.z || fit.r ? fit : undefined;
}
export interface Piece { g: GoodId; c: Dye; pose?: RoomPose }
export interface Home { pieces: Readonly<Partial<Record<Spot, Piece>>>; wall?: Dye; floor?: Dye }
const dye = (v: unknown): Dye | undefined => (typeof v === 'string' && Object.hasOwn(DYES, v) ? (v as Dye) : undefined);
export function homeOf(all: Things, who: Species): Home {
  const pieces: Partial<Record<Spot, Piece>> = {}, [own, painted] = BROUGHT[who], p = get(all, `room:${who}:paint`) as { w?: unknown; f?: unknown } | undefined, wall = p ? dye(p.w) : painted, floor = dye(p?.f);
  for (const spot of SPOT_IDS) {
    const v = get(all, `room:${who}:${spot}`) as { g?: unknown; c?: unknown; pose?: unknown } | undefined;
    if (v?.g === '') continue;
    const mine = v && isGood(v.g) && piecesFor(all, who, spot).includes(v.g) ? v.g : undefined, g = mine ?? (spotOf(own) === spot ? own : FIRST[spot]);
    const pose = mine && roomPose(spot, v?.pose);
    pieces[spot] = { g, c: (mine && dye(v?.c)) ?? good$(g).dye!, ...(pose && { pose }) };
  }
  return { pieces, ...(wall && { wall }), ...(floor && { floor }) };
}
/** Put a piece on its spot, or leave the spot empty. */
export const furnish = (all: Things, who: Species, spot: Spot, piece: { g: GoodId; c?: Dye; pose?: RoomPose } | undefined, now: number): Things => {
  const pose = roomPose(spot, piece?.pose);
  return put(all, `room:${who}:${spot}`, piece ? { g: piece.g, ...(piece.c && piece.c !== good$(piece.g).dye && { c: piece.c }), ...(pose && { pose }) } : { g: '' }, now);
};
export function paintHome(all: Things, who: Species, part: 'wall' | 'floor', c: Dye | undefined, now: number): Things {
  const h = homeOf(all, who), next = { ...h, [part]: c };
  return put(all, `room:${who}:paint`, { ...(next.wall && { w: next.wall }), ...(next.floor && { f: next.floor }) }, now);
}

/** A layout is a snapshot of existing room slots. Applying it never grants an item. */
export function roomLayout(all: Things, who: Species, slot: string): Home | undefined {
  const v = get(all, `room-layout:${who}:${slot}`) as Partial<Home> | undefined;
  if (!v?.pieces || typeof v.pieces !== 'object' || Array.isArray(v.pieces)) return undefined;
  const pieces: Partial<Record<Spot, Piece>> = {};
  for (const spot of SPOT_IDS) {
    const p = v.pieces[spot];
    if (p === undefined) continue;
    if (!isGood(p?.g) || !piecesFor(all, who, spot).includes(p.g)) return undefined;
    const pose = roomPose(spot, p.pose);
    pieces[spot] = { g: p.g, c: dye(p.c) ?? good$(p.g).dye!, ...(pose && { pose }) };
  }
  const wall = dye(v.wall), floor = dye(v.floor);
  return { pieces, ...(wall && { wall }), ...(floor && { floor }) };
}
export function useRoomLayout(all: Things, who: Species, home: Home, now: number): Things {
  for (const spot of SPOT_IDS) all = furnish(all, who, spot, home.pieces[spot], now);
  all = paintHome(all, who, 'wall', home.wall, now);
  return paintHome(all, who, 'floor', home.floor, now);
}
