import { PARTS, type Casts, type Part } from './mali';
import { cast } from './sculpt';

/* Sculpting takes a moment, so it happens here while the island is already on screen. */
const made = Object.fromEntries((Object.keys(PARTS) as Part[]).map((k) => [k, [cast(PARTS[k], false), cast(PARTS[k], true)]])) as unknown as Casts;
postMessage(made, { transfer: Object.values(made).flat().flatMap((c) => Object.values(c).map((a) => (a as Float32Array<ArrayBuffer>).buffer)) });
