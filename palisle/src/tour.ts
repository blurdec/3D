import type { Save } from './save';
import { get, type Things } from './things';

/* The first walk round the island: which steps it has, and who is taken along. */
export const STEPS = ['hello', 'animal', 'names', 'aim', 'timer', 'grow', 'menu'] as const;
export type Step = (typeof STEPS)[number];

/** What someone comes here for: minutes a day to aim at, and how long a round and its break are. */
export const AIMS = {
  exam: { day: 120, focus: 50, short: 10, long: 20 }, class: { day: 60, focus: 25, short: 5, long: 15 },
  work: { day: 90, focus: 50, short: 10, long: 20 }, habit: { day: 30, focus: 15, short: 5, long: 15 },
} as const;
export type Aim = keyof typeof AIMS;
export const isAim = (v: unknown): v is Aim => typeof v === 'string' && Object.hasOwn(AIMS, v);

/** Where someone stopped on the way, or nothing when the walk is over or never began. */
export const stepOf = (all: Things): number | undefined => { const v = get(all, 'tour'); return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < STEPS.length ? v : undefined; };
/** Written by the island itself while someone only looks at it, so it says nothing about them. */
const ITSELF = /^(bell|came|daily|find|got|note|update):/;
/** Only someone who has done nothing here yet, or who left halfway and has still done nothing. Nobody else is ever asked. */
export const wantsTour = (s: Save): boolean => !s.log.length && !s.rounds && s.timer.status === 'idle' && (stepOf(s.things) !== undefined || Object.keys(s.things).every((k) => ITSELF.test(k)));
/** The page at the door: for whoever is not signed in and has not begun. */
export const wantsDoor = (s: Save, known: boolean): boolean => !known && wantsTour(s) && stepOf(s.things) === undefined;
