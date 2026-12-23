/*
 * What the island has earned: one thing for each focus round, and larger things at set numbers of
 * rounds. No Three.js here; the world only shows what this decides.
 */

import { dice, HOUSE, ISLET, MAIN, PATH, reach, WING, type Land } from './world/layout';

export type Group = 'tree' | 'flower' | 'rock';
/** `room` is the radius each thing keeps to itself. `shape` and `tones` are how it is drawn. */
export const KINDS = {
  oak: { group: 'tree', name: 'ต้นไม้พุ่ม', unit: 'ต้น', room: 0.7, shape: 'round', tones: ['#a8dd9b', '#97d69a', '#bfe39a'] },
  sakura: { group: 'tree', name: 'ต้นซากุระ', unit: 'ต้น', room: 0.7, shape: 'round', tones: ['#ffc4d6', '#ffd3df', '#f9b6cd'] },
  pine: { group: 'tree', name: 'ต้นสน', unit: 'ต้น', room: 0.62, shape: 'pine', tones: ['#93d3b4', '#83c9ae', '#a5dcc0'] },
  palm: { group: 'tree', name: 'ต้นมะพร้าว', unit: 'ต้น', room: 0.7, shape: 'palm', tones: ['#9fdc9f', '#b3e094'] },
  tulip: { group: 'flower', name: 'ดอกทิวลิป', unit: 'กอ', room: 0.35, shape: 'tulip', tones: ['#ff9fae', '#ffd27a', '#ffb38a', '#e9a8e0'] },
  daisy: { group: 'flower', name: 'ดอกเดซี่', unit: 'กอ', room: 0.35, shape: 'daisy', tones: ['#ffffff', '#ffe3ee', '#dfe9ff'] },
  lavender: { group: 'flower', name: 'ลาเวนเดอร์', unit: 'กอ', room: 0.35, shape: 'lavender', tones: ['#c3aef0', '#b0b4f5'] },
  boulder: { group: 'rock', name: 'ก้อนหิน', unit: 'ก้อน', room: 0.54, shape: 'boulder', tones: ['#d5cfdc', '#dcd3cb', '#c8d0da'] },
  stack: { group: 'rock', name: 'หินซ้อน', unit: 'กอง', room: 0.42, shape: 'stack', tones: ['#d9d2dd', '#e2d8cf'] },
} as const satisfies Record<string, { group: Group; name: string; unit: string; room: number; shape: string; tones: readonly string[] }>;
export type Kind = keyof typeof KINDS;
export type Shape = (typeof KINDS)[Kind]['shape'];

/** `grown` counts the times it grew taller because the island had no room for anything new. */
export interface Item { kind: Kind; x: number; z: number; turn: number; size: number; tone: number; grown: number }
export interface Island { seed: number; rounds: number; items: Item[] }

export const UNLOCKS = [
  { at: 5, id: 'house', name: 'บ้าน' },
  { at: 10, id: 'bridge', name: 'สะพานไม้' },
  { at: 20, id: 'lighthouse', name: 'ประภาคาร' },
  { at: 40, id: 'wing', name: 'เกาะขยาย' },
] as const;
export type Unlock = (typeof UNLOCKS)[number];
export function nextUnlock(rounds: number): (Unlock & { togo: number; from: number }) | undefined {
  const i = UNLOCKS.findIndex((u) => rounds < u.at), u = UNLOCKS[i];
  return u && { ...u, togo: u.at - rounds, from: UNLOCKS[i - 1]?.at ?? 0 };
}

/** Land that things may stand on after this many rounds. */
export const landsAt = (rounds: number): Land[] => (rounds >= 40 ? [MAIN, WING] : [MAIN]);
export const allLands = (rounds: number): Land[] => [...landsAt(rounds), ISLET];

/** Most things there can ever be, which is also the size of the drawing buffers. */
export const MOST = 600;
const CHANCE: readonly [Group, number][] = [['tree', 0.4], ['flower', 0.38], ['rock', 0.22]];
const KEEP_OFF = [{ x: 0, z: 0, r: 1.9 }, HOUSE, ...PATH];
type Spot = Pick<Item, 'kind' | 'x' | 'z'>;

