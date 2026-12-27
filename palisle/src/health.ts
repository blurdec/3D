/* Whether the site works, from what the server found when it tried each part. Nothing is ever said to be fine without a
 * recent try. Read the same way by the server, the page about it (status.ts) and the office. No page here. */
import { line } from './card';

export const PARTS = {
  files: { name: 'หน้าเว็บและเกาะ', say: 'เปิดเว็บ จับเวลา และดูเกาะ' },
  data: { name: 'ที่เก็บข้อมูล', say: 'บัญชี การบันทึกข้ามเครื่อง กลุ่ม และเพื่อน' },
  login: { name: 'ล็อกอินด้วย Google', say: 'เข้าสู่ระบบครั้งใหม่ คนที่ล็อกอินอยู่แล้วไม่กระทบ' },
  bell: { name: 'แจ้งเตือนตอนปิดเว็บ', say: 'บอกเมื่อครบรอบ แม้ปิดหน้าไปแล้ว' },
} as const;
export type Part = keyof typeof PARTS;
export const isPart = (v: unknown): v is Part => typeof v === 'string' && Object.hasOwn(PARTS, v);
export type Found = 'ok' | 'slow' | 'bad';
export type State = Found | 'off' | 'unknown';

/** The server tries every so many minutes. After a few missed tries nobody knows any more. */
export const EVERY = 5, OLD = 16 * 60_000, KEEP = 30;
export interface Day { day: string; ok: number; slow: number; bad: number }
export interface Told { part: Part; at: number; last: Found; days: readonly Day[] }
export interface Words { title: string; body: string }
/** What we wrote about something that went wrong. Without an `ended` it is still going on. */
export interface Incident extends Words { id: string; part: Part | ''; began: number; ended?: number; en?: Words }
export interface Health { now: number; parts: readonly Told[]; incidents: readonly Incident[]; off: readonly Part[] }

export const stateOf = (h: Health, part: Part): State => {
  const t = h.parts.find((p) => p.part === part);
  return h.off.includes(part) ? 'off' : !t || h.now - t.at > OLD ? 'unknown' : t.last;
};
/** All of it in one word: the worst thing there is to say. Something we closed on purpose is no trouble. */
export function overall(h: Health): Exclude<State, 'off'> {
  const all = (Object.keys(PARTS) as Part[]).map((p) => stateOf(h, p)).filter((s) => s !== 'off');
  if (all.includes('bad') || h.incidents.some((i) => !i.ended)) return 'bad';
  return all.includes('unknown') ? 'unknown' : all.includes('slow') ? 'slow' : 'ok';
}
/** One day of a part. A single failed try out of hundreds is not a bad day, but it is not a perfect one either. */
export function dayState(d: Day | undefined): Found | 'unknown' {
  const n = d ? d.ok + d.slow + d.bad : 0;
  return !d || !n ? 'unknown' : d.bad / n >= 0.05 ? 'bad' : d.bad || d.slow / n >= 0.2 ? 'slow' : 'ok';
}
/** How much of the time it answered, in percent with at most two digits after the point, never rounded up to 100. */
export function answered(days: readonly Day[]): number | undefined {
  let n = 0, bad = 0; for (const d of days) { n += d.ok + d.slow + d.bad; bad += d.bad; }
  return n ? Math.floor((10_000 * (n - bad)) / n) / 100 : undefined;
}

export const LONG = { title: 80, body: 600 } as const;
/** An incident someone wrote, or nothing when a part of it is missing. */
export function readIncident(v: unknown, now: number): Omit<Incident, 'id'> | undefined {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const words = (x: unknown): Words | undefined => { const w = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, title = line(w.title, LONG.title), body = line(w.body, LONG.body); return title && body ? { title, body } : undefined; };
  const w = words(o), en = words(o.en), time = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x > 1.7e12 && x <= now + 60_000;
  if (!w || !time(o.began) || (o.ended !== undefined && (!time(o.ended) || o.ended < o.began))) return;
  return { ...w, part: isPart(o.part) ? o.part : '', began: o.began, ...(typeof o.ended === 'number' && { ended: o.ended }), ...(en && { en }) };
}
