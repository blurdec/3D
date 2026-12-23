import { CYCLE, fresh, type Phase, type Timer } from './timer';

export interface Settings { focus: number; short: number; long: number; muted: boolean }
export interface Save { timer: Timer; settings: Settings; task: string }

/** Shortest, longest and usual minutes for each kind of round. */
export const RANGE: Record<Phase, readonly [min: number, max: number, usual: number]> = {
  focus: [1, 120, 25], short: [1, 60, 5], long: [1, 60, 15],
};

export const debug = typeof location !== 'undefined' && new URLSearchParams(location.search).get('debug') === '1';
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

/** Read a save from text. Anything missing or broken falls back to its usual value. */
export function parse(raw: string | null): Save {
  let v: Loose = {};
  try { v = obj(JSON.parse(raw ?? 'null')); } catch { /* unreadable: start again */ }
  const s = obj(v.settings);
  return {
    timer: readTimer(v.timer),
    settings: { focus: minutes('focus', s.focus), short: minutes('short', s.short), long: minutes('long', s.long), muted: s.muted === true },
    task: typeof v.task === 'string' ? v.task.slice(0, 80) : '',
  };
}
export const empty = (): Save => parse(null);

export function load(): Save { try { return parse(localStorage.getItem(KEY)); } catch { return empty(); } }
/** False when the browser refuses to store, for example with storage blocked or full. */
export function store(s: Save): boolean { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
