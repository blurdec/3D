/* A few soft notes, like a small marimba, made with Web Audio. No sound files. */

const NOTES = { focus: [523.25, 659.25, 783.99, 1046.5], rest: [783.99, 659.25, 523.25] };
export let ctx: AudioContext | undefined;
/** When sound was last allowed to start. Never, until then. */
export let began = Infinity;

/** Browsers allow sound only after a tap or key press, so call this from one. Before one it does no harm: some browsers let a page they know play at once. */
export function unlock(allowed?: () => void): void {
  try { if (!ctx) { const c = ctx = new AudioContext(); c.onstatechange = () => { began = c.state === 'running' ? performance.now() : Infinity; if (c.state === 'running') allowed?.(); }; } if (ctx.state !== 'running') void ctx.resume(); } catch { /* no sound on this device */ }
}

export function chime(kind: keyof typeof NOTES): void {
  // Notes given to a sleeping device would all ring later, at the first tap.
  if (ctx?.state !== 'running') return;
  const c = ctx, out = c.createGain(), soft = c.createBiquadFilter();
  soft.type = 'lowpass'; soft.frequency.value = 2400;
  out.gain.value = 0.16;
  out.connect(soft).connect(c.destination);
  NOTES[kind].forEach((hz, i) => {
    const at = c.currentTime + 0.03 + i * 0.19;
    for (const [times, loud, ring] of [[1, 1, 1.5], [3.93, 0.16, 0.22]] as const) {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = hz * times;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(loud, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + ring);
      o.connect(g).connect(out);
      o.start(at); o.stop(at + ring + 0.05);
    }
  });
}
