/*
 * The passport: thirty stamps for things someone really did. Each stamp counts moments, and is earned at the
 * one that makes the number whole, so rounds from before there was a passport count too. An earned stamp is
 * written down as `stamp:<id>` and stays, whatever is changed later. The ones that pay shells pay through
 * economy.ts, from the rounds alone. Days never have to be in a row. No page here.
 */
import { booksOf } from './books';
import type { Species } from './card';
import { leaves } from './diary';
import { RATES } from './economy';
import { jobsOf, noon } from './jobs';
import { LEVELS } from './pal';
import { bakedOf, cropsOf } from './purse';
import type { Save } from './save';
import { dayKey } from './stats';
import { get, put, under, type Things } from './things';

export const PAGES = { hours: ['เวลาที่ตั้งใจ', ''], days: ['วันที่ได้อ่าน', 'นับรวมกันทุกวัน ไม่ต้องติดกัน'], island: ['เกาะของเรา', ''], habits: ['เพื่อนและนิสัย', ''], books: ['สมุดและหนังสือ', ''] } as const;
export type Page = keyof typeof PAGES;
type Source = 'rounds' | 'hours' | 'days' | 'crops' | 'crosses' | 'bakes' | 'puts' | 'pals' | 'family' | 'dawns' | 'trios' | 'goals' | 'weeks' | 'jobs' | 'books' | 'leaves';
export interface Stamp { page: Page; name: string; /** What it is for. */ say: string; of: Source; need: number; /** What is counted, for "3 จาก 10 ชั่วโมง". */ unit: string }
const s = (page: Page, name: string, say: string, of: Source, need: number, unit: string): Stamp => ({ page, name, say, of, need, unit });
export const STAMPS = {
  h10: s('hours', 'สิบชั่วโมงแรก', 'โฟกัสรวมครบ 10 ชั่วโมง', 'hours', 10, 'ชั่วโมง##n'), h50: s('hours', 'ห้าสิบชั่วโมง', 'โฟกัสรวมครบ 50 ชั่วโมง', 'hours', 50, 'ชั่วโมง##n'), h100: s('hours', 'ร้อยชั่วโมง', 'โฟกัสรวมครบ 100 ชั่วโมง', 'hours', 100, 'ชั่วโมง##n'),
  h250: s('hours', 'สองร้อยห้าสิบ', 'โฟกัสรวมครบ 250 ชั่วโมง', 'hours', 250, 'ชั่วโมง##n'), h500: s('hours', 'ห้าร้อยชั่วโมง', 'โฟกัสรวมครบ 500 ชั่วโมง', 'hours', 500, 'ชั่วโมง##n'), h1000: s('hours', 'พันชั่วโมง', 'โฟกัสรวมครบ 1,000 ชั่วโมง', 'hours', 1000, 'ชั่วโมง##n'),
  first: s('days', 'รอบแรก', 'โฟกัสครบรอบแรกบนเกาะนี้', 'rounds', 1, 'รอบ##n'), d7: s('days', 'เจ็ดวัน', 'มีรอบโฟกัสครบ 7 วัน', 'days', 7, 'วัน##n'), d30: s('days', 'สามสิบวัน', 'มีรอบโฟกัสครบ 30 วัน', 'days', 30, 'วัน##n'),
  d100: s('days', 'ร้อยวัน', 'มีรอบโฟกัสครบ 100 วัน', 'days', 100, 'วัน##n'), d200: s('days', 'สองร้อยวัน', 'มีรอบโฟกัสครบ 200 วัน', 'days', 200, 'วัน##n'), d365: s('days', 'หนึ่งปีเต็ม', 'มีรอบโฟกัสครบ 365 วัน', 'days', 365, 'วัน##n'),
  village: s('island', 'หมู่บ้านเล็ก', 'เกาะโตเป็นหมู่บ้าน ตอนครบ 40 รอบ', 'rounds', 40, 'รอบ##n'), castle: s('island', 'ปราสาทบนเนิน', 'สร้างปราสาทเสร็จ ตอนครบ 250 รอบ', 'rounds', 250, 'รอบ##n'), harvest: s('island', 'เก็บเกี่ยวครั้งแรก', 'ปลูกเองและเก็บด้วยตัวเอง', 'crops', 1, 'ชนิด##n'),
  hybrid: s('island', 'พันธุ์ใหม่', 'ผสมดอกไม้จนได้พันธุ์ใหม่', 'crosses', 1, 'พันธุ์##n'), oven: s('island', 'เตาอุ่นแล้ว', 'อบขนมจานแรกที่เบเกอรี่', 'bakes', 1, 'สูตร##n'), decor: s('island', 'นักแต่งเกาะ', 'วางของบนเกาะครบ 10 ชิ้น', 'puts', 10, 'ชิ้น##n'),
  six: s('habits', 'รู้จักครบทุกตัว', 'โฟกัสกับเพื่อนครบทั้งหกตัว', 'pals', 6, 'ตัว##n'), family: s('habits', 'เหมือนครอบครัว', 'โฟกัสกับเพื่อนตัวเดียวครบ 25 ชั่วโมง', 'family', 25, 'ชั่วโมง##n'), dawn: s('habits', 'เช้าตรู่', 'จบรอบโฟกัสก่อนแปดโมงเช้า', 'dawns', 1, 'วัน##n'),
  trio: s('habits', 'สามวิชาในวันเดียว', 'อ่านสามวิชาภายในวันเดียวกัน', 'trios', 1, 'วัน##n'), goal: s('habits', 'ถึงเป้าแล้ว', 'ครบเป้าหมายรายวันครั้งแรก', 'goals', 1, 'ครั้ง##n'), weeks: s('habits', 'สี่สัปดาห์ที่ตั้งใจ', 'ครบเป้าหมายรายสัปดาห์ 4 ครั้ง', 'weeks', 4, 'ครั้ง##n'),
  job: s('books', 'งานแรกเสร็จ', 'ทำงานในสมุดงานเสร็จชิ้นแรก', 'jobs', 1, 'งาน##n'), jobs: s('books', 'ห้าสิบงาน', 'ทำงานเสร็จครบ 50 งาน', 'jobs', 50, 'งาน##n'), book: s('books', 'จบเล่มแรก', 'อ่านหนังสือจบหนึ่งเล่ม', 'books', 1, 'เล่ม##n'),
  shelf: s('books', 'สิบสองเล่ม', 'อ่านหนังสือจบครบ 12 เล่ม', 'books', 12, 'เล่ม##n'), diary: s('books', 'เจ็ดหน้าแรก', 'เขียนไดอารี่ครบ 7 วัน', 'leaves', 7, 'หน้า##n'), diaries: s('books', 'ไดอารี่ทั้งเดือน', 'เขียนไดอารี่ครบ 30 วัน', 'leaves', 30, 'หน้า##n'),
} as const satisfies Record<string, Stamp>;
export type StampId = keyof typeof STAMPS;
export const STAMP_IDS = Object.keys(STAMPS) as StampId[];
export const isStamp = (v: string): v is StampId => Object.hasOwn(STAMPS, v);
export const stamp$ = (id: StampId): Stamp => STAMPS[id];
/** The shells that come with it, if any. */
export const paysFor = (id: StampId): number => { const { of, need } = stamp$(id); return of === 'hours' || of === 'days' ? RATES[of][String(need)] ?? 0 : 0; };

