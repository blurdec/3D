import { cards } from './academic';
import { dropFlashImage, flashImageIds, keepFlashImage, loadFlashImage } from './flash-images';
import { missing } from './flash-sync';
/* The account: signing in and out, and keeping its copy of the save alike. Nothing here runs for a guest. */
import { restore } from './backup';
import type { Card } from './card';
import { forgetFirst } from './ui/first';
import { dropSpare, empty, KEY, load, type Save } from './save';
import { ask, behind, joined, take, type Account, type Me, type Reply } from './sync';

const HOME = `${KEY}:account`;
export type State = 'guest' | 'saved' | 'waiting' | 'offline' | /** The session ended, so it has to be opened again. */ 'closed';
class Failed extends Error { constructor(readonly status: number) { super(`answer ${status}`); } }

async function ring(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body: unknown = {}): Promise<Response> {
  const r = await fetch(`/api${path}`, method === 'GET' ? {} : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Failed(r.status);
  return r;
}
const call = async <T>(...a: Parameters<typeof ring>): Promise<T> => (await ring(...a)).json() as Promise<T>;
const text64 = (b: ArrayBuffer): string => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); };
function recall(): Account | undefined { try { const a = JSON.parse(localStorage.getItem(HOME) ?? 'null') as Account | null; return a?.user?.id ? a : undefined; } catch { return undefined; } }

/** A device this account is open on. Times are 0 when they are not known. */
export interface Spot { id: string; made: number; seen: number; kind: string; here?: true }

export interface Members {
  readonly user: Me | undefined;
  readonly state: State;
  /** Google's public id for this site. Empty while signing in is not open yet. */
  google(): Promise<string>;
  email(data: { action:string;email:string;password:string }): Promise<boolean>;
  login(credential: string): Promise<void>;
  /** Send and fetch once things have been quiet for a moment. */
  soon(wait?: number): void;
  edit(name: string, card: Card): Promise<void>;
  /** `shown` also puts it on the page of islands to visit. */ share(on: boolean, shown?: boolean): Promise<Me>;
  /** Do it now, and wait for it. False when it did not work. */
  sync(): Promise<boolean>;
  /** False when something is not saved yet and cannot be now. */
  logout(): Promise<boolean>;
  remove(): Promise<void>;
  /** Where the account is open, this browser first. */
  spots(): Promise<Spot[]>;
  /** Sign out one of the others, or all of them. */
  end(id?: string): Promise<void>;
}

