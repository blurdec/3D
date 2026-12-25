/*
 * What the stationery shop sells: covers for the two books, ink for the diary, and sheets of stickers.
 * Prices are in economy.json. No rules here (see desk.ts).
 */
export interface Cover { name: string; say: string; /** The board, and the four flaps. */ board: string; flaps: readonly [string, string, string, string]; /** One tile of its pattern: how large it is, and what is drawn. */ tile: number; art: string }
const flower = (x: number, y: number, r: number, c: string, heart: string): string => `${[0, 1, 2, 3, 4].map((i) => { const a = (i * 72 * Math.PI) / 180; return `<circle cx="${(x + Math.sin(a) * r).toFixed(1)}" cy="${(y - Math.cos(a) * r).toFixed(1)}" r="${(r * 0.72).toFixed(1)}" fill="${c}"/>`; }).join('')}<circle cx="${x}" cy="${y}" r="${(r * 0.55).toFixed(1)}" fill="${heart}"/>`;
const puff = (x: number, y: number, s: number): string => `<path transform="translate(${x} ${y}) scale(${s})" d="M-13 6a6 6 0 0 1 1-12 9 9 0 0 1 17-2 7 7 0 0 1 7 14z" fill="#fff"/>`;
const starry = (x: number, y: number, r: number, c: string): string => `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = (i * 36 * Math.PI) / 180, d = i % 2 ? r * 0.5 : r; return `${(x + Math.sin(a) * d).toFixed(1)} ${(y - Math.cos(a) * d).toFixed(1)}`; }).join('L')}Z" fill="${c}" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/>`;
const berry = (x: number, y: number): string => `<path d="M${x - 8} ${y - 5}q8-6 16 0 1 9-8 15-9-6-8-15z" fill="#e8717f"/><path d="M${x - 6} ${y - 6}l3 3 3-4 3 4 3-3-3-3h-6z" fill="#7fb56a"/><g fill="#ffe9a8"><circle cx="${x - 3}" cy="${y}" r="1"/><circle cx="${x + 3}" cy="${y}" r="1"/><circle cx="${x}" cy="${y + 4}" r="1"/></g>`;
export const COVERS = {
  cover_daisy: { name: 'ปกทุ่งเดซี่', say: 'ดอกไม้ขาวเต็มปกสีเขียว', board: '#bfe0c4', flaps: ['#fdeaa9', '#fff7e6', '#f9d3dc', '#d3e6f4'], tile: 56, art: flower(14, 15, 5.5, '#fff', '#f6c94f') + flower(42, 42, 5.5, '#fff', '#f6c94f') + '<circle cx="42" cy="13" r="2" fill="#8fc49a"/><circle cx="13" cy="43" r="2" fill="#8fc49a"/>' },
  cover_gingham: { name: 'ปกตารางชมพู', say: 'เหมือนผ้าปูปิกนิก', board: '#fce1e6', flaps: ['#fdf0c8', '#d9ecdf', '#d8e6f7', '#e8dcf6'], tile: 24, art: '<path d="M0 0h12v24H0z" fill="#f5a9b9" opacity=".5"/><path d="M0 0h24v12H0z" fill="#f5a9b9" opacity=".5"/>' },
  cover_cloud: { name: 'ปกก้อนเมฆ', say: 'ฟ้าใสหลังฝนตก', board: '#bcdcf3', flaps: ['#fff7e6', '#fbd6dd', '#fdeaa9', '#dcd3f3'], tile: 72, art: puff(20, 21, 0.95) + puff(55, 56, 0.75) },
  cover_berry: { name: 'ปกสตรอว์เบอร์\u2060รี', say: 'กินไม่ได้ แต่หอมในใจ', board: '#ffe7e2', flaps: ['#dcecc9', '#fbc9d0', '#fdeaa9', '#d5e6f8'], tile: 52, art: berry(14, 14) + berry(40, 40) },
  cover_night: { name: 'ปกคืนดาว', say: 'สำหรับคนที่อ่านดึก', board: '#565f97', flaps: ['#fdeaa9', '#d6d2f3', '#f9ccd6', '#bfe0ea'], tile: 64, art: starry(16, 17, 6, '#fbe19a') + starry(47, 46, 4.5, '#fbe19a') + '<circle cx="46" cy="13" r="1.6" fill="#fff"/><circle cx="15" cy="48" r="1.6" fill="#fff"/><circle cx="32" cy="33" r="1.2" fill="#fff"/>' },
  cover_sea: { name: 'ปกคลื่นทะเล', say: 'เปิดแล้วได้กลิ่นเกลือ', board: '#b5e2df', flaps: ['#fff1cf', '#fcd3c0', '#d5e6f8', '#f9d3dc'], tile: 40, art: '<path d="M0 12q10-10 20 0t20 0M0 32q10-10 20 0t20 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>' },
} as const satisfies Record<string, Cover>;
export type CoverId = keyof typeof COVERS;
export const COVER_IDS = Object.keys(COVERS) as CoverId[];
export const cover$ = (id: CoverId): Cover => COVERS[id];
export const BOOKS = { plan: 'สมุดงาน', diary: 'ไดอารี่' } as const;
export type Which = keyof typeof BOOKS;

