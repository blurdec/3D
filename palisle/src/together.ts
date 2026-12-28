/* Keeping up with the groups. Someone who never joined one never calls the server from here. */
import type { Species } from './card';
import { LIMITS, type Doing, type Room } from './group';
import { KEY, type Save } from './save';
import { back, dayKey, daysOf } from './stats';
import { left } from './timer';

const HOME = `${KEY}:groups`, OPEN = 20_000, SHUT = 180_000;
export type Trouble = '' | 'offline' | 'code' | 'full' | 'groups' | 'slow down' | 'closed' | 'focus-running' | 'server';
type Call = 'now' | 'new' | 'join' | 'leave' | 'edit' | 'kick' | 'cheer' | 'focus' | 'ready' | 'react';

/** What the others may know: what I am doing, and the minutes of the last seven days. Never the subject or the task. */
export function telling(save: Save, now: number): { day: string; doing: Doing; since: number; until: number; days: [string, number][] } {
  const t = save.timer, days = daysOf(save.log), on = t.status === 'running' && t.endsAt > now;
  return {
    day: dayKey(now), doing: !on ? 'off' : t.phase === 'focus' ? 'focus' : 'rest',
    since: on ? Math.round(t.endsAt - Math.max(t.length, left(t, now))) : 0, until: on ? Math.round(t.endsAt) : 0,
    days: Array.from({ length: LIMITS.days }, (_, i) => dayKey(back(now, i).getTime())).flatMap((d): [string, number][] => { const min = Math.round(days[d]?.minutes ?? 0); return min ? [[d, Math.min(1440, min)]] : []; }),
  };
}

export interface Together {
  /** Nothing until the server has answered once. */
  readonly clock: number;
  readonly room: Room | undefined;
  readonly trouble: Trouble;
  /** Tell the others when what I am doing has changed. */
  report(): void;
  /** Ask more often while the window is open. */
  watch(open: boolean): void;
  listen(id: string): void;
  history(id: string): void;
  /** Someone signed in or out here, so the groups are another person's. */
  again(): void;
  act(what: Call, body?: Record<string, unknown>): Promise<Trouble>;
  look(code: string): Promise<{ name: string; count: number; goal: number } | Trouble>;
}

