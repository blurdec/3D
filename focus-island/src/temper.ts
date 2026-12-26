/* What each animal is like: chosen by its owner, or its own from birth. It decides what it likes to do, what it says, and how it signs its letters. */
import { lessons, occurs } from './classes';
import { dayList, doneOn, examsOf, plus } from './jobs';
import type { Species } from './card';
import { nameOfPal, type Pals } from './pal';
import { dayKey, long } from './stats';
import { get, type Things } from './things';
import type { Phase, Timer } from './timer';

export const TEMPERS = { cuddly: 'ขี้อ้อน', cheerful: 'ร่าเริง', shy: 'ขี้อาย', warm: 'ใจดี', witty: 'ซุกซน', calm: 'ใจเย็น' } as const;
export type Temper = keyof typeof TEMPERS;
const BORN_WITH: Record<Species, Temper> = { cat: 'cuddly', dog: 'cheerful', rabbit: 'shy', bear: 'warm', fox: 'witty', panda: 'calm' };
export const NATURE: Record<Temper, string> = { cuddly: 'ขี้เซา ขี้อ้อน ชอบนอนข้างหนังสือ', cheerful: 'ร่าเริง หางไม่เคยหยุดนิ่ง', shy: 'ขี้อาย หูกระดิกทุกครั้งที่ดีใจ', warm: 'ใจดี อบอุ่น กอดแน่นที่สุดบนเกาะ', witty: 'ซุกซน ช่างคิด เจอเรื่องสนุกเสมอ', calm: 'ใจเย็น ไม่รีบ งีบเก่งเป็นที่หนึ่ง' };
export const temperOf = (things: Things, who: Species): Temper => { const v = get(things, `pal:${who}:temper`); return typeof v === 'string' && Object.hasOwn(TEMPERS, v) ? (v as Temper) : BORN_WITH[who]; };

/** A birthday as month and day, "12-24", or nothing. */
export const bornOf = (things: Things, who: Species): string | undefined => { const v = get(things, `pal:${who}:born`); return typeof v === 'string' && real(v) ? v : undefined; };
const LONG_MONTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const real = (v: string): boolean => { const [m, d] = /^(\d\d)-(\d\d)$/.exec(v)?.slice(1).map(Number) ?? [0, 0]; return m! >= 1 && m! <= 12 && d! >= 1 && d! <= LONG_MONTHS[m! - 1]!; };
/** The last time this day came round, in the morning. The 29th of February is kept on the 28th in other years. */
export function lastTime(born: string, now: number): number {
  const [m, d] = born.split('-').map(Number), y = new Date(now).getFullYear(), at = (year: number): number => new Date(year, m! - 1, Math.min(d!, new Date(year, m!, 0).getDate()), 7).getTime();
  return at(y) <= now ? at(y) : at(y - 1);
}
export const isBirthday = (born: string | undefined, now: number): boolean => { if (!born) return false; const a = new Date(lastTime(born, now + 7 * 3_600_000)), b = new Date(now); return a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear(); };