export const apart = (a: Spot, b: Spot): boolean => Math.hypot(a.x - b.x, a.z - b.z) >= KINDS[a.kind].room + KINDS[b.kind].room;
/** Off the middle tree, the house and the path, even before they are there. */
export const clear = (s: Spot): boolean => KEEP_OFF.every((k) => Math.hypot(s.x - k.x, s.z - k.z) >= k.r + KINDS[s.kind].room);

function findSpot(kind: Kind, items: readonly Item[], lands: readonly Land[], roll: () => number): Spot | undefined {
  const { room } = KINDS[kind], taken = [...KEEP_OFF, ...items.map((i) => ({ x: i.x, z: i.z, r: KINDS[i.kind].room }))];
  const fits = (x: number, z: number): boolean => {
    for (const t of taken) { const dx = x - t.x, dz = z - t.z, d = t.r + room; if (dx * dx + dz * dz < d * d) return false; }
    return lands.some((l) => reach(l, x, z) < 0.94 - (room * 0.8) / l.r);
  };
  const anywhere = (l: Land): [number, number] => { const a = roll() * Math.PI * 2, d = Math.sqrt(roll()) * l.r * 1.15; return [round(l.x + Math.cos(a) * d), round(l.z + Math.sin(a) * d)]; };
  // New land first, so the grown part does not stay empty for long.
  for (const l of [...lands].reverse()) for (let i = 0; i < 40; i++) { const [x, z] = anywhere(l); if (fits(x, z)) return { kind, x, z }; }
  // Getting crowded: look everywhere, starting at a random place.
  const STEP = 0.3, gaps: Spot[] = [];
  for (const l of lands) for (let x = l.x - l.r * 1.15; x < l.x + l.r * 1.15; x += STEP) for (let z = l.z - l.r * 1.15; z < l.z + l.r * 1.15; z += STEP) {
    const s = { kind, x: round(x), z: round(z) };
    if (fits(s.x, s.z)) gaps.push(s);
  }
  return gaps[Math.floor(roll() * gaps.length)];
}
const round = (v: number): number => Math.round(v * 100) / 100;

/**
 * Add the reward for one finished focus round. The same island always gets the same reward, so two
 * tabs that finish a round at the same moment agree.
 */
export function earn(island: Island): { island: Island; index: number; grew: boolean } {
  const rounds = island.rounds + 1, roll = dice(island.seed + rounds * 7919), lands = landsAt(island.rounds); // land won by this round is still rising
  let r = roll();
  const group = CHANCE.find(([, p]) => (r -= p) < 0)?.[0] ?? 'flower';
  const of = (g: Group): Kind[] => (Object.keys(KINDS) as Kind[]).filter((k) => KINDS[k].group === g);
  const pick = (g: Group): Kind => { const all = of(g); return all[Math.floor(roll() * all.length)]!; };
  // When a tree no longer fits, a smaller thing may.
  for (const kind of [pick(group), pick('rock'), pick('flower')]) {
    const spot = island.items.length < MOST && findSpot(kind, island.items, lands, roll);
    if (spot) {
      const item: Item = { ...spot, turn: round(roll() * Math.PI * 2), size: round(0.88 + roll() * 0.24), tone: Math.floor(roll() * KINDS[kind].tones.length), grown: 0 };
      return { island: { ...island, rounds, items: [...island.items, item] }, index: island.items.length, grew: false };
    }
  }
  const least = Math.min(...island.items.map((i) => i.grown)), small = island.items.flatMap((i, n) => (i.grown === least ? [n] : []));
  const index = small[Math.floor(roll() * small.length)]!;
  return { island: { ...island, rounds, items: island.items.map((i, n) => (n === index ? { ...i, grown: i.grown + 1 } : i)) }, index, grew: true };
}
