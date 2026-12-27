import { reminders } from './study-tools';
/*
 * The notification box: what happened on the island and around it, worked out from what is kept already, so nothing
 * is written down twice. Only four small things are remembered: when everything was last read, what was read since,
 * what was cleared away, and which kinds someone does not want to hear about. No page and no server here.
 */
import type { Told } from './board';
import { RATES } from './economy';
import { STEPS } from './ideas';
import { wordsIn } from './help';
import type { Update } from './road';
import { growth } from './recap';
import type { Save } from './save';
import { FESTIVALS, type Fest } from './seasons';
import type { Notice } from './site';
import { isStamp, stamp$ } from './stamps';
import { dayKey, daysOf, long } from './stats';
import { get, put, under, type Things } from './things';

/** `quiet` ones are listed but never counted: the end of a round has said so already. */
export const BELLS = {
  isle: { name: 'ของใหม่บนเกาะ', say: 'สิ่งที่ปลดล็อก และตราในพาสปอร์ต' },
  reply: { name: 'คำตอบจากเรา', say: 'เรื่องที่ส่งมา และไอเดียที่ติดตาม' },
  friend: { name: 'เพื่อนและจดหมาย', say: 'คำขอเป็นเพื่อน โปสการ์ด และสมุดเยี่ยม' },
  news: { name: 'ข่าวอัปเดต', say: 'เว็บมีอะไรใหม่ และแก้อะไรไปแล้ว' },
  fest: { name: 'เทศกาลและประกาศ', say: 'งานที่เริ่มแล้ว และเวลาปิดปรับปรุง' },
  study: { name: 'เตือนเรื่องเรียน', say: 'คาบใกล้เริ่ม งานถึงกำหนด และวันสอบ' },
  round: { name: 'สรุปรอบโฟกัส', say: 'รวมเป็นวันละบรรทัด ไม่นับเป็นเรื่องใหม่', quiet: true },
} as const satisfies Record<string, { name: string; say: string; quiet?: true }>;
export type Bell = keyof typeof BELLS;
export const BELL_IDS = Object.keys(BELLS) as Bell[];

/** What it opens: a window, or an idea by its name. */
export type Goes = 'plan' | 'passport' | 'places' | 'tell' | 'friends' | 'letters' | 'updates' | 'feast' | 'stats' | 'me' | 'club' | 'club:gifts' | /** Takes the welcome present, right there. */ 'hello' | `idea:${string}`;
export interface Ring {
  id: string; kind: Bell; title: string; body: string; /** `mark:bridge`, `stamp:h10`, or one of the pictures in road.ts as `art:board`. */ art: string; goes?: Goes;
  /** Nothing for what is still waiting. */ at?: number;
  /** Counts as read once everything was read after this moment. Without it only by itself. */ until?: number;
  /** A present that was not taken yet. It stays when the box is emptied or the kind is turned off. */ keep?: true;
  /** Another tile in the bag has the number already. */ twice?: true;
}
export interface Sources {
  save: Pick<Save, 'rounds' | 'log' | 'things'>; updates: readonly Update[]; notices: readonly Notice[]; fest?: Fest | undefined;
  /** How many of my letters have an answer, and which ideas moved. */ answers: number; ideas: readonly Told[];
  asks: readonly { name: string }[]; mail: number; notes: number; /** The welcome present: waiting in this account, or for whoever opens one. */ hello?: 'take' | 'join' | undefined; english: boolean;
  /** From Shell Club: presents that were not opened yet, and rewards that wait to be taken. */ club?: { gifts: readonly { id: string; title: string }[]; ready: number; day: string } | undefined;
}

const SEEN = 'bell:seen', READ = 'bell:read', OFF = 'bell:off', GONE = 'bell:gone', KEPT = 80, DAY = 86_400_000;
const noon = (day: string): number => new Date(`${day}T12:00:00`).getTime(), night = (day: string): number => new Date(`${day}T23:59:59`).getTime();
const names = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
export const offBells = (all: Things): ReadonlySet<Bell> => new Set(names(get(all, OFF)).filter((k): k is Bell => Object.hasOwn(BELLS, k)));
export const turnBell = (all: Things, kind: Bell, on: boolean, now: number): Things => { const off = new Set(offBells(all)); if (on) off.delete(kind); else off.add(kind); return put(all, OFF, [...off], now); };

