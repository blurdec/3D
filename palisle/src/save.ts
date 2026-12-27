import { ID } from './ident';
import { KINDS, MOST, type Island, type Item, type Kind } from './island';
import { nobody, readPals, type Pals } from './pal';
import { BEATS, KEPT, LAST, LAYERS, SLIDES, type Beat, type Blend, type Layer, type Slide, type Sound } from './sound';
import { dayKey, daysOf } from './stats';
import { readThings, type Things } from './things';
import { CYCLE, fresh, LONGEST, type Phase, type Timer } from './timer';

export interface Settings {
  focus: number; short: number; long: number; muted: boolean; sound: Sound;
  /** Count up instead of down while focusing. */ up: boolean;
  /** Start the next round by itself. */ auto: boolean;
  /** Keep the screen on during focus. */ awake: boolean;
  /** Tell when a round ends while the page is out of sight. */ nudge: boolean;
  /** Count down once, without breaks. */ solo: boolean; /** Minutes of that. */ once: number;
  /** Nothing but the time and the companion during focus. */ deep: boolean;
}
/** What was done on one day. */
export interface Day { minutes: number; rounds: number }
/** One finished focus round: when it ended, how long it was, and for which subject. */
export interface Entry { at: number; min: number; sub: string; /** What was worked on (jobs.ts). */ job?: string; /** From before the hour was kept: only its day is known. */ vague?: true; /** The account has it. */ up?: true }
/** Something to study. One that was removed stays, so old rounds keep their name. */
export interface Subject { id: string; name: string; tone: number; gone?: true }
export interface Save extends Island { timer: Timer; settings: Settings; /** From before there were jobs. */ task: string; /** The job that is chosen, or none. */ job: string; log: readonly Entry[]; subjects: readonly Subject[]; /** The chosen one, or none. */ subject: string; pals: Pals; /** Stay close to the companion, or see the whole island. */ near: boolean; /** Everything small: goals, birthdays, letters that were read. */ things: Things }

/** Shortest, longest and usual minutes for each kind of round. */
export const RANGE: Record<Phase, readonly [min: number, max: number, usual: number]> = {
  focus: [1, 120, 25], short: [1, 60, 5], long: [1, 60, 15],
};
export const ONCE = [1, LONGEST, 45] as const;
export const single = (v: unknown): number => Math.round(num(v, ...ONCE));

export const debug = typeof location !== 'undefined' && (new URLSearchParams(location.search).get('debug') === '1' || location.hash === '#debug');
/** Test mode has its own save, so five-second rounds never reach the real island. */
export const KEY = debug ? `${ID}:debug` : ID;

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
  return { ...base, phase, cycle, length, endsAt, minutes: num(t.minutes, 0, LONGEST, 0), held: num(t.held, 0, length, 0), status: busy ? (t.status as Timer['status']) : 'idle', ...(t.up === true && { up: true as const }), ...(t.solo === true && { solo: true as const }) };
}

function readItem(v: unknown): Item[] {
  const i = obj(v), ok = [i.x, i.z].every((n) => typeof n === 'number' && Number.isFinite(n));
  if (!ok || typeof i.kind !== 'string' || !Object.hasOwn(KINDS, i.kind)) return [];
  const kind = i.kind as Kind;
  return [{ kind, x: i.x as number, z: i.z as number, turn: num(i.turn, 0, 7, 0), size: num(i.size, 0.5, 1.5, 1), tone: Math.floor(num(i.tone, 0, KINDS[kind].tones.length - 1, 0)), grown: Math.floor(num(i.grown, 0, 1e4, 0)) }];
}
function readSound(v: unknown): Sound {
  const s = obj(v), loud = obj(s.loud), slides = obj(s.slides), some = (x: unknown): Layer[] => LAYERS.filter((l) => Array.isArray(x) && x.includes(l));
  const kept = (Array.isArray(s.kept) ? s.kept : []).map(obj).flatMap((k): Blend[] => {
    const name = typeof k.name === 'string' ? k.name.trim().slice(0, 24) : '', on = some(k.on);
    return name && on.length ? [{ name, on, loud: Object.fromEntries(on.map((l) => [l, num(obj(k.loud)[l], 0.05, 1, 0.6)])) }] : [];
  }).slice(-KEPT);
  return {
    on: some(s.on),
    loud: Object.fromEntries(LAYERS.map((l) => [l, num(loud[l], 0.05, 1, 0.6)])) as Record<Layer, number>,
    beat: typeof s.beat === 'string' && Object.hasOwn(BEATS, s.beat) ? (s.beat as Beat) : 'beta',
    song: { on: obj(s.song).on !== false, loud: num(obj(s.song).loud, 0.05, 1, 0.45) },
    slides: Object.fromEntries(SLIDES.map((k) => [k, num(slides[k], 0, 1, 1)])) as Record<Slide, number>, hush: s.hush === true,
    fond: some(s.fond), last: (Array.isArray(s.last) ? s.last : []).filter((l, i, all): l is Layer => LAYERS.includes(l as Layer) && all.indexOf(l) === i).slice(0, LAST), kept,
  };
}
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const MANY = 20_000;
function readLog(v: Loose): Entry[] {
  if (Array.isArray(v.log)) {
    const seen = new Map<number, Entry>();
    for (const e of v.log.map(obj)) if (typeof e.at === 'number' && Number.isFinite(e.at) && e.at > 0) seen.set(e.at, { at: e.at, min: num(e.min, 0, 1440, 0), sub: typeof e.sub === 'string' ? e.sub.slice(0, 12) : '', ...(typeof e.job === 'string' && e.job && { job: e.job.slice(0, 12) }), ...(e.vague === true && { vague: true as const }), ...(e.up === true && { up: true as const }) });
    return [...seen.values()].sort((a, b) => a.at - b.at).slice(-MANY);
  }
  // Saves from before subjects kept only a total for each day.
  return Object.entries(obj(v.days)).filter(([k]) => /^\d{4}-\d\d-\d\d$/.test(k)).sort().flatMap(([k, d]) => {
    const [y, m, n] = k.split('-').map(Number), rounds = Math.floor(num(obj(d).rounds, 0, 200, 0)), minutes = num(obj(d).minutes, 0, 1440, 0), each = Math.floor(minutes / rounds);
    return Array.from({ length: rounds }, (_, i): Entry => ({ at: new Date(y!, m! - 1, n!, 12, 0, i).getTime(), min: i ? each : minutes - each * (rounds - 1), sub: '', vague: true }));
  });
}
export const TONES = 8, SHOWN = 8;
export function readSubjects(v: unknown): Subject[] {
  const seen = new Set<string>();
  return list(v).map(obj).flatMap((s): Subject[] => {
    const name = typeof s.name === 'string' ? s.name.trim().slice(0, 24) : '';
    if (typeof s.id !== 'string' || !s.id || s.id.length > 12 || seen.has(s.id) || !name) return [];
    seen.add(s.id);
    return [{ id: s.id, name, tone: Math.floor(num(s.tone, 0, TONES - 1, 0)), ...(s.gone === true && { gone: true as const }) }];
  }).slice(0, 100);
}

