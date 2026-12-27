/** Keeps the screen on while asked to. A browser lets go whenever the page is hidden, so it is asked again on the way back. */
export function awake(): (on: boolean) => void {
  let want = false, asking = false, lock: WakeLockSentinel | undefined;
  async function ask(): Promise<void> {
    if (!want || lock || asking || document.hidden || !('wakeLock' in navigator)) return;
    asking = true;
    try {
      const got = await navigator.wakeLock.request('screen');
      if (want) { lock = got; got.addEventListener('release', () => { if (lock === got) lock = undefined; }); } else void got.release();
    } catch { /* low battery, or not allowed: the timer does not depend on it */ } finally { asking = false; }
  }
  document.addEventListener('visibilitychange', () => void ask());
  return (on) => { if (on === want) return; want = on; if (on) void ask(); else { void lock?.release(); lock = undefined; } };
}
