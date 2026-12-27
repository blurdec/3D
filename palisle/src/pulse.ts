/** Calls back four times a second while switched on, in hidden tabs too. */
export function pulse(beat: () => void): (on: boolean) => void {
  let on = false, set: (on: boolean) => void;
  const plain = (): void => { let id = 0; set = (v) => { clearInterval(id); if (v) id = window.setInterval(beat, 250); }; set(on); };
  try {
    const w = new Worker(new URL('./tick.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = beat;
    w.onerror = plain;
    set = (v) => w.postMessage(v);
  } catch { plain(); }
  return (v) => { if (v !== on) { on = v; set(v); } };
}