export function members(current: () => Save, change: (s: Save) => void, changed: () => void, refused: (count: number) => void = () => {}): Members {
  let retry = 0, failures = 0, lastPull = 0;
  let mine = recall(), state: State = mine ? 'saved' : 'guest', id = 0, busy: Promise<boolean> | undefined;
  const keep = (a: Account | undefined): void => { mine = a; try { if (a) localStorage.setItem(HOME, JSON.stringify(a)); else localStorage.removeItem(HOME); } catch { /* it asks for everything again next time */ } };
  const show = (s: State): void => { state = s; changed(); };

  /** One tab at a time, so two of them never send the same thing or lose each other's place. */
  const alone = <T>(run: () => Promise<T>): Promise<T> => (navigator.locks ? navigator.locks.request(HOME, run) as Promise<T> : run());
  function later(ms: number): void {
    clearTimeout(retry);
    if (mine && state !== 'closed' && navigator.onLine && !document.hidden) retry = window.setTimeout(() => void sync(), ms);
  }
  function sync(): Promise<boolean> {
    return (busy ??= alone(async () => {
      try {
        // A closed account in another tab is closed here too.
        mine = recall();
        let more = true;
        for (let turn = 0; mine && more && turn < 40; turn++) {
          const who = mine.user.id, sent = ask(current(), mine), r = await call<Reply>('POST', '/sync', sent);
          if (recall()?.user.id !== who || r.user.id !== who) return false;
          const next = take(current(), mine, sent, r);
          change(next.save); keep(next.account);
          if (r.refused?.length) refused(r.refused.length);
          more = r.more || behind(next.save, next.account);
        }
        failures = 0; lastPull = Date.now();
        show(mine ? (more ? 'waiting' : 'saved') : 'guest');
        later(more ? 1200 : 180_000);
        if (!more) illustrate();
        return !mine || !more;
      } catch (e) {
        if (!(e instanceof Failed) && !(e instanceof TypeError)) console.error(e);
        show(e instanceof Failed && (e.status === 401 || e.status === 409) ? 'closed' : 'offline');
        later(Math.min(120_000, 5000 * 2 ** Math.min(failures++, 5)));
        return false;
      }
    }).finally(() => { busy = undefined; }));
  }
  let drawing: Promise<string[]> | undefined, matched = '', matchedAt = 0;
  /** The pictures on flashcards, both ways, after the cards themselves. Gives back which ones the account has. */
  function pictures(): Promise<string[]> {
    return (drawing ??= (async () => {
      const who = mine?.user.id, all = cards(current().things).map((c) => c.id), still = (): boolean => !!who && mine?.user.id === who && state !== 'closed';
      const { cards: there } = await call<{ cards: string[] }>('POST', '/flash/list'), { send, fetch } = missing(all, await flashImageIds(), there);
      let full = false;
      for (const card of send) {
        const blob = still() && !full ? await loadFlashImage(card) : undefined;
        if (!blob) break;
        try { await call('POST', '/flash/put', { card, data: text64(await blob.arrayBuffer()) }); there.push(card); } catch (e) {
          // One that will not do, or was just taken away, must not hold up the others.
          if (!(e instanceof Failed) || ![400, 409, 413, 507].includes(e.status)) throw e;
          full = e.status === 507;
        }
      }
      for (const card of fetch) {
        if (!still()) break;
        try {
          const bytes = await (await ring('POST', '/flash/get', { card })).arrayBuffer();
          if (still()) await keepFlashImage(card, bytes);
        } catch (e) { if (!(e instanceof Failed) || e.status !== 404) throw e; }
      }
      dispatchEvent(new CustomEvent('flashpictures', { detail: { full, came: fetch.length } }));
      matched = `${who} ${all.sort().join()}`; matchedAt = Date.now();
      return there;
    })().finally(() => { drawing = undefined; }));
  }
  /** Once the cards agree. Not after every card that is answered, but a picture may come a moment after its card. */
  function illustrate(): void {
    const all = mine ? cards(current().things).map((c) => c.id) : [];
    if (!all.length || (matched === `${mine!.user.id} ${all.sort().join()}` && Date.now() - matchedAt < 60_000)) return;
    // Without them the cards still work. The next time things are saved it tries again.
    pictures().catch((e: unknown) => { if (!(e instanceof Failed) && !(e instanceof TypeError)) console.error(e); });
  }
  function soon(wait = 1500): void {
    if (!mine || state === 'closed') return;
    if (wait && !behind(current(), mine)) return;
    if (state === 'saved' && wait) show('waiting');
    clearTimeout(id); id = window.setTimeout(() => void sync(), wait);
  }

  /** An account opens on this browser. */
  function open(user: Me): void {
    if (mine?.user.id === user.id) { keep({ ...mine, user }); return; }
    const previous = mine;
    if (previous) {
      try { localStorage.setItem(`${KEY}:${previous.user.id}`, JSON.stringify(current())); }
      catch { show('closed'); throw new Error('No space to keep the previous account on this device'); }
      dropSpare(); forgetFirst();
    }
    try {
      const aside = `${KEY}:${user.id}`;
      if (localStorage.getItem(aside)) {
        const saved = load(aside);
        change(previous ? saved : restore(current(), saved));
        localStorage.removeItem(aside);
      } else if (previous) change(empty());
    } catch {
      if (previous) change(empty());
    }
    keep(joined(user));
  }
  /** What stays after leaving: nothing of the account, only how this browser sounds. */
  const blank = (): void => { const { settings } = current(), e = empty(); dropSpare(); forgetFirst(); change({ ...e, settings: { ...settings, focus: e.settings.focus, short: e.settings.short, long: e.settings.long } }); };

  addEventListener('storage', (e) => { if (e.key === HOME || e.key === null) { mine = recall(); show(mine ? (state === 'guest' || state === 'closed' ? 'saved' : state) : 'guest'); } });
  addEventListener('online', () => { if (mine && state !== 'closed') soon(0); });
  addEventListener('offline', () => { clearTimeout(retry); if (mine && state !== 'closed') show('offline'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(retry); if (mine && behind(current(), mine)) soon(0); } else if (Date.now() - lastPull > 15_000) soon(0); else later(180_000); });
  soon(0);

  return {
    get user() { return mine?.user; },
    get state() { return state; },
    async google() {
      const r = await call<{ google: string; user: Me | null }>('GET', '/me');
      // Signed in, but this browser forgot: its storage was cleared and its cookie was not.
      if (r.user && !mine) { open(r.user); await sync(); }
      return r.google;
    },
    async email(data) {
      const { user } = await call<{ user?:Me }>('POST','/email-account',data);
      if (!user) return false;
      open(user); state = 'waiting'; await sync(); return true;
    },
    async login(credential) { const { user } = await call<{ user: Me }>('POST', '/login', { credential }); open(user); state = 'waiting'; await sync(); },
    soon,
    // One that is on its way already may have left before the last change.
    async sync() { clearTimeout(id); await busy; return mine && state !== 'closed' ? sync() : false; },
    async edit(name, card) { const { user } = await call<{ user: Me }>('PUT', '/me', { name, card }); if (mine) keep({ ...mine, user }); changed(); },
    async share(on, shown) { const { user } = await call<{ user: Me }>('POST', '/share', { on, shown }); if (mine) keep({ ...mine, user }); changed(); return user; },
    async logout() {
      clearTimeout(id);
      if (state !== 'closed') {
        await busy;
        if (!(await sync()) || (mine && behind(current(), mine))) return false;
        // Someone else may use this browser next. Only what the account has for certain is taken off it.
        try { await drawing?.catch(() => undefined); if (cards(current().things).length) for (const card of await pictures()) await dropFlashImage(card); } catch { /* they stay, as the album does */ }
        await call('POST', '/logout');
      } else if (mine && behind(current(), mine)) {
        try { localStorage.setItem(`${KEY}:${mine.user.id}`, JSON.stringify(current())); }
        catch { return false; }
      }
      clearTimeout(retry); keep(undefined); blank(); show('guest');
      return true;
    },
    async spots() { return (await call<{ sessions: Spot[] }>('GET', '/sessions')).sessions; },
    async end(id) { await call('POST', '/sessions/end', id ? { id } : {}); },
    async remove() {
      clearTimeout(id); await busy;
      await call('DELETE', '/me');
      clearTimeout(retry);
      keep(undefined);
      // The island stays on this browser, as a guest's.
      const s = current(); change({ ...s, log: s.log.map(({ up: _, ...e }) => e), things: Object.fromEntries(Object.entries(s.things).map(([k, { v, t }]) => [k, { v, t }])) });
      show('guest');
    },
  };
}
