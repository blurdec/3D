import { KINDS, MOST, type Island, type Item, type Kind } from './island';
import { BEATS, LAYERS, type Beat, type Layer, type Sound } from './sound';
import { CYCLE, fresh, type Phase, type Timer } from './timer';

export interface Settings { focus: number; short: number; long: number; muted: boolean; sound: Sound }
/** What was done on one day. */
export interface Day { minutes: number; rounds: number }
export interface Save extends Island { timer: Timer; settings: Settings; task: string; /** By local date, like 2026-12-23. */ days: Record<string, Day> }

/** Shortest, longest and usual minutes for each kind of round. */
export const RANGE: Record<Phase, readonly [min: number, max: number, usual: number]> = {
  focus: [1, 120, 25], short: [1, 60, 5], long: [1, 60, 15],
};

export const debug = typeof location !== 'undefined' && (new URLSearchParams(location.search).get('debug') === '1' || location.hash === '#debug');
/** Test mode has its own save, so five-second rounds never reach the real island. */
export const KEY = debug ? 'focus-island:debug' : 'focus-island';

type Loose = Record<string, unknown>;
const obj = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : {});
const num = (v: unknown, min: number, max: number, other: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : other;
export const minutes = (phase: Phase, v: unknown): number => { const [a, b, c] = RANGE[phase]; return Math.round(num(v, a, b, c)); };

function readTimer(v: unknown): Timer {
  const t = obj(v), whole = Number.MAX_SAFE_INTEGER, base = fresh();
  const phase: Phase = t.phase === 'short' || t.phase === 'long' ? t.phase : 'focus';
  const cycle = Math.floor(num(t.cycle, 0, CYCLE, 0)), length = num(t.length, 0, whole, 0), endsAt = num(t.endsAt, 0, whole, 0);
  const busy = (t.status === 'running' || t.status === 'paused') && length > 0 && endsAt > 0;
  return { ...base, phase, cycle, length, endsAt, minutes: num(t.minutes, 0, 120, 0), held: num(t.held, 0, length, 0), status: busy ? (t.status as Timer['status']) : 'idle' };
}

function readItem(v: unknown): Item[] {
  const i = obj(v), ok = [i.x, i.z].every((n) => typeof n === 'number' && Number.isFinite(n));
  if (!ok || typeof i.kind !== 'string' || !Object.hasOwn(KINDS, i.kind)) return [];
  const kind = i.kind as Kind;
  return [{ kind, x: i.x as number, z: i.z as number, turn: num(i.turn, 0, 7, 0), size: num(i.size, 0.5, 1.5, 1), tone: Math.floor(num(i.tone, 0, KINDS[kind].tones.length - 1, 0)), grown: Math.floor(num(i.grown, 0, 1e4, 0)) }];
}
function readSound(v: unknown): Sound {
  const s = obj(v), loud = obj(s.loud);
  return {
    on: LAYERS.filter((l) => Array.isArray(s.on) && s.on.includes(l)),
    loud: Object.fromEntries(LAYERS.map((l) => [l, num(loud[l], 0.05, 1, 0.6)])) as Record<Layer, number>,
    beat: typeof s.beat === 'string' && Object.hasOwn(BEATS, s.beat) ? (s.beat as Beat) : 'beta',
  };
}
function readDays(v: unknown): Record<string, Day> {
  return Object.fromEntries(Object.entries(obj(v)).filter(([k]) => /^\d{4}-\d\d-\d\d$/.test(k)).map(([k, d]) => [k, { minutes: num(obj(d).minutes, 0, 1440, 0), rounds: Math.floor(num(obj(d).rounds, 0, 1e4, 0)) }]));
}

/** Read a save from text. Anything missing or broken falls back to its usual value. */
export function parse(raw: string | null): Save {
  let v: Loose = {};
  try { v = obj(JSON.parse(raw ?? 'null')); } catch { /* unreadable: start again */ }
  const s = obj(v.settings);
  const items = (Array.isArray(v.items) ? v.items : []).flatMap(readItem).slice(0, MOST);
  return {
    seed: Math.floor(num(v.seed, 1, 2 ** 31, 1 + Math.random() * 1e9)),
    rounds: Math.floor(num(v.rounds, 0, 1e6, items.length)),
    items,
    days: readDays(v.days),
    timer: readTimer(v.timer),
    settings: { focus: minutes('focus', s.focus), short: minutes('short', s.short), long: minutes('long', s.long), muted: s.muted === true, sound: readSound(s.sound) },
    task: typeof v.task === 'string' ? v.task.slice(0, 80) : '',
  };
}
export const empty = (): Save => parse(null);

export function load(): Save { try { return parse(localStorage.getItem(KEY)); } catch { return empty(); } }
/** False when the browser refuses to store, for example with storage blocked or full. */
export function store(s: Save): boolean { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
