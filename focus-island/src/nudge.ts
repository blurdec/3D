/* A notice when a round ends while the page is out of sight. It comes from this page, so the page still has to be running. */
export const canNudge = 'Notification' in globalThis;
/** Ask for leave to send them. Must follow a tap. */
export async function allowNudge(): Promise<boolean> {
  if (!canNudge) return false;
  try { return Notification.permission === 'granted' || (await Notification.requestPermission()) === 'granted'; } catch { return false; }
}
export async function nudge(title: string, body: string): Promise<void> {
  if (!canNudge || !document.hidden || Notification.permission !== 'granted') return;
  const more = { body, icon: '/icon-192.png', tag: 'round', lang: document.documentElement.lang };
  try {
    // Phones only take them through the worker.
    const worker = await navigator.serviceWorker?.getRegistration();
    if (worker?.active) await worker.showNotification(title, more); else new Notification(title, more).onclick = () => focus();
  } catch (e) { console.error(e); }
}
