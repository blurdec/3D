import { plus } from './jobs';
import { validLesson } from './classes';
import type { ScheduleFile } from './schedule-files';

export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events.readonly';
export const calendarClient = (import.meta.env.VITE_GOOGLE_CALENDAR_CLIENT_ID ?? '').trim();
/** Reading their calendar and playlists. Off until Google has reviewed the app: before that it shows people a warning. */
export const googleExtras = !!calendarClient && import.meta.env.VITE_GOOGLE_EXTRAS === 'on';

function part(v: unknown): { day: string; time: string } | undefined {
  const date = (v as { dateTime?: unknown } | null)?.dateTime;
  if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(date) || !Number.isFinite(Date.parse(date))) return;
  // Keep the date and wall time sent by the calendar so a device travelling abroad shows the school's time.
  return { day: date.slice(0, 10), time: date.slice(11, 16) };
}

export function calendarPeriods(items: readonly unknown[], first: string): ScheduleFile {
  const result: ScheduleFile = { periods: [], rejected: 0 }, last = plus(first, 7);
  for (const item of items) {
    const event = item as { status?: unknown; summary?: unknown; location?: unknown; start?: unknown; end?: unknown } | null;
    if (!event || event.status === 'cancelled') continue;
    const start = part(event.start), end = part(event.end);
    if (!start || !end || start.day !== end.day) { result.rejected++; continue; }
    if (start.day < first || start.day >= last) continue;
    const lesson = { title: typeof event.summary === 'string' ? event.summary.trim().slice(0, 80) : '',
      room: typeof event.location === 'string' ? event.location.trim().slice(0, 80) : '',
      day: start.day, start: start.time, end: end.time, repeat: 0 as const };
    if (validLesson(lesson)) result.periods.push({ lesson, skipped: [] });
    else result.rejected++;
  }
  return result;
}

export async function fromCalendar(token: string, first: string, signal: AbortSignal): Promise<ScheduleFile & { limited: boolean }> {
  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  url.search = new URLSearchParams({
    singleEvents: 'true', orderBy: 'startTime', maxResults: '250', fields: 'nextPageToken,items(status,summary,location,start,end)',
    // Extend both sides to cover every IANA offset; the wall-time dates are filtered above.
    timeMin: plus(first, -1) + 'T10:00:00Z', timeMax: plus(first, 7) + 'T12:00:00Z',
  }).toString();
  const seen = new Set<string>(), items: unknown[] = [];
  let next: string | undefined;
  do {
    if (next) { seen.add(next); url.searchParams.set('pageToken', next); }
    const response = await fetch(url.toString(), { headers: { Authorization: 'Bearer ' + token }, signal });
    if (!response.ok) {
      const said = await response.json().catch(() => null) as { error?: { errors?: { reason?: string }[] } } | null;
      throw new Error(`calendar response ${response.status} ${said?.error?.errors?.[0]?.reason ?? ''}`.trim());
    }
    const data = await response.json() as { items?: unknown[]; nextPageToken?: string };
    if (Array.isArray(data.items)) items.push(...data.items);
    next = data.nextPageToken;
  } while (next && !seen.has(next) && seen.size < 9);
  const result = calendarPeriods(items, first), limit = 250;
  return { ...result, periods: result.periods.slice(0, limit), limited: !!next || result.periods.length > limit };
}
