/* Keeping up with friends. The server is asked now and then once someone opened this part, and never for a guest. */
import type { Shown, Species } from './card';
import type { Isle, Mail, Note, Social, Stranger } from './friends';
import { KEY, type Save } from './save';
import { dayKey } from './stats';
import { telling } from './together';

const HOME = `${KEY}:friends`, OPEN = 20_000, SHUT = 300_000;
const KNOWN = ['code', 'self', 'friends', 'friend', 'gone', 'shut', 'muted', 'enough', 'full', 'price', 'poor', 'again', 'start', 'slow down', 'closed', 'closed to requests', 'handle', 'taken', 'signed out'] as const;
export type Snag = (typeof KNOWN)[number] | 'offline' | 'server';
export type Ask = 'now' | 'start' | 'stop' | 'privacy' | 'renew' | 'look' | 'find' | 'handle' | 'person' | 'visit' | 'add' | 'yes' | 'no' | 'remove' | 'block' | 'unblock' | 'like' | 'book' | 'write' | 'erase' | 'mail' | 'send' | 'open' | 'take' | 'toss' | 'report';
/** Whose code this is. */
export interface Found { name: string; species: Species; is: '' | 'me' | 'friend' | 'blocked' | 'sent' | 'asks'; /** May I visit? */ isle: boolean; /** Takes no requests. */ shut?: true }
export type Answer = Partial<{ social: Social; notes: Note[]; mail: Mail[]; isle: Isle; likes: number; liked: boolean; found: Stranger[]; shown: Shown } & Found> & { error?: Snag };

export interface Befriend {
  /** Nothing until the server has answered once. */
  readonly social: Social | undefined;
  /** Every card, once someone looked. */
  readonly mail: readonly Mail[] | undefined;
  readonly snag: Snag | undefined;
  /** Ask more often while this window is open. */
  watch(window: string, open: boolean): void;
  /** Tell friends when what I am doing has changed. */
  report(): void;
  /** Someone signed in or out here. */
  again(): void;
  ask(what: Ask, body?: Record<string, unknown>): Promise<Answer>;
}

/** `elsewhere`: the groups tell the server what I am doing already, and friends read it from there. */
export function befriend(current: () => Save, who: () => { name: string; species: Species }, signedIn: () => boolean, elsewhere: () => boolean, changed: () => void): Befriend {
  let social: Social | undefined, mail: Mail[] | undefined, snag: Snag | undefined, told = '', asked = 0, id = 0, turn = 0, life = 0;
  const open = new Set<string>();
  const member = (): boolean => { try { return localStorage.getItem(HOME) === '1'; } catch { return false; } };
  const remember = (is: boolean): void => { try { if (is) localStorage.setItem(HOME, '1'); else localStorage.removeItem(HOME); } catch { /* it asks when the window opens */ } };
  const saying = (): Record<string, unknown> => (social?.status ? { ...telling(current(), Date.now()), who: who() } : { day: dayKey(Date.now()) });
  const worded = (): string => { const { doing, until } = telling(current(), Date.now()); return `${doing}${until}`; };

  async function ask(what: Ask, body: Record<string, unknown> = {}): Promise<Answer> {
    const mine = ++turn, whose = life, words = worded(), said = what === 'now' ? saying() : { day: dayKey(Date.now()) };
    if (what === 'now') asked = Date.now();
    try {
      const r = await fetch(`/api/friends/${what}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...said, ...body }) });
      const got = (await r.json().catch(() => ({}))) as Omit<Answer, 'error'> & { error?: unknown };
      // The answer belongs to whoever was signed in then.
      if (whose !== life) return { error: 'signed out' };
      if (!r.ok) { const error = KNOWN.find((k) => k === got.error) ?? 'server'; if (what === 'now') { snag = error; changed(); } return { error }; }
      if (got.social) {
        // A slower answer to an older question must not undo a newer one.
        if (mine === turn) { social = got.social; if (what === 'now') told = words; }
        snag = undefined; remember(!!social?.code);
      }
      if (got.mail && mine === turn) mail = got.mail;
      changed();
      return got as Answer;
    } catch (e) {
      if (!(e instanceof TypeError)) console.error(e);
      if (what === 'now') { snag = 'offline'; changed(); }
      return { error: 'offline' };
    } finally { plan(); }
  }
  const belongs = (): boolean => signedIn() && (!!social?.code || member());
  function plan(): void {
    clearTimeout(id);
    if (document.hidden || !signedIn() || !(open.size || belongs())) return;
    id = window.setTimeout(() => void ask('now'), Math.max(1000, asked + (open.size ? OPEN : SHUT) - Date.now()));
  }
  const news = (): boolean => !!social?.status && belongs() && !elsewhere() && worded() !== told;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearTimeout(id); if (news()) void ask('now'); }
    else if (belongs() || (open.size && signedIn())) { if (Date.now() - asked > OPEN) void ask('now'); else plan(); }
  });
  addEventListener('online', () => { if (snag === 'offline') void ask('now'); });
  if (signedIn()) id = window.setTimeout(() => void ask('now'), 3200);

  return {
    get social() { return social; }, get mail() { return mail; }, get snag() { return snag; }, ask,
    watch(window, on) { if (on) open.add(window); else open.delete(window); if (!signedIn()) return; if (on && Date.now() - asked > 3000) void ask('now'); else plan(); },
    report() { if (!news()) return; clearTimeout(id); id = window.setTimeout(() => void ask('now'), 1500); },
    again() { life++; turn++; social = mail = snag = undefined; told = ''; asked = 0; clearTimeout(id); if (signedIn()) void ask('now'); else { remember(false); changed(); } },
  };
}
