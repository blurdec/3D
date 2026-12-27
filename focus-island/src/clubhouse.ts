/* Shell Club from this browser. It asks the server, and only for someone who is signed in while a part of it is open.
 * What was given comes with the next sync, so nothing here ever adds a shell by itself. */
import { type Gift, type State } from './club';
import { live } from './site';

const KNOWN = ['done', 'cap', 'wait', 'gone', 'closed', 'code', 'early', 'over', 'used', 'empty', 'not you', 'slow down', 'signed out'] as const, FRESH = 240_000;
export type Oops = (typeof KNOWN)[number] | 'offline' | 'server';
export type Deed = 'take' | 'sea' | 'pal' | 'code' | 'mail' | 'read';
export interface Clubhouse {
  /** Nothing until the server has answered. */ readonly state: State | undefined;
  /** What the clock of the server says now. */ now(): number;
  readonly snag: Oops | undefined;
  /** A part of it is open, and someone is signed in. */ readonly on: boolean;
  /** Asks when the last answer is old, a new day has begun, or `now` says so. */ glance(now?: boolean): Promise<void>;
  act(what: Deed, body?: Record<string, unknown>): Promise<{ got?: Gift; error?: Oops }>;
  /** Someone signed in or out here. */ again(): void;
}
/** `sync` brings what was done here to the server first, and afterwards what was paid back here. */
export function clubhouse(signedIn: () => boolean, sync: () => Promise<boolean>, changed: () => void): Clubhouse {
  let state: State | undefined, snag: Oops | undefined, asked = 0, tried = 0, life = 0, busy: Promise<void> | undefined, moved = 0;
  const on = (): boolean => signedIn() && live.site.club.on.length > 0;
  async function ask(method: 'GET' | 'POST', path: string, body?: unknown): Promise<{ got?: Gift; error?: Oops }> {
    const whose = life;
    try {
      const r = await fetch(`/api/club${path}`, method === 'GET' ? {} : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) }), d = (await r.json().catch(() => ({}))) as { club?: State; got?: Gift; error?: unknown };
      if (whose !== life) return { error: 'signed out' };
      if (!r.ok) return { error: KNOWN.find((k) => k === d.error) ?? 'server' };
      if (d.club) {
        // The clock of the server counts. This only remembers how far it is from here.
        state = d.club; asked = Date.now(); moved = d.club.now - asked;
      }
      snag = undefined; return d.got ? { got: d.got } : {};
    } catch (e) { if (!(e instanceof TypeError)) console.error(e); return { error: 'offline' }; }
  }
  return {
    get state() { return on() ? state : undefined; }, now: () => Date.now() + moved, get snag() { return snag; }, get on() { return on(); },
    glance(now = false) {
      if (!on()) return Promise.resolve();
      const at = Date.now();
      if (!now && state && at - asked < FRESH && at + moved < state.next) return Promise.resolve();
      if (!now && at - tried < 60_000) return Promise.resolve();
      tried = at;
      return (busy ??= (async () => { await sync(); const { error } = await ask('GET', ''); snag = error; changed(); })().finally(() => { busy = undefined; }));
    },
    async act(what, body) {
      // A round or a job that is only here cannot count there yet.
      if (what === 'take' || what === 'pal') await sync();
      const r = await ask('POST', `/${what}`, body);
      if (r.got) await sync();
      // It was taken elsewhere, or a day went by: look again.
      else if (r.error === 'done' || r.error === 'gone' || r.error === 'cap' || r.error === 'wait') await ask('GET', '');
      changed(); return r;
    },
    again() { life++; state = undefined; snag = undefined; asked = 0; changed(); },
  };
}