export interface Now { timer: Timer; phase: Phase; /** Minutes left, or passed when counting up. */ minutes: number; today: number; together: number; hour: number; things: Things; pals: Pals; who: Species; now: number }
const IDLE: Record<Temper, readonly string[]> = {
  cuddly: ['ลูบหัวหน่อยสิ', 'นั่งข้างๆ แบบนี้อุ่นดี'], cheerful: ['วันนี้จะลุยเรื่องไหนดี', 'พร้อมแล้ว พร้อมมาก!'], shy: ['ดีใจที่คุณมานะ', 'เรานั่งตรงนี้ได้ใช่ไหม'],
  warm: ['เหนื่อยก็พักก่อนได้นะ', 'เราชงโกโก้ไว้ให้แล้ว'], witty: ['เจอทางลัดขึ้นเขาแล้วล่ะ', 'ทายสิว่าเราซ่อนอะไรไว้'], calm: ['ไม่ต้องรีบก็ได้นะ', 'ลมวันนี้เย็นดี'],
};
/** What the companion may say right now. */
export function lines(m: Now): string[] {
  const { timer, minutes, hour } = m, name = nameOfPal(m.pals, m.who);
  if (m.phase !== 'focus') return ['ลุกไปยืดเส้นก่อนนะ', 'ดื่มน้ำหรือยัง', 'มองไกลๆ พักสายตาหน่อย'];
  if (timer.status === 'running') return [timer.up ? (minutes ? `อ่านมา ${minutes} นาทีแล้วนะ` : 'เริ่มแล้ว ไปด้วยกันนะ') : minutes > 1 ? `อีก ${minutes} นาที ไหวอยู่แล้ว` : 'ใกล้ครบแล้ว สู้ๆ', 'เราอ่านเป็นเพื่อนนะ', 'ต้นไม้กำลังโตเลย'];
  if (timer.status === 'paused') return ['เรารออยู่ตรงนี้นะ', 'พร้อมแล้วกดทำต่อได้เลย'];
  const party = isBirthday(bornOf(m.things, m.who), m.now) ? ['วันนี้วันเกิดเราล่ะ!'] : [];
  const greet = hour >= 23 || hour < 4 ? 'ดึกแล้วนะ อย่าลืมนอนด้วย' : hour < 10 ? 'อรุณสวัสดิ์ วันนี้ฟ้าสวยเลย' : hour < 16.6 ? (m.today ? `วันนี้โฟกัสไป ${long(m.today)}แล้ว เก่งมาก` : 'พร้อมเมื่อไหร่กดเริ่มได้เลย') : m.today ? `วันนี้โฟกัสไป ${long(m.today)}แล้ว เก่งมาก` : 'เย็นนี้อ่านอะไรกันดี';
  const day = dayKey(m.now), tomorrow = plus(day, 1);
  const clock = new Date(m.now), time = `${String(clock.getHours()).padStart(2, '0')}:${String(clock.getMinutes()).padStart(2, '0')}`;
  const lesson = lessons(m.things).filter((l) => occurs(l, day) && l.end > time).sort((a, b) => a.start.localeCompare(b.start))[0];
  const exam = examsOf(m.things).find((e) => e.day === day || e.day === tomorrow);
  const jobs = dayList(m.things, day, day).filter((j) => !doneOn(j, day)).length;
  const reminders = [
    exam ? (exam.day === day ? `วันนี้มีสอบ ${exam.name}` : `พรุ่งนี้มีสอบ ${exam.name}`) : '',
    lesson ? `วันนี้เรียน ${lesson.title} เวลา ${lesson.start}` : '',
    jobs ? `วันนี้ยังเหลือ ${jobs} งานนะ` : '',
  ].filter(Boolean);
  return [...party, ...reminders, greet, ...IDLE[temperOf(m.things, m.who)], m.together ? `เราอยู่ด้วยกันมา ${long(m.together)}แล้วนะ` : `เราชื่อ${name} ยินดีที่ได้รู้จัก`];
}
/** What it says after being stroked. */
export const PURRS: Record<Temper, readonly string[]> = {
  cuddly: ['อื้ม ตรงนั้นแหละ', 'อย่าเพิ่งหยุดนะ'], cheerful: ['อีกๆๆ!', 'ชอบจัง!'], shy: ['อ๊ะ… ขอบคุณนะ', 'เขินจัง'], warm: ['มือคุณอุ่นจัง', 'มากอดกันหน่อย'], witty: ['จั๊กจี้นะ', 'แถมเกาคางด้วยได้ไหม'], calm: ['สบายจัง… ง่วงเลย', 'แบบนี้หลับได้เลยนะ'],
};
/** The last line of its letters. */
export const CLOSING: Record<Temper, string> = { cuddly: 'ลูบหัวเราด้วยนะ', cheerful: 'ไว้ไปวิ่งเล่นกัน!', shy: 'เขียนไปเขินไป', warm: 'กอดแน่นๆ', witty: 'ป.ล. เราซ่อนคุกกี้ไว้หลังบ้านชิ้นหนึ่ง', calm: 'ค่อยๆ ไปด้วยกันนะ' };
