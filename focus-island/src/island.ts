/*
 * What the island has earned: one thing for each focus round, and larger things at set numbers of
 * rounds. No Three.js here; the world only shows what this decides.
 */

import { isleFor } from './where';
import { dice, inland, plan, OPENS, share, type Built, type Isle } from './world/layout';

export type Group = 'tree' | 'flower' | 'rock';
/** `room` is the radius each thing keeps to itself. `tones` tint its leaves or petals. */
export const KINDS = {
  raintree: { group: 'tree', name: 'ต้นจามจุรี', unit: 'ต้น', room: 0.95, tones: ['#7d9a4a', '#6f9247', '#8aa552'] },
  trumpet: { group: 'tree', name: 'ต้นชมพูพันธุ์ทิพย์', unit: 'ต้น', room: 0.82, tones: ['#e58fb0', '#eda3bd', '#dd7ea6'] },
  pine: { group: 'tree', name: 'ต้นสน', unit: 'ต้น', room: 0.68, tones: ['#4f7a4c', '#5a8455', '#466e4a'] },
  palm: { group: 'tree', name: 'ต้นมะพร้าว', unit: 'ต้น', room: 0.72, tones: ['#7f9f45', '#8fab4e'] },
  bougain: { group: 'flower', name: 'พุ่มเฟื่องฟ้า', unit: 'พุ่ม', room: 0.46, tones: ['#d9417f', '#c93fa0', '#f07a4a', '#f3e9ee'] },
  daisy: { group: 'flower', name: 'ดงดอกเดซี่', unit: 'แปลง', room: 0.46, tones: ['#ffffff', '#fff0c4', '#f7d3e2'] },
  lavender: { group: 'flower', name: 'ดงลาเวนเดอร์', unit: 'แปลง', room: 0.46, tones: ['#8f78cf', '#7a6fcb'] },
  boulder: { group: 'rock', name: 'หินก้อนใหญ่', unit: 'ก้อน', room: 0.6, tones: ['#8d8578', '#9a9184', '#7f7b74'] },
  stack: { group: 'rock', name: 'หมู่หิน', unit: 'กอง', room: 0.56, tones: ['#978d7e', '#86807a'] },
} as const satisfies Record<string, { group: Group; name: string; unit: string; room: number; tones: readonly string[] }>;
export type Kind = keyof typeof KINDS;

/** `grown` counts the times it grew taller because the island had no room for anything new. */
export interface Item { kind: Kind; x: number; z: number; turn: number; size: number; tone: number; grown: number; /** It grows on the second island. */ isle?: 1 }
export interface Island { seed: number; rounds: number; items: Item[] }

/** What the nth round brought, counted from 0. On a full island it made something grow instead. */
export const broughtBy = ({ items }: Island, n: number): Kind => items[n < items.length ? Math.max(0, n) : n % (items.length || 1)]?.kind ?? 'raintree';

export const UNLOCKS = [
  { at: 5, id: 'house', name: 'บ้าน' },
  { at: 10, id: 'bridge', name: 'สะพานไม้' },
  { at: 20, id: 'lighthouse', name: 'ประภาคาร' },
  { at: 40, id: 'land1', name: 'เกาะขยาย' },
  { at: 55, id: 'pier', name: 'ท่าเรือ' },
  { at: 70, id: 'clock', name: 'หอนาฬิกา' },
  { at: 85, id: 'library', name: 'หอสมุด' },
  { at: 100, id: 'land2', name: 'เนินปราสาทกับบึงบัว' },
  { at: 120, id: 'windmill', name: 'กังหันลม' },
  { at: 150, id: 'watermill', name: 'โรงสีน้ำ' },
  { at: 180, id: 'land3', name: 'ทุ่งหลังปราสาท' },
  { at: 250, id: 'castle', name: 'ปราสาท' },
  // From here on the rounds go to the second island.
  { at: OPENS, id: 'isle', name: 'เกาะที่สอง' },
  { at: OPENS + 5, id: 'house2', name: 'บ้านริมน้ำ' },
  { at: OPENS + 10, id: 'bridge2', name: 'สะพานโค้ง' },
  { at: OPENS + 15, id: 'spring', name: 'บ่อน้ำพุร้อน' },
  { at: OPENS + 20, id: 'lagoon', name: 'หมู่บ้านริมทะเลสาบ' },
  { at: OPENS + 70, id: 'fields', name: 'ทุ่งสองฝั่ง' },
  { at: OPENS + 90, id: 'balloon', name: 'ลานบอลลูน' },
  { at: OPENS + 115, id: 'wheel', name: 'ชิงช้าสวรรค์' },
  { at: OPENS + 130, id: 'giant', name: 'ต้นไม้ยักษ์' },
  { at: OPENS + 140, id: 'ridge', name: 'สันเขาหลังต้นไม้' },
  { at: OPENS + 165, id: 'stars', name: 'หอดูดาว' },
] as const;
export type Unlock = (typeof UNLOCKS)[number];
/** What the place has become. */
export const RANKS = [[0, 'เกาะร้าง'], [5, 'บ้านริมทะเล'], [40, 'หมู่บ้านเล็ก'], [100, 'หมู่บ้านใหญ่'], [180, 'เมืองเชิงปราสาท'], [250, 'เมืองปราสาท'], [OPENS, 'นักบุกเบิกเกาะใหม่'], [OPENS + 20, 'หมู่บ้านริมทะเลสาบ'], [OPENS + 130, 'เมืองใต้ต้นไม้ยักษ์']] as const;
export const rankAt = (rounds: number): string => RANKS.findLast(([at]) => rounds >= at)![1];
export function nextUnlock(rounds: number): (Unlock & { togo: number; from: number }) | undefined {
  const i = UNLOCKS.findIndex((u) => rounds < u.at), u = UNLOCKS[i];
  return u && { ...u, togo: u.at - rounds, from: UNLOCKS[i - 1]?.at ?? 0 };
}

