/* The idea board from this side: what is on it, and what became of the ideas I follow. The rules are in ideas.ts, the window is ui/board.ts. */
import type { About, Idea, Put, Sort, Step, Word } from './ideas';
import { KEY } from './save';

const HOME = `${KEY}:ideas`, REST = 6 * 3_600_000;
export type Snag = 'offline' | 'server' | 'slow down' | 'closed' | 'signed out' | 'muted' | 'enough' | 'full' | 'title' | 'text' | 'private' | 'gone';
const KNOWN: readonly string[] = ['slow down', 'closed', 'signed out', 'muted', 'enough', 'full', 'title', 'text', 'private', 'gone'];
export interface Sift { sort: Sort; kind: About | ''; step: Step | '' | 'on'; q: string }
export interface Told { id: string; title: string; step: Step; moved: number }
export interface Board {
  /** Nothing until the server was asked. */
  readonly ideas: readonly Idea[] | undefined;
  readonly more: boolean;
  /** What happened to the ideas I follow and I have not seen yet, the newest first. Kept, so it is there before the server answers. */
  readonly news: readonly Told[];
  /** The idea that is open, with what was said under it. */
  readonly one: { idea: Idea; talk: readonly Word[] } | undefined;
  list(sift: Sift, more?: boolean): Promise<Snag | undefined>;
  open(id: string): Promise<Snag | undefined>;
  close(): void;
  near(words: readonly string[]): Promise<readonly Idea[]>;
  /** Asks now and then whether something moved, for someone with an account. */
  glance(): void;
  send(put: Put): Promise<{ id: string } | Snag>;
  want(id: string, on: boolean): Promise<Snag | undefined>;
  follow(id: string, on: boolean): Promise<Snag | undefined>;
  say(id: string, text: string, named: boolean): Promise<Snag | undefined>;
  erase(what: { id: string } | { word: number }): Promise<Snag | undefined>;
  report(what: { id: string } | { word: number }, why: string): Promise<Snag | undefined>;
}

const fresh = (): string => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');

export function board(signedIn: () => boolean, changed: () => void): Board {
  let ideas: Idea[] | undefined, more = false, one: { idea: Idea; talk: Word[] } | undefined, turn = 0, trying: string | undefined;
  const read = (): { asked: number; news: Told[] } => { try { const k = JSON.parse(localStorage.getItem(HOME) ?? 'null') as { asked?: unknown; news?: unknown } | null; return { asked: Number(k?.asked) || 0, news: Array.isArray(k?.news) ? (k.news as Told[]).filter((n) => typeof n?.id === 'string' && typeof n.title === 'string') : [] }; } catch { return { asked: 0, news: [] }; } };
  const write = (k: Partial<ReturnType<typeof read>>): void => { try { localStorage.setItem(HOME, JSON.stringify({ ...read(), ...k })); } catch { /* it is asked again next time */ } };
  async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T | Snag> {
    try {
      const r = await fetch(`/api/ideas${path}`, method === 'GET' ? {} : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), said = (await r.json().catch(() => ({}))) as T & { error?: string };
      return r.ok ? said : KNOWN.includes(said.error ?? '') ? (said.error as Snag) : 'server';
    } catch (e) { if (!(e instanceof TypeError)) console.error(e); return 'offline'; }
  }
  type One = { idea: Idea; talk: Word[] };
  /** The newest word on one idea goes wherever it shows. */
  const take = (r: One | Snag): Snag | undefined => {
    if (typeof r === 'string') return r;
    ideas = ideas?.map((i) => (i.id === r.idea.id ? r.idea : i)); if (one) one = r;
    changed(); return undefined;
  };
  return {
    get ideas() { return ideas; }, get more() { return more; }, get news() { return signedIn() ? read().news : []; }, get one() { return one; },
    async list(s, next = false) {
      const mine = ++turn, from = next ? ideas?.length ?? 0 : 0;
      const r = await call<{ ideas: Idea[]; more: boolean }>('GET', `?${new URLSearchParams({ sort: s.sort, kind: s.kind, step: s.step, q: s.q, from: String(from) }).toString()}`);
      // Someone who types fast has asked something else by now.
      if (mine !== turn) return undefined;
      if (typeof r === 'string') return r;
      ideas = next ? [...(ideas ?? []), ...r.ideas.filter((i) => !ideas?.some((x) => x.id === i.id))] : r.ideas; more = r.more; changed();
      return undefined;
    },
    async open(id) {
      const r = await call<One>('GET', `/one?id=${id}`);
      if (typeof r === 'string') return r;
      one = r;
      const { news } = read(), rest = news.filter((n) => n.id !== r.idea.id && n.id !== id);
      if (r.idea.fresh || rest.length < news.length) { write({ news: rest }); void call('POST', '/seen', { id: r.idea.id }); }
      changed(); return undefined;
    },
    close() { one = undefined; },
    async near(words) { if (!words.length) return []; const r = await call<{ ideas: Idea[] }>('GET', `/near?q=${encodeURIComponent(words.join(' '))}`); return typeof r === 'string' ? [] : r.ideas; },
    glance() {
      if (!signedIn() || Date.now() - read().asked < REST) return;
      write({ asked: Date.now() });
      void call<{ ideas: Idea[] }>('GET', '/mine').then((r) => { if (typeof r === 'string') return; write({ news: r.ideas.filter((i) => i.fresh).map(({ id, title, step, moved }) => ({ id, title, step, moved })) }); changed(); });
    },
    async send(put) {
      // The same name again after a lost answer, so nothing goes up twice.
      trying ??= fresh();
      const r = await call<One>('POST', '/send', { ...put, id: trying });
      if (typeof r === 'string') return r;
      trying = undefined; ideas = undefined; return { id: r.idea.id };
    },
    async want(id, on) {
      // The heart answers the finger, and goes back if it did not work.
      const beat = (i: Idea, now: boolean): Idea => { const { want: _, ...rest } = i; return i.id !== id || !!i.want === now ? i : { ...rest, votes: i.votes + (now ? 1 : -1), ...(now && { want: true as const }) }; };
      const all = (now: boolean): void => { ideas = ideas?.map((i) => beat(i, now)); if (one) one = { ...one, idea: beat(one.idea, now) }; changed(); };
      all(on);
      const snag = take(await call<One>('POST', '/want', { id, on })); if (snag) all(!on);
      return snag;
    },
    follow: async (id, on) => take(await call<One>('POST', '/follow', { id, on })),
    say: async (id, text, named) => take(await call<One>('POST', '/say', { id, text, named })),
    async erase(what) {
      const r = await call<object>('POST', '/erase', what); if (typeof r === 'string') return r;
      if ('id' in what) { ideas = ideas?.filter((i) => i.id !== what.id); one = undefined; changed(); return undefined; }
      if (one) { const talk = one.talk.filter((w) => w.id !== what.word); one = { idea: { ...one.idea, words: talk.length }, talk }; ideas = ideas?.map((i) => (i.id === one!.idea.id ? one!.idea : i)); }
      changed(); return undefined;
    },
    async report(what, why) { const r = await call<object>('POST', '/report', { ...what, why }); return typeof r === 'string' ? r : undefined; },
  };
}
