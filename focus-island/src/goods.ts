/* Everything the shops sell, and what the garden gives. Prices are in economy.json. No page and no Three.js here. */
import { CLOTH_IDS, cloth$, type ClothId } from './clothes';
import { PLANT_IDS, plant$, type PlantId } from './plants';

export const DYES = {
  pink: ['ชมพู', '#f7a9b8'], blue: ['ฟ้า', '#a9c9ee'], butter: ['เหลือง', '#f8d383'], mint: ['มินต์', '#a5dcc0'],
  lilac: ['ม่วง', '#c8b6f0'], peach: ['พีช', '#f9bb94'], berry: ['แดง', '#f3a0a0'], cream: ['ครีม', '#fff3e2'],
} as const satisfies Record<string, readonly [name: string, color: string]>;
export type Dye = keyof typeof DYES;

export const SHELVES = { seat: 'ที่นั่ง', light: 'โคมไฟ', garden: 'สวน', study: 'มุมอ่าน', fun: 'ของเล่น', path: 'ทางเดิน', wear: 'เสื้อผ้า', seed: 'เมล็ดพันธุ์', pot: 'จากสวน', theme: 'ธีมเกาะ' } as const;
export type Shelf = keyof typeof SHELVES;
export interface Good {
  name: string; shelf: Shelf;
  /** One line about it. */
  say: string;
  /** How wide and how deep it stands on the ground. Nothing for things that are not put anywhere. */
  size: readonly [wide: number, deep: number];
  /** The colour it comes in, when it can have another. */
  dye?: Dye;
  /** How many come at once. */
  pack?: number;
  /** Lies on the ground, so other things may stand on it. */
  flat?: true;
}
const good = (shelf: Shelf, name: string, say: string, wide: number, deep: number, dye?: Dye, more: Partial<Good> = {}): Good => ({ shelf, name, say, size: [wide, deep], ...(dye && { dye }), ...more });
const SOLD = {
  heartseat: good('seat', 'ม้านั่งหัวใจ', 'นั่งพักได้สองคนพอดี', 1.05, 0.45, 'pink'),
  swing: good('seat', 'ชิงช้าดอกไม้', 'แกว่งเบาๆ ให้หัวโล่ง', 1.6, 0.7, 'mint'),
  hammock: good('seat', 'เปลญวน', 'เหมาะกับช่วงพักยาว', 2.1, 0.55, 'butter'),
  teaset: good('seat', 'โต๊ะน้ำชา', 'ชาหนึ่งกากับขนมหนึ่งจาน', 1.6, 0.85, 'pink'),
  lounger: good('seat', 'เก้าอี้ชายหาด', 'วางริมทะเลแล้วสวยที่สุด', 1.5, 1.1, 'blue'),
  campfire: good('seat', 'กองไฟ', 'นั่งล้อมวงปิ้งมาร์ชเมลโลว์', 1.6, 1.5),
  piano: good('seat', 'เปียโน', 'มีโน้ตเพลงวางอยู่แล้ว', 1.05, 1, 'lilac'),
  starlamp: good('light', 'โคมดาว', 'ดาวดวงเล็กที่ไม่เคยตก', 0.5, 0.3, 'blue'),
  moonlamp: good('light', 'โคมพระจันทร์', 'พระจันทร์เสี้ยวบนก้อนเมฆ', 0.9, 0.5),
  garland: good('light', 'ไฟราว', 'ขึงต่อกันได้หลายช่วง', 2, 0.2, 'pink'),
  jars: good('light', 'ขวดโหลแสงไฟ', 'แสงนุ่มๆ สี่ขวด', 0.95, 0.5, 'mint'),
  toro: good('light', 'ตะเกียงหิน', 'เข้ากับทางหินที่สุด', 0.7, 0.7, 'peach'),
  glowcaps: good('light', 'เห็ดเรืองแสง', 'จุดบนหมวกสว่างตอนกลางคืน', 1.3, 0.7, 'pink'),
  bloomarch: good('garden', 'ซุ้มดอกไม้', 'วางคร่อมทางเดินได้', 1.6, 0.4, 'pink'),
  bloomcart: good('garden', 'รถเข็นดอกไม้', 'ดอกไม้เต็มคันรถ', 1.3, 0.7, 'peach'),
  topcat: good('garden', 'พุ่มไม้แมว', 'ตัดแต่งเป็นรูปแมวนั่ง', 0.7, 0.6, 'blue'),
  birdbath: good('garden', 'อ่างน้ำนก', 'นกสามตัวแวะมาทุกวัน', 0.8, 0.8, 'lilac'),
  planter: good('garden', 'แปลงปลูก', 'ปลูกอะไรก็โตไปพร้อมเวลาโฟกัส', 1.12, 0.8, 'cream'),
  tub: good('garden', 'กระถางดอกไม้', 'ดอกไม้คละสีในถังไม้', 0.65, 0.65, 'pink'),
  hedge: good('garden', 'พุ่มรั้ว', 'รั้วสีเขียวมีดอกไม้แซม', 1, 0.4, 'cream', { pack: 2 }),
  picket: good('garden', 'รั้วไม้', 'ต่อกันได้ยาวเท่าที่อยาก', 1, 0.12, 'cream', { pack: 2 }),
  sunflowers: good('garden', 'แปลงทานตะวัน', 'ห้าต้น สูงไม่เท่ากันสักต้น', 1, 0.65),
  studydesk: good('study', 'โต๊ะอ่านหนังสือ', 'มีโคมไฟและสมุดรออยู่', 1, 0.95, 'mint'),
  bookcase: good('study', 'ชั้นหนังสือ', 'กระต่ายปั้นตัวหนึ่งเฝ้าชั้นบนสุด', 0.95, 0.4, 'pink'),
  globe: good('study', 'ลูกโลก', 'หมุนดูว่าอยากไปที่ไหน', 0.7, 0.65, 'lilac'),
  easel: good('study', 'กระดานดำ', 'เขียนสิ่งที่จะทำวันนี้', 0.9, 0.6, 'peach'),
  telescope: good('study', 'กล้องดูดาว', 'สวยเป็นพิเศษตอนกลางคืน', 0.8, 0.8, 'blue'),
  mailbox: good('fun', 'ตู้จดหมาย', 'มีจดหมายหัวใจเสียบอยู่', 0.6, 0.6, 'berry'),
  signpost: good('fun', 'ป้ายบอกทาง', 'บอกทางไปสามที่', 0.6, 0.35, 'butter'),
  pinwheels: good('fun', 'กังหันลมจิ๋ว', 'สามอันสามสี', 1, 0.35, 'lilac'),
  balloons: good('fun', 'ลูกโป่ง', 'ผูกไว้กับกล่องของขวัญ', 0.55, 0.55, 'pink'),
  sandcastle: good('fun', 'ปราสาททราย', 'คลื่นไม่มีวันซัดถึง', 1.25, 1, 'blue'),
  rowboat: good('fun', 'เรือพาย', 'ขึ้นมาพักบนฝั่ง', 1.75, 0.85, 'blue'),
  tent: good('fun', 'เต็นท์', 'ข้างในปูหมอนไว้แล้ว', 1.5, 1.35, 'mint'),
  frogpool: good('fun', 'น้ำพุกบ', 'กบพ่นน้ำลงสระตัวเอง', 1.3, 1.3, 'cream'),
  cake: good('fun', 'เค้กสามชั้น', 'ฉลองให้กับทุกรอบที่ทำได้', 1.3, 1.3, 'pink'),
  donut: good('fun', 'โดนัทยักษ์', 'นั่งได้ กินไม่ได้', 1.2, 1.2, 'pink'),
  tilestone: good('path', 'ทางหิน', 'หินมนห้าก้อนต่อแผ่น', 1, 1, 'cream', { flat: true, pack: 4 }),
  tilebrick: good('path', 'ทางอิฐ', 'ต่อกันสนิททุกด้าน', 1, 1, 'peach', { flat: true, pack: 4 }),
  tilewood: good('path', 'ทางไม้', 'เหมาะกับริมหาด', 1, 1, 'butter', { flat: true, pack: 4 }),
  theme_sakura: good('theme', 'ซากุระ', 'ต้นไม้ทั้งเกาะกลายเป็นสีชมพู', 0, 0),
  theme_autumn: good('theme', 'ใบไม้ร่วง', 'สีทองกับสีส้มทั้งเกาะ', 0, 0),
  theme_sea: good('theme', 'เมืองริมทะเล', 'หลังคาฟ้าขาวกับหญ้าอมเขียวน้ำทะเล', 0, 0),
} as const satisfies Record<string, Good>;
/** One of these for each plant: its seeds, bought once for ever, and the plant in a pot, after it was picked. */
type FromGarden = `seed_${PlantId}` | `pot_${PlantId}`;
/** Clothes are bought once too, and then fit every animal. */
type ToWear = `wear_${ClothId}`;
export type GoodId = keyof typeof SOLD | FromGarden | ToWear;
export const GOODS = {
  ...SOLD,
  ...Object.fromEntries(CLOTH_IDS.map((id) => { const { name, say, dye } = cloth$(id); return [`wear_${id}`, good('wear', name, say, 0, 0, dye)]; })) as Record<ToWear, Good>,
  ...Object.fromEntries(PLANT_IDS.flatMap((p) => { const { name, say } = plant$(p); return [[`seed_${p}`, good('seed', `เมล็ด${name}`, say, 0, 0)], [`pot_${p}`, good('pot', `กระถาง${name}`, say, 0.5, 0.5, 'cream')]]; })) as Record<FromGarden, Good>,
} as const satisfies Record<GoodId, Good>;
export const isGood = (v: unknown): v is GoodId => typeof v === 'string' && Object.hasOwn(GOODS, v);
export const good$ = (id: GoodId): Good => GOODS[id];
export const packOf = (id: GoodId): number => good$(id).pack ?? 1;
/** Is it put somewhere? Seeds, clothes and themes are had once and never stand anywhere. */
export const stands = (id: GoodId): boolean => !['theme', 'seed', 'wear'].includes(good$(id).shelf);
/** The plant in this pot or packet. */
export const plantIn = (id: string): PlantId | undefined => { const m = /^(?:pot|seed)_(.+)$/.exec(id)?.[1]; return PLANT_IDS.find((p) => p === m); };
