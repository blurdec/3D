/*
 * The island's newspaper. One comes out every Monday about the week before, for each week that had a round in it.
 * Every line is about something that really happened, worked out from the rounds and from what was written down,
 * so nothing here is kept and an old issue always says the same. No page here.
 */
import type { Species } from './card';
import { FLIES, findsOf, SEA } from './finds';
import { good$, stands } from './goods';
import { broughtBy, builtBy, KINDS, type Group } from './island';
import { LEVELS, nameOfPal, together, companion } from './pal';
import { plant$ } from './plants';
import { cropsOf } from './purse';
import { favourite, growth } from './recap';
import type { Save } from './save';
import { calendar, FESTIVALS, gotten } from './seasons';
import { marks, stamp$ } from './stamps';
import { back, daysOf, total, week, within, type Dated } from './stats';
import { receipts } from './economy';
import { FULL_TOWN } from './world/layout';
import { GAP } from './tongue';

export interface Story { title: string; body: string; /** What its picture shows: `mark:bridge`, `good:swing`, `find:fly_lemon`, `plant:daisy`, `pal:cat` or `stamp:h1`. */ art: string; at: number; /** Enough to fill the front page. */ big?: true }
export interface Issue {
  no: number; from: Date; to: Date; minutes: number; rounds: number; days: Dated[]; /** The day with the most minutes. */ best: Dated;
  lead: Story; also: Story[]; /** What the rounds planted. */ grew: [Group, number][]; who: Species; quote: string;
}
type Mine = Pick<Save, 'log' | 'things' | 'rounds' | 'pals' | 'items' | 'seed'>;

const OPENED: Readonly<Record<string, readonly [title: string, body: string]>> = {
  house: ['บ้านหลังแรกสร้างเสร็จแล้ว', 'ไฟดวงแรกบนเกาะสว่างขึ้นที่หน้าต่างบ้านหลังนี้ เจ้าของบ้านชวนทุกคนไปดื่มชา'],
  bridge: ['สะพานไม้เปิดให้ข้ามแล้ว', 'ไม่ต้องถอดรองเท้าลุยน้ำอีกต่อไป มีคนเห็นคู่หูของคุณเดินข้ามไปกลับถึงห้าเที่ยว'],
  lighthouse: ['ประภาคารส่องแสงคืนแรก', 'แสงหมุนไปไกลสุดขอบฟ้า ใครเดินขึ้นไปถึงยอดจะเห็นเกาะทั้งเกาะ'],
  land1: ['เกาะกว้างขึ้นแล้ว', 'แผ่นดินใหม่ผุดขึ้นจากทะเล ชาวเกาะเริ่มปักเขตบ้านและร้านค้ากันอย่างคึกคัก'],
  pier: ['ท่าเรือเปิดรับเรือลำแรก', 'เสียงคลื่นใต้แผ่นไม้ฟังเพลินจนหลายคนนั่งเล่นอยู่ที่นั่นทั้งบ่าย'],
  clock: ['หอนาฬิกาตีบอกเวลาครั้งแรก', 'ช่างบอกว่าตั้งเวลาให้ตรงกับรอบโฟกัสของคุณพอดี'],
  library: ['หอสมุดเปิดประตู', 'ที่เงียบที่สุดบนเกาะมีเก้าอี้ตัวหนึ่งเว้นไว้ให้คุณ'],
  land2: ['พบเนินใหม่กับบึงบัว', 'มีเสียงลือว่าจะสร้างปราสาทบนเนิน หินก้อนแรกวางเรียบร้อยแล้ว'],
  windmill: ['กังหันลมเริ่มหมุน', 'ลมทะเลพัดแรงพอดี ขนมปังรุ่นแรกจากแป้งของที่นี่กำลังเข้าเตา'],
  watermill: ['โรงสีน้ำเดินเครื่อง', 'ริมน้ำมีเสียงกงล้อหมุนเบาๆ ให้ฟังทั้งวัน'],
  land3: ['ทุ่งหลังปราสาทเปิดให้เดินเล่น', 'ดอกไม้ป่าขึ้นเต็มทุ่ง มีคนเอาเสื่อไปปูตั้งแต่เช้า'],
  castle: ['ปราสาทสร้างเสร็จสมบูรณ์', 'ธงผืนสุดท้ายขึ้นสู่ยอดหอ ชาวเกาะฉลองกันทั้งวันและยกให้เป็นผลงานของคุณ'],
};
const list = (names: readonly string[]): string => (names.length > 3 ? `${names.slice(0, 2).join(GAP)} กับอีก ${names.length - 2} อย่าง` : names.length > 1 ? `${names.slice(0, -1).join(GAP)} กับ${names.at(-1)}` : names[0] ?? '');
/** Rounds that put up a building of the village. */
let builds: readonly number[] | undefined;
const building = (): readonly number[] => (builds ??= Array.from({ length: FULL_TOWN }, (_, i) => i + 1).filter((r) => builtBy(r)));