/** When each thing of a kind was done, oldest first. */
type Moments = Record<Source, number[]>;
function moments(save: Pick<Save, 'log' | 'things' | 'rounds' | 'pals'>, now: number): Moments {
  const { log, things, pals } = save, out: Moments = { rounds: [], hours: [], days: [], crops: [], crosses: [], bakes: [], puts: [], pals: [], family: [], dawns: [], trios: [], goals: [], weeks: [], jobs: [], books: [], leaves: [] };
  // Rounds from before they were written down one by one: only their number is known.
  for (let i = save.rounds - log.length; i > 0; i--) out.rounds.push(log[0]?.at ?? now);
  const bond: Partial<Record<Species, number>> = {}, close = LEVELS.find((l) => l.name === 'เหมือนครอบครัว')!.min / 60;
  let i = 0, who: Species = 'cat', sum = 0, last = '', subs = new Set<string>(), dawn = false;
  for (const e of log) {
    while (i < pals.since.length && pals.since[i]![0] <= e.at) who = pals.since[i++]![1];
    const day = dayKey(e.at);
    out.rounds.push(e.at);
    if (day !== last) { last = day; subs = new Set(); dawn = false; out.days.push(e.at); }
    for (sum += e.min; sum >= (out.hours.length + 1) * 60;) out.hours.push(e.at);
    if (!bond[who]) out.pals.push(e.at);
    bond[who] = (bond[who] ?? 0) + e.min;
    while (out.family.length < close && bond[who]! >= (out.family.length + 1) * 60) out.family.push(e.at);
    if (e.sub && !subs.has(e.sub)) { subs.add(e.sub); if (subs.size === 3) out.trios.push(e.at); }
    if (!dawn && !e.vague) { const h = new Date(e.at).getHours(); if (h >= 4 && h < 8) { dawn = true; out.dawns.push(e.at); } }
  }
  for (const c of cropsOf(things).values()) out.crops.push(c.at);
  for (const c of bakedOf(things).values()) out.bakes.push(c.at);
  for (const [name, x] of Object.entries(things)) {
    if (x.v === null) continue;
    if (name.startsWith('cross:')) out.crosses.push(x.t);
    else if (name.startsWith('put:') && !name.startsWith('put:bed')) out.puts.push(x.t);
    else if (name.startsWith('won:day:')) out.goals.push(x.t);
    else if (name.startsWith('won:week:')) out.weeks.push(x.t);
  }
  for (const j of jobsOf(things)) { if (j.every.length) for (const d of j.days) out.jobs.push(d * 86_400_000); else if (j.done) out.jobs.push(j.done); }
  for (const b of booksOf(things)) if (b.done) out.books.push(b.done);
  for (const day of leaves(things).keys()) out.leaves.push(noon(day).getTime());
  for (const list of Object.values(out)) list.sort((a, b) => a - b);
  return out;
}

