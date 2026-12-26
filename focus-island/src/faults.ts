/* Tells the office that something broke here: the message, where in our own files, and nothing about who or what is on
 * the island. The server adds only the kind of browser. At most three from one opened page. */
import { once } from './count';
import { debug } from './save';

/** What broke on this page since it was opened. */
export const said = new Set<string>();
/** Not our mistakes: no connection, someone else's script, or a call that was stopped on purpose. */
const NOISE = /^script error|failed to fetch|load failed|networkerror|importing a module script failed|dynamically imported module|aborterror|resizeobserver loop/i;

/** Without texts in quotes, which could be something someone wrote, and without addresses. The browser's own words for which part of the code it was stay. */
export const plain = (text: string): string => text.replace(/(?<!\w)(["'`“‘]).*?(["'`”’]|$)/gs, (quote: string, _a, _b, at: number) => (/(?:reading|evaluating|setting) $/.test(text.slice(0, at)) ? quote : '…')).replace(/\b(?:https?|blob|file):\/\/\S+/g, '…').replace(/[\u0e00-\u0e7f]+/g, '…').slice(0, 300).trim();
/** The first lines of a trace, as names of our own files with a line and a column. */
export const placeOf = (stack: string): string => [...stack.matchAll(/\/(?:assets|src)\/([\w./-]+\.\w+)(?:\?[^\s:)]*)?:(\d+):(\d+)/g)].slice(0, 4).map(([, file, line, col]) => `${file}:${line}:${col}`).join(' ');

export function broke(e: unknown): void {
  const err = e instanceof Error ? e : undefined, text = plain(err ? `${err.name}: ${err.message}` : String(e));
  if (debug || !text || NOISE.test(err ? `${err.name}: ${err.message}` : text) || said.size >= 3 || said.has(text) || !/^https:/.test(location.protocol)) return;
  said.add(text); once('oops');
  void fetch('/api/fault', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, place: placeOf(err?.stack ?? '') }) }).catch(() => {});
}
export function watchFaults(): void {
  addEventListener('error', (e) => { if (e.error || e.message) broke(e.error ?? e.message); });
  addEventListener('unhandledrejection', (e) => broke(e.reason));
}
