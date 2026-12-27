import { $, say } from './dom';

const AFTER = 20_000;
/** Lets the page go dark while someone focuses, with only the time left. Any touch brings the light back. */
export function setupDusk(on: { want(): boolean; time(): string; dark(on: boolean): void }): { tick(now: number): void } {
  const veil = $('dusk'), clock = $('dusk-clock');
  let last = Date.now(), dark = false;
  const show = (to: boolean): void => {
    if (dark === to) return;
    dark = to; on.dark(to);
    if (to) { veil.hidden = false; void veil.offsetWidth; } else setTimeout(() => { if (!dark) veil.hidden = true; }, 500);
    veil.classList.toggle('on', to);
  };
  const stir = (e: Event): void => { if (e instanceof PointerEvent && e.type === 'pointermove' && !e.movementX && !e.movementY) return; last = Date.now(); show(false); };
  for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const) addEventListener(e, stir, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { last = Date.now(); show(false); });
  return {
    tick(now) {
      const want = on.want();
      if (!want) last = now;
      show(want && now - last >= AFTER);
      if (!dark) return;
      say(clock, on.time());
      // It wanders a little, so no pixel stays lit for the whole round.
      const m = Math.floor(now / 60_000); clock.style.translate = `${Math.round(Math.sin(m) * 24)}px ${Math.round(Math.cos(m * 1.7) * 36)}px`;
    },
  };
}
