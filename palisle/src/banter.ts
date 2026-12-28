/* What the animals say and do when someone plays with them: which mood, which line, which movement. No Three.js here. */
import type { Species } from './card';
import type { Temper } from './temper';

export const SAYINGS = {
  cuddle: ['อยู่ตรงนี้อีกหน่อยนะ', 'เกาตรงหูให้ที', 'ขอกอดนิดเดียวเอง', 'คิดถึงอยู่พอดีเลย', 'นิ้วคุณอุ่นจัง', 'วันนี้ขอเกาะติดนะ', 'อย่าเพิ่งไปไหนนะ', 'ขอนั่งตักได้ไหม', 'ตบหัวเบาๆ สองที', 'เราชอบเวลาคุณมา', 'อ้อนหนึ่งที อย่าถือสานะ', 'มองเราหน่อยสิ', 'ขอแก้มชนแก้ม', 'ลูบอีกนิดแล้วจะเป็นเด็กดี', 'ที่ข้างๆ ว่างไว้ให้คุณนะ', 'เราเก็บดอกไม้ไว้ให้ดอกหนึ่ง'],
  happy: ['เย้ มาแล้วๆ', 'วันนี้ดีจังเลย', 'จิ้มทีไรก็ยิ้มทุกที', 'ดีใจจนตัวลอย', 'ได้เจอกันอีกแล้ว', 'หัวใจเต้นตุบๆ เลย', 'ขอเต้นหนึ่งเพลง', 'โชคดีจังที่มีคุณ', 'วันนี้ต้องเป็นวันดีแน่ๆ', 'ฮิฮิ ทักกลับนะ', 'ไฮไฟว์กัน', 'เกาะเราน่าอยู่ใช่ไหมล่ะ', 'ยิ้มให้ดูหนึ่งที', 'เราพร้อมสนุกแล้ว', 'ปรบอุ้งมือรัวๆ', 'มีความสุขแบบกลมๆ เลย'],
  sleepy: ['หาววว', 'ตาจะปิดแล้ว', 'ขอห้านาที', 'ง่วงแบบนุ่มๆ', 'เมื่อกี้ฝันถึงหมอน', 'พูดอีกทีได้ไหม เรางีบอยู่', 'ผ้าห่มเรียกเราแล้ว', 'หลับตาคุยกันก็ได้เนอะ', 'หัวมันหนักขึ้นเรื่อยๆ', 'นับแกะถึงตัวที่สามก็หลับแล้ว', 'อย่าปลุกแรงนะ', 'งีบก่อน ค่อยเก่ง', 'เปลือกตาขอลาพัก', 'ครอก... ยังตื่นอยู่', 'ที่นอนนุ่มๆ อยู่ไหนนะ', 'ฝันดีกลางวันแสกๆ'],
  hungry: ['ท้องร้องโครกเลย', 'มีขนมไหมน้า', 'กลิ่นอะไรหอมๆ', 'นิ้วคุณดูเหมือนขนมปังเลย', 'ขอคุกกี้หนึ่งชิ้น', 'คิดถึงแพนเค้ก', 'หิวจนตัวแบน', 'แบ่งขนมกันไหม', 'นมอุ่นๆ สักแก้วก็ดีนะ', 'เมื่อกี้กินแล้ว แต่ท้องลืม', 'ของหวานอยู่ไหนหนอ', 'กินก่อนคิดทีหลัง', 'ฝากซื้อไอติมด้วย', 'ข้าวเที่ยงอร่อยไหมวันนี้', 'พุงน้อยๆ กำลังประชุม', 'ขอชิมได้ไหม แค่คำเดียว'],
  sulk: ['งอนแล้วนะ', 'ไม่คุยด้วยแล้ว สามวินาที', 'หันหลังให้เลย', 'จะงอนจนกว่าจะได้ขนม', 'เมื่อกี้จิ้มแรงไปนะ', 'ฮึ', 'ไม่ต้องมามองเลย', 'เราจดไว้แล้วนะ', 'ง้อหน่อยก็หาย', 'แก้มป่องแล้วเนี่ย', 'ขอเวลาทำใจแป๊บ', 'น้อยใจนิดหนึ่ง', 'คืนดีได้ แต่ต้องลูบหัว', 'ตอนนี้ปิดรับการจิ้ม', 'หูตกเลยเห็นไหม', 'ไม่ได้งอน แค่เงียบดัง'],
  annoyed: ['พอแล้วๆ', 'จิ้มอะไรนักหนา', 'ตัวเราไม่ใช่ปุ่มกดนะ', 'นับอยู่นะว่ากี่ทีแล้ว', 'จั๊กจี้จนจะบ้า', 'นิ้วคุณว่างมากเลยเหรอ', 'เดี๋ยวกัดเบาๆ นะ', 'ขอพื้นที่ส่วนตัวหน่อย', 'ขนยุ่งหมดแล้ว', 'หยุดก่อน เวียนหัว', 'จิ้มอีกทีคิดเงินนะ', 'เอานิ้วไปจิ้มหมอนแทนไหม', 'โอ๊ย ตรงพุงนั่น', 'เราเริ่มจริงจังแล้วนะ', 'สัญญาณอันตราย แก้มเริ่มแดง', 'ใจเย็นๆ นะเจ้านิ้ว'],
  startled: ['ว้าย', 'อะไรน่ะ', 'ตกใจหมดเลย', 'หัวใจเกือบหลุด', 'มาเงียบๆ แบบนี้ได้ไง', 'นึกว่าผึ้ง', 'ขนฟูเลยเนี่ย', 'เมื่อกี้เกือบกระโดดตกเกาะ', 'ใครอะ ใคร', 'บอกก่อนจิ้มสิ', 'หางชี้เลย', 'ฝันค้างเลยเมื่อกี้', 'ตาโตเท่าจานแล้ว', 'เกือบทำขนมหล่น', 'อุ๊ยตาย', 'ขอหายใจก่อน'],
  lazy: ['ขี้เกียจจัง', 'ขอนอนกลิ้งอยู่ตรงนี้', 'ลุกไม่ไหวแล้ว พื้นดูดไว้', 'พรุ่งนี้ค่อยกระโดดนะ', 'วันนี้ทำงานเป็นก้อนกลมๆ', 'โบกมือในใจแล้วนะ', 'ขยับแค่หูพอ', 'ใครก็ได้ยกเราที', 'พลังเหลือหนึ่งขีด', 'นั่งเฉยๆ ก็เป็นศิลปะ', 'ยืดตัวครึ่งเดียวพอ', 'ไม่รีบ ไม่ลุก ไม่เป็นไร', 'ขอเลื่อนความกระตือรือร้นออกไป', 'เดี๋ยวค่อยทำ คำโปรดเรา', 'นอนคิดดีกว่านั่งคิด', 'ตอบด้วยการกะพริบตาได้ไหม'],
  cheeky: ['จิ้มไม่โดนหรอก', 'แบร่', 'เมื่อกี้แอบหัวเราะเยาะคุณ', 'ลองจับให้ได้สิ', 'ความลับ ไม่บอก', 'ทายสิว่าเราคิดอะไร', 'นิ้วเปื้อนอะไรหรือเปล่าน่ะ', 'เราซ่อนถุงเท้าคุณไว้ ล้อเล่น', 'จิ้มเก่งขนาดนี้ สอบได้เลย', 'มุกนี้เราคิดเองนะ', 'หันซ้ายสิ มีผีเสื้อ หลอกเล่น', 'ได้แต้มแล้วหนึ่งแต้ม', 'ยิ่งจิ้มยิ่งหล่อ เราน่ะ', 'ทำเป็นไม่รู้สึกดีกว่า', 'ค่าจิ้มจ่ายเป็นขนมนะ', 'รู้นะว่ากำลังอู้'],
  aloof: ['...', 'อืม', 'เห็นแล้วแหละ', 'กำลังยุ่งกับการมองเมฆ', 'ฝากข้อความไว้นะ', 'ไว้ค่อยคุย', 'เราได้ยิน แต่เลือกเฉย', 'มีอะไรเหรอ', 'ตอนนี้เป็นก้อนหินอยู่', 'ติดต่อใหม่ภายหลัง', 'ก็ดีนะ', 'อ๋อ', 'ใบไม้ใบนั้นน่าสนใจกว่า', 'ขอคิดเรื่องปลาแป๊บ', 'ไม่ว่าง กำลังน่ารักอยู่', 'นัดล่วงหน้าไว้หรือเปล่า'],
  focus: ['ชู่ว อ่านอยู่นะ', 'สู้ๆ เราอยู่ข้างๆ', 'ตาไปที่หนังสือนะ', 'ไว้พักค่อยเล่นกัน', 'เก่งมาก ต่ออีกนิด', 'เราก็ตั้งใจอยู่เหมือนกัน', 'หนึ่งบรรทัดอีกก็ยังดี', 'หลังตรงๆ นะ', 'ค่อยๆ ไปก็ถึง', 'ชูป้ายเชียร์เงียบๆ', 'ห้ามแอบดูมือถือนะ', 'จิบน้ำได้ แล้วกลับมา', 'เราเฝ้าเวลาให้', 'กระซิบว่า สู้นะ', 'อีกหน้าเดียว เดี๋ยวก็จบ', 'เราจดตามอยู่นะ', 'เก็บแรงไว้เล่นตอนพัก', 'ใจอยู่กับงานนะ', 'ทีละข้อ ไม่ต้องรีบ', 'นั่งเงียบๆ เป็นเพื่อน', 'เดี๋ยวพักแล้วค่อยกอด', 'กำลังดีเลย อย่าเพิ่งหยุด'],
  night: ['ดาวออกมาทักแล้ว', 'ดึกแล้ว ตาคุณแดงหรือเปล่า', 'หิ่งห้อยยังทำงานอยู่เลย', 'คืนนี้ลมเย็นดีนะ', 'ไปนอนพร้อมกันไหม'],
  morning: ['อรุณสวัสดิ์จากก้อนขนฟู', 'ตื่นแล้ว แต่ครึ่งเดียว', 'แดดเช้าอุ่นกำลังดี', 'กินข้าวเช้าหรือยัง', 'เริ่มวันแบบเบาๆ กันนะ'],
  meal: ['ได้เวลากินข้าวแล้วมั้ง', 'อย่าลืมกินข้าวนะ', 'ท้องเรากับท้องคุณร้องพร้อมกัน', 'กินอะไรดีวันนี้', 'ขอเมนูไข่ดาว'],
  rain: ['ฝนตกแล้ว เข้ามาใกล้ๆ', 'เสียงฝนกล่อมจนง่วง', 'ขนเริ่มชื้นแล้ว', 'วันฝนต้องนมอุ่น', 'อยากกระโดดแอ่งน้ำ'],
  snow: ['หิมะตก จมูกเย็นเลย', 'ขอผ้าพันคออีกผืน', 'ปั้นตุ๊กตาหิมะกันไหม', 'ตัวสั่นแต่ยังน่ารัก', 'หิมะลงบนหูเรา'],
  cuddly: ['กลิ้งมาหาเลย', 'เสียงครางเบาๆ ฟังออกไหม', 'ขอเป็นหมอนข้างให้นะ', 'ลูบหลังด้วยได้ไหม', 'ติดคุณแล้วล่ะ', 'นวดแป้งบนพื้นรอเลย'],
  cheerful: ['หางหมุนเป็นใบพัดแล้ว', 'ไปเดินเล่นกันเถอะ', 'เอาอีก สนุกมาก', 'วันนี้ร้อยคะแนนเต็ม', 'เก็บบอลมาให้แล้วในใจ', 'ตื่นเต้นทุกเรื่องเลย'],
  shy: ['อ๊ะ... สวัสดี', 'อย่ามองนานสิ เขิน', 'ซ่อนหลังหูตัวเอง', 'พูดเบาๆ ได้ไหม', 'ดีใจนะ แค่พูดไม่เก่ง', 'หน้าร้อนไปหมดแล้ว'],
  warm: ['เหนื่อยไหม มาพิงได้', 'ทำดีแล้วนะวันนี้', 'เราชงชาไว้ให้', 'ค่อยๆ หายใจกันนะ', 'กอดตุ๋นๆ หนึ่งที', 'มีอะไรเล่าได้เสมอ'],
  witty: ['เราทำแผนที่ลับอยู่', 'กับดักขนมวางแล้ว', 'ฉลาดแบบมีหาง', 'เมื่อกี้แอบสลับรองเท้าใคร', 'มีแผนสองเสมอ', 'ยักคิ้วหนึ่งที'],
  calm: ['ฟังเสียงคลื่นด้วยกันนะ', 'ใบไผ่ไหวสบายตา', 'ช้าๆ แต่ชัวร์', 'ไม่มีอะไรต้องรีบ', 'หายใจเข้า หายใจออก งีบ', 'นั่งด้วยกันเฉยๆ ก็ดี'],
  self: ['ฮัมเพลงอยู่คนเดียว', 'ผีเสื้อเมื่อกี้สวยจัง', 'วันนี้ก้อนเมฆรูปขนมปัง', 'นับดอกไม้ได้สิบเจ็ดดอก', 'เอ๊ะ ลืมว่าจะทำอะไร', 'ยืดเส้นหน่อยดีกว่า', 'ได้ยินเสียงทะเลชัดเลย', 'ใครกินคุกกี้เราไป อ๋อ เราเอง', 'หางตัวเองน่าสนใจจัง', 'อยากมีร่มคันจิ๋ว', 'ฝึกท่าโพสถ่ายรูปอยู่', 'หินก้อนนั้นชื่ออะไรดีนะ', 'ลมพัดหูปลิว', 'คิดถึงคุณนิดๆ', 'ต้นไม้โตขึ้นอีกแล้วมั้ง', 'ตดนิดเดียว ไม่มีใครได้ยิน', 'ซ้อมทำหน้าหล่อ', 'อากาศดีจนอยากนอน', 'เจอเปลือกหอยสวยอันหนึ่ง', 'เดินวนหาความหมายของขนม'],
  rare: ['เราเคยเป็นโจรสลัดนะ หนึ่งบ่าย', 'ความจริงแล้วเราคือเจ้าของเกาะ คุณมาเช่า', 'ถ้าจิ้มครบล้านที เราจะบินได้', 'เมื่อคืนคุยกับพระจันทร์ เขาฝากทัก', 'พบประตูลับใต้พรม แต่ขี้เกียจเปิด', 'นี่คือท่าไม้ตาย กลิ้งนุ่ม', 'ขอประกาศตั้งวันขนมแห่งชาติ', 'จามแล้วเมฆกระเด็น', 'เราแอบสอบใบขับขี่เรือใบอยู่', 'ได้ยินว่าปูแถวนี้เล่นหุ้น', 'ผู้โชคดี ได้ฟังมุกหายาก แต่เราลืมแล้ว', 'หอยฝั่งโน้นโทรมา บอกว่าผิดเบอร์', 'เราฝึกคูณเลขจนหางพัน', 'ความลับของความน่ารักคือนอนวันละยี่สิบชั่วโมง', 'สักวันจะเปิดร้านจิ้ม ครั้งละหนึ่งคุกกี้'],
} as const satisfies Record<string, readonly string[]>;

