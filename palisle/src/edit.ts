/*
 * Changing the island. Every change is a step: what some names held before and hold after, so it can be taken
 * back. A saved arrangement is the same names written small. No page and no Three.js here.
 */
import { bedOf, BEDS, GRID, MOST_PLACED, placed, readPut, type Look, type Placed, type Pose } from './build';
import { DYES, type Dye, type GoodId } from './goods';
import { owned, uid } from './purse';
import { isTheme } from './theme';
import { get, LIMIT, put, under, type Things } from './things';

export type Write = readonly [name: string, value: unknown];
export type Step = readonly (readonly [name: string, before: unknown, after: unknown])[];
const place = (dream: boolean, name: string): string => (dream ? `dream:${name}` : name);

/** The step that writes these. Nothing when it changes nothing. */
export function step(all: Things, writes: readonly Write[]): Step | undefined {
  const out = writes.map(([k, v]) => [k, get(all, k) ?? null, v] as const).filter(([, a, b]) => JSON.stringify(a) !== JSON.stringify(b));
  return out.length ? out : undefined;
}
export const go = (all: Things, s: Step, now: number, back = false): Things => s.reduce((t, [k, before, after]) => put(t, k, back ? before : after, now), all);

/** A name for something new. One that was put away is used again, so names never pile up. */
export function fresh(all: Things, dream: boolean, g?: GoodId): string {
  const start = place(dream, 'put:');
  if (g === 'planter' && !dream) {
    // One where something still grows comes out of the bag first.
    const free = Array.from({ length: Math.min(BEDS, owned(all).get('planter') ?? 0) }, (_, i) => i + 1).filter((n) => !get(all, `put:bed${n}`)), n = free.find((n) => get(all, `bed:${n}`)) ?? free[0];
    if (n) return `bed${n}`;
  }
  const old = Object.keys(all).find((k) => k.startsWith(start) && all[k]!.v === null && !bedOf(k.slice(start.length)));
  return old ? old.slice(start.length) : uid();
}
export const writePut = (p: Placed, dream: boolean): Write => [place(dream, `put:${p.id}`), { g: p.g, x: p.x, z: p.z, r: p.r, ...(p.c && { c: p.c }), ...(p.s && { s: p.s }), ...(p.y && { y: p.y }) }];
export const writeAway = (id: string, dream: boolean): Write => [place(dream, `put:${id}`), null];
/** Move the nth thing the island earned, put it away, or let it grow where it was. */
export const writeMove = (n: number, to: Pose | 'away' | 'home', dream: boolean): Write => [place(dream, `move:${n}`), to === 'away' ? { off: 1 } : to === 'home' ? null : { x: to.x, z: to.z, r: to.r }];
export const writeLook = (lot: number, look: Look, dream: boolean): Write => [place(dream, `look:${lot}`), look.c || look.w || look.r ? look : null];
/** Two buildings change places. `to` says where each stands now. */
export const writeSwap = (a: number, b: number, to: (lot: number) => number, dream: boolean): Write[] => ([[a, to(b)], [b, to(a)]] as const).map(([lot, at]) => [place(dream, `site:${lot}`), lot === at ? null : at]);
/** Move a building to a lot where nothing stands. */
export const writeSite = (lot: number, at: number, dream: boolean): Write => [place(dream, `site:${lot}`), lot === at ? null : at];
export const writeTheme = (t: string, dream: boolean): Write => [place(dream, 'town:theme'), t === 'spring' ? null : t];

