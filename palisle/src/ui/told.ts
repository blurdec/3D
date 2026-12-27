/* What a story page tells: counted from the save each time, so it is never older than the island. */
import { SPECIES } from '../card';
import { goalOf } from '../goals';
import { broughtBy, nextUnlock, UNLOCKS } from '../island';
import { bondOf, together } from '../pal';
import { growth, recap } from '../recap';
import type { Save } from '../save';
import { current, FESTIVALS } from '../seasons';
import { marks, stamp$ } from '../stamps';
import { bySubject, dayKey, daysOf, week, within } from '../stats';
import { bornOf, isBirthday, TEMPERS, temperOf } from '../temper';
import { gardenView } from './charts';
import type { DrawId } from './craft';
import type { Holder } from './idcard';
import { stampArt } from './stamps';
import type { TaleId, Told } from './tales';

const FALLS: Record<string, DrawId> = { heart: 'heart', petal: 'petal', leaf: 'leaf', paper: 'spark' };
/** Outside of a festival: what the time of year brings. */
const MONTHLY: readonly DrawId[] = ['spark', 'heart', 'petal', 'sun', 'drop', 'drop', 'drop', 'drop', 'drop', 'leaf', 'cloud', 'flake'];
const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }), SHORT = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }), MONTH = new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric' }), NAME = new Intl.DateTimeFormat('th-TH', { month: 'long' });

export function tellAbout(save: Save, h: Holder, now: number, day = new Date(now)): Told {
  const { log, things, pals, subjects } = save, who = h.card.species, days = daysOf(log), m = recap(save, 'month', 0, now), some = within(log, day, day), at = days[dayKey(day.getTime())] ?? { minutes: 0, rounds: 0 }, spent = together(pals, log)[who];
  const last = marks(save, now).filter((x) => x.at !== undefined).sort((a, b) => a.at! - b.at!).at(-1), born = bornOf(things, who), fest = current(now, born).find((f) => f.id !== 'birthday');
  return {
    h, temper: `${SPECIES[who]}${TEMPERS[temperOf(things, who)]}`, bond: bondOf(spent).name, together: spent,
    day, today: { ...at, goal: goalOf(things, 'day'), subjects: bySubject(some).flatMap(({ sub }) => subjects.find((x) => x.id === sub)?.name ?? []) },
    week: week(days, now), month: { title: MONTH.format(m.from), days: m.days, blank: m.from.getDay(), minutes: m.minutes, rounds: m.rounds, read: m.read, best: m.best ? SHORT.format(m.best.date) : '' },
    stamp: last && { art: stampArt(last.id), name: stamp$(last.id).name, say: stamp$(last.id).say, on: `ได้มาเมื่อ ${DAY.format(last.at)}` },
    grown: growth(save).map((g) => ({ at: UNLOCKS.findIndex((u) => u.id === g.id), name: g.name, on: g.on ? DAY.format(g.on) : `ครบ ${g.at} รอบ` })), next: nextUnlock(save.rounds),
    born: born ? { today: isBirthday(born, now), day: SHORT.format(new Date(2024, Number(born.split('-')[0]) - 1, Number(born.split('-')[1]))) } : undefined,
    season: fest ? { name: FESTIVALS[fest.id].name, falls: FALLS[FESTIVALS[fest.id].falls ?? ''] ?? MONTHLY[new Date(now).getMonth()]! } : { name: `เกาะในเดือน${NAME.format(now)}`, falls: MONTHLY[new Date(now).getMonth()]! },
    garden: (plants) => gardenView(some, subjects, (e) => broughtBy(save, save.rounds - log.length + log.indexOf(e)), plants),
  };
}
/** Why a page cannot be made yet, if it cannot. */
export const missing = (t: Told, tale: TaleId): string | undefined => (tale === 'stamp' && !t.stamp ? 'ยังไม่มีตราในพาสปอร์ต จบรอบแรกแล้วจะได้หนึ่งดวง' : tale === 'birthday' && !t.born ? `ยังไม่ได้ตั้งวันเกิดของ${t.h.pal} ตั้งได้ที่หน้าต่างเพื่อนคู่ใจ` : undefined);