/** When the box was last emptied, and what was in it then that a moment alone cannot tell. */
function goneOf(all: Things): { t: number; ids: readonly string[] } | undefined {
  const v = get(all, GONE) as { t?: unknown; ids?: unknown } | undefined;
  return v && typeof v === 'object' && typeof v.t === 'number' ? { t: v.t, ids: names(v.ids) } : undefined;
}
export const isCleared = (all: Things): boolean => !!goneOf(all);
/** Empties the box. Nothing is lost: a letter still waits in the letter box, and everything here can be worked out again. */
export const clearAll = (all: Things, list: readonly Ring[], now: number): Things => put(readAll(all, list, now), GONE, { t: now, ids: [...new Set([...(goneOf(all)?.ids ?? []).slice(-KEPT / 2), ...later(list, now)])].slice(-KEPT) }, now);
/** Puts back what was cleared away, already read. */
export const bringBack = (all: Things, now: number): Things => (isCleared(all) ? put(all, GONE, null, now) : all);

/** Everything of the last sixty days that is not turned off or cleared away. What still waits comes first, then the newest. */
export function rings(s: Sources, now: number): Ring[] {
  const out: Ring[] = [], off = offBells(s.save.things), today = dayKey(now), add = (r: Ring): void => { if (r.keep || !off.has(r.kind) && (r.at === undefined || (r.at > now - 60 * DAY && dayKey(r.at) <= today))) out.push(r); };
  const upcoming = reminders(s.save.things,now);
  if (upcoming) {
    const { lessons, overdue, exams, key } = upcoming;
    if (lessons.length || overdue.length || exams.length) {
      const parts = [lessons.length ? `คาบใกล้เริ่ม ${lessons.length}` : '', overdue.length ? `งานถึงกำหนด ${overdue.length}` : '', exams.length ? `สอบใกล้ถึง ${exams.length}` : ''].filter(Boolean);
      add({id:`study:${key}:${lessons[0]?.start.replace(':','')??'day'}`,kind:'study',title:'เตือนเรื่องเรียน',body:parts.join(' · '),art:'art:board',goes:'plan'});
    }
  }
  if (s.hello === 'take') add({ id: 'hello:take', kind: 'fest', title: `ของขวัญต้อนรับ ${RATES.hello} เปลือกหอย`, body: 'ขอบคุณที่มาอยู่ด้วยกัน แตะเพื่อรับเลย', art: 'art:present', goes: 'hello', keep: true });
  if (s.hello === 'join') add({ id: 'hello:join', kind: 'fest', title: `สมัครครั้งแรก รับ ${RATES.hello} เปลือกหอย`, body: 'เข้าสู่ระบบด้วย Google แล้วกลับมารับที่กล่องนี้', art: 'art:present', goes: 'me' });
  for (const g of s.club?.gifts ?? []) add({ id: `gift:${g.id}`, kind: 'fest', title: g.title, body: 'ของขวัญจากทีมเกาะ รออยู่ใน Shell Club', art: 'art:present', goes: 'club:gifts', twice: true });
  if (s.club?.ready) add({ id: `club:${s.club.day}`, kind: 'isle', title: `มีรางวัลรอรับ ${s.club.ready} อย่าง`, body: 'แวะไปรับได้ที่ Shell Club', art: 'art:shell', goes: 'club', twice: true });
  if (s.answers) add({ id: `answer:${s.answers}`, kind: 'reply', title: 'มีคำตอบจากคนทำเกาะ', body: `${s.answers} เรื่องรอให้เปิดอ่าน`, art: 'art:postbox', goes: 'tell', twice: true });
  for (const i of s.ideas) add({ id: `idea:${i.id}:${i.step}`, kind: 'reply', title: i.title, body: `ไอเดียที่ติดตาม: ${STEPS[i.step]}`, art: 'art:board', goes: `idea:${i.id}`, twice: true });
  if (s.asks.length) add({ id: `asks:${s.asks.length}`, kind: 'friend', title: s.asks.length === 1 ? `${s.asks[0]!.name} อยากเป็นเพื่อนด้วย` : `มีคนขอเป็นเพื่อน ${s.asks.length} คน`, body: 'เปิดดูแล้วเลือกว่าจะรับไหม', art: 'art:friends', goes: 'friends', twice: true });
  if (s.mail) add({ id: `mail:${s.mail}`, kind: 'friend', title: `มีจดหมายใหม่ ${s.mail} ฉบับ`, body: 'รออยู่ในกล่องจดหมาย', art: 'art:mail', goes: 'letters', twice: true });
  if (s.notes) add({ id: `notes:${s.notes}`, kind: 'friend', title: 'มีคนเขียนสมุดเยี่ยม', body: `${s.notes} ข้อความใหม่จากเพื่อน`, art: 'art:diary', goes: 'friends', twice: true });
  if (s.fest) add({ id: `fest:${s.fest.id}:${s.fest.year}`, kind: 'fest', title: `${FESTIVALS[s.fest.id].name}มาถึงแล้ว`, body: FESTIVALS[s.fest.id].say, art: 'art:present', goes: 'feast', at: s.fest.from });
  for (const n of s.notices) { const w = (s.english && n.en) || n; add({ id: `note:${n.id}`, kind: 'fest', title: w.title, body: w.body, art: 'art:kiosk', at: noon(n.from), until: night(n.from) }); }
  // An update has a day and no hour. Whoever read everything that morning still hears about the evening.
  for (const u of s.updates) { const w = wordsIn(u, s.english); add({ id: `news:${u.id}`, kind: 'news', title: w.title, body: w.body.replace(/\n/g, ' ').replace(/(^| )- /g, '$1'), art: `art:${u.art}`, goes: 'updates', at: noon(u.day), until: night(u.day) }); }
  for (const u of growth(s.save)) if (u.on) add({ id: `isle:${u.id}`, kind: 'isle', title: `ปลดล็อก${u.name}`, body: `ได้มาตอนโฟกัสครบ ${u.at} รอบ`, art: `mark:${u.id}`, goes: 'places', at: u.on });
  for (const [id] of under(s.save.things, 'stamp:')) if (isStamp(id)) add({ id: `stamp:${id}`, kind: 'isle', title: `ได้ตรา “${stamp$(id).name}”`, body: stamp$(id).say, art: `stamp:${id}`, goes: 'passport', at: s.save.things[`stamp:${id}`]!.t, twice: true });
  for (const [day, d] of Object.entries(daysOf(s.save.log))) if (noon(day) > now - 8 * DAY) add({ id: `round:${day}`, kind: 'round', title: `โฟกัสครบ ${d.rounds} รอบ`, body: `รวม ${long(d.minutes)}`, art: 'art:alarm', goes: 'stats', at: s.save.log.findLast((e) => dayKey(e.at) === day)?.at ?? noon(day) });
  const gone = goneOf(s.save.things);
  return out.filter((r) => r.keep || !gone || (!gone.ids.includes(r.id) && (r.until ?? r.at ?? Infinity) > gone.t)).sort((a, b) => (b.at ?? Infinity) - (a.at ?? Infinity) || 0);
}

