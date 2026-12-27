/*
 * What comes by itself. A butterfly visits when a round ends at the right moment, and the sea leaves something on
 * the beach on every day with an hour of focus. Both follow from the rounds alone, so rounds from before count too
 * and every device agrees. The first of each kind is written down as `find:<id>`, and stays whatever changes later.
 * No page and no Three.js here.
 */
import type { Entry } from './save';
import { current, oddsFor } from './seasons';
import { dayKey } from './stats';
import { get, put, under, type Things } from './things';
import { kindAt, type Kind } from './weather';

/** The moment a round ended. */
interface Moment { hour: number; sky: Kind; feast: boolean; min: number }
interface Fly { name: string; say: string; /** When it visits. */ when: string; tone: string; comes: (m: Moment) => boolean }
export const FLIES = {
  lemon: { name: 'ผีเสื้อเลมอน', say: 'ตัวแรกที่กล้าบินมาใกล้', when: 'จบรอบโฟกัสรอบไหนก็ได้', tone: '#ffe08f', comes: () => true },
  dawn: { name: 'ผีเสื้ออรุณ', say: 'ปีกสีเดียวกับฟ้าตอนเช้า', when: 'จบรอบช่วงตีห้าถึงเก้าโมงเช้า', tone: '#ffc4b0', comes: ({ hour }) => hour >= 5 && hour < 9 },
  meadow: { name: 'ผีเสื้อทุ่งหญ้า', say: 'ชอบแดดและลมอ่อนๆ', when: 'จบรอบตอนกลางวันที่แดดออก', tone: '#c4e6a4', comes: ({ hour, sky }) => sky === 'sunny' && hour >= 9 && hour < 16 },
  dusk: { name: 'ผีเสื้อยามเย็น', say: 'มาพร้อมแสงสุดท้ายของวัน', when: 'จบรอบช่วงสี่โมงเย็นถึงหนึ่งทุ่ม', tone: '#ffb08f', comes: ({ hour }) => hour >= 16 && hour < 19 },
  moon: { name: 'ผีเสื้อพระจันทร์', say: 'จุดบนปีกเรืองแสงในความมืด', when: 'จบรอบหลังหนึ่งทุ่ม', tone: '#c9c2fb', comes: ({ hour }) => hour >= 19 },
  cloud: { name: 'ผีเสื้อปุยเมฆ', say: 'ปีกฟูเหมือนก้อนเมฆ', when: 'จบรอบตอนฟ้ามีเมฆ', tone: '#e6eefb', comes: ({ sky }) => sky === 'cloudy' },
  rain: { name: 'ผีเสื้อหยาดฝน', say: 'หลบฝนใต้ใบไม้ แล้วแวะมาดูคุณ', when: 'จบรอบตอนฝนตกบนเกาะ', tone: '#a9d3f4', comes: ({ sky }) => sky === 'rainy' },
  snow: { name: 'ผีเสื้อเกล็ดหิมะ', say: 'ไม่ละลาย แค่ขี้หนาว', when: 'จบรอบตอนหิมะตกบนเกาะ', tone: '#d5f1ff', comes: ({ sky }) => sky === 'snowy' },
  feast: { name: 'ผีเสื้อเทศกาล', say: 'ไปทุกงานที่มีขนม', when: 'จบรอบในช่วงเทศกาลไหนก็ได้', tone: '#ffb9d2', comes: ({ feast }) => feast },
  scholar: { name: 'ผีเสื้อนักอ่าน', say: 'ลายปีกเหมือนหน้าหนังสือที่เปิดอยู่', when: 'จบรอบที่ยาว 50 นาทีขึ้นไป', tone: '#f3dcb8', comes: ({ min }) => min >= 50 },
} as const satisfies Record<string, Fly>;
export type FlyId = keyof typeof FLIES;
export const FLY_IDS = Object.keys(FLIES) as FlyId[];