/** Everything worth telling about one week, the most important first. */
function told(save: Mine, from: number, to: number, born: string | undefined, now: number): Story[] {
  const inside = (at: number | undefined): at is number => at !== undefined && at >= from && at < to, out: (Story & { rank: number })[] = [];
  const add = (rank: number, at: number, art: string, title: string, body: string): void => { out.push({ rank, at, art, title, body }); };
  for (const u of growth(save)) if (inside(u.on)) { const [title, body] = OPENED[u.id]!; add(100 + u.at / 10, u.on, `mark:${u.id}`, title, body); }

  // Two of you grew closer.
  const spent: Partial<Record<Species, number>> = {};
  let i = 0, who: Species = 'cat', sum = 0;
  for (const e of save.log) {
    while (i < save.pals.since.length && save.pals.since[i]![0] <= e.at) who = save.pals.since[i++]![1];
    const was = spent[who] ?? 0, is = was + e.min;
    spent[who] = is; sum += e.min;
    if (inside(e.at)) for (const l of LEVELS.slice(1)) if (was < l.min && is >= l.min) add(80, e.at, `pal:${who}`, `${nameOfPal(save.pals, who)}กับคุณเป็น${l.name}แล้ว`, `ทั้งคู่โฟกัสด้วยกันครบ ${l.min / 60} ชั่วโมง เพื่อนบ้านแวะมาแสดงความยินดีถึงหน้าประตู`);
  }

  const finds = [...findsOf(save, born)].filter(([, s]) => inside(s.at)), flies = finds.filter(([id]) => id in FLIES), sea = finds.filter(([id]) => id in SEA);
  for (const [some, shape, one, more] of [[flies, 'fly', 'มาเยือนเป็นครั้งแรก', 'ผีเสื้อหน้าใหม่'], [sea, 'sea', 'ขึ้นมาเกยหาด', 'ของฝากจากทะเล']] as const) {
    if (!some.length) continue;
    const names = some.map(([id]) => (id in FLIES ? FLIES[id as keyof typeof FLIES] : SEA[id as keyof typeof SEA]));
    add(50, some[0]![1].at, `find:${shape}_${some[0]![0]}`, some.length === 1 ? `${names[0]!.name}${one}` : `${more} ${some.length} อย่าง`, some.length === 1 ? `${names[0]!.say} ภาพและเรื่องของทั้งหมดอยู่ในสมุดสะสม` : `ผู้สื่อข่าวพบ${list(names.map((n) => n.name))} ดูทั้งหมดได้ในสมุดสะสม`);
  }

  for (const f of calendar(from, born)) if (inside(f.from)) { const { name, say, gifts } = FESTIVALS[f.id]; add(60, f.from, `good:${gifts[0]!}`, `${name}มาถึงเกาะแล้ว`, say); }
  const gifts = gotten(save.things).filter((g) => inside(g.at));
  if (gifts.length) add(45, gifts[0]!.at, `good:${gifts[0]!.good}`, `ของขวัญเทศกาล ${gifts.length} ชิ้น`, `ได้${list(gifts.map((g) => good$(g.good).name))} จากการโฟกัสช่วงเทศกาล`);

  const inked = marks(save, now).filter((m) => inside(m.at));
  if (inked.length) add(40, inked[0]!.at!, `stamp:${inked[0]!.id}`, inked.length === 1 ? `ตราใหม่: ${stamp$(inked[0]!.id).name}` : `พาสปอร์ตได้ตราใหม่ ${inked.length} ดวง`, inked.length === 1 ? stamp$(inked[0]!.id).say : list(inked.map((m) => stamp$(m.id).name)));

  const crops = [...cropsOf(save.things)].filter(([, c]) => inside(c.at));
  if (crops.length) add(42, crops[0]![1].at, `plant:${crops[0]![0]}`, `สวนเก็บ${plant$(crops[0]![0]).name}ได้เป็นครั้งแรก`, crops.length > 1 ? `สัปดาห์นี้มีของใหม่จากสวนทั้งหมด ${crops.length} ชนิด` : 'กระถางแรกตั้งโชว์อยู่ในกระเป๋าของคุณ');

  const bought = receipts(save.things).filter((r) => inside(r.at) && !r.g.startsWith('seed_')), wares = [...new Set(bought.map((r) => r.g))];
  if (wares.length) { const best = wares.find((g) => good$(g).shelf === 'house') ?? wares.find((g) => good$(g).shelf === 'land') ?? wares.find(stands) ?? wares[0]!; add(good$(best).shelf === 'house' ? 65 : good$(best).shelf === 'land' ? 64 : 35, bought[0]!.at, `good:${best}`, good$(best).shelf === 'land' ? `เกาะมี${good$(best).name}แล้ว` : good$(best).shelf === 'house' ? `${good$(best).name}เปิดใหม่บนเกาะ` : 'ของใหม่จากร้านค้า', ['house', 'land'].includes(good$(best).shelf) ? good$(best).say : `${list(wares.map((g) => good$(g).name))} มาถึงเกาะแล้ว`); }

  const before = save.rounds - save.log.length, homes = building().map((r) => save.log[r - 1 - before]?.at).filter(inside);
  if (homes.length) add(30, homes[0]!, 'mark:house', `หมู่บ้านก่อสร้าง ${homes.length} หลัง`, 'ช่างไม้ทำงานกันทุกครั้งที่คุณจบรอบ บางหลังเพิ่งขึ้นใหม่ บางหลังต่อเติมให้ใหญ่กว่าเดิม');
  return out.sort((a, b) => b.rank - a.rank || a.at - b.at).map(({ rank, ...s }) => (rank >= 60 ? { ...s, big: true } : s));
}

