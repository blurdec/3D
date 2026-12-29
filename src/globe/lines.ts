import { toUnit, type LonLat } from '../geo';
import { borderPoints } from './view';

/** Reads provinces.bin, written by scripts/map-data/build-map.mjs: whole numbers of variable length, in thousandths of a degree. */
export function unpackLines(bytes: Uint8Array): LonLat[][] {
  let at = 0;
  const next = () => {
    let value = 0;
    for (let scale = 1; ; scale *= 128) {
      const byte = bytes[at++]!;
      value += (byte & 127) * scale;
      if (byte < 128) return value;
    }
  };
  const signed = () => {
    const n = next();
    return n % 2 ? -(n + 1) / 2 : n / 2;
  };
  const lines: LonLat[][] = [];
  let [x, y] = [0, 0];
  while (at < bytes.length) {
    lines.push(Array.from({ length: next() }, () => [(x += signed()) / 1000, (y += signed()) / 1000] as const));
  }
  return lines;
}

const CELL = 30;

/** Pairs of points on the globe, grouped by region, so a close view only draws the regions in it. */
export function lineCells(lines: Iterable<readonly LonLat[]>, maxStep: number): Float32Array<ArrayBuffer>[] {
  const cells = new Map<number, number[]>();
  for (const line of lines) {
    const points = borderPoints(line, maxStep);
    for (let i = 0; i < points.length; i += 2) {
      const [lon, lat] = points[i]!;
      const key = Math.floor((lon + 540) / CELL) * 10 + Math.floor((lat + 90) / CELL);
      let cell = cells.get(key);
      if (!cell) cells.set(key, (cell = []));
      cell.push(...toUnit(lon, lat), ...toUnit(...points[i + 1]!));
    }
  }
  return [...cells.values()].map((cell) => new Float32Array(cell));
}
