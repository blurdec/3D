/*
 * Keeps this browser and the account alike. Pure: it says what to send, and what the save becomes
 * once the answer is here. Rounds are joined, the larger island stays, and settings are joined by
 * what each side changed since they last agreed.
 */
import { settledOn } from './build';
import type { Card } from './card';
import { PAY } from './club';
import { BUY } from './economy';
import { earn, type Island } from './island';
import { readPals, type Pals } from './pal';
import { minutes, parse, readSubjects, type Entry, type Save, type Subject } from './save';
import { dayKey } from './stats';
import { fits, type Thing } from './things';

export interface Me { earlyIslander?: true; id: string; created: number; name: string; card: Card; slug: string | null; /** On the page of islands to visit. */ shown?: true; /** Someone who looks after the site. */ role?: string }
export interface Prefs { focus: number; short: number; long: number; subjects: readonly Subject[]; pals: Pals }
/** What is remembered about the account between calls. */
export interface Account { user: Me; cursor: number; rev: number; /** Rounds of the island it holds. */ isle: number; saved: number; /** The settings both sides agreed on. Nothing before the first call. */ prefs: Prefs | null; /** How far the small things have been read. */ seen?: number }
export const joined = (user: Me): Account => ({ user, cursor: 0, rev: -1, isle: -1, saved: -1, prefs: null });

type Row = readonly [at: number, min: number, sub: string, vague: number, job?: string];
type Note = readonly [name: string, value: unknown, t: number];
export interface Ask { user?: string; cursor: number; rev: number; saved: number; seen: number; rounds?: (readonly [at: number, day: string, min: number, sub: string, vague: number, job: string])[]; island?: Island; prefs?: Prefs; things?: Note[] }
export interface Reply { user: Me; rounds: readonly Row[]; cursor: number; more: boolean; isle: number; rev: number; island?: unknown; saved: number; prefs?: unknown; things?: readonly Note[]; seen?: number; /** Purchases the account cannot pay for. */ refused?: readonly string[] }
const PAGE = 3000, NOTES = 400;

const prefsOf = (s: Save): Prefs => ({ focus: s.settings.focus, short: s.settings.short, long: s.settings.long, subjects: s.subjects, pals: s.pals });
const readPrefs = (v: unknown): Prefs => { const p = (v ?? {}) as Record<string, unknown>; return { focus: minutes('focus', p.focus), short: minutes('short', p.short), long: minutes('long', p.long), subjects: readSubjects(p.subjects), pals: readPals(p.pals) }; };
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** What this browser has that the account lacks. The very first call only listens. */
export function ask(save: Save, a: Account): Ask {
  const base: Ask = { user: a.user.id, cursor: a.cursor, rev: a.rev, saved: a.saved, seen: a.seen ?? 0 };
  if (!a.prefs) return base;
  const fresh = save.log.filter((e) => !e.up), rounds = fresh.slice(0, PAGE).map((e) => [e.at, dayKey(e.at), Math.round(e.min), e.sub, e.vague ? 1 : 0, e.job ?? ''] as const), prefs = prefsOf(save);
  // What was bought is paid with rounds, so it goes along once all of those do.
  const things = Object.entries(save.things).filter(([k, x]) => !x.up && !k.startsWith(PAY) && !(fresh.length > PAGE && k.startsWith(BUY))).slice(0, NOTES).map(([k, x]): Note => [k, x.v, x.t]);
  return { ...base, ...(rounds.length && { rounds }), ...(save.rounds > a.isle && { island: { seed: save.seed, rounds: save.rounds, items: save.items } }), ...(!same(prefs, a.prefs) && { prefs }), ...(things.length && { things }) };
}
/** True when there is something to send. */
export const behind = (save: Save, a: Account): boolean => { const q = ask(save, a); return !!(q.rounds ?? q.island ?? q.prefs ?? q.things) || !a.prefs; };