export const hours = (min: number): string => { const h = Math.floor(min / 60), m = Math.round(min % 60); return [h ? `${h} ชั่วโมง` : '', m || !h ? `${m} นาที` : ''].filter(Boolean).join(' '); };
const DAY = new Intl.DateTimeFormat('th-TH', { weekday: 'long' });

/** The Monday that begins the week of a moment. */
export const monday = (at: number): Date => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); };
const plus = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** The Mondays of the weeks that have an issue, oldest first. */
export function weeksOf(save: Pick<Save, 'log'>, now: number): Date[] {
  const until = monday(now).getTime(), out: Date[] = [];
  for (const e of save.log) { const m = monday(e.at); if (m.getTime() < until && m.getTime() !== out.at(-1)?.getTime()) out.push(m); }
  return out;
}
/** One issue, by its number. */
export function issue(save: Mine, no: number, now: number, born?: string): Issue | undefined {
  const all = weeksOf(save, now), from = all[no - 1];
  if (!from) return undefined;
  const to = plus(from, 6), end = plus(from, 7).getTime(), noon = back(end, 1).getTime(), days = week(daysOf(save.log), noon), sum = total(days), some = within(save.log, from, to), read = days.filter((d) => d.rounds).length;
  const best = days.reduce((x, d) => (d.minutes > x.minutes ? d : x)), was = total(week(daysOf(save.log), noon, 1)).minutes, stories = told(save, from.getTime(), end, born, now), before = save.rounds - save.log.length;
  const shared = together({ ...save.pals, since: save.pals.since.filter(([t]) => t < end) }, some), who = (Object.keys(shared) as Species[]).reduce((a, b) => (shared[b] > shared[a] ? b : a), companion({ ...save.pals, since: save.pals.since.filter(([t]) => t < end) }));
  const grew = new Map<Group, number>();
  save.log.forEach((e, n) => { if (e.at >= from.getTime() && e.at < end) { const { group } = KINDS[broughtBy(save, before + n)]; grew.set(group, (grew.get(group) ?? 0) + 1); } });
  const record = no > 2 && all.slice(0, no - 1).every((w) => total(week(daysOf(save.log), back(plus(w, 7).getTime(), 1).getTime())).minutes < sum.minutes);
  const quiet: Story = { at: from.getTime(), art: `pal:${who}`, title: `รวม ${hours(sum.minutes)}ในสัปดาห์เดียว`, body: read > 1 ? `อ่าน ${read} วัน นานที่สุดคือ${DAY.format(best.date)} ${hours(best.minutes)}` : `ทั้งหมดอยู่ใน${DAY.format(best.date)}วันเดียว ชาวเกาะเดินย่องกันทั้งวันเพราะไม่อยากรบกวน` };
  const lead = record ? { ...quiet, title: 'สัปดาห์ที่โฟกัสมากที่สุดเท่าที่เคยมีมา', body: `รวม ${hours(sum.minutes)} จาก ${sum.rounds} รอบ ทุบสถิติเดิมของเกาะ` } : quiet;
  const at = favourite(some);
  const quote = read === 7 ? 'เจอกันครบเจ็ดวันเลย แต่จะมีวันพักบ้างก็ไม่ว่านะ' : read === 1 ? 'มาวันเดียวก็ดีใจแล้ว เรารดน้ำต้นไม้รออยู่ทุกวัน' : at === 'ดึก' ? 'สัปดาห์นี้ดึกบ่อยเลย คืนไหนง่วงก็ปิดไฟก่อนได้นะ' : was > 0 && sum.minutes > was * 1.2 ? 'สัปดาห์นี้อยู่ด้วยกันนานกว่าเดิม เราดีใจมากเลย' : at === 'เช้า' ? 'เราชอบตอนเช้าที่สุด แดดอ่อนๆ กับเสียงพลิกหนังสือ' : at === 'เย็น' ? 'อ่านไปดูพระอาทิตย์ตกไป เป็นช่วงโปรดของเราเลย' : 'ได้นั่งข้างๆ ตอนคุณอ่านหนังสือ แค่นี้ก็สนุกแล้ว';
  // The biggest story leads. Without one of those, the week itself does.
  const big = stories[0]?.big ? stories[0] : undefined;
  return { no, from, to, minutes: sum.minutes, rounds: sum.rounds, days, best, lead: record || !big ? lead : big, also: [...(record || !big ? stories : stories.slice(1)), ...(record || !big ? [] : [quiet])].slice(0, 5), grew: [...grew].sort((a, b) => b[1] - a[1]), who, quote };
}
