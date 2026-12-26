/* Says that a round is over though the page is closed. The server only learns where to knock and in how long; what the
 * notice says stays in this browser, where the worker reads it (sw.js). On only for someone who turned it on here, so it
 * belongs to this device and not to the account. */
import { KEY } from './save';
import type { Timer } from './timer';

export type Snag = 'refused' | 'offline' | 'closed' | 'server';
export interface Far {
  readonly on: boolean;
  /** Must follow a tap. */
  turn(on: boolean): Promise<Snag | undefined>;
  /** Keeps the server in step with the round. Cheap to call after every change. */
  follow(timer: Timer): void;
}
interface Kept { address: string; /** When the round ends that the server knows of, or 0. */ at: number }

export const canFar = import.meta.env.PROD && 'serviceWorker' in navigator && 'PushManager' in globalThis && 'Notification' in globalThis;
const HOME = `${KEY}:far`;
/** Shared with sw.js. */
export const NOTE = 'focus-island-note';

const bytes = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const call = async (path: string, body?: unknown): Promise<Record<string, unknown>> => {
  const r = await fetch(`/api/push/${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true } : {});
  if (!r.ok) throw new Error(r.status === 503 ? 'closed' : 'server');
  return (await r.json()) as Record<string, unknown>;
};

export function far(words: (t: Timer) => { title: string; body: string }): Far {
  let kept: Kept | undefined, timer: Timer | undefined, busy = false, soon = 0;
  try { const k = JSON.parse(localStorage.getItem(HOME) ?? 'null') as Kept | null; if (canFar && k && typeof k.address === 'string' && typeof k.at === 'number') kept = k; } catch { /* then it is off */ }
  const store = (): void => { try { if (kept) localStorage.setItem(HOME, JSON.stringify(kept)); else localStorage.removeItem(HOME); } catch { /* it lasts as long as the page */ } };
  const wanted = (): number => (timer?.status === 'running' ? timer.endsAt : 0);

  /** Until the server knows what is true now. A round can change again while it is being told. */
  async function send(): Promise<void> {
    if (busy || !kept) return;
    busy = true;
    try {
      while (kept && kept.at !== wanted()) {
        const at: number = wanted(), address: string = kept.address, note = at ? { ...words(timer!), lang: document.documentElement.lang } : undefined;
        // The page may be closed any moment, so the server hears it first.
        await Promise.all([
          at ? call('set', { address, in: Math.max(0, Math.round(at - Date.now())) }) : call('drop', { address }),
          caches.open(NOTE).then((c): Promise<unknown> => (note ? c.put('/note', Response.json(note)) : c.delete('/note'))),
        ]);
        if (kept) { kept = { address, at }; store(); }
      }
    } catch { /* the next change tries again, and so does being back online */ } finally { busy = false; }
  }
  addEventListener('online', () => void send());
  // Somebody who starts a round and puts the phone away at once.
  document.addEventListener('visibilitychange', () => { if (document.hidden) void send(); });
  // The browser may have taken the address back, for example after its data was cleared.
  if (kept) void navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => { if (kept && s?.endpoint !== kept.address) { kept = s ? { address: s.endpoint, at: 0 } : undefined; store(); void send(); } }, () => {});

  return {
    get on() { return !!kept && Notification.permission === 'granted'; },
    async turn(on) {
      const reg = await navigator.serviceWorker.ready;
      if (!on) {
        const was = kept; kept = undefined; store();
        await (await reg.pushManager.getSubscription())?.unsubscribe().catch(() => false);
        if (was?.at) await call('drop', { address: was.address }).catch(() => {});
        return undefined;
      }
      try {
        const { key } = await call('key');
        const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(String(key)) }));
        kept = { address: sub.endpoint, at: 0 }; store(); void send();
        return undefined;
      } catch (e) {
        if (e instanceof DOMException) return e.name === 'NotAllowedError' ? 'refused' : 'server';
        return e instanceof TypeError ? 'offline' : (e as Error).message === 'closed' ? 'closed' : 'server';
      }
    },
    // A pause and the start after it often come together.
    follow(t) { timer = t; if (!kept) return; clearTimeout(soon); soon = window.setTimeout(() => void send(), 400); },
  };
}
