/* What people tell us: what it can be about, how far we are with it, and how much fits in. The page (ui/tell.ts), the
 * server (worker/feedback.ts) and the office all go by this. No page here. */
import { line } from './card';

/** What it is about, in the words of whoever writes. */
export const TOPICS = {
  bug: 'เจอปัญหา', idea: 'อยากได้ฟีเจอร์', look: 'หน้าตากับดีไซน์', animal: 'อยากได้สัตว์',
  building: 'อยากได้อาคาร', speed: 'ช้าหรือกระตุก', account: 'บัญชีของฉัน', other: 'เรื่องอื่นๆ',
} as const;
export type Topic = keyof typeof TOPICS;
export const isTopic = (v: unknown): v is Topic => typeof v === 'string' && Object.hasOwn(TOPICS, v);
/** The two where knowing the device is usually what solves it. */
export const NEEDS_DEVICE: ReadonlySet<Topic> = new Set(['bug', 'speed']);

/** How far we are with it. The first four are a road, the last two are its ends. */
export const STEPS = { got: 'ได้รับแล้ว', look: 'กำลังดู', plan: 'อยู่ในแผน', doing: 'กำลังทำ', done: 'เสร็จแล้ว', shut: 'ปิดเรื่อง' } as const;
export type Step = keyof typeof STEPS;
export const isStep = (v: unknown): v is Step => typeof v === 'string' && Object.hasOwn(STEPS, v);
export const ENDS: ReadonlySet<Step> = new Set(['done', 'shut']);

/** Where in the app it happened. '' is not said. */
export const PAGES = {
  '': 'ไม่แน่ใจ', timer: 'ตัวจับเวลา', island: 'เกาะและกล้อง', build: 'จัดเกาะ', shop: 'ร้านค้า', rooms: 'ในอาคารหรือบ้าน', garden: 'สวน', pal: 'คู่หูกับตู้เสื้อผ้า',
  plan: 'สมุดงานกับไดอารี่', stats: 'สถิติ', card: 'บัตรกับล็อกอิน', friends: 'เพื่อนกับกลุ่ม', sound: 'เสียงกับเพลง', other: 'หน้าอื่น',
} as const;
export type Page = keyof typeof PAGES;

export const FITS = { title: 80, text: 2000, email: 120, about: 600, pictures: 3, picture: 330_000, say: 1000, mine: 40 } as const;

/** Text with its lines kept, and without anything invisible in between. */
export const lines = (v: unknown, most: number): string => (typeof v === 'string' ? v.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/gu, (c) => (c === '\n' || c === '\u200d' ? c : '')).replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, most) : '');
/** Good enough to write back to, or ''. */
export const mailTo = (v: unknown): string => { const s = line(v, FITS.email + 1); return s.length <= FITS.email && /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"'.]{2,}$/.test(s) ? s : ''; };

export interface Told { topic: Topic; title: string; text: string; score: number; page: Page; email: string; about: string }
/** What someone sent, or what is wrong with it. */
export function readTold(v: Record<string, unknown>): Told | 'topic' | 'title' | 'text' | 'email' {
  const title = line(v.title, FITS.title), text = lines(v.text, FITS.text), email = mailTo(v.email);
  if (!isTopic(v.topic)) return 'topic';
  if (title.length < 3) return 'title';
  if (text.length < 5) return 'text';
  if (v.email && !email) return 'email';
  return {
    topic: v.topic, title, text, email, about: lines(v.about, FITS.about),
    score: typeof v.score === 'number' && Number.isInteger(v.score) && v.score >= 1 && v.score <= 5 ? v.score : 0,
    page: typeof v.page === 'string' && Object.hasOwn(PAGES, v.page) ? (v.page as Page) : '',
  };
}

export interface Word { id: number; at: number; side: 'us' | 'them' | 'desk'; name?: string; text: string }
/** One thing someone sent, as they see it themselves. */
export interface Sent { id: string; at: number; kind: Topic; title: string; text: string; score: number; page: Page; email: string; about: string; step: Step; moved: number; fresh: boolean; pictures: number; talk: Word[] }
/** The same on the desk of the office. */
export interface Filed extends Omit<Sent, 'fresh'> { name: string | null; user: string | null; keeper: string }

/** Which picture this is, by its first bytes, whatever its name says. */
export function pictureType(b: Uint8Array): 'image/webp' | 'image/jpeg' | 'image/png' | undefined {
  const has = (at: number, ...x: number[]): boolean => x.every((v, i) => b[at + i] === v);
  if (has(0, 0x52, 0x49, 0x46, 0x46) && has(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  if (has(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  return has(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) ? 'image/png' : undefined;
}