/** Read a save from text. Anything missing or broken falls back to its usual value. */
export function parse(raw: string | null): Save {
  let v: Loose = {};
  try { v = obj(JSON.parse(raw ?? 'null')); } catch { /* unreadable: start again */ }
  const s = obj(v.settings);
  const subjects = readSubjects(v.subjects);
  const things = readThings(v.things);
  const items = list(v.items).flatMap(readItem).slice(0, MOST);
  return {
    seed: Math.floor(num(v.seed, 1, 2 ** 31, 1 + Math.random() * 1e9)),
    rounds: Math.floor(num(v.rounds, 0, 1e6, items.length)),
    items,
    log: readLog(v),
    subjects,
    subject: subjects.find((x) => x.id === v.subject && !x.gone)?.id ?? '',
    timer: readTimer(v.timer),
    pals: v.pals ? readPals(v.pals) : nobody(),
    near: v.near !== false,
    things,
    settings: { focus: minutes('focus', s.focus), short: minutes('short', s.short), long: minutes('long', s.long), muted: s.muted === true, sound: readSound(s.sound), up: s.up === true, auto: s.auto === true, awake: s.awake !== false, nudge: s.nudge === true, solo: s.solo === true && s.up !== true, once: single(s.once), deep: s.deep === true },
    task: typeof v.task === 'string' ? v.task.slice(0, 80) : '',
    job: typeof v.job === 'string' && (things[`job:${v.job}`]?.v || things[`book:${v.job}`]?.v) ? v.job : '',
  };
}
export const empty = (): Save => parse(null);

/** A copy from an earlier day, in case the save itself is ever unreadable. */
const SPARE = `${KEY}:spare`;
const sound = (raw: string | null): boolean => { try { return !!raw && typeof (JSON.parse(raw) as { rounds?: unknown } | null)?.rounds === 'number'; } catch { return false; } };
export function load(key = KEY): Save {
  try {
    const raw = localStorage.getItem(key);
    if (key === KEY) known = raw;
    if (key === KEY && raw !== null && !sound(raw)) { const spare = localStorage.getItem(SPARE); if (sound(spare)) return parse(spare); }
    return parse(raw);
  } catch { return empty(); }
}
/** The copy belongs to whoever was here. */
export function dropSpare(): void { try { localStorage.removeItem(SPARE); localStorage.removeItem(`${SPARE}:day`); } catch { /* nothing was kept */ } }
/** Once a day, put yesterday's save aside. One with less in it never replaces one with more. */
export function setAside(now: number): void {
  try {
    const raw = localStorage.getItem(KEY), old = localStorage.getItem(SPARE), day = dayKey(now), had = localStorage.getItem(`${SPARE}:day`);
    if (had === day || !sound(raw) || (sound(old) && parse(old).log.length > parse(raw).log.length + 50)) return;
    localStorage.setItem(SPARE, raw!); localStorage.setItem(`${SPARE}:day`, day);
  } catch { /* no room for a second copy */ }
}
/** What this page wrote or read last, to notice what another one wrote meanwhile. */
let known: string | null | undefined;
/** The stored save when another tab has changed it since, or undefined. */
export function lately(): string | undefined { try { const raw = localStorage.getItem(KEY); return raw !== null && known !== undefined && raw !== known ? raw : undefined; } catch { return undefined; } }
/** False when the browser refuses to store, for example with storage blocked or full. */
export function store(s: Save): boolean {
  // The day totals are for an older version still open in another tab, which would otherwise lose them.
  try { const raw = JSON.stringify({ ...s, days: daysOf(s.log) }); localStorage.setItem(KEY, raw); known = raw; return true; } catch { return false; }
}
