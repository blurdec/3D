/* Pictures kept on this device only, in the browser's own database. Nothing here is ever sent anywhere. No page here. */
import { ID } from './ident';

export interface Picture { id: string; at: number; blob: Blob; width: number; height: number; words: string; /** The part of the island that was opened when it took itself. */ mark?: string }
export const MOST_PICTURES = 150, WORDS = 80;
const STORE = 'pictures';

let base: Promise<IDBDatabase> | undefined;
const opened = (): Promise<IDBDatabase> => (base ??= new Promise<IDBDatabase>((done, fail) => {
  const r = indexedDB.open(`${ID}-album`, 1);
  r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
  r.onsuccess = () => { r.result.onclose = () => { base = undefined; }; done(r.result); };
  r.onerror = () => fail(r.error); r.onblocked = () => fail(new Error('album is blocked'));
}).catch((e: unknown) => { base = undefined; throw e; }));
async function run<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await opened()).transaction(STORE, mode), r = act(t.objectStore(STORE));
  return new Promise((done, fail) => { t.oncomplete = () => done(r.result); t.onerror = t.onabort = () => fail(t.error ?? r.error); });
}
/** The newest first. */
export const pictures = async (): Promise<Picture[]> => (await run('readonly', (s) => s.getAll() as IDBRequest<Picture[]>)).sort((a, b) => b.at - a.at);
export const howMany = (): Promise<number> => run('readonly', (s) => s.count());
/** Keep one. False when there is no room for more. */
export async function store(p: Picture): Promise<boolean> { if (await howMany() >= MOST_PICTURES) return false; await run('readwrite', (s) => s.put(p)); return true; }
/** The same picture with other words, or one that comes back. */
export const change = async (p: Picture): Promise<void> => { await run('readwrite', (s) => s.put(p)); };
export const discard = async (id: string): Promise<void> => { await run('readwrite', (s) => s.delete(id)); };

/** A picture small enough to keep many of. */
export async function shrink(from: HTMLCanvasElement, most = 900): Promise<Pick<Picture, 'blob' | 'width' | 'height'>> {
  const k = Math.min(1, most / Math.max(from.width, from.height)), c = document.createElement('canvas'); c.width = Math.round(from.width * k); c.height = Math.round(from.height * k);
  const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error('picture'))), 'image/jpeg', 0.87));
  return { blob, width: c.width, height: c.height };
}
