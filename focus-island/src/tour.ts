import type { Save } from './save';
import { get, type Things } from './things';

/* The first walk round the island: which steps it has, and who is taken along. */
export const STEPS = ['hello', 'animal', 'names', 'timer', 'grow', 'menu'] as const;
export type Step = (typeof STEPS)[number];

/** Where someone stopped on the way, or nothing when the walk is over or never began. */
export const stepOf = (all: Things): number | undefined => { const v = get(all, 'tour'); return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < STEPS.length ? v : undefined; };
/** Only someone who has done nothing here yet, or who left halfway and has still done nothing. Nobody else is ever asked. */
export const wantsTour = (s: Save): boolean => !s.log.length && !s.rounds && s.timer.status === 'idle' && (stepOf(s.things) !== undefined || !Object.keys(s.things).length);
