/* What a person can put on their card. Read the same way in the browser and on the server. */

export const SPECIES = { cat: 'แมว', dog: 'สุนัข', rabbit: 'กระต่าย', bear: 'หมี', fox: 'จิ้งจอก', panda: 'แพนด้า' } as const;
export type Species = keyof typeof SPECIES;
/** Month 1–12 and its stone. */
export const STONES = ['โกเมน', 'อเมทิสต์', 'อะความารีน', 'เพชร', 'มรกต', 'มุก', 'ทับทิม', 'เพริดอต', 'ไพลิน', 'โอปอล', 'โทแพซ', 'เทอร์ควอยซ์'] as const;
export const COLORS = ['pink', 'mint', 'sky', 'lemon', 'lilac'] as const;
export type Color = (typeof COLORS)[number];

/** The papers a card can be drawn on. */
export const LOOKS = ['resident', 'passport', 'member', 'journal', 'collector', 'ticket', 'polaroid', 'postcard', 'library', 'radio', 'garden', 'observatory', 'workshop', 'shore'] as const;
export type Look = (typeof LOOKS)[number];
/** What the animal does on a picture. */
export const POSES = ['smile', 'wave', 'read', 'write', 'sleep', 'cheer', 'snack'] as const;
export type Pose = (typeof POSES)[number];
/** What someone may leave out. `code` is how friends find them, so it is left out until they say otherwise. */
export const HIDES = ['time', 'stamps', 'joined', 'code'] as const;
export type Hide = (typeof HIDES)[number];

export interface Card { species: Species; /** 0 when not told. */ month: number; color: Color; /** Written as a signature. Empty means the name. */ sign: string; look: Look; pose: Pose; hide: readonly Hide[] }

/** One line of text without control or direction characters, cut to whole letters. */
export function line(v: unknown, most: number): string {
  if (typeof v !== 'string') return '';
  const clean = v.normalize('NFC').replace(/\p{Cf}/gu, '').replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim();
  return [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(clean)].slice(0, most).map((s) => s.segment).join('').slice(0, most * 4).trim();
}
export const NAME_LONG = 20;
/** The longest name of an island. */
export const TOWN_NAME = 24;

export function readCard(v: unknown): Card {
  const c = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return {
    species: typeof c.species === 'string' && Object.hasOwn(SPECIES, c.species) ? (c.species as Species) : 'cat',
    month: typeof c.month === 'number' && Number.isInteger(c.month) && c.month >= 1 && c.month <= 12 ? c.month : 0,
    color: COLORS.find((x) => x === c.color) ?? 'pink',
    sign: line(c.sign, NAME_LONG),
    look: LOOKS.find((x) => x === c.look) ?? 'resident', pose: POSES.find((x) => x === c.pose) ?? 'smile',
    hide: Array.isArray(c.hide) ? HIDES.filter((x) => (c.hide as unknown[]).includes(x)) : ['code'],
  };
}

/** What the public page of a card may show. */
export interface Shown {
  name: string; card: Card; created: number; town: string; pal: string;
  /** Left out, like `days`, when their owner does not show how long they focused. */ rounds?: number; /** Minutes and rounds by local date. */ days?: Record<string, readonly [minutes: number, rounds: number]>;
  /** In all, where the days are not told. */ minutes?: number;
  level: number; stamps?: number; handle?: string; code?: string;
}
