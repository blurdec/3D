const FRAME_60 = 1000 / 60;
const WINDOW_MS = 500;

/** Auto mode trades rendering detail for steadier movement. Hold each step long enough to measure it. */
export function frameBudget() {
  let elapsed = 0, slow = 0, samples = 0;

  function reset(): void { elapsed = slow = samples = 0; }

  return {
    reset,
    lower(ms: number): boolean {
      // The stage resets on pause. Limit the weight of a single stalled frame.
      if (!Number.isFinite(ms) || ms <= 0) { reset(); return false; }
      ms = Math.min(ms, 250);
      elapsed += ms;
      samples++;
      if (ms > FRAME_60 * 1.25) slow++;
      if (elapsed < WINDOW_MS || samples < 3) return false;
      const overloaded = elapsed / samples > FRAME_60 * 1.1 || slow / samples >= 0.1;
      reset();
      return overloaded;
    },
  };
}

/** Use fewer pixels on very large canvases, even before the first frame sample. */
export function pixelSteps(dpr: number, width: number, height: number): number[] {
  const start = Math.max(0.6, Math.min(dpr, 2, Math.sqrt(1_800_000 / Math.max(1, width * height))));
  return [start, 1.5, 1.25, 1, 0.85, 0.7, 0.6].filter((ratio, i) => !i || ratio < start * 0.94);
}
