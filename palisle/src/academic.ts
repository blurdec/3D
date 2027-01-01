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
export interface Flashcard { front: string; back: string; box: number; due: string; deck?: string }
const words = (v: unknown, max: number): v is string => typeof v === 'string' && !!v.trim() && v.length <= max;
export function validCourse(value: unknown): value is Course {
  const c = value as Course | null;
  return !!c && words(c.term, 40) && words(c.name, 80) && c.credits <= 100 && gradeAverage([[c.credits, c.grade]], 4) !== undefined;
}
export function validCard(value: unknown): value is Flashcard {
  const c = value as Flashcard | null;
  return !!c && words(c.front, 160) && words(c.back, 280) && (c.deck === undefined || (typeof c.deck === 'string' && /^[a-z0-9]{9}$/.test(c.deck))) && Number.isInteger(c.box) && c.box >= 0 && c.box <= 4 &&
    typeof c.due === 'string' && /^\d{4}-\d\d-\d\d$/.test(c.due) && Number.isFinite(Date.parse(c.due)) && plus(c.due, 0) === c.due;
}
const entries = <T extends object>(s: Things, prefix: string, valid: (v: unknown) => v is T) =>
  under(s, prefix).flatMap(([id, v]) => /^[a-z0-9]{9}$/.test(id) && valid(v) ? [{ ...v, id }] : []);
export const courses = (s: Things) => entries(s, 'course:', validCourse);
export const cards = (s: Things) => entries(s, 'flash:', validCard);
export const decks = (s: Things) => under(s,'flashdeck:').flatMap(([id, name]) =>
  /^[a-z0-9]{9}$/.test(id) && typeof name === 'string' && name.trim() && name.length <= 48 ? [{id,name}] : []);
export function review(c: Flashcard, day: string, remembered: boolean): Flashcard {
  const box = remembered ? Math.min(c.box + 1, 4) : 0;
  return { front: c.front, back: c.back, ...(c.deck && {deck:c.deck}), box, due: plus(day, [1, 2, 4, 8, 16][box]!) };
}

export function transcript(rows: readonly Course[]) {
  const total = (list: readonly Course[]) => Math.round(list.reduce((sum, c) => sum + c.credits, 0) * 100) / 100;
  return { credits: total(rows), passed: total(rows.filter((c) => c.grade > 0)), gpa: gradeAverage(rows.map((c) => [c.credits, c.grade]), 4) };
}

export function matchesAnswer(answer: string, expected: string): boolean {
  const clean = (v: string) => v.trim().normalize('NFC').replace(/\s+/g, ' ').toLowerCase();
  return !!clean(answer) && clean(answer) === clean(expected);
}

/** Cards out of a spreadsheet: a question and its answer on each line, cut by tabs or by commas, with quotes where the words hold one. */
export function readCards(text: string, most = 200): { front: string; back: string }[] {
  const clean = text.replace(/^\ufeff/, ''), cut = clean.split('\n', 1)[0]!.includes('\t') ? '\t' : ',';
  const rows: string[][] = [[]];
  let word = '', quoted = false;
  for (let i = 0; i <= clean.length; i++) {
    const c = clean[i];
    if (quoted && c !== undefined) { if (c !== '"') word += c; else if (clean[i + 1] === '"') { word += c; i++; } else quoted = false; }
    else if (c === '"' && !word) quoted = true;
    else if (c === cut || c === '\n' || c === undefined) { rows[rows.length - 1]!.push(word.trim()); word = ''; if (c !== cut) rows.push([]); }
    else word += c;
  }
  return rows.flatMap(([front = '', back = '']) => (words(front, 160) && words(back, 280) ? [{ front, back }] : [])).slice(0, most);
}
