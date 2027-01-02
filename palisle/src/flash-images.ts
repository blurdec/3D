const store = 'pictures';
let base: Promise<IDBDatabase> | undefined;
function open(): Promise<IDBDatabase> {
  return base ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('focus-island-flashcards', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onsuccess = () => {
      const db = request.result;
      db.onclose = () => { base = undefined; };
      db.onversionchange = () => { db.close(); base = undefined; };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('flashcard database blocked'));
  }).catch((error: unknown) => { base = undefined; throw error; });
}
async function run<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await open()).transaction(store, mode), request = act(tx.objectStore(store));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = tx.onerror = () => reject(tx.error ?? request.error);
  });
}
export async function loadFlashImage(id: string): Promise<Blob | undefined> {
  const image = await run<ArrayBuffer | Blob | undefined>('readonly', (s) => s.get(id));
  return image instanceof ArrayBuffer ? new Blob([image], { type: 'image/jpeg' }) : image;
}

/** Redraw bounded raster images, dropping metadata. */
export async function saveFlashImage(id: string, file: File): Promise<void> {
  if (file.size > 8_000_000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('unsupported picture');
  const bitmap = await createImageBitmap(file);
  try {
    const size = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * size));
    canvas.height = Math.max(1, Math.round(bitmap.height * size));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas unavailable');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.83));
    if (!blob) throw new Error('could not save picture');
    // The resized JPEG is small enough to store as bytes on browsers that cannot clone Blobs into IndexedDB.
    const bytes = await blob.arrayBuffer();
    await run('readwrite', (s) => s.put(bytes, id));
  } finally { bitmap.close(); }
}
/** As it came from the account, where it was made small already. */
export const keepFlashImage = async (id: string, bytes: ArrayBuffer): Promise<void> => { await run('readwrite', (s) => s.put(bytes, id)); };
export const dropFlashImage = async (id: string): Promise<void> => { await run('readwrite', (s) => s.delete(id)); };
export const flashImageIds = async (): Promise<string[]> => (await run('readonly', (s) => s.getAllKeys())).map(String);
export const howManyFlashImages = (): Promise<number> => run('readonly', (s) => s.count());
