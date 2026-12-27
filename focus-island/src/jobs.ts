/*
 * What there is to do. A job may belong to a subject, wait for a day, come back on some weekdays, and be cut
 * into steps. Each is one of the small things, so it travels with the account like the rest. A finished round
 * remembers its job, so the time a job took is counted and never stored. No page here.
 */
import type { Entry, Save } from './save';
import { back, dayKey } from './stats';
import { fits, put, under, type Things } from './things';

export interface Step { t: string; ok: boolean }
export interface Job {
  id: string; name: string; /** A subject, or none. */ sub: string; /** 0 usual, 1 matters, 2 matters most. */ rank: number;
  /** The day it is for, or none yet. With `every`: the first day. */ day: string;
  /** Weekdays it comes back on, Sunday 0. */ every: readonly number[];
  /** Rounds it should take, or 0. */ want: number; inProgress?: true; steps: readonly Step[]; note: string;
  made: number; /** When it was finished, or 0. One that comes back has `days` instead. */ done: number;
  /** The days it was done, as numbers. */ days: readonly number[];
  /** Taken away, but some rounds still carry its name. */ gone: boolean;
}
export const MOST = { name: 80, note: 500, steps: 20, step: 80, days: 200, want: 20, exam: 40 } as const;
export const RANKS = ['ปกติ', 'สำคัญ', 'สำคัญมาก'] as const;
const JOB = 'job:', EXAM = 'exam:', DATE = /^\d{4}-\d\d-\d\d$/, DAY = 86_400_000;

type Loose = Record<string, unknown>;
const obj = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : {});
const text = (v: unknown, most: number): string => (typeof v === 'string' ? v.slice(0, most) : '');
const whole = (v: unknown, max: number): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : 0);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const real = (v: unknown): string => { if (typeof v !== 'string' || !DATE.test(v)) return ''; const n = Date.parse(`${v}T00:00:00Z`); return Number.isNaN(n) || new Date(n).toISOString().slice(0, 10) !== v ? '' : v; };

/** A date as a number, one apart from its neighbours. */
export const count = (day: string): number => Date.parse(`${day}T00:00:00Z`) / DAY;
export const plus = (day: string, n: number): string => new Date((count(day) + n) * DAY).toISOString().slice(0, 10);
export const weekday = (day: string): number => new Date(count(day) * DAY).getUTCDay();
/** Noon of that date, here. */
export const noon = (day: string): Date => new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), 12);

export function readJob(id: string, v: unknown): Job | undefined {
  const o = obj(v), name = text(o.n, MOST.name).trim();
  if (!name || !id || id.length > 12) return undefined;
  return {
    id, name, sub: text(o.s, 12), rank: whole(o.p, 2), day: real(o.d), every: [...new Set(list(o.w).filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 6))].sort(),
    ...(o.a === 1 && { inProgress: true as const }), want: whole(o.r, MOST.want), steps: list(o.x).flatMap((x) => (Array.isArray(x) && typeof x[0] === 'string' && x[0].trim() ? [{ t: x[0].slice(0, MOST.step), ok: x[1] === 1 }] : [])).slice(0, MOST.steps),
    note: text(o.m, MOST.note), made: whole(o.at, Number.MAX_SAFE_INTEGER), done: whole(o.f, Number.MAX_SAFE_INTEGER), days: list(o.k).filter((n): n is number => typeof n === 'number' && Number.isInteger(n)).slice(-MOST.days), gone: o.g === 1,
  };
}
const write = (j: Job): Loose => (j.gone ? { n: j.name, g: 1 } : {
  n: j.name, at: j.made, ...(j.sub && { s: j.sub }), ...(j.rank && { p: j.rank }), ...(j.day && { d: j.day }), ...(j.every.length && { w: j.every }), ...(j.want && { r: j.want }),
  ...(j.inProgress && { a: 1 }), ...(j.steps.length && { x: j.steps.map((s) => [s.t, s.ok ? 1 : 0]) }), ...(j.note && { m: j.note }), ...(j.done && { f: j.done }), ...(j.days.length && { k: j.days }),
});

const known = new WeakMap<Things, readonly Job[]>();
const every = (all: Things): readonly Job[] => { let jobs = known.get(all); if (!jobs) known.set(all, jobs = under(all, JOB).flatMap(([id, v]) => readJob(id, v) ?? []).sort((a, b) => a.made - b.made || a.id.localeCompare(b.id))); return jobs; };
/** All that are still in the book, oldest first. */
export const jobsOf = (all: Things): Job[] => every(all).filter((j) => !j.gone);
/** One of them. Also one that was taken away, for the rounds that still name it. */
export const jobOf = (all: Things, id: string): Job | undefined => (id ? every(all).find((j) => j.id === id) : undefined);

export const blank = (id: string, name: string, now: number): Job => ({ id, name: name.trim().slice(0, MOST.name), sub: '', rank: 0, day: '', every: [], want: 0, steps: [], note: '', made: now, done: 0, days: [], gone: false });
/** Write a job down. Should it ever be too long to keep, the oldest days it was done go first. */
export function keep(all: Things, job: Job, now: number): Things {
  let j = job;
  while (!fits(JOB + j.id, write(j)) && j.days.length) j = { ...j, days: j.days.slice(20) };
  return fits(JOB + j.id, write(j)) ? put(all, JOB + j.id, write(j), now) : all;
}
/** Take a job out of the book. Its name stays when a round was spent on it. */
export function remove(all: Things, job: Job, log: readonly Entry[], now: number): Things {
  return log.some((e) => e.job === job.id) ? put(all, JOB + job.id, write({ ...job, gone: true }), now) : put(all, JOB + job.id, null, now);
}

