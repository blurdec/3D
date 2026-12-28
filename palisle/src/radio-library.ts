import { ID } from './ident';

export interface Track {
  id: string;
  title: string;
  artist: string;
  duration: number;
  added: number;
  favorite: boolean;
  cover?: Blob;
}
export interface Playlist { id: string; name: string; tracks: string[]; favorite: boolean; cover?: Blob }
export interface Station { id: string; name: string; url: string; favorite: boolean }

export const official: Station = { id: 'lofi-girl', name: 'Lofi Girl', url: 'https://youtube.com/@lofigirl', favorite: false };
const audioTypes: Record<string, string> = { mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac' };
const images = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
export const safeCover = (file: Blob): boolean => file.size <= 5_000_000 && images.includes(file.type);

export function stationUrl(value: string): string | undefined {
  try {
    const url = new URL(value.trim());
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* malformed URL */ }
  return undefined;
}

type PackedBlob = { bytes: ArrayBuffer; type: string };
type Picture<T> = Omit<T, 'cover'> & { cover?: Blob | PackedBlob };
type Records = { tracks: Picture<Track>; audio: { id: string; file: Blob | PackedBlob }; playlists: Picture<Playlist>; stations: Station };
let connection: Promise<IDBDatabase> | undefined;
let useBuffers = false;
let blobSupport: Promise<boolean> | undefined;

const pack = async (value: Blob | PackedBlob): Promise<PackedBlob> =>
  value instanceof Blob ? { bytes: await value.arrayBuffer(), type: value.type } : value;
const unpack = (value: Blob | PackedBlob): Blob => value instanceof Blob ? value : new Blob([value.bytes], { type: value.type });
const blobWriteError = (error: unknown): boolean =>
  error instanceof DOMException && ['UnknownError', 'DataCloneError', 'NotSupportedError', 'AbortError'].includes(error.name);

function picture<T extends Track | Playlist>(value: Picture<T>): T {
  return { ...value, ...(value.cover && { cover: unpack(value.cover) }) } as T;
}
async function packPicture<T extends Track | Playlist>(value: Picture<T>): Promise<Picture<T>> {
  return value.cover ? { ...value, cover: await pack(value.cover) } : value;
}

// Probe separately so a failed Blob write cannot hold up a transaction in the library.
function supportsBlobs(): Promise<boolean> {
  return blobSupport ??= new Promise((resolve) => {
    const name = `${ID}-radio-probe-` + crypto.randomUUID();
    const request = indexedDB.open(name, 1);
    let checked = false;
    const finish = (supported: boolean): void => {
      if (checked) return;
      checked = true;
      clearTimeout(timeout);
      if (request.readyState === 'done' && !request.error) request.result.close();
      indexedDB.deleteDatabase(name);
      resolve(supported);
    };
    const timeout = window.setTimeout(() => finish(false), 3_000);
    request.onerror = request.onblocked = () => finish(false);
    request.onupgradeneeded = () => request.result.createObjectStore('probe');
    request.onsuccess = () => {
      if (checked) { request.result.close(); return; }
      const tx = request.result.transaction('probe', 'readwrite');
      tx.oncomplete = () => finish(true);
      tx.onabort = tx.onerror = () => finish(false);
      try { tx.objectStore('probe').put(new Blob(['1']), 'blob'); }
      catch { finish(false); }
    };
  });
}

async function writeBlobs(native: () => Promise<void>, buffers: () => Promise<void>): Promise<void> {
  if (useBuffers || !(await supportsBlobs())) return buffers();
  try { await native(); }
  catch (error) {
    if (!blobWriteError(error)) throw error;
    await buffers();
    useBuffers = true;
  }
}
function database(): Promise<IDBDatabase> {
  return connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(`${ID}-radio`, 1);
    request.onupgradeneeded = () => {
      for (const name of ['tracks', 'audio', 'playlists', 'stations']) request.result.createObjectStore(name, { keyPath: 'id' });
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = undefined; };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => { connection = undefined; throw error; });
}

type Store = keyof Records;
async function read<T>(store: Store, get: (table: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = get(db.transaction(store).objectStore(store));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function write(stores: Store[], change: (tx: IDBTransaction) => void): Promise<void> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new DOMException('Radio storage transaction aborted', 'AbortError'));
    tx.onerror = (event) => {
      const error = (event.target as IDBRequest).error ?? tx.error;
      // Abort both records even if the browser does not emit a follow-up abort event.
      try { tx.abort(); } catch { /* already finished */ }
      reject(error);
    };
    try { change(tx); } catch (error) { tx.abort(); reject(error); }
  });
}

