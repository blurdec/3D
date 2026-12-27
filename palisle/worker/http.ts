/* What every part of the server needs: safe answers, safe bodies and cookies. */

export interface User { id: string; created: number; name: string; card: string; prefs: string; saved: number; island: string | null; island_rounds: number; rev: number; slug: string | null; /** 1 if their island is on the page of islands to visit. */ shown: number; /** What they may do in the office. */ role: string }
export interface Env { FIREBASE_AUTH_KEY?: string; ASSETS: Fetcher; DB: D1Database; /** Counts tries at a code, and how fast someone writes to others. */ DOOR: RateLimit; /** Counts every call from one place, so nobody can empty the database page by page or wear it out. */ CROWD: RateLimit; GOOGLE_CLIENT_ID: string; GOOGLE_KEYS: string; /** Where a notice may be sent: the push services of browsers. */ PUSH_TO: string }

export const DAY = 86_400_000;
const BIG = 1_500_000;

/** An answer that is not the usual one. */
export class Refused extends Error { constructor(readonly status: number, readonly why: string) { super(why); } }
export const json = (data: unknown, init?: ResponseInit): Response => {
  const r = Response.json(data, init);
  r.headers.set('Cache-Control', 'no-store'); r.headers.set('X-Content-Type-Options', 'nosniff');
  return r;
};

const hex = (b: ArrayBuffer | Uint8Array): string => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const random = (n: number): string => hex(crypto.getRandomValues(new Uint8Array(n)));
export const hash = async (s: string): Promise<string> => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

export const cookieOf = (request: Request, name: string): string | undefined => request.headers.get('Cookie')?.split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
export const cookie = (name: string, value: string, seconds: number): string => `${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`;
export const whole = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

export type Loose = Record<string, unknown>;
/** The body of a call. Only our own pages may make one, so another site cannot act for someone signed in. */
export async function bodyOf(request: Request): Promise<Loose> {
  if (request.headers.get('Origin') !== new URL(request.url).origin) throw new Refused(403, 'origin');
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw new Refused(415, 'type');
  if (Number(request.headers.get('Content-Length') ?? 0) > BIG) throw new Refused(413, 'size');
  // The length can be left out or be a lie, so count while reading.
  const parts: Uint8Array[] = []; let size = 0;
  for await (const part of request.body ?? []) { size += part.length; if (size > BIG) throw new Refused(413, 'size'); parts.push(part); }
  let v: unknown;
  try { v = JSON.parse(await new Blob(parts).text()); } catch { throw new Refused(400, 'json'); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Refused(400, 'json');
  return v as Loose;
}