/** Dark enough to be read on cream paper. */
export const INKS = {
  ink_sky: ['หมึกฟ้าคราม', 'สีของทะเลตอนสาย', '#2a6796'], ink_rose: ['หมึกกุหลาบ', 'เขียนอะไรก็ดูละมุน', '#b03a55'], ink_leaf: ['หมึกใบไม้', 'เขียวแบบใบอ่อนแก่จัด', '#37704a'],
  ink_plum: ['หมึกลูกพลัม', 'ม่วงเข้มนิดๆ ไม่เหมือนใคร', '#74499b'], ink_cocoa: ['หมึกโกโก้', 'อุ่นเหมือนเครื่องดื่มก่อนนอน', '#7b4a2b'], ink_sunset: ['หมึกตะวันรอน', 'สีส้มก่อนฟ้ามืด', '#ad4c12'],
} as const satisfies Record<string, readonly [name: string, say: string, color: string]>;
export type InkId = keyof typeof INKS;
export const INK_IDS = Object.keys(INKS) as InkId[];

/** Six to a sheet, in the order of the picture. The first sheet is everyone's. */
export const SHEETS = {
  basic: ['ชุดแรก', 'ดาว หัวใจ และท้องฟ้า', ['ดาว', 'หัวใจ', 'ดวงอาทิตย์', 'ก้อนเมฆ', 'พระจันทร์', 'ดอกไม้']],
  animals: ['เพื่อนทั้งหก', 'หน้าเพื่อนๆ บนเกาะครบทุกตัว', ['แมว', 'หมา', 'กระต่าย', 'หมี', 'จิ้งจอก', 'แพนด้า']],
  garden: ['ในสวน', 'ดอกไม้กับผลไม้ที่เพิ่งเก็บ', ['ทิวลิป', 'กุหลาบ', 'ทานตะวัน', 'สตรอว์เบอร์\u2060รี', 'ซากุระ', 'ลาเวนเดอร์']],
  sweets: ['ตู้ขนม', 'ขนมจากร้านเบเกอรี่', ['ช็อตเค้ก', 'มาการอง', 'คุกกี้', 'พาร์เฟต์', 'โมจิ', 'ทาร์ต']],
  study: ['วันอ่านหนังสือ', 'ไว้แปะวันที่ตั้งใจ', ['ดินสอ', 'กองหนังสือ', 'โกโก้', 'นาฬิกา', 'หลอดไฟ', 'เสร็จแล้ว']],
  island: ['เที่ยวเกาะ', 'ที่โปรดของวันหยุด', ['กองไฟ', 'เต็นท์', 'เรือพาย', 'ปราสาททราย', 'ลูกโป่ง', 'กล้องดูดาว']],
} as const satisfies Record<string, readonly [name: string, say: string, stickers: readonly string[]]>;
export type SheetId = keyof typeof SHEETS;
export const SHEET_IDS = Object.keys(SHEETS) as SheetId[];
export type StickerId = `${SheetId}${0 | 1 | 2 | 3 | 4 | 5}`;
export const STICKERS = SHEET_IDS.flatMap((s) => [0, 1, 2, 3, 4, 5].map((n) => `${s}${n}` as StickerId));
export const isSticker = (v: unknown): v is StickerId => typeof v === 'string' && (STICKERS as readonly string[]).includes(v);
export const nameOfSticker = (id: StickerId): string => SHEETS[id.slice(0, -1) as SheetId][2][+id.slice(-1)]!;
