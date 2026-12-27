/* Everything that grows in a planter. How long each takes is in economy.json. No rules here (see garden.ts). */
export interface Plant {
  name: string;
  /** One line about it. */
  say: string;
  fruit?: true;
  /** How many stand in one planter, and how large. */
  many: 1 | 2 | 3; size: number;
  /** The months it can be sown in without a greenhouse, first and last. */
  season?: readonly [from: number, to: number];
  /** The two it comes from. Its seeds are never for sale. */
  from?: readonly [string, string];
}
export const PLANTS = {
  daisy: { name: 'เดซี่', say: 'โตง่ายที่สุดในสวน', many: 3, size: 0.95 },
  tulip: { name: 'ทิวลิป', say: 'สามดอกสองสีในกอเดียว', many: 3, size: 0.95 },
  lavender: { name: 'ลาเวนเดอร์', say: 'กลิ่นอ่อนๆ ช่วยให้ใจเย็น', many: 3, size: 1 },
  rose: { name: 'กุหลาบ', say: 'กลีบซ้อนกันหลายชั้น', many: 3, size: 0.95 },
  hydrangea: { name: 'ไฮเดรนเยีย', say: 'ช่อกลมโตสีฟ้ากับม่วง', many: 1, size: 1.35 },
  bellflower: { name: 'ดอกกระดิ่ง', say: 'กระดิ่งขาวเรียงกันเป็นแถว', many: 2, size: 1 },
  strawberry: { name: 'สตรอว์เบอร์⁠รี', say: 'ลูกแดงห้อยอยู่ขอบแปลง', fruit: true, many: 2, size: 1.05 },
  blueberry: { name: 'บลูเบอร์⁠รี', say: 'ลูกสีน้ำเงินเต็มพุ่ม', fruit: true, many: 2, size: 1.05 },
  carrot: { name: 'แครอต', say: 'โผล่พ้นดินเมื่อพร้อมเก็บ', fruit: true, many: 3, size: 0.85 },
  orange: { name: 'ส้ม', say: 'ต้นเล็กแต่ลูกดก', fruit: true, many: 1, size: 1.4 },
  sakura: { name: 'ซากุระ', say: 'กลีบร่วงลงพื้นเป็นสีชมพู', many: 1, size: 1.45, season: [3, 5] },
  sunflower: { name: 'ทานตะวัน', say: 'ต้นสูงที่สุดในสวน', many: 3, size: 1.05, season: [6, 8] },
  pumpkin: { name: 'ฟักทอง', say: 'ลูกเดียวก็เต็มแปลง', fruit: true, many: 1, size: 1.35, season: [9, 11] },
  poinsettia: { name: 'คริสต์มาส##plant', say: 'ใบแดงของปลายปี', many: 1, size: 1.5, season: [12, 2] },
  skydaisy: { name: 'เดซี่สายรุ้ง', say: 'กลีบละสีในดอกเดียว', many: 3, size: 0.95, from: ['daisy', 'hydrangea'] },
  hearttulip: { name: 'ทิวลิปหัวใจ', say: 'มองจากทางไหนก็เป็นรูปหัวใจ', many: 3, size: 0.95, from: ['tulip', 'rose'] },
  duskrose: { name: 'กุหลาบยามเย็น', say: 'สีเดียวกับฟ้าตอนพระอาทิตย์ตก', many: 3, size: 0.95, from: ['rose', 'lavender'] },
  starbell: { name: 'กระดิ่งดาว', say: 'ส่องแสงเองตอนกลางคืน', many: 2, size: 1, from: ['bellflower', 'daisy'] },
  pinkberry: { name: 'เบอร์⁠รีหัวใจ', say: 'หวานกว่าทั้งสองต้นที่ผสมมา', fruit: true, many: 2, size: 1.05, from: ['strawberry', 'blueberry'] },
} as const satisfies Record<string, Plant>;
export type PlantId = keyof typeof PLANTS;
export const PLANT_IDS = Object.keys(PLANTS) as PlantId[];
export const isPlant = (v: unknown): v is PlantId => typeof v === 'string' && Object.hasOwn(PLANTS, v);
export const plant$ = (p: PlantId): Plant => PLANTS[p];
