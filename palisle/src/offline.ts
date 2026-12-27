/** Keep the page and its files on the device, so the timer opens without a connection. Only in the built site. `newer`
 * is told once when a new version of the site arrives while this page is open. */
export function offline(newer: () => void): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const told = new Set<string>();
  const tell = async (): Promise<void> => {
    const { active } = await navigator.serviceWorker.ready;
    const keep = performance.getEntriesByType('resource').flatMap(({ name }) => { const u = new URL(name); return u.origin === location.origin && (u.pathname.startsWith('/assets/') || u.pathname.startsWith('/i/grow-') || /^\/i\/[a-z]+-read\.webp$/.test(u.pathname)) && !told.has(u.pathname) ? [u.pathname] : []; });
    for (const k of keep) told.add(k);
    active?.postMessage({ keep });
  };
  /** Looks now and then, when someone comes back to a page that stayed open. What the first load finds is the version it already shows. */
  const watch = (reg: ServiceWorkerRegistration): void => {
    let last = Date.now(), said = false;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || said || Date.now() - last < 30 * 60_000) return;
      last = Date.now();
      reg.addEventListener('updatefound', () => { const next = reg.installing; next?.addEventListener('statechange', () => { if (next.state === 'installed' && !said) { said = true; newer(); } }); }, { once: true });
      reg.update().catch(() => { /* no connection: the next time */ });
    });
  };
  const go = (): void => { navigator.serviceWorker.register('/sw.js').then((reg) => { void tell(); setTimeout(() => void tell(), 20_000); watch(reg); }, (e: unknown) => console.error(e)); };
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}
/** Ask the browser not to clear the save when space runs low. Worth asking only once there is something to lose. */
export const holdOn = (): void => { navigator.storage?.persist?.().catch(() => {}); };
