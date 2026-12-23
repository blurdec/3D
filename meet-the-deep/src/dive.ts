export interface Anchor { at: number; depth: number }
type Key = readonly [number, number];

/** Height of the sea bed at the centre of the scene, in scene units. */
export const BED = -486;

/** Real depth in metres to scene height. Deep zones are squeezed so the dive stays watchable. */
const HEIGHT: Key[] = [[-3, 1.9], [0, 0], [30, -22], [100, -60], [220, -112], [480, -160], [780, -206], [1000, -230], [1150, -238], [1900, -268], [2900, -316], [4100, -384], [5000, -432], [5850, BED + 3.6], [6000, BED + 2.5]];

export const heightAt = (metres: number): number => {
  if (metres <= HEIGHT[0]![0]) return HEIGHT[0]![1];
  for (let i = 1; i < HEIGHT.length; i++) {
    const [a, u] = HEIGHT[i - 1]!, [b, v] = HEIGHT[i]!;
    if (metres <= b) return u + ((v - u) * (metres - a)) / (b - a);
  }
  return HEIGHT[HEIGHT.length - 1]![1];
};
export const metresAt = (height: number): number => {
  if (height >= HEIGHT[0]![1]) return HEIGHT[0]![0];
  for (let i = 1; i < HEIGHT.length; i++) {
    const [a, u] = HEIGHT[i - 1]!, [b, v] = HEIGHT[i]!;
    if (height >= v) return a + ((b - a) * (height - u)) / (v - u);
  }
  return HEIGHT[HEIGHT.length - 1]![0];
};

/** Tie scroll positions to depths: a passage's depth is reached when its text sits in the reading spot. */
export function measure(beats: HTMLElement[], focus: number): Anchor[] {
  const vh = window.innerHeight, max = document.documentElement.scrollHeight - vh, out: Anchor[] = [];
  beats.forEach((b, i) => {
    const copy = b.querySelector<HTMLElement>('.copy')!, r = copy.getBoundingClientRect();
    // Opening a fold-out must not move the dive.
    let extra = 0;
    for (const d of copy.querySelectorAll('details[open]')) extra += d.getBoundingClientRect().height - d.querySelector('summary')!.getBoundingClientRect().height;
    let at = r.top + window.scrollY + (r.height - extra) / 2 - vh * focus;
    if (i === 0) at = 0;
    if (i === beats.length - 1) at = Math.min(at, max);
    out.push({ at, depth: Number(b.dataset.depth) });
  });
  // Stay above the waves for the first part of the opening scroll.
  const [a, b] = [out[0]!, out[1]!];
  out.splice(1, 0, { at: a.at + (b.at - a.at) * 0.42, depth: 0 });
  return out;
}

/** Scene height for a scroll position, as one smooth curve through every anchor (monotone cubic). */
export function heightForScroll(anchors: Anchor[], y: number): number {
  const n = anchors.length, h = anchors.map((a) => heightAt(a.depth));
  if (y <= anchors[0]!.at) return h[0]!;
  if (y >= anchors[n - 1]!.at) return h[n - 1]!;
  const slope = (i: number) => (h[i + 1]! - h[i]!) / Math.max(1, anchors[i + 1]!.at - anchors[i]!.at);
  const tangent = (i: number) => {
    if (i === 0) return slope(0) * 0.6;
    if (i === n - 1) return 0;
    const a = slope(i - 1), b = slope(i);
    // Ease through each passage so there is time to look around.
    return a * b <= 0 ? 0 : ((2 * a * b) / (a + b)) * (i === 1 ? 1 : 0.55);
  };
  let i = 0; while (y > anchors[i + 1]!.at) i++;
  const w = Math.max(1, anchors[i + 1]!.at - anchors[i]!.at), t = (y - anchors[i]!.at) / w, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * h[i]! + (t3 - 2 * t2 + t) * w * tangent(i) + (3 * t2 - 2 * t3) * h[i + 1]! + (t3 - t2) * w * tangent(i + 1);
}

/** Total pressure in atmospheres: one at the surface, one more every 10.06 m (NOAA). */
export const pressureAt = (metres: number): number => 1 + metres / 10.06;