export interface Mark { id: StampId; /** When it was earned. */ at?: number; /** Not looked at yet. */ fresh: boolean; have: number }
const NAME = 'stamp:';
const kept = (all: Things, id: StampId): { at: number; fresh: boolean } | undefined => { const v = get(all, NAME + id) as { at?: unknown; n?: unknown } | undefined; return v && typeof v.at === 'number' ? { at: v.at, fresh: v.n === 1 } : undefined; };
/** Every stamp in order: the ones earned, and how far along the others are. */
export function marks(save: Pick<Save, 'log' | 'things' | 'rounds' | 'pals'>, now: number): Mark[] {
  const m = moments(save, now);
  return STAMP_IDS.map((id) => {
    const { of, need } = stamp$(id), k = kept(save.things, id), at = k?.at ?? m[of][need - 1];
    return { id, ...(at !== undefined && { at: Math.min(at, now) }), fresh: k ? k.fresh : at !== undefined, have: at === undefined ? Math.min(need, m[of].length) : need };
  });
}
/** Write down the stamps that were just earned. Nothing when there are none. */
export function press(save: Pick<Save, 'log' | 'things' | 'rounds' | 'pals'>, now: number): { things: Things; got: StampId[] } | undefined {
  const got = marks(save, now).filter((k) => k.at !== undefined && !kept(save.things, k.id));
  return got.length ? { things: got.reduce((all, k) => put(all, NAME + k.id, { at: k.at, n: 1 }, now), save.things), got: got.map((k) => k.id) } : undefined;
}
export const unseen = (all: Things): number => under(all, NAME).filter(([, v]) => (v as { n?: unknown }).n === 1).length;
/** The passport was opened. */
export const seen = (all: Things, now: number): Things => STAMP_IDS.reduce((t, id) => { const k = kept(t, id); return k?.fresh ? put(t, NAME + id, { at: k.at }, now) : t; }, all);
