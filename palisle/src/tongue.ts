/* The site is written in Thai. For English, the page loads a list of every text (i18n/en.json) before anything else, and
 * the build has each Thai text in the code go through __say() (i18n/plugin.ts). */
import { ID } from './ident';

const EN = (globalThis as { EN?: Readonly<Record<string, string>> }).EN, KEY = `${ID}-lang`;
export const english = !!EN;
export type Tongue = 'th' | 'en';
/** The name of the language in itself, whatever the page speaks. */
export const THAI = 'ไทย', PRIVACY = english ? '/en/privacy' : '/privacy', TERMS = english ? '/en/terms' : '/terms', RULES = english ? '/en/rules' : '/rules';

/** The text in the language of the page. {0} is the first value, and {0|day|days} picks by whether it is one. What
 * comes after ## is never shown: it tells two uses of one Thai word apart, where English needs two words. */
export function __say(text: string, ...parts: unknown[]): string {
  const said = EN?.[text] ?? text.split('##')[0]!;
  return parts.length ? said.replace(/\{(\d+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i: string, one?: string, many?: string) => (one === undefined ? String(parts[+i]) : Number(parts[+i]) === 1 ? one : many!)) : said;
}
/** Between the names in a list. Thai needs no comma. */
export const GAP = english ? ', ' : ' ';
/** Every text inside a data file. */
export function inTongue<T>(data: T): T {
  if (!EN) return data;
  const go = (v: unknown): unknown => (typeof v === 'string' ? __say(v) : Array.isArray(v) ? v.map(go) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, go(x)])) : v);
  return go(data) as T;
}

const keep = (t: Tongue): void => { try { localStorage.setItem(KEY, t); } catch { /* the link below still says it */ } };
/** Opens the page again in this language. A round that is running goes on, because it is only an end time. */
export function speak(t: Tongue): void { keep(t); const to = new URL(location.href); to.searchParams.set('lang', t); location.replace(to); }
/** True once, for a browser that asks for other languages and not for Thai. */
export function stranger(): boolean {
  try { if (localStorage.getItem(KEY)) return false; } catch { return false; }
  if (!navigator.languages.length || navigator.languages.some((l) => l.startsWith('th'))) return false;
  keep('th'); return true;
}