export type Feel = 'cuddle' | 'happy' | 'sleepy' | 'hungry' | 'sulk' | 'annoyed' | 'startled' | 'lazy' | 'cheeky' | 'aloof' | 'focus';
export type Gesture = 'none' | 'nod' | 'shake' | 'hop' | 'spin' | 'turn' | 'leave' | 'stare' | 'wave' | 'cheer' | 'stretch' | 'snack' | 'nap' | 'sit' | 'show';
export type Face = 'joy' | 'shut' | 'yum';
export interface Act {
  mood: Feel; gesture: Gesture; face?: Face; line?: string;
  /** Nobody has tapped this one for a while: the page may rather say something useful. */
  fresh: boolean;
}
export interface Moment { now: number; hour: number; rain: boolean; snow: boolean; focusing: boolean; asleep: boolean; temper: Temper }

/** Taps closer together than this add up. */
const TOGETHER = 12_000, SULK = 30_000, FRESH = 90_000, REMEMBER = 20;
const MOVES: Record<Exclude<Feel, 'focus'>, { gestures: readonly Gesture[]; face?: Face }> = {
  cuddle: { gestures: ['nod', 'sit', 'show', 'none'], face: 'joy' }, happy: { gestures: ['hop', 'wave', 'cheer'], face: 'joy' },
  sleepy: { gestures: ['nap', 'stretch', 'none'], face: 'shut' }, hungry: { gestures: ['snack', 'stare'], face: 'yum' },
  sulk: { gestures: ['turn', 'leave', 'shake'], face: 'shut' }, annoyed: { gestures: ['shake', 'turn', 'leave', 'stare'] },
  startled: { gestures: ['hop'] }, lazy: { gestures: ['sit', 'nap', 'none'], face: 'shut' },
  cheeky: { gestures: ['hop', 'turn', 'show', 'wave'], face: 'joy' }, aloof: { gestures: ['stare', 'turn', 'none'] },
};
const LEAN: Record<Temper, Partial<Record<Feel, number>>> = {
  cuddly: { cuddle: 3 }, cheerful: { happy: 3 }, shy: { startled: 2, cuddle: 1 }, warm: { cuddle: 1, happy: 1 }, witty: { cheeky: 4 }, calm: { lazy: 2, sleepy: 1, aloof: 1 },
};
const meal = (h: number): boolean => (h >= 7 && h < 8.5) || (h >= 11.5 && h < 13) || (h >= 17.5 && h < 19);
const night = (h: number): boolean => h >= 21 || h < 5;
/** What the hour and the sky give to talk about. */
const around = (m: Moment): readonly string[] => [
  ...(night(m.hour) ? SAYINGS.night : m.hour < 10 ? SAYINGS.morning : []), ...(meal(m.hour) ? SAYINGS.meal : []), ...(m.rain ? SAYINGS.rain : []), ...(m.snow ? SAYINGS.snow : []),
];

