/*
 * Letters from the animals. Each one is about something that really happened, worked out from the rounds, so none
 * is ever made up, lost or sent twice. Only which ones were read is remembered.
 */
import type { Species } from './card';
import { LEVELS } from './pal';
import type { Save } from './save';
import { dayKey } from './stats';
import { bornOf, lastTime } from './temper';
import { get, under } from './things';

export interface Letter { id: string; who: Species; at: number; title: string; body: readonly string[] }
type Text = readonly [title: string, ...body: string[]];
const DAY = 86_400_000;

const FIRST: Text = ['รอบแรกของเรา', 'วันนี้คุณอ่านครบรอบแรกแล้ว เรานั่งดูต้นอ่อนโตไปด้วยตลอดเลย', 'เกาะยังเล็กนิดเดียว แต่เราชอบที่นี่มาก ว่างเมื่อไหร่ก็แวะมานะ'];
const BOND: readonly (Text | undefined)[] = [undefined,
  ['ผ้าพันคอผืนแรก', 'ขอบคุณสำหรับผ้าพันคอนะ นุ่มมากจนเราใส่นอนด้วยเลย', 'เราอยู่ด้วยกันครบชั่วโมงแล้ว ดีใจที่ได้รู้จักคุณ'],
  ['กระเป๋าใบจิ๋ว', 'เราใส่ดินสอกับคุกกี้ไว้ในกระเป๋า เผื่อคุณหิวตอนอ่านหนังสือ', 'ตอนนี้เราเป็นเพื่อนสนิทกันแล้วใช่ไหม'],
  ['หมวกใบใหม่', 'ลองใส่หมวกเดินรอบหมู่บ้าน ทุกคนบอกว่าดูเหมือนนักสำรวจเลย', 'สิบชั่วโมงแล้วนะที่เรานั่งข้างกัน เวลาคุณตั้งใจ เราก็อยากตั้งใจตาม'],
  ['แว่นอันใหม่', 'ใส่แว่นแล้วเห็นตัวหนังสือชัดขึ้นเยอะเลย', 'แต่ถึงไม่ใส่ เราก็เห็นว่าคุณพยายามมากแค่ไหน'],
  ['ถึงเพื่อนแท้', 'ห้าสิบชั่วโมงแล้วนะ เรานับมาตลอดเลย', 'จำวันที่เกาะมีแค่ต้นอ่อนได้ไหม ดูตอนนี้สิ คุณทำทั้งหมดนี้เอง'],
];
const ROUNDS: Readonly<Record<number, Text>> = {
  5: ['เรามีบ้านแล้ว', 'บ้านหลังแรกบนเกาะเป็นของเรา! เราจองมุมริมหน้าต่างไว้ให้คุณอ่านหนังสือแล้ว', 'ตอนกลางคืนเปิดไฟไว้ให้ด้วย จะได้หาเจอ'],
  20: ['แสงจากประภาคาร', 'คืนนี้ประภาคารเปิดไฟเป็นครั้งแรก เรานั่งดูแสงหมุนไปมาจนเกือบลืมนอน', 'ถ้าวันไหนหลงทาง มองหาแสงนี้นะ'],
  40: ['เกาะใหญ่ขึ้นแล้ว', 'มีทางเดินใหม่ไปถึงทุ่งข้างหลังด้วย เราเดินสำรวจจนเมื่อยขาเลย', 'ได้ข่าวว่าจะมีเพื่อนบ้านย้ายมา ตื่นเต้นจัง'],
  100: ['เนินปราสาท', 'ร้อยรอบแล้วนะ! ทุกคนช่วยกันวางหินก้อนแรกของปราสาทวันนี้', 'เราขอเป็นคนเลือกห้องนะ เอาห้องที่เห็นทะเล'],
  250: ['ปราสาทเสร็จแล้ว', 'วันนี้ธงผืนสุดท้ายขึ้นไปอยู่บนยอดแล้ว จากข้างบนมองเห็นทั้งเกาะเลย', 'ทุกก้อนหินมาจากเวลาที่คุณตั้งใจ เก่งที่สุดเลย'],
};
const RUNS: Readonly<Record<number, Text>> = {
  7: ['เจ็ดวันติดกัน', 'เจอกันมาเจ็ดวันติดเลยนะ เราเริ่มจำเสียงเปิดหนังสือของคุณได้แล้ว', 'ถ้าวันไหนเหนื่อยก็พักได้ เราไม่หายไปไหน'],
  30: ['หนึ่งเดือนเต็ม', 'สามสิบวันติดกัน ต้นไม้บนเกาะยังทึ่งเลย', 'อย่าลืมพักสายตาด้วยนะ เราเป็นห่วง'],
  100: ['ร้อยวัน', 'ร้อยวันติดกัน เราไม่รู้จะพูดยังไงดี เลยเขียนมาแทน', 'ต่อจากนี้จะพักบ้างก็ได้นะ ร้อยวันนี้ไม่หายไปไหนแล้ว'],
};
const HOURS: Readonly<Record<number, Text>> = {
  50: ['แผนที่ในขวด', 'เช้านี้มีขวดลอยมาเกยหาด ข้างในเป็นแผนที่ไปเกาะเล็กๆ รูปจันทร์เสี้ยว', 'เราไปดูมาแล้ว มีบ่อน้ำอุ่นกับเปลด้วย ชื่ออยู่ในหน้าต่างแผนที่นะ ไปด้วยกันไหม'],
  100: ['หนึ่งร้อยชั่วโมง', 'รวมเวลาทั้งหมดแล้วได้ร้อยชั่วโมงพอดี เราลองนับนิ้วแล้วไม่พอ', 'ภูมิใจในตัวคุณนะ'],
  500: ['ห้าร้อยชั่วโมง', 'ห้าร้อยชั่วโมงยาวเท่ากับกี่วันนะ… ยี่สิบวันกว่าๆ แบบไม่หลับเลย!', 'คุณเก่งกว่าที่คุณคิดเยอะ'],
  1000: ['หนึ่งพันชั่วโมง', 'พันชั่วโมงแล้ว ทั้งเกาะจัดงานเลี้ยงให้คุณเลยนะ', 'ขอบคุณที่ให้เรานั่งข้างๆ มาตลอด'],
};
const AGAIN: Text = ['ดีใจที่ได้เจออีก', 'ไม่ได้เจอกันพักหนึ่ง ทุกอย่างบนเกาะยังอยู่ครบเหมือนเดิมนะ', 'เริ่มใหม่ทีละนิดก็พอ เราอยู่ตรงนี้เสมอ'];
const PARTY: Text = ['วันเกิดของเรา', 'วันนี้วันเกิดเราล่ะ! ตื่นเช้ามาเจอดอกไม้วางอยู่หน้าบ้านด้วย', 'ของขวัญที่อยากได้ที่สุดคือได้นั่งอ่านหนังสือกับคุณ'];

