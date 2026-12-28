/* Everything the shops sell, and what the garden gives. Prices are in economy.json. No page and no Three.js here. */
import { CLOTH_IDS, cloth$, type ClothId } from './clothes';
import { COVER_IDS, COVERS, INK_IDS, INKS, SHEET_IDS, SHEETS, type CoverId, type InkId, type SheetId } from './paper';
import { PLANT_IDS, plant$, type PlantId } from './plants';

export const DYES = {
  pink: ['ชมพู', '#f7a9b8'], blue: ['ฟ้า', '#a9c9ee'], butter: ['เหลือง', '#f8d383'], mint: ['มินต์', '#a5dcc0'],
  lilac: ['ม่วง', '#c8b6f0'], peach: ['พีช', '#f9bb94'], berry: ['แดง', '#f3a0a0'], cream: ['ครีม', '#fff3e2'],
} as const satisfies Record<string, readonly [name: string, color: string]>;
export type Dye = keyof typeof DYES;
/** The same colours as paint on a wall, over its own cream. In the order of `DYES`. */
export const PAINT: Readonly<Record<Dye, string>> = { pink: '#ffd3dc', blue: '#cfe3fb', butter: '#ffeab0', mint: '#cdf0dd', lilac: '#e2d6fb', peach: '#ffd9c0', berry: '#ffc6c6', cream: '#ffffff' };