/** For each value, whoever changed it since `base` is right. When both did, this browser is. */
const pick = <T>(base: T, mine: T, theirs: T): T => (same(base, mine) ? theirs : mine);
/** Who was the companion when is joined from both sides, and names and clothes one animal at a time. */
function joinPals(base: Pals, mine: Pals, theirs: Pals): Pals {
  const each = <T>(b: Readonly<Record<string, T>>, m: Readonly<Record<string, T>>, t: Readonly<Record<string, T>>): Record<string, T> => Object.fromEntries([...new Set([...Object.keys(t), ...Object.keys(m)])].flatMap((k) => { const v = pick(b[k], m[k], t[k]); return v === undefined ? [] : [[k, v]]; }));
  const gone = (from: Pals): Set<number> => new Set(base.since.map(([at]) => at).filter((at) => !from.since.some(([x]) => x === at))), out = [gone(mine), gone(theirs)];
  return readPals({ since: [...new Map([...theirs.since, ...mine.since].filter(([at]) => !out.some((s) => s.has(at))).map((e) => [e[0], e])).values()], names: each(base.names as Record<string, string>, mine.names as Record<string, string>, theirs.names as Record<string, string>), wears: each(base.wears as Record<string, string>, mine.wears as Record<string, string>, theirs.wears as Record<string, string>) });
}
function join(base: Prefs, mine: Prefs, theirs: Prefs): Prefs {
  const by = (p: Prefs): Map<string, Subject> => new Map(p.subjects.map((s) => [s.id, s])), b = by(base), m = by(mine), t = by(theirs);
  const subjects = [...new Set([...t.keys(), ...m.keys()])].map((id) => (m.has(id) && t.has(id) ? pick(b.get(id), m.get(id)!, t.get(id)!) : (m.get(id) ?? t.get(id))!) as Subject);
  return { focus: pick(base.focus, mine.focus, theirs.focus), short: pick(base.short, mine.short, theirs.short), long: pick(base.long, mine.long, theirs.long), subjects, pals: joinPals(base.pals, mine.pals, theirs.pals) };
}

/** The save and the account after an answer. The save may have moved on while waiting, so it is the one of now. */
export function take(save: Save, a: Account, sent: Ask, r: Reply): { save: Save; account: Account } {
  const theirs = r.prefs === undefined ? a.prefs! : readPrefs(r.prefs), first = !a.prefs;
  let mine = prefsOf(save), log: readonly Entry[] = save.log, { subject } = save;
  if (first && r.saved > 0) {
    // Joining an account that is in use: a subject with the same name is the same subject, and its times stay.
    const twin = new Map(mine.subjects.flatMap((s) => { const t = theirs.subjects.find((x) => x.name === s.name); return t ? [[s.id, t.id] as const] : []; }));
    log = log.map((e) => (twin.has(e.sub) ? { ...e, sub: twin.get(e.sub)! } : e));
    subject = twin.get(subject) ?? subject;
    mine = { ...theirs, subjects: mine.subjects.filter((s) => !twin.has(s.id)), pals: { ...theirs.pals, since: mine.pals.since } };
  }
  // Nobody was sent away on a browser that never heard of the account's companions.
  const prefs = join(first ? { ...theirs, pals: { ...theirs.pals, since: [] } } : a.prefs!, mine, theirs);

  const done = new Set(sent.rounds?.map(([at]) => at)), all = new Map(log.map((e) => [e.at, done.has(e.at) && !e.up ? { ...e, up: true as const } : e]));
  for (const [at, min, sub, vague, job] of r.rounds) all.set(at, { at, min, sub, ...(job && { job }), ...(vague && { vague: true as const }), up: true });
  const next = [...all.values()].sort((x, y) => x.at - y.at);

  const other = r.island ? parse(JSON.stringify(r.island)) : undefined;
  let island: Island = other && other.rounds >= save.rounds ? other : save;
  // Rounds from another device earn their things here, in the same way.
  while (island.rounds < next.length) island = earn(island, settledOn(save.things, island.items)).island;

  /* What was sent has arrived, unless it changed again meanwhile. What came back is right, unless something newer waits here. */
  const things: Record<string, Thing> = { ...save.things }, told = new Map(sent.things?.map(([k, , t]) => [k, t]));
  // Whoever joins an island that is in use keeps its name and its goals: what was typed here as a guest only fills a gap.
  if (first) for (const k of Object.keys(things)) if (/^(town:name|tour|goal:)/.test(k) && !things[k]!.up) things[k] = { v: things[k]!.v, t: 1 };
  // What a club paid belongs to the account it paid. One that was closed takes it along.
  if (first) for (const k of Object.keys(things)) if (k.startsWith(PAY)) delete things[k];
  for (const [k, t] of told) if (things[k]?.t === t) things[k] = { v: things[k].v, t, up: true };
  for (const k of r.refused ?? []) if (told.has(k) && things[k]?.t === told.get(k)) delete things[k];
  for (const [k, v, t] of r.things ?? []) { const x = things[k]; if (fits(k, v) && (!x || t >= x.t || (x.up && told.get(k) === x.t))) things[k] = { v, t, up: true }; }

  return {
    save: { ...save, things, seed: island.seed, rounds: island.rounds, items: island.items, log: next, subjects: prefs.subjects, pals: prefs.pals, subject: prefs.subjects.some((s) => s.id === subject && !s.gone) ? subject : '', settings: { ...save.settings, focus: prefs.focus, short: prefs.short, long: prefs.long } },
    account: { user: r.user, cursor: r.cursor, rev: r.rev, isle: r.isle, saved: r.saved, prefs: theirs, seen: r.seen ?? a.seen ?? 0 },
  };
}