/* ---- whole arrangements ---- */
const KINDS = ['put:', 'move:', 'site:', 'look:', 'town:theme'] as const;
/** Everything that was arranged, as short lines. */
export function lines(all: Things, dream: boolean): string[] {
  const q = (v: number): number => Math.round(v / GRID), dyes = Object.keys(DYES), dye = (c: unknown): string => String(dyes.indexOf(c as string)), theme = get(all, place(dream, 'town:theme'));
  return [
    ...placed(all, dream).map((p) => `${bedOf(p.id) ? `b ${bedOf(p.id)}` : `p ${p.g}`} ${q(p.x)} ${q(p.z)} ${p.r}${p.s || p.y ? ` ${p.c ? dye(p.c) : '-1'} ${Math.round((p.s ?? 1) * 100)} ${Math.round((p.y ?? 0) * 100)}` : p.c ? ` ${dye(p.c)}` : ''}`),
    ...under(all, place(dream, 'move:')).map(([n, v]) => { const m = v as Partial<Pose> & { off?: 1 }; return m.off ? `m ${n}` : `m ${n} ${q(m.x ?? 0)} ${q(m.z ?? 0)} ${m.r ?? 0}`; }),
    ...under(all, place(dream, 'site:')).map(([n, v]) => `s ${n} ${v as number}`),
    ...under(all, place(dream, 'look:')).map(([n, v]) => { const l = v as Look; return `l ${n} ${dye(l.c)} ${dye(l.w)} ${l.r ?? 0}`; }),
    ...(isTheme(theme) ? [`t ${theme}`] : []),
  ];
}
const sized = (n: readonly number[]): { s?: number; y?: number } => (n[4] === undefined ? {} : { s: n[4] / 100, y: (n[5] ?? 0) / 100 });
/** The step that lays the island out like this. On the real island only what someone owns is put down. */
export function layOut(all: Things, plan: readonly string[], dream: boolean): Step | undefined {
  const dyes = Object.keys(DYES) as Dye[], have = dream ? undefined : owned(all), used = new Map<GoodId, number>(), next = new Map<string, unknown>();
  const old = Object.keys(all).filter((k) => KINDS.some((s) => k.startsWith(place(dream, s))) && all[k]!.v !== null), names = Object.keys(all).filter((k) => k.startsWith(place(dream, 'put:')) && !bedOf(k.slice(place(dream, 'put:').length)));
  let beds = 0;
  for (const line of plan) {
    const [k, a = '', ...rest] = line.split(' '), n = rest.map(Number);
    if (n.some((v) => !Number.isInteger(v))) continue;
    // A planter of the real island keeps its number. One from the dream island, or one that is not there, gets the next.
    if (k === 'b' || (k === 'p' && a === 'planter' && !dream)) {
      const p = readPut('', { g: 'planter', x: n[0]! * GRID, z: n[1]! * GRID, r: n[2], ...(n[3] !== undefined && { c: dyes[n[3]] }), ...sized(n) });
      if (!p) continue;
      if (dream) { next.set(names.shift() ?? place(dream, `put:${uid()}`), writePut(p, dream)[1]); continue; }
      const own = k === 'b' ? Number(a) : ++beds;
      if (own <= Math.min(BEDS, have!.get('planter') ?? 0) && !next.has(`put:bed${own}`)) next.set(`put:bed${own}`, writePut(p, dream)[1]);
    } else if (k === 'p') {
      const p = readPut('', { g: a, x: n[0]! * GRID, z: n[1]! * GRID, r: n[2], ...(n[3] !== undefined && { c: dyes[n[3]] }), ...sized(n) }), count = p && (used.get(p.g) ?? 0);
      if (!p || (have && count! >= (have.get(p.g) ?? 0)) || next.size >= MOST_PLACED * 2) continue;
      used.set(p.g, count! + 1); next.set(names.shift() ?? place(dream, `put:${uid()}`), writePut(p, dream)[1]);
    } else if (k === 'm' && /^\d+$/.test(a)) next.set(place(dream, `move:${a}`), n.length ? { x: n[0]! * GRID, z: n[1]! * GRID, r: n[2] ?? 0 } : { off: 1 });
    else if (k === 's' && /^\d+$/.test(a)) next.set(place(dream, `site:${a}`), n[0]);
    else if (k === 'l' && /^\d+$/.test(a)) next.set(...writeLook(Number(a), { ...(dyes[n[0]!] && { c: dyes[n[0]!] }), ...(dyes[n[1]!] && { w: dyes[n[1]!] }), ...(n[2] && { r: n[2] }) }, dream));
    else if (k === 't' && isTheme(a)) next.set(...writeTheme(a, dream));
  }
  return step(all, [...old.filter((k) => !next.has(k)).map((k): Write => [k, null]), ...next]);
}

export const SLOTS = 3;
export interface Plan { at: number; count: number; lines: string[] }
const ROOM = LIMIT.value - 200;
/** Remember how the island is arranged now. Long ones are cut into parts that carry the same mark, so parts from two devices never mix. */
export function savePlan(all: Things, slot: number, from: boolean, now: number): Things {
  const parts: string[][] = [[]], mark = uid();
  for (const l of lines(all, from)) { if (JSON.stringify([...parts.at(-1)!, l]).length > ROOM) parts.push([]); parts.at(-1)!.push(l); }
  let out = put(all, `plan:${slot}`, { mark, n: parts.length, at: now }, now);
  parts.forEach((p, i) => { out = put(out, `plan:${slot}:${i}`, { mark, l: p }, now); });
  for (const [k] of under(all, `plan:${slot}:`)) if (Number(k) >= parts.length) out = put(out, `plan:${slot}:${k}`, null, now);
  return out;
}
export function planAt(all: Things, slot: number): Plan | undefined {
  const head = get(all, `plan:${slot}`) as { mark?: unknown; n?: unknown; at?: unknown } | undefined;
  if (!head || typeof head !== 'object' || typeof head.n !== 'number' || typeof head.at !== 'number') return undefined;
  const parts = Array.from({ length: Math.min(head.n, 60) }, (_, i) => get(all, `plan:${slot}:${i}`) as { mark?: unknown; l?: unknown } | undefined);
  if (parts.some((p) => !p || p.mark !== head.mark || !Array.isArray(p.l))) return undefined;
  const list = parts.flatMap((p) => p!.l as unknown[]).filter((l): l is string => typeof l === 'string');
  return { at: head.at, count: list.filter((l) => /^[pb] /.test(l)).length, lines: list };
}
