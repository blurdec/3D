/* Reading together: what a group is, who is reading right now, and how the days compare. The server uses the limits too. */
import type { Species } from './card';

export const LIMITS = { name: 24, note: 140, mates: 30, groups: 8, days: 7 } as const;
export const FOCUS_LENGTHS = [15, 25, 50] as const;
export const GOALS = [60, 120, 180, 240, 360, 480] as const;
/** Letters and digits that nobody mistakes for one another. */
export const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export type Doing = 'off' | 'focus' | 'rest';
export interface Mate {
  ready?: boolean;
  id: string; name: string; species: Species;
  doing: Doing; /** When this stretch began, as if it was never paused. */ since: number; /** When it ends by itself. */ until: number;
  /** When they were last heard from. */ seen: number;
  /** Minutes of focus by local date, for the last seven days. */
  days: Record<string, number>;
}
/** Mates come in the order they joined. The first one looks after the group. */
export const REACTIONS = ['wave','heart','clap'] as const;
export type Reaction = (typeof REACTIONS)[number];
export interface RoomRound { starts: number; ends: number; stopped: number | null }
export interface Circle { reactions?: { kind: Reaction; count: number }[]; history?: RoomRound[]; id: string; code: string; name: string; note: string; /** Minutes a day. */ goal: number; focusUntil?: number; mates: Mate[] }
export interface Room { now?: number; me: string; circles: Circle[]; /** Who I cheered on today. */ sent: string[] }

/** "ab2d-ef3h " → "AB2DEF3H", or nothing when it cannot be a code. */
export function codeOf(text: string): string {
  const c = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === 8 && [...c].every((x) => CODE.includes(x)) ? c : '';
}
export const pretty = (code: string): string => `${code.slice(0, 4)}-${code.slice(4)}`;

export const doingNow = (m: Mate, now: number): Doing => (now < m.until ? m.doing : 'off');
/** Minutes on a date, with the round that is running. A round whose time is up counts whole: its page was closed and has not told us yet. */
export function minutesOn(m: Mate, day: string, today: string, now: number): number {
  return (m.days[day] ?? 0) + (day === today && m.doing === 'focus' ? Math.max(0, Math.min(now, m.until) - m.since) / 60_000 : 0);
}
const sum = (m: Mate, days: readonly string[], now: number): number => days.reduce((n, d) => n + minutesOn(m, d, days.at(-1)!, now), 0);

export interface Place { mate: Mate; minutes: number; /** 1 for the most. The same time shares a place, and no time has none. */ place: number }
/** Most minutes first over some days. The last of them is today. */
export function ranked(mates: readonly Mate[], days: readonly string[], now: number): Place[] {
  const list = mates.map((mate) => ({ mate, minutes: Math.floor(sum(mate, days, now)) })).sort((a, b) => b.minutes - a.minutes);
  return list.map((x) => ({ ...x, place: x.minutes ? 1 + list.findIndex((y) => y.minutes === x.minutes) : 0 }));
}
/** Reading first, then resting, then whoever read most today. */
export function seated(mates: readonly Mate[], today: string, now: number): Mate[] {
  const rank = { focus: 0, rest: 1, off: 2 };
  return [...mates].sort((a, b) => rank[doingNow(a, now)] - rank[doingNow(b, now)] || minutesOn(b, today, today, now) - minutesOn(a, today, today, now));
}
/** Did they come that day? 0 no, 1 yes, 2 and reached the group's goal. */
export const came = (minutes: number, goal: number): 0 | 1 | 2 => (minutes < 1 ? 0 : minutes < goal ? 1 : 2);

/** 3725000 → "1:02:05". */
export function ticking(minutes: number): string {
  const s = Math.floor(minutes * 60 + 1e-6), two = (n: number): string => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}
/** How long ago, in the largest whole unit. */
export function ago(then: number, now: number): string {
  const m = Math.max(0, Math.floor((now - then) / 60_000));
  return m < 2 ? 'เมื่อกี้' : m < 60 ? `${m} นาทีที่แล้ว` : m < 1440 ? `${Math.floor(m / 60)} ชม.ที่แล้ว` : `${Math.floor(m / 1440)} วันที่แล้ว`;
}
