/* Pages that come with the site and that the office can change, hide or add to: help, the plan, and what is new. */
import { shelve } from './help';

export interface Shelf<T> {
  /** Nothing until the ones that come with the site are here. */
  readonly all: readonly T[] | undefined;
  readonly failed: boolean;
  load(): Promise<void>;
}
/** `file` brings the site's own. What the office changed is asked for each time, and missing it is no trouble. */
export function shelf<T extends { id: string; off?: true }>(kind: string, file: () => Promise<{ default: unknown }>, read: (v: unknown) => T | undefined, changed: () => void): Shelf<T> {
  let own: readonly T[] | undefined, office: readonly T[] = [], gone: ReadonlySet<string> = new Set(), failed = false, loading: Promise<void> | undefined;
  return {
    get all() { return own && shelve(own, office).filter((a) => !a.off && !gone.has(a.id)); }, get failed() { return failed; },
    async load() {
      loading ??= file().then((m) => { own = (m.default as unknown[]).flatMap((a) => read(a) ?? []); failed = false; }, (e: unknown) => { console.error(e); failed = true; loading = undefined; }).then(changed);
      const theirs = fetch(`/api/pages/${kind}`).then((r) => (r.ok ? r.json() as Promise<{ pages: unknown[]; off: string[] }> : undefined)).then((r) => {
        if (!r) return;
        office = r.pages.flatMap((a) => read(a) ?? []); gone = new Set(r.off); changed();
      }).catch(() => { /* what came with the site is enough */ });
      await Promise.all([loading, theirs]);
    },
  };
}