interface Drift { name: string; say: string; /** Days in a hundred that bring it. */ odds: number }
export const SEA = {
  scallop: { name: 'หอยพัด', say: 'กางออกแล้วเหมือนพัดจริงๆ', odds: 14 },
  spire: { name: 'หอยเจดีย์', say: 'เวียนขึ้นไปเก้าชั้น', odds: 14 },
  cowrie: { name: 'หอยเบี้ย', say: 'ลายจุดไม่ซ้ำกันสักตัว', odds: 14 },
  star: { name: 'ดาวทะเล', say: 'ห้าแฉก ยิ้มทุกแฉก', odds: 14 },
  dollar: { name: 'เหรียญทะเล', say: 'มีดอกไม้ห้ากลีบอยู่ตรงกลาง', odds: 10 },
  coral: { name: 'กิ่งปะการัง', say: 'คลื่นขัดจนกิ่งมน', odds: 10 },
  glass: { name: 'แก้วทะเล', say: 'เคยเป็นขวด ตอนนี้เป็นอัญมณี', odds: 10 },
  conch: { name: 'หอยสังข์', say: 'แนบหูแล้วได้ยินเสียงคลื่น', odds: 6 },
  nautilus: { name: 'หอยงวงช้าง', say: 'ขดได้พอดีราวกับวัดมา', odds: 4 },
  pearl: { name: 'ไข่มุก', say: 'นอนรออยู่ในเปลือกหอยเปิดอ้า', odds: 4 },
} as const satisfies Record<string, Drift>;
export type SeaId = keyof typeof SEA;
export const SEA_IDS = Object.keys(SEA) as SeaId[];
/** Minutes of focus in one day before the sea brings something. */
export const TIDE = 60;
export type FindId = FlyId | SeaId;
/** What its shape is called in finds.glb. */
export type FindShape = `fly_${FlyId}` | `sea_${SeaId}`;
export const isShape = (v: string): v is FindShape => /^(fly|sea)_/.test(v) && isFind(v.slice(4));
export const isFind = (v: string): v is FindId => Object.hasOwn(FLIES, v) || Object.hasOwn(SEA, v);
export const find$ = (id: FindId): { name: string; say: string } => (id in FLIES ? FLIES[id as FlyId] : SEA[id as SeaId]);
export const often = (id: SeaId): string => { const { odds } = SEA[id]; return odds > 12 ? 'พบบ่อย' : odds > 8 ? 'พบได้บ้าง' : 'หายาก'; };

/** The same kind for the same date, for everyone. */
export function bringsOn(day: string): SeaId {
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  let left = ((h >>> 0) / 2 ** 32) * 100;
  return SEA_IDS.find((id) => (left -= SEA[id].odds) < 0) ?? 'scallop';
}
/** How often each was seen, and the first time. */
export interface Seen { n: number; at: number }
export type Finds = ReadonlyMap<FindId, Seen>;
let last: { log: readonly Entry[]; things: Things; born: string | undefined; finds: Finds } | undefined;
export function findsOf({ log, things }: { log: readonly Entry[]; things: Things }, born?: string): Finds {
  if (last && last.log === log && last.things === things && last.born === born) return last.finds;
  const out = new Map<FindId, Seen>(), days = new Map<string, number>(), odds = oddsFor(born);
  const add = (id: FindId, at: number): void => { const s = out.get(id); out.set(id, s ? { n: s.n + 1, at: s.at } : { n: 1, at }); };
  for (const e of log) {
    const day = dayKey(e.at), was = days.get(day) ?? 0;
    days.set(day, was + e.min);
    if (was < TIDE && was + e.min >= TIDE) add(bringsOn(day), e.at);
    if (e.vague) { add('lemon', e.at); continue; }
    const m: Moment = { hour: new Date(e.at).getHours(), sky: kindAt(e.at, odds(e.at)), feast: current(e.at, born).length > 0, min: e.min };
    for (const id of FLY_IDS) if (FLIES[id].comes(m)) add(id, e.at);
  }
  for (const [id, v] of under(things, NAME)) { const at = (v as { at?: unknown } | undefined)?.at; if (isFind(id) && typeof at === 'number') out.set(id, { n: out.get(id)?.n ?? 1, at: Math.min(at, out.get(id)?.at ?? at) }); }
  last = { log, things, born, finds: out };
  return out;
}
const NAME = 'find:', SEEN = 'find:seen';
/** What turned up since the book was last looked at. */
export const freshFinds = (things: Things): FindId[] => { const at = things[SEEN]?.t ?? 0; return [...under(things, NAME)].flatMap(([id]) => (isFind(id) && things[NAME + id]!.t > at ? [id] : [])); };
export const looked = (things: Things, now: number): Things => put(things, SEEN, 1, now);
/** Write down what was found for the first time. Nothing when there is nothing new. */
export function note(save: { log: readonly Entry[]; things: Things }, now: number, born?: string): { things: Things; got: FindId[] } | undefined {
  const got = [...findsOf(save, born)].filter(([id]) => get(save.things, NAME + id) === undefined);
  return got.length ? { things: got.reduce((all, [id, { at }]) => put(all, NAME + id, { at }, now), save.things), got: got.map(([id]) => id) } : undefined;
}
