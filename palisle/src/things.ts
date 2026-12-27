/*
 * Small things to remember that are neither rounds nor the island: goals, birthdays, which letters were read.
 * Each has a name, a value and the moment it last changed. Two devices are joined by taking the newer of
 * each, so nothing here ever needs a rule of its own. No page and no server here.
 */
export interface Thing { /** Nothing when it was taken away. */ v: unknown; /** When it changed, ms. */ t: number; /** The account has it. */ up?: true }
export type Things = Readonly<Record<string, Thing>>;
export const LIMIT = { name: 64, value: 4000, count: 12_000 } as const;

const NAME = /^[a-z][a-z0-9:_-]*$/i;
export const fits = (name: unknown, v: unknown): boolean => typeof name === 'string' && name.length <= LIMIT.name && NAME.test(name) && v !== undefined && JSON.stringify(v).length <= LIMIT.value;

/** Always newer than what it replaces, even when this clock runs behind the one that wrote it. */
export function put(all: Things, name: string, v: unknown, now: number): Things {
  if (!fits(name, v)) throw new Error(`cannot keep ${name}`);
  return { ...all, [name]: { v, t: Math.max(now, (all[name]?.t ?? 0) + 1) } };
}
export const get = (all: Things, name: string): unknown => all[name]?.v ?? undefined;
/** Everything whose name starts like this, without that start. */
export const under = (all: Things, start: string): [name: string, v: unknown][] => Object.entries(all).flatMap(([k, x]): [string, unknown][] => (k.startsWith(start) && x.v !== null ? [[k.slice(start.length), x.v]] : []));

/** The newer of each. */
export function merge(a: Things, b: Things): Things {
  const out: Record<string, Thing> = { ...a };
  for (const [k, x] of Object.entries(b)) if (!out[k] || x.t > out[k].t) out[k] = x;
  return out;
}
export function readThings(v: unknown): Things {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).flatMap(([k, x]): [string, Thing][] => {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    return typeof o.t === 'number' && Number.isFinite(o.t) && o.t > 0 && fits(k, o.v ?? null) ? [[k, { v: o.v ?? null, t: o.t, ...(o.up === true && { up: true as const }) }]] : [];
  }).slice(0, LIMIT.count));
}