export const doneOn = (j: Job, day: string): boolean => (j.every.length ? j.days.includes(count(day)) : j.done > 0);
/** Is it for this day? */
export const isFor = (j: Job, day: string): boolean => (j.every.length ? j.every.includes(weekday(day)) && day >= (j.day || dayKey(j.made)) : j.day === day);
/** Tick it off for a day, or take the tick away. */
export function tick(j: Job, day: string, now: number): Job {
  if (!j.every.length) return { ...j, done: j.done ? 0 : now };
  const n = count(day);
  return { ...j, days: j.days.includes(n) ? j.days.filter((x) => x !== n) : [...j.days, n].sort((a, b) => a - b).slice(-MOST.days) };
}

const byRank = (a: Job, b: Job): number => b.rank - a.rank || (a.day || '9').localeCompare(b.day || '9') || a.made - b.made;
/** The page of one day: what is for it, what is left from before when it is today, and what was finished on it. */
export function dayList(all: Things, day: string, today: string): Job[] {
  const left: Job[] = [], done: Job[] = [];
  for (const j of jobsOf(all)) {
    const here = isFor(j, day), ok = doneOn(j, day);
    if (ok ? here || (!j.every.length && dayKey(j.done) === day) : here || (day === today && !j.every.length && j.day !== '' && j.day < today)) (ok ? done : left).push(j);
  }
  return [...left.sort(byRank), ...done.sort((a, b) => a.done - b.done)];
}
export const GROUPS = { late: 'ยกมาจากก่อนหน้า', today: 'วันนี้', soon: 'พรุ่งนี้', week: 'ใน 7 วัน', later: 'หลังจากนั้น', some: 'ยังไม่กำหนดวัน', again: 'ทำซ้ำ', done: 'เสร็จแล้ว' } as const;
export type Group = keyof typeof GROUPS;
/** Every job, by when. */
export function groups(jobs: readonly Job[], today: string): [Group, Job[]][] {
  const of = (j: Job): Group => (j.every.length ? 'again' : j.done ? 'done' : !j.day ? 'some' : j.day < today ? 'late' : j.day === today ? 'today' : j.day === plus(today, 1) ? 'soon' : j.day <= plus(today, 7) ? 'week' : 'later');
  return (Object.keys(GROUPS) as Group[]).flatMap((g): [Group, Job[]][] => { const some = jobs.filter((j) => of(j) === g); return some.length ? [[g, g === 'done' ? some.sort((a, b) => b.done - a.done) : some.sort((a, b) => (a.day || '9').localeCompare(b.day || '9') || byRank(a, b))]] : []; });
}

export interface Spent { min: number; rounds: number }
const spent = new WeakMap<readonly Entry[], Map<string, Spent>>();
/** How long each job has taken, counted from the rounds. */
export function spentOf(log: readonly Entry[]): ReadonlyMap<string, Spent> {
  let m = spent.get(log);
  if (!m) { m = new Map(); for (const e of log) if (e.job) { const s = m.get(e.job) ?? { min: 0, rounds: 0 }; m.set(e.job, { min: s.min + e.min, rounds: s.rounds + 1 }); } spent.set(log, m); }
  return m;
}
/** Jobs finished from one date through another. */
export const finished = (all: Things, from: string, to: string): number => jobsOf(all).reduce((n, j) => n + (j.every.length ? j.days.filter((d) => d >= count(from) && d <= count(to)).length : j.done && dayKey(j.done) >= from && dayKey(j.done) <= to ? 1 : 0), 0);

/** A day that matters, like an exam. */
export interface Exam { id: string; name: string; day: string }
export const examsOf = (all: Things): Exam[] => under(all, EXAM).flatMap(([id, v]) => { const o = obj(v), name = text(o.n, MOST.exam).trim(), day = real(o.d); return name && day ? [{ id, name, day }] : []; }).sort((a, b) => a.day.localeCompare(b.day) || a.name.localeCompare(b.name));
export const keepExam = (all: Things, e: Exam, now: number): Things => put(all, EXAM + e.id, { n: e.name.trim().slice(0, MOST.exam), d: e.day }, now);
export const dropExam = (all: Things, id: string, now: number): Things => put(all, EXAM + id, null, now);
/** 12 → "อีก 12 วัน". */
export const until = (day: string, today: string): string => { const n = count(day) - count(today); return n < 0 ? 'ผ่านไปแล้ว' : n === 0 ? 'วันนี้' : n === 1 ? 'พรุ่งนี้' : `อีก ${n.toLocaleString('th-TH')} วัน`; };

/** The seven days of the week a day is in, Monday first. */
export const weekOf = (day: string): string[] => { const first = plus(day, -((weekday(day) + 6) % 7)); return Array.from({ length: 7 }, (_, i) => plus(first, i)); };
export const daysBack = (now: number, n: number): string => dayKey(back(now, n).getTime());

/** Before there were jobs there was one line of text. It becomes the first of them. */
export function adopt(save: Save, id: string, now: number): Save {
  const name = save.task.trim();
  if (!name) return save.task ? { ...save, task: '' } : save;
  return { ...save, task: '', job: id, things: keep(save.things, { ...blank(id, name, now), day: dayKey(now), sub: save.subject }, now) };
}