type Library = { tracks: Track; playlists: Playlist; stations: Station };
export async function list<K extends keyof Library>(store: K): Promise<Library[K][]> {
  const rows = await read<Library[K][] | Picture<Track | Playlist>[]>(store, (table) => table.getAll());
  return (store === 'stations' ? rows : rows.map((row) => picture(row as Picture<Track | Playlist>))) as Library[K][];
}
/** Everything here, to take to another address, and how many things that is. */
export type Luggage = { [K in Store]: Records[K][] };
const STORES = ['tracks', 'audio', 'playlists', 'stations'] as const;
export const packed = async (): Promise<Luggage> => {
  const [tracks, audio, playlists, stations] = await Promise.all([read<Records['tracks'][]>('tracks', (t) => t.getAll()), read<Records['audio'][]>('audio', (t) => t.getAll()), read<Records['playlists'][]>('playlists', (t) => t.getAll()), list('stations')]);
  return { tracks, audio, playlists, stations };
};
export const howMuch = async (): Promise<number> => (await Promise.all((['tracks', 'playlists', 'stations'] as const).map((s) => read<number>(s, (t) => t.count())))).reduce((a, b) => a + b, 0);
/** Puts it down here. What is here already stays as it is. */
export async function unpacked(all: Luggage): Promise<void> {
  const merge = (luggage: Luggage) => write([...STORES], (tx) => {
    for (const store of STORES) {
      const table = tx.objectStore(store);
      const seen = new Set<string>();
      for (const item of luggage[store]) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        const existing = table.getKey(item.id);
        existing.onsuccess = () => {
          if (existing.result !== undefined) return;
          // A synchronous clone error inside an IndexedDB callback otherwise
          // aborts with no specific error to feed into the storage fallback.
          try { table.add(item); } catch { tx.abort(); }
        };
      }
    }
  });
  await writeBlobs(() => merge(all), async () => merge({
    tracks: await Promise.all(all.tracks.map((row) => packPicture<Track>(row))),
    audio: await Promise.all(all.audio.map(async ({ id, file }) => ({ id, file: await pack(file) }))),
    playlists: await Promise.all(all.playlists.map((row) => packPicture<Playlist>(row))),
    stations: all.stations,
  }));
}

export async function audioFile(id: string): Promise<Blob | undefined> {
  const entry = await read<Records['audio'] | undefined>('audio', (table) => table.get(id));
  return entry && unpack(entry.file);
}
export function keep<K extends keyof Library>(store: K, data: Library[K]): Promise<void> {
  const put = (value: Library[K] | Picture<Track | Playlist>) => write([store], (tx) => { tx.objectStore(store).put(value); });
  return 'cover' in data && data.cover ? writeBlobs(() => put(data), async () => put(await packPicture(data))) : put(data);
}

export function remove(store: Exclude<Store, 'audio'>, id: string): Promise<void> {
  return write(store === 'tracks' ? ['tracks', 'audio', 'playlists'] : [store], (tx) => {
    tx.objectStore(store).delete(id);
    if (store !== 'tracks') return;
    tx.objectStore('audio').delete(id);
    const cursor = tx.objectStore('playlists').openCursor();
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) return;
      const playlist = row.value as Records['playlists'];
      if (playlist.tracks.includes(id)) row.update({ ...playlist, tracks: playlist.tracks.filter((track) => track !== id) });
      row.continue();
    };
  });
}

export function audioDuration(file: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const audio = new Audio(), url = URL.createObjectURL(file);
    const done = (duration?: number): void => {
      clearTimeout(timeout);
      audio.onloadedmetadata = audio.onerror = null;
      audio.removeAttribute('src'); audio.load(); URL.revokeObjectURL(url);
      if (duration && Number.isFinite(duration)) resolve(duration);
      else reject(new Error('Unsupported audio'));
    };
    const timeout = window.setTimeout(() => done(), 15_000);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => done(audio.duration);
    audio.onerror = () => done();
    audio.src = url;
  });
}

export async function importTrack(file: File): Promise<Track> {
  const type = audioTypes[file.name.split('.').at(-1)?.toLowerCase() ?? ''];
  if (!type || !file.size) throw new Error('Unsupported audio');
  const audio = file.slice(0, file.size, type);
  const duration = await audioDuration(audio);
  const track: Track = { id: crypto.randomUUID(), title: file.name.replace(/\.[^.]+$/, ''), artist: '', duration, added: Date.now(), favorite: false };
  // An untagged or partly tagged file can still be played. The parser reads the Blob on demand.
  try {
    const { parseBlob, selectCover } = await import('music-metadata');
    const { common } = await parseBlob(audio, { duration: false });
    track.title = common.title?.trim().slice(0, 180) || track.title;
    track.artist = common.artist?.trim().slice(0, 180) || '';
    const picture = selectCover(common.picture);
    if (picture && picture.data.byteLength <= 5_000_000) {
      const cover = new Blob([Uint8Array.from(picture.data)], { type: picture.format });
      if (safeCover(cover)) track.cover = cover;
    }
  } catch { /* keep the filename and browser duration */ }
  const storeTrack = (row: Records['tracks'], file: Records['audio']['file']) =>
    write(['tracks', 'audio'], (tx) => {
      tx.objectStore('tracks').add(row);
      tx.objectStore('audio').add({ id: track.id, file });
    });
  await writeBlobs(() => storeTrack(track, audio), async () => storeTrack(await packPicture(track), await pack(audio)));
  return track;
}

export const trackCount = (): Promise<number> => read<number>('tracks', (s) => s.count());
