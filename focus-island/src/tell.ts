/* Letters to us: which ones were sent from this browser, and asking the server about them. The secret of each one stays
 * here (see worker/feedback.ts), so even a guest finds the answer. Their window is ui/tell.ts. */
import { browserOf } from './device';
import { said } from './faults';
import { FITS, type Sent, type Topic, type Page } from './feedback';
import { KEY } from './save';

declare const __BUILT__: string;
export const BUILT = typeof __BUILT__ === 'string' ? __BUILT__ : 'test';

const HOME = `${KEY}:letters`, REST = 6 * 3_600_000;
export type Snag = 'offline' | 'server' | 'slow down' | 'closed' | 'enough' | 'full' | 'title' | 'text' | 'email' | 'pictures' | 'shut' | 'gone';
const KNOWN: readonly string[] = ['slow down', 'closed', 'enough', 'full', 'title', 'text', 'email', 'pictures', 'shut', 'gone'];
interface Kept { tickets: string[]; asked: number; fresh: number }
export interface Letter { topic: Topic; title: string; text: string; score: number; page: Page; email: string; about: string; quiet: boolean; pictures: string[] }

export interface Letters {
  /** Nothing until the server was asked. */
  readonly sent: readonly Sent[] | undefined;
  /** How many have an answer nobody has read yet. */
  readonly fresh: number;
  load(): Promise<Snag | undefined>;
  /** Asks now and then, only for someone who has sent something or has an account. */
  glance(): void;
  send(letter: Letter): Promise<Sent | Snag>;
  say(id: string, text: string): Promise<Snag | undefined>;
  seen(id: string): void;
  gone(id: string): Promise<Snag | undefined>;
  picture(id: string, n: number): Promise<Blob | undefined>;
}

const secret = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
/** What we would like to know about the device, exactly as it is sent. */
export const device = (more: readonly string[] = []): string => [
  browserOf(navigator.userAgent), `${innerWidth}×${innerHeight} @${Math.round(devicePixelRatio * 100) / 100}`, `Focus Island ${BUILT}`, document.documentElement.lang, ...more, ...said,
].join('\n').slice(0, FITS.about);

export function letters(signedIn: () => boolean, changed: () => void): Letters {
  let sent: Sent[] | undefined, trying: string | undefined;
  const read = (): Kept => { try { const k = JSON.parse(localStorage.getItem(HOME) ?? 'null') as Partial<Kept> | null; return { tickets: Array.isArray(k?.tickets) ? k.tickets.filter((t) => typeof t === 'string') : [], asked: Number(k?.asked) || 0, fresh: Number(k?.fresh) || 0 }; } catch { return { tickets: [], asked: 0, fresh: 0 }; } };
  const write = (k: Partial<Kept>): void => { const all = { ...read(), ...k }; try { localStorage.setItem(HOME, JSON.stringify({ ...all, tickets: all.tickets.slice(-FITS.mine) })); } catch { /* found again only through the account */ } };
  const count = (): void => { write({ fresh: sent?.filter((s) => s.fresh).length ?? 0 }); changed(); };
  async function call(what: string, body: unknown): Promise<Response | Snag> {
    try {
      const r = await fetch(`/api/feedback/${what}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.ok) return r;
      const { error } = (await r.json().catch(() => ({}))) as { error?: string };
      return KNOWN.includes(error ?? '') ? (error as Snag) : 'server';
    } catch (e) { if (!(e instanceof TypeError)) console.error(e); return 'offline'; }
  }
  /** The secrets are not matched to letters here: a wrong one opens nothing. The id is the start of its fingerprint. */
  const names = new Map<string, string>();
  const ticketOf = async (id: string): Promise<string | undefined> => {
    for (const t of read().tickets) if (!names.has(t)) names.set(t, [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24));
    return read().tickets.find((t) => names.get(t) === id);
  };
  const about = async (what: string, id: string, more: object = {}): Promise<Response | Snag> => { const ticket = await ticketOf(id); return call(what, { id, ...(ticket && { ticket }), ...more }); };
  const put = (s: Sent): void => { sent = [s, ...(sent ?? []).filter((x) => x.id !== s.id)].sort((a, b) => b.at - a.at); count(); };
  const load = async (): Promise<Snag | undefined> => {
    write({ asked: Date.now() });
    const r = await call('mine', { tickets: read().tickets });
    if (typeof r === 'string') return r;
    ({ sent } = (await r.json()) as { sent: Sent[] }); count();
    return undefined;
  };
  return {
    get sent() { return sent; }, get fresh() { return read().fresh; }, load,
    glance() { const { tickets, asked } = read(); if ((tickets.length || signedIn()) && Date.now() - asked > REST) void load(); },
    async send(l) {
      // The same secret again after a lost answer, so nothing is sent twice.
      trying ??= secret(); write({ tickets: [...read().tickets.filter((t) => t !== trying), trying] });
      const r = await call('send', { ...l, ticket: trying });
      if (typeof r === 'string') { if (r !== 'offline' && r !== 'server') { write({ tickets: read().tickets.filter((t) => t !== trying) }); trying = undefined; } return r; }
      trying = undefined;
      const { sent: s } = (await r.json()) as { sent: Sent }; put(s); return s;
    },
    async say(id, text) { const r = await about('say', id, { text }); if (typeof r === 'string') return r; put(((await r.json()) as { sent: Sent }).sent); return undefined; },
    seen(id) { const s = sent?.find((x) => x.id === id); if (!s?.fresh) return; s.fresh = false; count(); void about('seen', id); },
    async gone(id) {
      const ticket = await ticketOf(id), r = await about('gone', id);
      if (typeof r === 'string' && r !== 'gone') return r;
      sent = sent?.filter((x) => x.id !== id); write({ tickets: read().tickets.filter((t) => t !== ticket) }); count(); return undefined;
    },
    async picture(id, n) { const r = await about('picture', id, { n }); return typeof r === 'string' ? undefined : r.blob(); },
  };
}

/** A picture made small enough to send. Drawing it anew also leaves out where and when it was taken. */
export async function shrink(from: Blob | HTMLCanvasElement): Promise<Blob | undefined> {
  const image = from instanceof HTMLCanvasElement ? from : await createImageBitmap(from).catch(() => undefined);
  if (!image) return undefined;
  for (const [side, quality] of [[1600, 0.82], [1400, 0.7], [1100, 0.62], [800, 0.55]] as const) {
    const k = Math.min(1, side / Math.max(image.width, image.height)), c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = Math.max(1, Math.round(image.width * k)); c.height = Math.max(1, Math.round(image.height * k));
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(image, 0, 0, c.width, c.height);
    const make = (type: string): Promise<Blob | null> => new Promise((done) => { c.toBlob(done, type, quality); });
    // Safari cannot write WebP and hands back a large PNG instead.
    let b = await make('image/webp'); if (b?.type !== 'image/webp') b = await make('image/jpeg');
    if (b && b.size <= FITS.picture) return b;
  }
  return undefined;
}
export const plainText = async (b: Blob): Promise<string> => { const bytes = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
