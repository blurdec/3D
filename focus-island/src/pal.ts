/*
 * The companion: which animal it is, what it is called, how close it has become, and what it wears. The
 * bond is never stored: it is counted from the focus rounds done while that animal was the companion, so
 * it can never be lost or cheated out of step. No Three.js here.
 */
import { line, SPECIES, type Species } from './card';

export const WEARS = { scarf: 'ผ้าพันคอ', bag: 'กระเป๋าใบจิ๋ว', hat: 'หมวก', glasses: 'แว่นตา' } as const;
export type Wear = keyof typeof WEARS;
export interface Pals {
  /** Who was chosen, and from when. The last one is the companion now. */
  since: readonly (readonly [at: number, who: Species])[];
  names: Readonly<Partial<Record<Species, string>>>;
  /** What each one wears, or nothing. Left out: the newest thing it has. */
  wears: Readonly<Partial<Record<Species, Wear | ''>>>;
}
export const NAMES: Record<Species, string> = { cat: 'มะลิ', dog: 'ข้าวตัง', rabbit: 'ปุยฝ้าย', bear: 'คุกกี้', fox: 'ส้มจี๊ด', panda: 'โมจิ' };
export const PAL_NAME = 12;
export const FOLK = Object.keys(SPECIES) as Species[];

/** Minutes together that open each level, and what comes with it. */
export const LEVELS: readonly { min: number; name: string; gift?: Wear }[] = [
  { min: 0, name: 'เพิ่งรู้จักกัน' }, { min: 60, name: 'เริ่มคุ้นเคย', gift: 'scarf' }, { min: 240, name: 'เพื่อนสนิท', gift: 'bag' },
  { min: 600, name: 'คู่หู', gift: 'hat' }, { min: 1500, name: 'เหมือนครอบครัว', gift: 'glasses' }, { min: 3000, name: 'เพื่อนแท้' },
];
export const nobody = (): Pals => ({ since: [], names: {}, wears: {} });
export const companion = (p: Pals): Species => p.since.at(-1)?.[1] ?? 'cat';
export const nameOfPal = (p: Pals, who = companion(p)): string => p.names[who] || NAMES[who];
/** The other five, in the order they move in. */
export const neighbours = (p: Pals): Species[] => { const me = companion(p); return FOLK.filter((x) => x !== me); };

/** Minutes of focus with each animal. Before anyone was chosen it was the cat. */
export function together(p: Pals, log: readonly { at: number; min: number }[]): Record<Species, number> {
  const out = Object.fromEntries(FOLK.map((k) => [k, 0])) as Record<Species, number>;
  let i = 0, who: Species = 'cat';
  for (const e of log) { while (i < p.since.length && p.since[i]![0] <= e.at) who = p.since[i++]![1]; out[who] += e.min; }
  return out;
}
/** A known first meeting and the completed rounds that belong to this companion. */
export function memories(p: Pals, log: readonly { at: number; min: number }[], target: Species): { first?: number; rounds: typeof log } {
  const rounds: { at: number; min: number }[] = [];
  let i = 0, who: Species = 'cat', first = p.since.find(([, k]) => k === target)?.[0];
  for (const round of log) {
    while (i < p.since.length && p.since[i]![0] <= round.at) who = p.since[i++]![1];
    if (who !== target) continue;
    first = Math.min(first ?? round.at, round.at);
    rounds.push(round);
  }
  return { ...(first !== undefined && { first }), rounds };
}

export interface Bond { level: number; name: string; minutes: number; /** Minutes to the next level, or none left. */ togo: number | undefined; /** 0 to 1 on the way there. */ share: number; gifts: Wear[] }
export function bondOf(minutes: number): Bond {
  const level = LEVELS.findLastIndex((l) => minutes >= l.min), now = LEVELS[level]!, next = LEVELS[level + 1];
  return { level, name: now.name, minutes, togo: next && next.min - minutes, share: next ? (minutes - now.min) / (next.min - now.min) : 1, gifts: LEVELS.slice(0, level + 1).flatMap((l) => l.gift ?? []) };
}
/** What it wears now: what was picked, if it has that, or else the newest thing it was given. */
export function wearing(p: Pals, who: Species, gifts: readonly Wear[]): Wear | undefined {
  const w = p.wears[who];
  return w === '' ? undefined : w && gifts.includes(w) ? w : gifts.at(-1);
}
/** A small one grows up with you. */
export const sizeOf = (bond: Bond): number => 0.84 + Math.min(bond.level + bond.share, 5) * 0.048;

/** Choose another companion. Going back and forth on the same spot leaves no trail. */
export function choose(p: Pals, who: Species, now: number, last: number): Pals {
  const since = p.since.filter(([at]) => at <= last);
  return { ...p, since: (since.at(-1)?.[1] ?? 'cat') === who ? since : [...since, [Math.max(now, last + 1), who] as const].slice(-400) };
}

export function readPals(v: unknown): Pals {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, own = (x: unknown): x is Species => typeof x === 'string' && Object.hasOwn(SPECIES, x);
  const pairs = (x: unknown): [string, unknown][] => (x && typeof x === 'object' && !Array.isArray(x) ? Object.entries(x) : []);
  return {
    since: (Array.isArray(o.since) ? (o.since as unknown[]) : []).flatMap((e) => (Array.isArray(e) && typeof e[0] === 'number' && Number.isFinite(e[0]) && e[0] > 0 && own(e[1]) ? [[e[0], e[1]] as const] : [])).sort((a, b) => a[0] - b[0]).slice(-400),
    names: Object.fromEntries(pairs(o.names).flatMap(([k, n]) => { const t = own(k) ? line(n, PAL_NAME) : ''; return t ? [[k, t]] : []; })),
    wears: Object.fromEntries(pairs(o.wears).filter(([k, w]) => own(k) && (w === '' || (typeof w === 'string' && Object.hasOwn(WEARS, w))))),
  };
}
