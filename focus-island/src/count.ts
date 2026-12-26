/* Says to the server what is being used, without saying by whom. See tally.ts for what is counted. */
import { KEY } from './save';
import { dayKey } from './stats';
import { arrive, first, isUse, MOST, NOBODY, readSaid, waitOf, type Kind, type Said } from './tally';

const HOME = `${KEY}:said`, OFF = `${KEY}:uncounted`;
/** Was this browser here before? Looked at before anything is stored. */
let met = ((): boolean => { try { return localStorage.getItem(KEY) !== null; } catch { return true; } })();
/** Someone who told their browser that they do not want this has said it for every site. */
export const asked = (n: { globalPrivacyControl?: unknown; doNotTrack?: string | null } = navigator as never): boolean => n.globalPrivacyControl === true || n.doNotTrack === '1';
let off = true, live = false, said: Said = NOBODY, waiting: Record<string, number> = {}, timer = 0;

const read = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, v: string | null): void => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, v); } catch { /* then it is only said for this visit */ } };

export const counting = (): boolean => !off;
export function setCounting(on: boolean): void {
  // What was said today stays written down here, so turning it off and on again counts nobody twice.
  off = !on; write(OFF, on ? (asked() ? '0' : null) : '1');
  if (off) { waiting = {}; clearTimeout(timer); timer = 0; } else today();
}
const parse = (text: string | null): unknown => { try { return JSON.parse(text ?? 'null'); } catch { return null; } };

/** Sends what has gathered. The page may be closing, so nothing waits for an answer. */
function send(): void {
  clearTimeout(timer); timer = 0;
  const counts = waiting; waiting = {};
  if (off || !live || !Object.keys(counts).length) return;
  void fetch('/api/tally', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ day: dayKey(Date.now()), counts }), keepalive: true, credentials: 'omit' }).catch(() => { /* a count that is lost is no loss */ });
}
function add(name: string, n = 1): void { waiting[name] = Math.min((waiting[name] ?? 0) + n, MOST(name)); if (!timer) timer = window.setTimeout(send, 20_000); }

/** Something that counts once a day for each browser. */
export function once(name: string): void {
  if (off) return;
  today();
  // Another tab may have said it already.
  const there = readSaid(parse(read(HOME))); if (there.day === said.day) said = there;
  if (!first(said, name)) return;
  said = { ...said, names: [...said.names, name] }; write(HOME, JSON.stringify(said)); add(name);
}
/** Something that counts each time. */
export function count(name: string, n = 1): void { if (!off && n > 0) { today(); add(name, Math.round(n)); } }

/** Another day may begin while the page is open. */
function today(): void {
  const day = dayKey(Date.now());
  if (said.day === day) return;
  said = readSaid(parse(read(HOME)));
  const next = arrive(said, day, met); said = next.said; met = true;
  if (next.say.length) { write(HOME, JSON.stringify(said)); for (const n of next.say) add(n); }
}
const kind = (): Kind => (matchMedia('(pointer: coarse)').matches ? (Math.min(screen.width, screen.height) >= 700 ? 'tablet' : 'phone') : 'computer');

/** `real` is false while testing: then nothing leaves the page. */
export function startCounting(real: boolean): void {
  const no = read(OFF); live = real; off = no === '1' || (no === null && asked());
  once(`dev:${kind()}`);
  if (matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true) once('app');
  document.addEventListener('beforetoggle', (e) => { const { id } = e.target as Element; if ((e as ToggleEvent).newState === 'open' && isUse(id)) once(`use:${id}`); }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) send(); });
}
/** The page can be used now. Only the first visit of the day counts, and never one that waited in the background. */
export function loaded(): void { if (!document.hidden) once(`load:${waitOf(performance.now() / 1000)}`); }
