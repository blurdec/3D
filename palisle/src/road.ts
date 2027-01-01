/* What we plan to build and what has come already. Both lie in help/ and can be changed from the office (see shelf.ts).
 * A stop on the plan never has a date before it is there: we only say what is true today. */
import { DOORS, readWords, type Door, type Words } from './help';
import { isStage, type Stage } from './ideas';

/** The pictures either can have (ui/arts.ts). */
export const ARTS = {
  board: 'กระดาน', bell: 'กระดิ่ง', postbox: 'ตู้จดหมายแดง', paper: 'หนังสือพิมพ์', mail: 'จดหมาย', friends: 'เพื่อน', flag: 'ธง', kiosk: 'บ้านต้อนรับ', idea: 'หลอดไฟ', animal: 'สัตว์', building: 'อาคาร', look: 'พู่กัน', bug: 'แมลง', speed: 'ความเร็ว',
  phone: 'โทรศัพท์', flask: 'ขวดทดลอง', screen: 'หน้าจอ', gear: 'เฟือง', alarm: 'นาฬิกาปลุก', radio: 'วิทยุ', camera: 'กล้อง', shovel: 'พลั่ว', can: 'บัวรดน้ำ', stall: 'ร้านค้า', hanger: 'ไม้แขวน', shell: 'เปลือกหอย', notebook: 'สมุดงาน', diary: 'ไดอารี่', passport: 'พาสปอร์ต', scrapbook: 'สมุดสะสม', years: 'เกาะวันวาน', present: 'ของขวัญ', idcard: 'บัตร', jar: 'โหล', house: 'บ้าน', reading: 'หนังสือ',
} as const;
export type Art = keyof typeof ARTS;
const isArt = (v: unknown): v is Art => typeof v === 'string' && Object.hasOwn(ARTS, v);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
const ID = /^[a-z0-9][a-z0-9-]{1,23}$/;

interface Page { id: string; th: Words; en?: Words; art: Art; off?: true }
export interface Stop extends Page { stage: Stage; /** How many parts of it are made, of how many. */ part?: readonly [made: number, of: number]; /** The day it came. Only when it is there. */ day?: string; /** What someone wrote on the board that it grew from. */ idea?: string; /** A window that belongs to it. */ go?: Door }

function page(o: Record<string, unknown>, art: Art): Page | undefined {
  const th = readWords(o.th), en = readWords(o.en);
  return typeof o.id === 'string' && ID.test(o.id) && th ? { id: o.id, th, ...(en && { en }), art: isArt(o.art) ? o.art : art, ...(o.off === true && { off: true as const }) } : undefined;
}
const loose = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
export function readStop(v: unknown): Stop | undefined {
  const o = loose(v), p = page(o, 'idea'), part = o.part;
  if (!p || !isStage(o.stage)) return undefined;
  const whole = Array.isArray(part) && part.length === 2 && part.every((n) => Number.isInteger(n) && n >= 0 && n <= 20) && part[1] > 1 && part[0] <= part[1];
  return { ...p, stage: o.stage, ...(whole && o.stage !== 'done' && { part: [part[0], part[1]] as const }), ...(o.stage === 'done' && isDay(o.day) && { day: o.day }), ...(typeof o.idea === 'string' && /^[a-z0-9]{12,24}$/.test(o.idea) && { idea: o.idea }), ...(typeof o.go === 'string' && Object.hasOwn(DOORS, o.go) && { go: o.go as Door }) };
}
/** What we are busy with comes first, what is done last, with the newest on top. */
export const ORDER: readonly Stage[] = ['doing', 'test', 'plan', 'look', 'done'];
export const along = (all: readonly Stop[]): (readonly [Stage, readonly Stop[]])[] => ORDER.map((s) => [s, all.filter((x) => x.stage === s).sort((a, b) => (b.day ?? '').localeCompare(a.day ?? ''))] as const).filter(([, list]) => list.length);

export const SORTS = { new: 'มาใหม่', better: 'ดีขึ้น', fix: 'แก้แล้ว', care: 'ปิดปรับปรุง', fest: 'เทศกาล', note: 'จากคนทำเกาะ' } as const;
export type Sort = keyof typeof SORTS;
export interface Update extends Page { day: string; sort: Sort; /** The large ones say so once when the island opens. */ loud?: true }
export function readUpdate(v: unknown): Update | undefined {
  const o = loose(v), p = page(o, 'paper');
  return p && isDay(o.day) && typeof o.sort === 'string' && Object.hasOwn(SORTS, o.sort) ? { ...p, day: o.day, sort: o.sort as Sort, ...(o.loud === true && { loud: true as const }) } : undefined;
}
/** The newest day first, and in the order they were written within one day. What is still ahead waits. */
export function byDay(all: readonly Update[], today: string): (readonly [day: string, Update[]])[] {
  const days = new Map<string, Update[]>();
  for (const u of all) if (u.day <= today) days.set(u.day, [...(days.get(u.day) ?? []), u]);
  return [...days].sort(([a], [b]) => b.localeCompare(a));
}
