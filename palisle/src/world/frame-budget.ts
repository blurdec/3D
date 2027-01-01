const FRAME_60 = 1000 / 60;
const WINDOW_MS = 500;
const CALM_MS = 5000, CALM_MOST_MS = 80_000;

/** Auto mode trades rendering detail for steadier movement. Hold each step long enough to measure it. */
export function frameBudget() {
  let elapsed = 0, slow = 0, samples = 0;
  /* How long it has been smooth, how long it must be before detail comes back, and whether it just did. */
  let calm = 0, wait = CALM_MS, raised = false;

  function reset(): void { elapsed = slow = samples = 0; }

  return {
    reset,
    /** True once for every calm spell long enough to try more detail again. */
    recovered(): boolean {
      if (calm < wait) return false;
      calm = 0;
      raised = true;
      return true;
    },
    lower(ms: number): boolean {
      // The stage resets on pause. Limit the weight of a single stalled frame.
      if (!Number.isFinite(ms) || ms <= 0) { reset(); return false; }
      ms = Math.min(ms, 250);
      elapsed += ms;
      samples++;
      if (ms > FRAME_60 * 1.25) slow++;
      if (elapsed < WINDOW_MS || samples < 3) return false;
      const overloaded = elapsed / samples > FRAME_60 * 1.1 || slow / samples >= 0.1;
      calm = overloaded ? 0 : calm + elapsed;
      // Detail that had to be taken away again is offered less eagerly.
      if (overloaded && raised) { wait = Math.min(wait * 2, CALM_MOST_MS); raised = false; }
      reset();
      return overloaded;
    },
  };
}

/** Use fewer pixels on very large canvases, even before the first frame sample. */
export function pixelSteps(dpr: number, width: number, height: number, touch = false): number[] {
  // A tablet's chip has to fill a large screen with far less power than a computer's.
  const start = Math.max(0.6, Math.min(dpr, 2, Math.sqrt((touch ? 1_300_000 : 1_800_000) / Math.max(1, width * height))));
  // A dense screen turns to mush long before an ordinary one does, a small one soonest.
  const least = dpr < 2 ? 0.6 : width * height < 600_000 ? 1.25 : 1;
  return [start, 1.5, 1.25, 1, 0.85, 0.7, 0.6].filter((ratio, i) => !i || (ratio >= least && ratio < start * 0.94));
}
