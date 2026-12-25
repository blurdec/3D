/* The idea board: what an idea can be about, how far one has come, and how much fits on it. The window (ui/board.ts),
 * the server (worker/ideas.ts) and the office go by this. Everyone can read the board, so nothing private belongs here. */
import { line } from './card';
import { lines } from './feedback';
import { PLANT_IDS } from './plants';

export const ABOUT = { idea: 'ฟีเจอร์', look: 'หน้าตา', animal: 'สัตว์', building: 'อาคาร', other: 'เรื่องอื่น' } as const;
export type About = keyof typeof ABOUT;
export const isAbout = (v: unknown): v is About => typeof v === 'string' && Object.hasOwn(ABOUT, v);

/** The road from a thought to something on the island. The plan (road.ts) has the same five. */
export const STAGES = { look: 'กำลังพิจารณา', plan: 'อยู่ในแผน', doing: 'กำลังทำ', test: 'กำลังทดสอบ', done: 'เสร็จแล้ว' } as const;
export type Stage = keyof typeof STAGES;
export const isStage = (v: unknown): v is Stage => typeof v === 'string' && Object.hasOwn(STAGES, v);
export const STEPS = { open: 'รอเสียงจากทุกคน', ...STAGES, shut: 'ยังไม่ทำ' } as const;
export type Step = keyof typeof STEPS;
export const isStep = (v: unknown): v is Step => typeof v === 'string' && Object.hasOwn(STEPS, v);

export const SORTS = { top: 'ยอดนิยม', new: 'ใหม่สุด', moved: 'เพิ่งขยับ' } as const;
export type Sort = keyof typeof SORTS;
export const isSort = (v: unknown): v is Sort => typeof v === 'string' && Object.hasOwn(SORTS, v);

export const ROOM = { title: 80, text: 1200, say: 500, page: 20, words: 200 } as const;

export interface Idea {
  id: string; at: number; kind: About | 'team'; title: string; text: string; votes: number; words: number; step: Step; moved: number;
  /** Only when whoever wrote it wanted that. */
  name?: string; pinned?: true; own?: true;
  /** Do I want it too, and do I hear about it? */
  want?: true; follow?: true;
  /** Something happened to it since I last looked. */
  fresh?: true;
  /** The one it was put together with. */
  same?: string;
}
export interface Word { id: number; at: number; text: string; name?: string; team?: true; own?: true }
/** What the office sees besides. */
export interface Tended extends Idea { who: string; muted: boolean; talk: Word[] }

/** An address or a phone number. Everyone can read the board, so neither goes on it. */
export const isPrivate = (text: string): boolean => /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text) || /(?<!\d)(?:\+?66|0)[\s-]?\d(?:[\s-]?\d){7,8}(?!\d)/.test(text);

export interface Put { kind: About; title: string; text: string; named: boolean }
export type Wrong = 'kind' | 'title' | 'text' | 'private';
/** What someone wants to pin up, or what is wrong with it. */
export function readIdea(v: Record<string, unknown>): Put | Wrong {
  const title = line(v.title, ROOM.title), text = lines(v.text, ROOM.text);
  if (!isAbout(v.kind)) return 'kind';
  if (title.length < 4) return 'title';
  if (text.length < 5) return 'text';
  if (isPrivate(`${title}\n${text}`)) return 'private';
  return { kind: v.kind, title, text, named: v.named === true };
}

const GROWS = [3, 10, 30] as const;
/** Every idea is a plant that grows with each person who wants it. Which plant it is stays the same. */
export function plantOf(idea: Pick<Idea, 'id' | 'votes'>): string {
  const n = GROWS.filter((g) => idea.votes >= g).length, plant = PLANT_IDS[[...idea.id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 9973, 7) % PLANT_IDS.length]!;
  return n === 0 ? 'sprout' : `${plant}_${n - 1}`;
}
/** The words of a title that say something, to look for the same idea with. Thai has no spaces between words, and what the browser does not know as a word falls into crumbs, which are put together again. */
export function wordsOf(title: string): string[] {
  const all = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(title)].filter((s) => s.isWordLike).map((s) => s.segment) : title.split(/\s+/);
  const out: string[] = [];
  let crumbs = '';
  for (const w of [...all.map((x) => x.toLowerCase()), '']) {
    if (w && w.length <= 2 && !COMMON.test(w)) { crumbs += w; continue; }
    if (crumbs.length > 2) out.push(crumbs);
    crumbs = ''; if (w.length > 2 && !COMMON.test(w)) out.push(w);
  }
  return [...new Set(out)].slice(0, 6);
}
/** Not texts of ours but words others write, so they stay as they are in English too. */
const COMMON = /^(?:อยาก|อยากได้|อยากให้|ขอให้|เพิ่ม|แบบ|ด้วย|ได้|ให้|มี|ใน|บน|ของ|และ|หรือ|เป็น|ที่|ไหม|กับ|ทั้ง|รวม|ถึง|ตาม|จาก|แล้ว|เลย|เกาะ|the|island|and|for|add|more|with|want|please)$/;
