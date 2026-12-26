/** Keep the page and its files on the device, so the timer opens without a connection. Only in the built site. */
export function offline(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const told = new Set<string>();
  const tell = async (): Promise<void> => {
    const { active } = await navigator.serviceWorker.ready;
    const keep = performance.getEntriesByType('resource').flatMap(({ name }) => { const u = new URL(name); return u.origin === location.origin && (u.pathname.startsWith('/assets/') || u.pathname.startsWith('/i/grow-') || /^\/i\/[a-z]+-read\.webp$/.test(u.pathname)) && !told.has(u.pathname) ? [u.pathname] : []; });
    for (const k of keep) told.add(k);
    active?.postMessage({ keep });
  };
  const go = (): void => { navigator.serviceWorker.register('/sw.js').then(() => { void tell(); setTimeout(() => void tell(), 20_000); }, (e: unknown) => console.error(e)); };
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}
/** Ask the browser not to clear the save when space runs low. Worth asking only once there is something to lose. */
export const holdOn = (): void => { navigator.storage?.persist?.().catch(() => {}); };
