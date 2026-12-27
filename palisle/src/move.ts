/*
 * The island moved to an address of its own. A browser keeps everything apart for each address, so an old one hands it
 * over: the save travels behind the # of the link, which no server ever sees, and pictures go from window to window.
 * Nothing is taken away from the old address. No page here.
 */
import { restore } from './backup';
import { HOME } from './guard';
import { OLDHOSTS } from './ident';
import { parse, type Save } from './save';
import { merge } from './things';

export { HOME };
/** Every address the site had before this one. */
export const OLDS: readonly string[] = OLDHOSTS.map((h) => `https://${h}`);
/** Brought along on purpose, or because someone still uses the old link after everything has moved. */
const TAGS = { first: '#island=', again: '#island-again=' } as const;
export type Trip = keyof typeof TAGS;
/** Small choices kept beside the save. */
export interface Extras { nick?: string; lang?: string; stuff?: string }
export interface Parcel extends Extras { save: Save }

const through = async (bytes: Blob, by: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> => new Uint8Array(await new Response(bytes.stream().pipeThrough(by)).arrayBuffer());
/** What follows the # of the link. */
export async function pack(save: Save, extras: Extras, trip: Trip): Promise<string> {
  // The new address has no account yet, so nothing there has been sent.
  const log = save.log.map(({ up: _, ...e }) => e), things = Object.fromEntries(Object.entries(save.things).map(([k, { v, t }]) => [k, { v, t }]));
  const bytes = await through(new Blob([JSON.stringify({ ...extras, save: { ...save, log, things } })]), new CompressionStream('deflate-raw'));
  let text = ''; for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return TAGS[trip] + btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export const tripOf = (hash: string): Trip | undefined => (Object.keys(TAGS) as Trip[]).find((t) => hash.startsWith(TAGS[t]));
/** Nothing when the link was cut short on its way. */
export async function unpackLink(hash: string): Promise<Parcel | undefined> {
  const trip = tripOf(hash); if (!trip) return undefined;
  try {
    const text = atob(hash.slice(TAGS[trip].length).replace(/-/g, '+').replace(/_/g, '/')), bytes = Uint8Array.from(text, (c) => c.charCodeAt(0));
    const v = JSON.parse(new TextDecoder().decode(await through(new Blob([bytes]), new DecompressionStream('deflate-raw')))) as Record<string, unknown>;
    if (!v.save || typeof (v.save as { rounds?: unknown }).rounds !== 'number') return undefined;
    const short = (k: keyof Extras): Extras => (typeof v[k] === 'string' ? { [k]: v[k].slice(0, 24) } : {});
    return { save: parse(JSON.stringify(v.save)), ...short('nick'), ...short('lang'), ...short('stuff') };
  } catch { return undefined; }
}

/** Nobody has focused here yet. */
export const untouched = (s: Save): boolean => !s.log.length && !s.rounds && s.timer.status === 'idle';
/** What is here, joined by what came. On an island nobody used yet, everything is as it was, with the round that is running. */
export function moveIn(here: Save, old: Save): Save {
  if (untouched(here)) return { ...old, things: merge(here.things, old.things) };
  return { ...restore(here, old), timer: here.timer.status === 'idle' ? old.timer : here.timer };
}
