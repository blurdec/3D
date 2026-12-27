/* How much the picture of the island may ask of this device. It is kept here only, because a phone and a computer differ. */
import { KEY } from './save';

export const LEVELS = { auto: 'อัตโนมัติ', high: 'สวยสุด', mid: 'พอดี', low: 'เบา', save: 'ประหยัดแบต', none: 'ปิด 3D' } as const;
export type Level = keyof typeof LEVELS;
export const ABOUT: Record<Level, string> = {
  auto: 'ปรับความคมชัดและเงาเพื่อให้ภาพเคลื่อนไหวลื่น โดยตั้งเป้า 60 FPS', high: 'คมชัดที่สุด เหมาะกับเครื่องแรง', mid: 'ลดความคมชัดลงนิดหน่อย', low: 'ลดความคมชัดและเงา เหมาะกับเครื่องช้า',
  save: 'ภาพขยับช้าลงตอนไม่ได้แตะ แบตจึงอยู่นานขึ้น', none: 'เหลือตัวจับเวลากับคู่หู รอบและของรางวัลนับตามปกติ',
};
export interface Gear {
  /** Most dots drawn for each point of the screen. */ dots: number;
  /** Fur and rims with less work in them. */ light: boolean;
  /** Least time between pictures, ms: while something moves, and while nobody touches anything. */ busy: number; rest: number;
  /** Seconds between new shadows of the animals. */ shade: number;
  /** How fine shadows are, of the usual. */ fine: number;
}
const GEARS: Record<Exclude<Level, 'none'>, Gear> = {
  auto: { dots: 2, light: false, busy: 0, rest: 0, shade: 0.14, fine: 0.5 }, high: { dots: 2, light: false, busy: 0, rest: 0, shade: 0.1, fine: 1 },
  mid: { dots: 1.5, light: false, busy: 0, rest: 0, shade: 0.1, fine: 0.5 }, low: { dots: 1, light: true, busy: 0, rest: 0, shade: 0.2, fine: 0.5 },
  save: { dots: 1.25, light: true, busy: 30, rest: 62, shade: 0.25, fine: 0.5 },
};
export const gearOf = (l: Level): Gear => GEARS[l === 'none' ? 'auto' : l];

const HOME = `${KEY}:gear`, isLevel = (v: unknown): v is Level => typeof v === 'string' && Object.hasOwn(LEVELS, v);
let now: Level = 'auto';
try { const v = localStorage.getItem(HOME); if (isLevel(v)) now = v; } catch { /* the usual one, then */ }
export const level = (): Level => now;
export function setLevel(l: Level): void { now = l; try { if (l === 'auto') localStorage.removeItem(HOME); else localStorage.setItem(HOME, l); } catch { /* only this visit */ } }