/** Has this one been read? Before the box was ever used, nothing older than the last round is new. */
export function unread(all: Things, r: Ring): boolean {
  if ('quiet' in BELLS[r.kind]) return false;
  const seen = get(all, SEEN), read = names(get(all, READ));
  return !read.includes(r.id) && (typeof seen !== 'number' || (r.until ?? r.at ?? Infinity) > seen);
}
export const readOne = (all: Things, id: string, now: number): Things => { const read = names(get(all, READ)); return read.includes(id) ? all : put(all, READ, [...read, id].slice(-KEPT), now); };
/** What still waits, or belongs to a day that is not over, has to be remembered by name. */
const later = (list: readonly Ring[], now: number): string[] => list.filter((r) => (r.until ?? r.at ?? Infinity) > now).map((r) => r.id).slice(-KEPT);
export const readAll = (all: Things, list: readonly Ring[], now: number): Things => put(put(all, SEEN, now, now), READ, later(list, now), now);
/** The first time: a new island begins with an empty box, and an old one only hears what came after its last round. */
export function firstTime(save: Pick<Save, 'rounds' | 'log' | 'things'>, list: readonly Ring[], now: number): Things | undefined {
  if (get(save.things, SEEN) !== undefined) return undefined;
  if (!save.rounds) return readAll(save.things, list, now);
  return put(save.things, SEEN, Math.min(now, Math.max(0, save.log.at(-1)?.at ?? now, ...list.flatMap((r) => (r.kind === 'isle' ? r.at ?? 0 : 0)))), now);
}