/** Every letter so far, the newest first. */
export function letters(save: Save, now: number): Letter[] {
  const { log, pals, things } = save, out: Letter[] = [], add = (id: string, who: Species, at: number, [title, ...body]: Text): void => { out.push({ id, who, at, title, body }); };
  const before = save.rounds - log.length, bond: Partial<Record<Species, number>> = {};
  let i = 0, who: Species = 'cat', sum = 0, run = 0, last = '', most = 0, was = 0;
  log.forEach((e, n) => {
    while (i < pals.since.length && pals.since[i]![0] <= e.at) who = pals.since[i++]![1];
    const round = before + n + 1, old = bond[who] ?? 0, next = old + e.min, hours = sum / 60;
    if (round === 1) add('first', who, e.at, FIRST);
    if (was && e.at - was > 10 * DAY) add(`again-${dayKey(e.at)}`, who, e.at, AGAIN);
    LEVELS.forEach((l, k) => { const t = BOND[k]; if (t && old < l.min && next >= l.min) add(`bond-${who}-${k}`, who, e.at, t); });
    const mark = ROUNDS[round]; if (mark) add(`round-${round}`, who, e.at, mark);
    sum += e.min; bond[who] = next; was = e.at;
    for (const [h, t] of Object.entries(HOURS)) if (hours < Number(h) && sum / 60 >= Number(h)) add(`hours-${h}`, who, e.at, t);
    const day = dayKey(e.at);
    if (day !== last) {
      const d = new Date(e.at), yesterday = dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12).getTime());
      run = last === yesterday ? run + 1 : 1; last = day;
      if (run > most) { most = run; const row = RUNS[run]; if (row) add(`run-${run}`, who, e.at, row); }
    }
  });
  // Only animals that have spent some time with you write on their birthday, and only once you know the day.
  for (const k of Object.keys(bond) as Species[]) { const born = bornOf(things, k), at = born ? lastTime(born, now) : 0; if (born && at >= things[`pal:${k}:born`]!.t - DAY) add(`born-${k}-${new Date(at).getFullYear()}`, k, at, PARTY); }
  return out.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
}
export const wasRead = (save: Save, l: Letter): boolean => get(save.things, `read:${l.id}`) !== undefined;
export function unread(save: Save, now: number): number { const read = new Set(under(save.things, 'read:').map(([k]) => k)); return letters(save, now).filter((l) => !read.has(l.id)).length; }
