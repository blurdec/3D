import { plus } from './jobs';
import { under, type Things } from './things';

export function gradeAverage(rows: readonly (readonly [number, number])[], scale: number): number | undefined {
  if (!Number.isFinite(scale) || scale <= 0) return;
  let points = 0, credits = 0;
  for (const [weight, grade] of rows) {
    if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(grade) || grade < 0 || grade > scale) return;
    points += weight * grade;
    credits += weight;
  }
  return credits && Number.isFinite(points) && Number.isFinite(credits) ? points / credits : undefined;
}

export interface Course { term: string; name: string; credits: number; grade: number }
export interface Flashcard { front: string; back: string; box: number; due: string; deck?: string; subject?: string; reviews?: readonly (readonly [string, boolean])[] }
const words = (v: unknown, max: number): v is string => typeof v === 'string' && !!v.trim() && v.length <= max;
export function validCourse(value: unknown): value is Course {
  const c = value as Course | null;
  return !!c && words(c.term, 40) && words(c.name, 80) && c.credits <= 100 && gradeAverage([[c.credits, c.grade]], 4) !== undefined;
}
const date = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && plus(d, 0) === d;
export function validCard(value: unknown): value is Flashcard {
  const c = value as Flashcard | null;
  return !!c && words(c.front, 160) && words(c.back, 280) && Number.isInteger(c.box) && c.box >= 0 && c.box <= 4 &&
    date(c.due) && (c.deck === undefined || (typeof c.deck === 'string' && /^[a-z0-9]{9}$/.test(c.deck))) && (c.subject === undefined || (typeof c.subject === 'string' && /^[a-z0-9_-]{1,12}$/i.test(c.subject))) &&
    (c.reviews === undefined || (Array.isArray(c.reviews) && c.reviews.length <= 12 && c.reviews.every((v) =>
      Array.isArray(v) && v.length === 2 && date(v[0]) && typeof v[1] === 'boolean')));
}
const entries = <T extends object>(s: Things, prefix: string, valid: (v: unknown) => v is T) =>
  under(s, prefix).flatMap(([id, v]) => /^[a-z0-9]{9}$/.test(id) && valid(v) ? [{ ...v, id }] : []);
export const courses = (s: Things) => entries(s, 'course:', validCourse);
export const cards = (s: Things) => entries(s, 'flash:', validCard);
export const decks = (s: Things) => under(s,'flashdeck:').flatMap(([id, name]) =>
  /^[a-z0-9]{9}$/.test(id) && typeof name === 'string' && name.trim() && name.length <= 48 ? [{id,name}] : []);
export function review(c: Flashcard, day: string, remembered: boolean): Flashcard {
  const box = remembered ? Math.min(c.box + 1, 4) : 0;
  return { front: c.front, back: c.back, box, due: plus(day, [1, 2, 4, 8, 16][box]!),
    ...(c.deck && { deck: c.deck }), ...(c.subject && { subject: c.subject }), reviews: [...(c.reviews ?? []).slice(-11), [day, remembered]] };
}

export function transcript(rows: readonly Course[]) {
  const total = (list: readonly Course[]) => Math.round(list.reduce((sum, c) => sum + c.credits, 0) * 100) / 100;
  return { credits: total(rows), passed: total(rows.filter((c) => c.grade > 0)), gpa: gradeAverage(rows.map((c) => [c.credits, c.grade]), 4) };
}

export function matchesAnswer(answer: string, expected: string): boolean {
  const clean = (v: string) => v.trim().normalize('NFC').replace(/\s+/g, ' ').toLowerCase();
  return !!clean(answer) && clean(answer) === clean(expected);
}

/** Average across the planned credits needed to reach a total GPA. */
export function neededGrade(rows: readonly Course[], target: number, credits: number): number | undefined {
  if (!Number.isFinite(target) || target < 0 || target > 4 || !Number.isFinite(credits) || credits <= 0 || credits > 1000) return;
  const earned = rows.reduce((n, c) => n + c.credits * c.grade, 0), recorded = rows.reduce((n, c) => n + c.credits, 0);
  return Math.max(0, (target * (recorded + credits) - earned) / credits);
}
