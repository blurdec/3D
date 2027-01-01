import { examsOf, jobsOf, doneOn, noon, plus } from './jobs';
import { schedule } from './classes';
import { dayKey } from './stats';
import { get, type Things } from './things';

export const HOMES = ['island','radio','plan','friends','group','home','me','bag'] as const;
export type Home = (typeof HOMES)[number];
/** The buttons on the top bar. Study groups are a page of the friends window, so the house has their old place. */
export const MENU = HOMES.filter(key => key !== 'island' && key !== 'group');
export function homeOf(things: Things): { start: Home; order: Home[] } {
  const raw = get(things,'home:layout') as {start?:unknown;order?:unknown} | undefined;
  const start = HOMES.find(key=>key===raw?.start) ?? 'island';
  const requested = Array.isArray(raw?.order) ? raw.order.map(v => v === 'group' ? 'home' : v) : [];
  return {start,order:[...new Set([...requested.flatMap(v=>MENU.filter(key=>key===v)),...MENU])]};
}

export const isClock = (v: unknown): v is string => typeof v==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export interface ReminderSettings { enabled:boolean; from:string; to:string }
export function reminderSettings(things: Things): ReminderSettings {
  const raw = get(things,'planner:reminders') as Partial<ReminderSettings> | undefined;
  return {enabled:raw?.enabled===true,from:isClock(raw?.from)?raw.from:'22:00',to:isClock(raw?.to)?raw.to:'07:00'};
}
export function quietHours(clock: string, from: string, to: string): boolean {
  if (from === to) return false;
  return from < to ? clock >= from && clock < to : clock >= from || clock < to;
}
export function reminders(things: Things, now: number) {
  const settings = reminderSettings(things), date = new Date(now), key = dayKey(now);
  const clock = [date.getHours(),date.getMinutes()].map(x=>String(x).padStart(2,'0')).join(':');
  if (!settings.enabled || quietHours(clock,settings.from,settings.to)) return;
  const inHour = new Date(now + 60*60_000);
  const deadline = [inHour.getHours(),inHour.getMinutes()].map(x=>String(x).padStart(2,'0')).join(':');
  const lessons = schedule(things,key).filter(l => l.start >= clock && (dayKey(+inHour)!==key || l.start<=deadline));
  const overdue = jobsOf(things).filter(j=>j.day && j.day<=key && !j.done && !doneOn(j,j.day));
  const exams = examsOf(things).filter(e=>e.day>=key && e.day<=plus(key,3));
  return { lessons, overdue, exams, key };
}
export function nextMonday(now: number): string {
  const today = dayKey(now);
  return plus(today,7-(noon(today).getDay()+6)%7);
}
export function suggestedMinutes(min: number): number {
  return Math.max(30,Math.min(5040,Math.round(min/30)*30));
}
