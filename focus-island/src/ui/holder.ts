/* What is on someone's own card and stories: always read from their save, never written down a second time. */
import { line, NAME_LONG, readCard, type Card, type Shown } from '../card';
import { townName } from '../decor';
import { levelAt, rankAt, RANKS } from '../island';
import { companion, nameOfPal } from '../pal';
import { KEY, type Save } from '../save';
import { marks } from '../stamps';
import { daysOf, streak, total } from '../stats';
import type { Me } from '../sync';
import { townOf, type Holder } from './idcard';

export const YOU = 'ชาวเกาะคนใหม่';
export function holderOf(save: Save, who: { name: string; card: Card; created: number; handle?: string; code?: string }, now = Date.now()): Holder {
  const days = daysOf(save.log), { species } = who.card;
  return {
    ...who, town: townOf(townName(save.things), who.name), pal: nameOfPal(save.pals, species), level: levelAt(save.rounds), rank: rankAt(save.rounds),
    rounds: save.rounds, streak: streak(days, now), minutes: total(Object.values(days)).minutes, stamps: marks(save, now).filter((m) => m.at !== undefined).length,
  };
}
/** The card of someone without an account stays in this browser. */
const HERE = `${KEY}:card`;
export const keepHere = (name: string, card: Card): void => localStorage.setItem(HERE, JSON.stringify({ name, card }));
export const dropHere = (): void => localStorage.removeItem(HERE);
export const here = (): { name: string; card: Card } | undefined => { try { const v = JSON.parse(localStorage.getItem(HERE) ?? 'null') as { name?: unknown; card?: unknown } | null; return v ? { name: line(v.name, NAME_LONG), card: readCard(v.card) } : undefined; } catch { return undefined; } };
const BLANK = JSON.stringify(readCard({}));
/** Nothing was ever chosen on it. */
export const untouched = (card: Card): boolean => JSON.stringify(card) === BLANK;
/** Whose card this is: the account's, or the one kept in this browser. One that nobody touched shows the companion. */
export function whose(save: Save, user: Me | undefined): { name: string; card: Card; created: number } {
  const own = readCard({ species: companion(save.pals) });
  if (user) return untouched(user.card) ? { ...user, card: own } : user;
  const kept = here();
  return { name: kept?.name || YOU, card: kept?.card ?? own, created: save.log[0]?.at ?? Date.now() };
}
export const cardOf = (save: Save, user: Me | undefined, known: { handle?: string; code?: string }): Holder => { const { name, card, created } = whose(save, user); return holderOf(save, { name, card, created, ...known }); };
/** Someone else's card, as the server tells it. */
export const theirs = (s: Shown, streak = 0): Holder => ({ ...s, town: townOf(s.town, s.name), rank: RANKS[s.level - 1]?.[1] ?? '', rounds: s.rounds ?? 0, minutes: s.minutes ?? 0, stamps: s.stamps ?? 0, streak });
