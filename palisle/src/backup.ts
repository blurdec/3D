/* Taking everything away in a file, and putting a file back without losing what is here. No page here. */
import { workOf } from './books';
import { noteOf } from './diary';
import { WAS } from './ident';
import { earn, type Island } from './island';
import { nameOfPal, type Pals } from './pal';
import { parse, type Entry, type Save } from './save';
import { merge } from './things';

export const backup = (save: Save, now: number): string => JSON.stringify({ app: 'palisle', version: 1, made: now, save: { ...save, log: save.log.map(({ up: _, ...e }) => e) } });
/** The save inside a file, or nothing when it is not one of ours. */
export function unpack(text: string): Save | undefined {
  try {
    const f = JSON.parse(text) as { app?: unknown; version?: unknown; save?: Partial<Save> } | null;
    if ((f?.app !== 'palisle' && f?.app !== WAS) || f.version !== 1) return;
    const s = f.save;
    const object = (v: unknown): boolean => !!v && typeof v === 'object' && !Array.isArray(v);
    if (!s || !Number.isSafeInteger(s.seed) || s.seed! < 1 || s.seed! > 2 ** 31 ||
        !Number.isSafeInteger(s.rounds) || s.rounds! < 0 || s.rounds! > 1e6 ||
        !Array.isArray(s.log) || !Array.isArray(s.items) || !Array.isArray(s.subjects) ||
        !object(s.things) || !object(s.settings) || !object(s.timer)) return;
    return parse(JSON.stringify(s));
  } catch { return undefined; }
}
/**
 * What is here and what was in the file. Rounds from both, each once; the island with more on it; and the newer of
 * everything else. The round that is running now stays.
 */
export function restore(here: Save, file: Save): Save {
  const log = new Map<number, Entry>(file.log.map((e) => [e.at, e]));
  for (const e of here.log) log.set(e.at, e);
  const big = file.rounds > here.rounds ? file : here, all = [...log.values()].sort((a, b) => a.at - b.at);
  const subjects = [...here.subjects, ...file.subjects.filter((s) => !here.subjects.some((x) => x.id === s.id))];
  const since = new Map([...file.pals.since, ...here.pals.since].map((e) => [e[0], e]));
  const pals: Pals = { since: [...since.values()].sort((a, b) => a[0] - b[0]), names: { ...file.pals.names, ...here.pals.names }, wears: { ...file.pals.wears, ...here.pals.wears } };
  let island: Island = big;
  while (island.rounds < all.length) island = earn(island).island;
  return parse(JSON.stringify({ ...here, seed: island.seed, items: island.items, rounds: island.rounds, log: all, subjects, pals, things: merge(here.things, file.things) }));
}

/** Text in a table. A cell that starts like a sum would be worked out by the program that opens it. */
const cell = (v: string | number): string => { const s = typeof v === 'number' ? String(v) : /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const two = (n: number): string => String(n).padStart(2, '0');
/** Every round as a row, for a spreadsheet. */
export function table(save: Save): string {
  const names = new Map(save.subjects.map((s) => [s.id, s.name])), clock = (d: Date): string => `${two(d.getHours())}:${two(d.getMinutes())}`;
  let i = 0, who = save.pals.since[0]?.[1];
  const rows = save.log.map((e) => {
    while (i < save.pals.since.length && save.pals.since[i]![0] <= e.at) who = save.pals.since[i++]![1];
    const end = new Date(e.at), start = new Date(e.at - e.min * 60_000);
    return [`${end.getFullYear()}-${two(end.getMonth() + 1)}-${two(end.getDate())}`, e.vague ? '' : clock(start), e.vague ? '' : clock(end), Math.round(e.min), names.get(e.sub) ?? '', nameOfPal(save.pals, i ? who! : 'cat'), workOf(save.things, e.job ?? '')?.name ?? '', noteOf(save.things, e.at)];
  });
  return `\ufeff${[['วันที่', 'เริ่ม', 'จบ', 'นาที', 'วิชา', 'คู่หู', 'งานหรือหนังสือ', 'บันทึก##note'], ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
