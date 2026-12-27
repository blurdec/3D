/* The help articles. The ones in help/articles.json come with the site, and the office can change, hide or add to them
 * without a new version. The page, the office and the server read this file. */
import { line } from './card';
import { lines } from './feedback';

export const TOPICS = { start: 'เริ่มต้น', timer: 'จับเวลา', pal: 'คู่หู', isle: 'เกาะ', phone: 'มือถือ', safe: 'บัญชี', fix: 'แก้ปัญหา' } as const;
export type Topic = keyof typeof TOPICS;
const isTopic = (v: unknown): v is Topic => typeof v === 'string' && Object.hasOwn(TOPICS, v);
/** What an article can open. */
export const DOORS = {
  tour: 'พาเที่ยวเกาะ', times: 'ตั้งเวลา', sounds: 'เสียง', stats: 'สถิติ', plan: 'สมุดงาน', pal: 'คู่หู', closet: 'ตู้เสื้อผ้า', shop: 'ร้านค้า', garden: 'สวน', build: 'แต่งเกาะ', places: 'แผนที่',
  friends: 'เพื่อน', letters: 'จดหมาย', paper: 'หนังสือพิมพ์', board: 'กระดานไอเดีย', bell: 'กล่องแจ้งเตือน', me: 'บัตรของฉัน', prefs: 'ตั้งค่า', wait: 'ลงชื่อรอแอป', trials: 'ของทดลอง', daily: 'รางวัลรายวัน', club: 'Shell Club',
} as const;
export type Door = keyof typeof DOORS;

export interface Words { title: string; body: string }
export interface Article { id: string; topic: Topic; th: Words; en?: Words; go?: Door; /** More words people look for. */ also?: string; /** Among the questions people ask most. */ often?: true; /** Kept, but not shown. */ off?: true }
/** Something the office wrote, as the server keeps it. */
export interface Kept<T = Article> { rev: number; at: number; page: T }

export const ROOM = { title: 80, body: 3000, also: 200, most: 120 } as const;
export const readWords = (v: unknown): Words | undefined => { const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, title = line(o.title, ROOM.title), body = lines(o.body, ROOM.body); return title && body ? { title, body } : undefined; };
/** Takes an article that is whole, or nothing. */
export function readArticle(v: unknown): Article | undefined {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, th = readWords(o.th), en = readWords(o.en), also = line(o.also, ROOM.also);
  if (typeof o.id !== 'string' || !/^[a-z][a-z0-9-]{1,23}$/.test(o.id) || !isTopic(o.topic) || !th) return undefined;
  return { id: o.id, topic: o.topic, th, ...(en && { en }), ...(typeof o.go === 'string' && Object.hasOwn(DOORS, o.go) && { go: o.go as Door }), ...(also && { also }), ...(o.often === true && { often: true as const }), ...(o.off === true && { off: true as const }) };
}
/** What the site brings, with what the office wrote in its place or after it. */
export function shelve<T extends { id: string }>(file: readonly T[], office: readonly T[]): T[] {
  const by = new Map(office.map((a) => [a.id, a]));
  return [...file.map((a) => by.get(a.id) ?? a), ...office.filter((a) => !file.some((f) => f.id === a.id))];
}
export const wordsIn = (a: { th: Words; en?: Words }, english: boolean): Words => (english && a.en) || a.th;

const plain = (s: string): string => s.normalize('NFC').toLowerCase().replace(/[“”"'’]/g, '');
/** Articles with every word that was typed. The ones that have it in the title come first. Thai is written without spaces, so parts of words count. */
export function seek(all: readonly Article[], text: string, english: boolean): Article[] {
  const asked = plain(text).split(/\s+/).filter(Boolean);
  if (!asked.length) return [];
  return all.flatMap((a, i): (readonly [Article, number])[] => {
    const w = wordsIn(a, english), places = [w.title, a.also ?? '', w.body].map(plain);
    const at = asked.map((x) => places.findIndex((p) => p.includes(x)));
    return at.includes(-1) ? [] : [[a, at.reduce((sum, n) => sum + n, 0) * 1000 + i]];
  }).sort((x, y) => x[1] - y[1]).map(([a]) => a);
}

export interface Block { kind: 'p' | 'ul' | 'ol'; lines: string[] }
/** Paragraphs, and lists of lines that begin with "- " or a number. */
export function blocks(body: string): Block[] {
  const out: Block[] = [];
  for (const row of body.split('\n')) {
    const kind = /^- /.test(row) ? 'ul' : /^\d+\. /.test(row) ? 'ol' : 'p', last = out.at(-1), text = kind === 'p' ? row : row.replace(/^(-|\d+\.) /, '');
    if (!row) { out.push({ kind: 'p', lines: [] }); continue; }
    if (last?.lines.length && last.kind === kind && kind !== 'p') last.lines.push(text); else out.push({ kind, lines: [text] });
  }
  return out.filter((b) => b.lines.length);
}
