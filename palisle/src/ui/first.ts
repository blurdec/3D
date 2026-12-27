/* The island as it looked last time, shown at once while the real one gets ready. One picture for each part of the day, kept
 * on this device only. The page shows it by itself before any other code has come: see the script in index.html, which
 * reads what is written here. */
import type { Part } from '../daylight';
import { debug, KEY } from '../save';

const HOME = `${KEY}-first`;

/** The island is there, or will not come. It fades in on top, so this leaves only after that. */
export function dropFirst(now = false): void {
  setTimeout(() => {
    const img = document.getElementById('first') as HTMLImageElement | null; if (!img) return;
    img.remove(); delete document.body.dataset.first; if (img.src) URL.revokeObjectURL(img.src);
  }, now ? 0 : 1200);
}
/** Keeps how it looks now for the next visit. */
export function keepFirst(pic: HTMLCanvasElement, part: Part, near: boolean): void {
  if (debug || !('caches' in window)) return;
  pic.toBlob((b) => {
    if (b) void caches.open(HOME).then((c) => c.put(`/first/${part}`, new Response(b, { headers: { 'Content-Type': b.type, 'X-View': `${innerWidth} ${innerHeight} ${near ? 1 : 0}` } }))).catch(() => { /* no room, or not allowed */ });
  }, 'image/jpeg', 0.72);
}
/** Someone else may use this device next. */
export const forgetFirst = (): void => { if ('caches' in globalThis) void caches.delete(HOME).catch(() => { /* nothing was kept */ }); };