/** Most things there can ever be on one island, which is also the size of the drawing buffers. */
export const MOST = 700;
const CHANCE: readonly [Group, number][] = [['tree', 0.45], ['flower', 0.33], ['rock', 0.22]];
const kept: (readonly Taken[] | undefined)[] = [];
const keepOff = (isle: Isle): readonly Taken[] => { const { HOUSE, PATH, PIER } = plan(isle); return (kept[isle] ??= [{ x: 0, z: 0, r: 2.1 }, HOUSE, ...PATH, { x: PIER.x, z: PIER.z, r: 1 }]); };
type Spot = Pick<Item, 'kind' | 'x' | 'z'>;
interface Taken { x: number; z: number; r: number }

export const apart = (a: Spot, b: Spot): boolean => Math.hypot(a.x - b.x, a.z - b.z) >= KINDS[a.kind].room + KINDS[b.kind].room;
/** Off the middle tree, the house, the path and the village, even where those are still to come. */
export const clear = (s: Spot, isle: Isle = 0): boolean => keepOff(isle).every((k) => Math.hypot(s.x - k.x, s.z - k.z) >= k.r + KINDS[s.kind].room) && plan(isle).outsideTown(3, s.x, s.z) >= KINDS[s.kind].room;
/** On the grass, clear of the beach. */
export const onGrass = (land: number, s: Spot): boolean => inland(land, s.x, s.z) >= 3.4 + KINDS[s.kind].room * 0.6;

const round = (v: number): number => Math.round(v * 100) / 100;
function findSpot(kind: Kind, items: readonly Item[], isle: Isle, stage: number, roll: () => number, more: readonly Taken[]): Spot | undefined {
  const { room } = KINDS[kind], { outsideTown } = plan(isle), taken = [...keepOff(isle), ...more, ...items.map((i) => ({ x: i.x, z: i.z, r: KINDS[i.kind].room }))];
  const fits = (x: number, z: number): boolean => {
    for (const t of taken) { const dx = x - t.x, dz = z - t.z, d = t.r + room; if (dx * dx + dz * dz < d * d) return false; }
    return outsideTown(3, x, z) >= room && onGrass(isle << 8 | stage, { kind, x, z });
  };
  // The first island, then the green belt around as much of the village as there is.
  const areas = [[-12, 12, -12, 12], [-32, 14, -34, -10], [-52, 26, -50, -10], [-54, 28, -74, -10]].slice(0, stage + 1) as [number, number, number, number][];
  for (const [x0, x1, z0, z1] of areas) for (let i = 0; i < 60; i++) { const x = round(x0 + roll() * (x1 - x0)), z = round(z0 + roll() * (z1 - z0)); if (fits(x, z)) return { kind, x, z }; }
  // Getting crowded: look everywhere.
  const STEP = 0.4, gaps: Spot[] = [], [x0, x1, z0, z1] = stage ? [-54, 28, -74, 12] : areas[0]!;
  for (let x = x0 + roll() * STEP; x < x1; x += STEP) for (let z = z0 + roll() * STEP; z < z1; z += STEP) if (fits(round(x), round(z))) gaps.push({ kind, x: round(x), z: round(z) });
  return gaps[Math.floor(roll() * gaps.length)];
}

/**
 * Add the reward for one finished focus round. The same island always gets the same reward, so two
 * tabs that finish a round at the same moment agree. `more` are places someone else has taken on the island it goes to.
 */
export function earn(island: Island, more: readonly Taken[] = []): { island: Island; index: number; grew: boolean } {
  const rounds = island.rounds + 1, roll = dice(island.seed + rounds * 7919), isle = isleFor(island.rounds), stage = plan(isle).stageAt(share(isle, island.rounds)), mine = island.items.filter((i) => (i.isle ?? 0) === isle); // land won by this round is still rising
  let r = roll();
  const group = CHANCE.find(([, p]) => (r -= p) < 0)?.[0] ?? 'flower';
  const of = (g: Group): Kind[] => (Object.keys(KINDS) as Kind[]).filter((k) => KINDS[k].group === g);
  const pick = (g: Group): Kind => { const all = of(g); return all[Math.floor(roll() * all.length)]!; };
  // When a tree no longer fits, a smaller thing may.
  for (const kind of [pick(group), pick('rock'), pick('flower')]) {
    const spot = mine.length < MOST && findSpot(kind, mine, isle, stage, roll, more);
    if (spot) {
      const item: Item = { ...spot, turn: round(roll() * Math.PI * 2), size: round(0.88 + roll() * 0.24), tone: Math.floor(roll() * KINDS[kind].tones.length), grown: 0, ...(isle && { isle }) };
      return { island: { ...island, rounds, items: [...island.items, item] }, index: island.items.length, grew: false };
    }
  }
  const least = Math.min(...mine.map((i) => i.grown)), small = island.items.flatMap((i, n) => ((i.isle ?? 0) === isle && i.grown === least ? [n] : []));
  const index = small[Math.floor(roll() * small.length)]!;
  return { island: { ...island, rounds, items: island.items.map((i, n) => (n === index ? { ...i, grown: i.grown + 1 } : i)) }, index, grew: true };
}

/** The building this round put up, if any. */
export const builtBy = (rounds: number): Built | undefined => { const isle = isleFor(rounds - 1), { townAt } = plan(isle), n = share(isle, rounds), now = townAt(n), was = townAt(n - 1); return now.find((b) => !was.some((w) => w.lot === b.lot && w.tier === b.tier)); };