export const SHELVES = { house: 'อาคาร', indoor: 'ในบ้าน', seat: 'ที่นั่ง', studio: 'เครื่องดนตรี', light: 'โคมไฟ', garden: 'สวน', study: 'มุมอ่าน', fun: 'ของเล่น', path: 'ทางเดิน', wear: 'เสื้อผ้า', paper: 'เครื่องเขียน', seed: 'เมล็ดพันธุ์', pot: 'จากสวน', sweet: 'ขนมอบเอง', feast: 'เทศกาล', theme: 'ธีมเกาะ', land: 'ที่ดิน' } as const;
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
  piano: good('studio', 'เปียโน', 'เสียงคีย์นุ่มสำหรับคอร์ดและทำนอง', 1.05, 1, 'lilac'),
  guitar: good('studio', 'กีตาร์', 'สายอุ่นๆ สำหรับดีดทีละโน้ตหรือเล่นคอร์ด', .59, .45, 'peach'),
  ukulele: good('studio', 'อูคูเลเล่', 'เครื่องสายเล็กสำหรับเริ่มเล่นบนเกาะ', .48, .43, 'mint'),
  drums: good('studio', 'กลอง', 'กลองนุ่มๆ กับฉาบสำหรับเคาะจังหวะ', 1.26, .96, 'pink'),
  kalimba: good('studio', 'คาลิมบา', 'ลิ้นโลหะเสียงใสกังวาน', .55, .62, 'lilac'),
  xylophone: good('studio', 'ไซโลโฟน', 'ไม้เรียงสี เสียงสั้นใส', .83, .58, 'blue'),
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
  townhall: good('house', 'ศาลากลาง', 'ตั้งชื่อเกาะ ดูว่าเกาะโตมาถึงไหน', 2.6, 2.25, 'blue'),
  dresser: good('house', 'ร้านเสื้อผ้า', 'ห้องลองชุดมีกระจกบานใหญ่', 2.4, 2.2, 'pink'),
  joiner: good('house', 'ร้านเฟอร์นิเจอร์', 'เข้าไปเลือกของแต่งบ้าน', 2.7, 2.2, 'butter'),
  mailhouse: good('house', 'ไปรษณีย์', 'จดหมายทุกฉบับมาถึงที่นี่', 2.2, 2.3, 'berry'),
  camerahouse: good('house', 'สตูดิโอถ่ายรูป', 'มีฉากพระจันทร์ให้ถ่าย', 2.6, 1.9, 'lilac'),
  museumhouse: good('house', 'พิพิธภัณฑ์', 'ผีเสื้อกับของจากทะเลที่คุณเจอ จัดแสดงไว้ที่นี่', 2.65, 2.75, 'blue'),
  bed_wood: good('indoor', 'เตียงไม้', 'ผ้าห่มอุ่นพอดี', 0, 0, 'blue'),
  bed_cloud: good('indoor', 'เตียงก้อนเมฆ', 'มีดาวแขวนไว้กล่อมนอน', 0, 0, 'lilac'),
  bed_tent: good('indoor', 'เตียงเต็นท์', 'เหมือนไปค่ายทุกคืน', 0, 0, 'butter'),
  table_round: good('indoor', 'โต๊ะกลม', 'ชาสองถ้วย เก้าอี้สองตัว', 0, 0, 'pink'),
  table_warm: good('indoor', 'โต๊ะอุ่นขา', 'นั่งแล้วไม่อยากลุก', 0, 0, 'lilac'),
  table_desk: good('indoor', 'โต๊ะเขียนหนังสือ', 'มีบอร์ดแปะแผนอ่าน', 0, 0, 'mint'),
  rug_round: good('indoor', 'พรมกลม', 'มีพู่รอบวง', 0, 0, 'mint'),
  rug_paw: good('indoor', 'พรมอุ้งเท้า', 'ใหญ่กว่าอุ้งเท้าจริงสิบเท่า', 0, 0, 'pink'),
  rug_flower: good('indoor', 'พรมดอกไม้', 'แปดกลีบ นุ่มทุกกลีบ', 0, 0, 'butter'),
  lamp_floor: good('indoor', 'โคมตั้งพื้น', 'แสงอุ่นข้างเตียง', 0, 0, 'butter'),
  lamp_moon: good('indoor', 'โคมพระจันทร์ตั้งพื้น', 'พระจันทร์หลับตายิ้ม', 0, 0, 'blue'),
  lamp_mushroom: good('indoor', 'โคมเห็ดยักษ์', 'สูงเกือบเท่าเพื่อนคุณ', 0, 0, 'peach'),
  shelf_low: good('indoor', 'ชั้นหนังสือเตี้ย', 'มีตุ๊กตาหิมะเฝ้าอยู่', 0, 0, 'lilac'),
  shelf_mirror: good('indoor', 'โต๊ะเครื่องแป้ง', 'กระจกมีโบว์', 0, 0, 'pink'),
  shelf_house: good('indoor', 'ชั้นบ้านตุ๊กตา', 'มีหมีอยู่ชั้นล่าง', 0, 0, 'blue'),
  wall_picture: good('indoor', 'กรอบรูป', 'รูปเกาะวันแรก', 0, 0, 'mint'),
  wall_clock: good('indoor', 'นาฬิกานก', 'มีนกอยู่หลังบานประตูเล็ก', 0, 0, 'peach'),
  wall_lights: good('indoor', 'ไฟหนีบรูป', 'โปสการ์ดสี่ใบกับไฟดวงเล็ก', 0, 0, 'peach'),
  corner_plant: good('indoor', 'กระถางหน้ายิ้ม', 'ยิ้มให้ทุกเช้า', 0, 0, 'blue'),
  corner_tank: good('indoor', 'ตู้ปลา', 'ปลาทองหนึ่งตัวกับสาหร่าย', 0, 0, 'butter'),
  corner_climb: good('indoor', 'คอนโดแมว', 'ใครๆ ก็ปีนได้', 0, 0, 'pink'),
  shortcake: good('sweet', 'เค้กสตรอว์เบอร์⁠รี', 'ครีมนุ่ม สตรอว์เบอร์⁠รีห้าลูก', 0.6, 0.6, 'blue'),
  tart: good('sweet', 'ทาร์ตบลูเบอร์⁠รี', 'บลูเบอร์⁠รีเรียงจนล้น', 0.6, 0.6, 'peach'),
  carrotcake: good('sweet', 'เค้กแครอต', 'หอมอบเชยกับครีมชีส', 0.6, 0.6, 'mint'),
  jelly: good('sweet', 'เยลลีส้ม', 'เด้งทุกครั้งที่เดินผ่าน', 0.6, 0.6, 'butter'),
  pumpkinpie: good('sweet', 'พายฟักทอง', 'อบเสร็จหอมไปทั้งเกาะ', 0.6, 0.6, 'lilac'),
  cookies: good('sweet', 'คุกกี้ลาเวนเดอร์', 'กินแล้วใจเย็น', 0.6, 0.6, 'pink'),
  mochi: good('sweet', 'ซากุระโมจิ', 'ห่อใบไม้มาอย่างดี', 0.6, 0.6, 'cream'),
  macaron: good('sweet', 'มาการองกุหลาบ', 'กรอบนอกนุ่มใน', 0.6, 0.6, 'peach'),
  parfait: good('sweet', 'พาร์เฟต์ผลไม้', 'สามรสในแก้วเดียว', 0.6, 0.6, 'mint'),
  xmastree: good('feast', 'ต้นสนคริสต์มาส', 'ดาวบนยอดสว่างตอนกลางคืน', 1.4, 1.4, 'berry'),
  presents: good('feast', 'กองของขวัญ', 'แกะกล่องไหนก่อนดี', 1.2, 1.0, 'pink'),
  candycane: good('feast', 'ไม้เท้าลูกกวาด', 'ผูกโบว์ไว้กลางไม้', 0.8, 0.6, 'berry'),
  snowman: good('feast', 'ตุ๊กตาหิมะ', 'ไม่มีวันละลาย', 1.2, 0.9, 'blue'),
  lanternrow: good('feast', 'โคมแดงราว', 'ต่อกันได้ทั้งถนน', 2, 0.35, 'berry'),
  popper: good('feast', 'พลุกระดาษ', 'ปังเดียวสีเต็มเกาะ', 1, 0.9, 'pink'),
  heartarch: good('feast', 'ซุ้มกุหลาบหัวใจ', 'ยืนถ่ายรูปข้างใต้ได้', 2.05, 0.45, 'pink'),
  chocobox: good('feast', 'กล่องช็อกโกแลต', 'แบ่งกันคนละชิ้น', 1.1, 1.25, 'pink'),
  bouquet: good('feast', 'ช่อดอกไม้ยักษ์', 'หอมไปถึงประภาคาร', 0.9, 0.9, 'cream'),
  hanami: good('feast', 'เสื่อปิกนิกซากุระ', 'มีดังโงะสามไม้กับชาหนึ่งกา', 1.75, 1.2, 'blue'),
  paperlamp: good('feast', 'โคมซากุระ', 'แสงชมพูริมทางเดิน', 0.55, 0.5, 'pink'),
  parasol: good('feast', 'ร่มชายหาด', 'ลูกบอลกับผ้าปูเตรียมไว้แล้ว', 1.7, 1.75, 'blue'),
  melon: good('feast', 'แตงโม', 'หั่นไว้แล้ว หยิบได้เลย', 1.1, 1),
  waterbowl: good('feast', 'ขันน้ำดอกไม้', 'น้ำลอยดอกมะลิกับกุหลาบ', 0.9, 0.8, 'blue'),
  duckring: good('feast', 'ห่วงยางเป็ด', 'ลอยน้ำได้ นอนเล่นก็ได้', 1.2, 1.35, 'butter'),
  basket: good('feast', 'ตะกร้าปิกนิก', 'แซนด์วิชกับแอปเปิลหนึ่งลูก', 1.5, 1.15, 'berry'),
  leafpile: good('feast', 'กองใบไม้', 'กระโดดใส่ได้หนึ่งที', 1.65, 1.2, 'mint'),
  scarecrow: good('feast', 'หุ่นไล่กา', 'นกมาเกาะเป็นเพื่อนทุกเย็น', 1.2, 0.6, 'blue'),
  jackos: good('feast', 'ฟักทองยิ้ม', 'ข้างในมีเทียนสามเล่ม', 1.3, 0.95, 'lilac'),
  ghost: good('feast', 'ผีน้อย', 'มาขอขนม แล้วก็อยู่ยาว', 0.85, 0.85, 'cream'),
  cauldron: good('feast', 'หม้อปรุงยา', 'กลิ่นเหมือนน้ำแอปเปิล', 0.95, 0.8, 'butter'),
  krathong: good('feast', 'กระทงใบตอง', 'ธูปสามดอกกับเทียนหนึ่งเล่ม', 0.85, 0.85, 'pink'),
  skylantern: good('feast', 'โคมลอย', 'ผูกเชือกไว้ ไม่ให้ลอยไปไกล', 0.65, 0.6, 'pink'),
  bunting: good('feast', 'ธงราววันเกิด', 'ขึงแล้วกลายเป็นงานเลี้ยงทันที', 2.1, 0.25, 'pink'),
  pinata: good('feast', 'ปิญาตาดาว', 'ลูกกวาดหล่นมาแล้วสี่เม็ด', 1.3, 0.65, 'pink'),
  theme_sakura: good('theme', 'ซากุระ', 'ต้นไม้ทั้งเกาะกลายเป็นสีชมพู', 0, 0),
  theme_autumn: good('theme', 'ใบไม้ร่วง', 'สีทองกับสีส้มทั้งเกาะ', 0, 0),
  theme_sea: good('theme', 'เมืองริมทะเล', 'หลังคาฟ้าขาวกับหญ้าอมเขียวน้ำทะเล', 0, 0),
  land_beach: good('land', 'หาดเปลือกหอย', 'ทรายกว้างๆ มีหอยยักษ์กับไข่มุกที่เรืองแสงตอนค่ำ', 0, 0),
  land_meadow: good('land', 'เนินดอกไม้', 'เนินเตี้ยๆ ดอกไม้เต็มไปหมด บนยอดมีนาฬิกาแดด', 0, 0),
  land_isle: good('land', 'เกาะจิ๋ว', 'เดินข้ามหินไปได้ ตะเกียงพระจันทร์รออยู่ตรงนั้น', 0, 0),
} as const satisfies Record<string, Good>;
/** One of these for each plant: its seeds, bought once for ever, and the plant in a pot, after it was picked. */
type FromGarden = `seed_${PlantId}` | `pot_${PlantId}`;
/** Clothes are bought once too, and then fit every animal. */
type ToWear = `wear_${ClothId}`;
/** Covers, inks and sticker sheets, for the notebook and the diary. The first sheet is everyone's. */
type ToWrite = CoverId | InkId | `sticker_${Exclude<SheetId, 'basic'>}`;
export type GoodId = keyof typeof SOLD | FromGarden | ToWear | ToWrite;
export const GOODS = {
  ...SOLD,
  ...Object.fromEntries(CLOTH_IDS.map((id) => { const { name, say, dye } = cloth$(id); return [`wear_${id}`, good('wear', name, say, 0, 0, dye)]; })) as Record<ToWear, Good>,
  ...Object.fromEntries([...COVER_IDS.map((id) => [id, good('paper', COVERS[id].name, COVERS[id].say, 0, 0)]), ...INK_IDS.map((id) => [id, good('paper', INKS[id][0], INKS[id][1], 0, 0)]), ...SHEET_IDS.filter((s) => s !== 'basic').map((s) => [`sticker_${s}`, good('paper', `สติกเกอร์${SHEETS[s][0]}`, SHEETS[s][1], 0, 0)])]) as Record<ToWrite, Good>,
  ...Object.fromEntries(PLANT_IDS.flatMap((p) => { const { name, say } = plant$(p); return [[`seed_${p}`, good('seed', `เมล็ด${name}`, say, 0, 0)], [`pot_${p}`, good('pot', `กระถาง${name}`, say, 0.5, 0.5, 'cream')]]; })) as Record<FromGarden, Good>,
} as const satisfies Record<GoodId, Good>;
export const isGood = (v: unknown): v is GoodId => typeof v === 'string' && Object.hasOwn(GOODS, v);
export const good$ = (id: GoodId): Good => GOODS[id];
export const packOf = (id: GoodId): number => good$(id).pack ?? 1;
/** Shelves of things that are had once and never stand on the island. */
export const ONCE: readonly Shelf[] = ['theme', 'seed', 'wear', 'paper', 'indoor', 'land'];
/** Is it put somewhere on the island? */
export const stands = (id: GoodId): boolean => !ONCE.includes(good$(id).shelf);
/** The colour of what has none of its own to choose from, until someone paints it: the logs, the clouds, the petals, the inside. */
export const OWN_TONE: Readonly<Partial<Record<GoodId, string>>> = { campfire: '#e2b684', moonlamp: '#fffaf0', sunflowers: '#ffcc4b', melon: '#f58089' };
/** The plant in this pot or packet. */
export const plantIn = (id: string): PlantId | undefined => { const m = /^(?:pot|seed)_(.+)$/.exec(id)?.[1]; return PLANT_IDS.find((p) => p === m); };
