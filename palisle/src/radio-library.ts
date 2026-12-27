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

type Records = { tracks: Track; audio: { id: string; file: Blob }; playlists: Playlist; stations: Station };
let connection: Promise<IDBDatabase> | undefined;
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
    tx.onabort = () => reject(tx.error);
    try { change(tx); } catch (error) { tx.abort(); reject(error); }
  });
}

export const list = <K extends Exclude<Store, 'audio'>>(store: K): Promise<Records[K][]> => read(store, (table) => table.getAll());
/** Everything here, to take to another address, and how many things that is. */
export type Luggage = { [K in Store]: Records[K][] };
const STORES = ['tracks', 'audio', 'playlists', 'stations'] as const;
export const packed = async (): Promise<Luggage> => {
  const [tracks, audio, playlists, stations] = await Promise.all([list('tracks'), read<Records['audio'][]>('audio', (t) => t.getAll()), list('playlists'), list('stations')]);
  return { tracks, audio, playlists, stations };
};
export const howMuch = async (): Promise<number> => (await Promise.all((['tracks', 'playlists', 'stations'] as const).map((s) => read<number>(s, (t) => t.count())))).reduce((a, b) => a + b, 0);
/** Puts it down here. What is here already stays as it is. */
export async function unpacked(all: Luggage): Promise<void> {
  const had = await Promise.all(STORES.map((s) => read<IDBValidKey[]>(s, (t) => t.getAllKeys())));
  await write([...STORES], (tx) => { STORES.forEach((s, i) => { for (const x of all[s]) if (!had[i]!.includes(x.id)) tx.objectStore(s).put(x); }); });
}
export const audioFile = async (id: string): Promise<Blob | undefined> => (await read<Records['audio'] | undefined>('audio', (table) => table.get(id)))?.file;
export const keep = <K extends Exclude<Store, 'audio'>>(store: K, data: Records[K]): Promise<void> =>
  write([store], (tx) => { tx.objectStore(store).put(data); });

export function remove(store: Exclude<Store, 'audio'>, id: string): Promise<void> {
  return write(store === 'tracks' ? ['tracks', 'audio', 'playlists'] : [store], (tx) => {
    tx.objectStore(store).delete(id);
    if (store !== 'tracks') return;
    tx.objectStore('audio').delete(id);
    const cursor = tx.objectStore('playlists').openCursor();
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) return;
      const playlist = row.value as Playlist;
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
  await write(['tracks', 'audio'], (tx) => {
    tx.objectStore('tracks').add(track);
    tx.objectStore('audio').add({ id: track.id, file: audio });
  });
  return track;
}