export function together(current: () => Save, who: () => { name: string; species: Species }, signedIn: () => boolean, changed: () => void, cheered: (from: readonly { name: string; species: Species }[]) => void): Together {
  let room: Room | undefined, trouble: Trouble = '', told = '', open = false, asked = 0, id = 0, turn = 0, offset = 0;
  const member = (): boolean => { try { return localStorage.getItem(HOME) === '1'; } catch { return false; } };
  const remember = (is: boolean): void => { try { if (is) localStorage.setItem(HOME, '1'); else localStorage.removeItem(HOME); } catch { /* it asks when the window opens */ } };
  const worded = (said: ReturnType<typeof telling>): string => JSON.stringify([said, who()]);

  async function call(path: string, body: Record<string, unknown>): Promise<{ status: number; body: Record<string, unknown> }> {
    const r = await fetch(`/api/groups/${path}`, { method: path === 'edit' ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: r.status, body: (await r.json().catch(() => ({}))) as Record<string, unknown> };
  }
  const problem = (why: unknown): Trouble => (['code', 'full', 'groups', 'slow down', 'closed', 'focus-running'] as const).find((w) => w === why) ?? 'server';

  let writing = 0, pending = false, historyId = '';
  async function act(what: Call, body: Record<string, unknown> = {}): Promise<Trouble> {
    if (what === 'now' && writing) { pending = true; return ''; }
    if (what !== 'now') writing++;
    const mine = ++turn, said = telling(current(), Date.now()), words = worded(said);
    asked = Date.now();
    try {
      const r = await call(what, { ...said, who: who(), ...(historyId && { history: historyId }), ...body });
      if (r.status !== 200) { if (what === 'now') { trouble = r.body.error === 'closed' ? 'closed' : 'server'; changed(); } return problem(r.body.error); }
      // A slower answer to an older question must not undo a newer one.
      if (mine === turn) { room = r.body.room as Room; if (typeof room.now === 'number') offset = room.now - (asked + Date.now()) / 2; if (what === 'now' || what === 'new' || what === 'join') told = words; }
      trouble = '';
      remember(!!room?.circles.length);
      changed();
      const cheers = r.body.cheers as { name: string; species: Species }[] | undefined;
      if (cheers?.length) cheered(cheers);
      return '';
    } catch (e) {
      if (!(e instanceof TypeError)) console.error(e);
      if (what === 'now') { trouble = 'offline'; changed(); }
      return 'offline';
    } finally {
      if (what !== 'now') writing--;
      if (pending && !writing) { pending = false; void act('now'); }
      else plan();
    }
  }
  const belongs = (): boolean => !!room?.circles.length || member();
  let socket: WebSocket | undefined, channel = '', retry = 0, refresh = 0, failures = 0, timeout = 0;
  const available = (): boolean => open && !document.hidden && navigator.onLine && !!channel;
  function reconnect(): void {
    if (retry || !available()) return;
    const wait = Math.min(30_000, 1000 * 2 ** Math.min(failures++, 5));
    retry = window.setTimeout(() => { retry = 0; listen(channel); }, wait + Math.random() * 400);
  }
  function listen(next: string): void {
    if (channel !== next || !open || document.hidden || !navigator.onLine) {
      const old = socket;
      channel = next; socket = undefined; old?.close();
      clearTimeout(retry); clearTimeout(timeout); clearTimeout(refresh); retry = timeout = refresh = failures = 0;
    }
    if (!available() || socket || retry || typeof WebSocket === 'undefined') return;
    try {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/groups/live?id=${encodeURIComponent(channel)}`);
      socket = ws;
      timeout = window.setTimeout(() => { if (socket === ws && ws.readyState === WebSocket.CONNECTING) ws.close(); }, 12_000);
      ws.onopen = () => {
        if (ws !== socket) return;
        clearTimeout(timeout);
        if (failures) void act('now');
        failures = 0;
      };
      ws.onmessage = () => {
        if (ws !== socket) return;
        clearTimeout(refresh);
        refresh = window.setTimeout(() => void act('now'), 250);
      };
      ws.onclose = (event) => {
        if (ws !== socket) return;
        socket = undefined; clearTimeout(timeout);
        if (event.code === 1008) { channel = ''; void act('now'); }
        else reconnect();
      };
    } catch { reconnect(); }
  }
  function plan(): void {
    clearTimeout(id);
    if (document.hidden || !(open || belongs())) return;
    id = window.setTimeout(() => void act('now'), Math.max(1000, asked + (open ? OPEN : SHUT) - Date.now()));
  }
  function report(): void {
    if (!belongs() || worded(telling(current(), Date.now())) === told) return;
    // A moment later, so a finished round and the break after it go in one call.
    clearTimeout(id); id = window.setTimeout(() => void act('now'), 1200);
  }
  document.addEventListener('visibilitychange', () => {
    listen(channel);
    if (!document.hidden) { if (open || belongs()) { if (Date.now() - asked > OPEN) void act('now'); else plan(); } }
    else { clearTimeout(id); if (belongs() && worded(telling(current(), Date.now())) !== told) void act('now'); }
  });
  addEventListener('online', () => { listen(channel); if (open || belongs()) void act('now'); });
  addEventListener('offline', () => listen(channel));
  if (member() || signedIn()) id = window.setTimeout(() => void act('now'), 2500);

  return {
    get clock() { return Date.now() + offset; },
    get room() { return room; }, get trouble() { return trouble; },
    report,
    listen,
    history(next) {
      if (historyId === next) return;
      historyId = next;
      if (next) void act('now');
    },
    watch(next) { open = next; if (!open) { listen(''); historyId = ''; } if (open && Date.now() - asked > 3000) void act('now'); else plan(); },
    again() { listen(''); historyId = ''; room = undefined; told = ''; turn++; if (signedIn()) void act('now'); else { remember(false); clearTimeout(id); changed(); } },
    act,
    async look(code) {
      try { const r = await call('look', { code }); return r.status === 200 ? (r.body as { name: string; count: number; goal: number }) : problem(r.body.error); } catch { return 'offline'; }
    },
  };
}
