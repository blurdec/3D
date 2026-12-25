/* What the animals can wear besides what friendship brings. Prices are in economy.json. No rules here (see wardrobe.ts). */
import type { Dye } from './goods';

/** Where something is worn. One thing in each place. */
export const SLOTS = { head: 'หัว', face: 'หน้า', neck: 'คอ', body: 'ตัว', back: 'หลัง' } as const;
export type Slot = keyof typeof SLOTS;
export interface Cloth { slot: Slot; /** From a festival: these are sewn apart from the rest. */ feast?: true; name: string; /** One line about it. */ say: string; /** The colour it comes in, when it can have another. */ dye?: Dye }
const cloth = (slot: Slot, name: string, say: string, dye?: Dye, feast?: true): Cloth => ({ slot, name, say, ...(dye && { dye }), ...(feast && { feast }) });
/** In the order of `CLOTHES` in art/blender/clothes.py. */
export const CLOTHES = {
  ribbon: cloth('head', 'โบว์ใหญ่', 'ผูกไว้ข้างหู', 'pink'),
  headphones: cloth('head', 'หูฟัง', 'เพลงเบาๆ กับหน้าหนังสือ', 'lilac'),
  crown: cloth('head', 'มงกุฎ', 'วันนี้เป็นเจ้าของเกาะ', 'berry'),
  chef: cloth('head', 'หมวกเชฟ', 'ขนมปังใกล้สุกแล้ว', 'pink'),
  wizard: cloth('head', 'หมวกพ่อมด', 'ดาวบนหมวกเรืองแสงตอนกลางคืน', 'lilac'),
  sprout: cloth('head', 'ต้นอ่อน', 'โตไปพร้อมกัน'),
  sailor: cloth('head', 'หมวกกะลาสี', 'พร้อมออกเรือ', 'blue'),
  berry: cloth('head', 'หมวกสตรอว์เบอร์⁠รี', 'มีเมล็ดจิ๋วครบทุกเม็ด'),
  frog: cloth('head', 'หมวกกบ', 'กบยิ้มอยู่บนหัว'),
  bowtie: cloth('neck', 'หูกระต่าย', 'เรียบร้อยขึ้นมาทันที', 'berry'),
  bell: cloth('neck', 'ปลอกคอกระดิ่ง', 'กระดิ่งทองลูกเดียว', 'berry'),
  lei: cloth('neck', 'พวงดอกไม้', 'ดอกไม้สิบเจ็ดดอก', 'pink'),
  collar: cloth('neck', 'ปกกะลาสี', 'ผูกโบว์แดงไว้ข้างหน้า', 'blue'),
  sweater: cloth('body', 'สเวตเตอร์', 'มีหัวใจหนึ่งดวงกลางอก', 'pink'),
  overalls: cloth('body', 'เอี๊ยม', 'กระเป๋าหน้าใส่ดินสอได้', 'blue'),
  raincoat: cloth('body', 'เสื้อกันฝน', 'กระดุมแดงสามเม็ด', 'butter'),
  apron: cloth('body', 'ผ้ากันเปื้อน', 'ผูกโบว์ไว้ข้างหลัง', 'mint'),
  dress: cloth('body', 'กระโปรงบาน', 'ชายกระโปรงพลิ้วรอบตัว', 'lilac'),
  wings: cloth('back', 'ปีกนางฟ้า', 'ปลายปีกเปลี่ยนสีได้', 'blue'),
  cape: cloth('back', 'ผ้าคลุม', 'ติดเข็มกลัดดาวไว้ที่คอ', 'berry'),
  backpack: cloth('back', 'เป้ใบเล็ก', 'ใส่สมุดได้เล่มหนึ่ง', 'mint'),
  turtle: cloth('back', 'กระดองเต่า', 'ช้าๆ แต่ถึงแน่', 'mint'),
  hearts: cloth('face', 'แว่นหัวใจ', 'มองอะไรก็น่ารัก', 'pink'),
  monocle: cloth('face', 'แว่นตาข้างเดียว', 'ดูเป็นนักปราชญ์'),
  santa: cloth('head', 'หมวกซานตา', 'พู่ขาวตกลงข้างหู', 'berry', true),
  cone: cloth('head', 'หมวกปาร์ตี้', 'นับถอยหลังไปด้วยกัน', 'blue', true),
  cupid: cloth('head', 'คาดผมหัวใจ', 'หัวใจสองดวงโยกไปมา', 'pink', true),
  posy: cloth('head', 'มงกุฎดอกไม้', 'ซากุระกับเดซี่ร้อยสลับกัน', 'pink', true),
  straw: cloth('head', 'หมวกสาน', 'บังแดดได้พอดีตา', 'blue', true),
  acorn: cloth('head', 'หมวกลูกโอ๊ก', 'มีใบไม้ติดมาหนึ่งใบ', undefined, true),
  pumpkin: cloth('head', 'หมวกฟักทอง', 'ฟักทองที่ยิ้มอยู่ตลอด', undefined, true),
  lotus: cloth('head', 'ดอกบัวทัดหู', 'ดอกเดียวก็สวยแล้ว', 'pink', true),
  cake: cloth('head', 'หมวกเค้ก', 'จุดเทียนแล้ว อธิษฐานเลย', 'pink', true),
} as const satisfies Record<string, Cloth>;
export type ClothId = keyof typeof CLOTHES;
export const CLOTH_IDS = Object.keys(CLOTHES) as ClothId[];
export const isCloth = (v: unknown): v is ClothId => typeof v === 'string' && Object.hasOwn(CLOTHES, v);
export const cloth$ = (id: ClothId): Cloth => CLOTHES[id];