export function banter(random: () => number = Math.random) {
  const taps = new Map<Species, number[]>(), sulks = new Map<Species, number>(), recent: string[] = [];
  const one = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
  /** A line not among the last few. */
  function say(pool: readonly string[]): string {
    // A small pool can be used up: then anything from the large ones does.
    let fresh = pool.filter((l) => !recent.includes(l));
    if (!fresh.length) fresh = [...SAYINGS.happy, ...SAYINGS.cuddle, ...SAYINGS.self].filter((l) => !recent.includes(l));
    const line = one(fresh);
    recent.push(line); if (recent.length > REMEMBER) recent.shift();
    return line;
  }
  function gentle(m: Moment): Exclude<Feel, 'focus'> {
    const odds: Partial<Record<Feel, number>> = { cuddle: 3, happy: 3, sleepy: 1, hungry: 1, lazy: 1, cheeky: 1, aloof: 1, startled: 0.5 };
    const add = (more: Partial<Record<Feel, number>>): void => { for (const [k, v] of Object.entries(more) as [Feel, number][]) odds[k] = (odds[k] ?? 0) + v; };
    add(LEAN[m.temper]);
    if (night(m.hour)) add({ sleepy: 6 });
    if (meal(m.hour)) add({ hungry: 5 });
    if (m.rain || m.snow) add({ cuddle: 2, lazy: 2 });
    if (m.hour >= 5 && m.hour < 10) add({ happy: 2 });
    const list = Object.entries(odds) as [Exclude<Feel, 'focus'>, number][];
    let r = random() * list.reduce((n, [, w]) => n + w, 0);
    return (list.find(([, w]) => (r -= w) < 0) ?? list[0]!)[0];
  }
  return {
    tap(who: Species, m: Moment): Act {
      const before = taps.get(who) ?? [], fresh = !before.length || m.now - before.at(-1)! > FRESH, mine = [...before.filter((t) => m.now - t < TOGETHER), m.now].slice(-12), n = mine.length;
      taps.set(who, mine);
      if (m.focusing) {
        const gesture: Gesture = n >= 5 ? 'shake' : one(['nod', 'none', 'stare'] as const);
        return { mood: 'focus', gesture, fresh, ...(gesture === 'nod' && { face: 'joy' as const }), ...((random() < 0.55 || gesture === 'none') && { line: say(SAYINGS.focus) }) };
      }
      const until = sulks.get(who);
      let mood: Exclude<Feel, 'focus'>;
      if (n >= 9) { mood = 'sulk'; sulks.set(who, m.now + SULK); }
      else if (until !== undefined && m.now < until) mood = random() < 0.6 ? 'sulk' : 'aloof';
      else if (until !== undefined) { sulks.delete(who); mood = 'cuddle'; }
      else if (n >= 6) mood = 'annoyed';
      else if (n >= 4) mood = 'cheeky';
      else if (m.asleep) mood = random() < 0.5 ? 'startled' : 'sleepy';
      else mood = gentle(m);
      if (n < 4 && until === undefined && random() < 1 / 30) return { mood: 'happy', gesture: 'spin', face: 'joy', line: say(SAYINGS.rare), fresh };
      const move = MOVES[mood], speaks = random() < 0.72, gesture = one(speaks ? move.gestures : move.gestures.filter((g) => g !== 'none'));
      let pool: readonly string[] = SAYINGS[mood];
      if (n < 4 && until === undefined) {
        const r = random(), here = around(m);
        if (r < 0.15 && here.length) pool = here;
        else if (r < 0.28) pool = SAYINGS[m.temper];
      }
      return { mood, gesture, fresh, ...(move.face && { face: move.face }), ...(speaks && { line: say(pool) }) };
    },
    /** Stroked: all is forgiven. `also` are lines of its own nature to choose from as well. */
    pet(who: Species, also: readonly string[]): string {
      sulks.delete(who); taps.delete(who);
      return say(random() < 0.4 && also.length ? also : SAYINGS.cuddle);
    },
    /** Something it does without being asked. Nothing at all while someone is focusing. */
    muse(m: Moment): Act | undefined {
      if (m.focusing) return undefined;
      if (m.asleep) return { mood: 'sleepy', gesture: 'none', fresh: false, ...(random() < 0.3 && { line: say(SAYINGS.sleepy) }) };
      if (random() < 1 / 25) return { mood: 'happy', gesture: 'spin', face: 'joy', line: say(SAYINGS.rare), fresh: false };
      const gesture = one(['stretch', 'show', 'wave', 'hop', 'stare', 'snack', 'sit', 'leave', 'nod'] as const), here = around(m);
      return { mood: 'happy', gesture, fresh: false, ...(random() < 0.45 && { line: say(here.length && random() < 0.3 ? here : SAYINGS.self) }) };
    },
  };
}
