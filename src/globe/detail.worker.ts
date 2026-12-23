/// <reference lib="webworker" />
import type { MultiPolygon, Polygon } from 'geojson';
import { feature, mesh } from 'topojson-client';
import type { LonLat } from '../geo';
import { lineCells, unpackLines } from './lines';
import { flatRing } from './view';
import type { World } from './world';

/** A flat part of the map in degrees. */
export interface MapWindow {
  west: number;
  south: number;
  width: number;
  height: number;
}
export type DetailRequest = { kind: 'load'; world: string; provinces: string } | { kind: 'land'; window: MapWindow; size: number };
export type DetailAnswer =
  | { kind: 'lines'; coast: Float32Array<ArrayBuffer>[]; borders: Float32Array<ArrayBuffer>[]; provinces: Float32Array<ArrayBuffer>[] }
  | { kind: 'land'; window: MapWindow; image: ImageBitmap }
  | { kind: 'failed'; message: string };

interface Outline {
  points: Float32Array;
  west: number;
  east: number;
  south: number;
  north: number;
}
let land: Outline[] = [];

async function read(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

const send = (answer: DetailAnswer, transfer: Transferable[] = []) => self.postMessage(answer, { transfer });

async function load(worldUrl: string, provincesUrl: string): Promise<void> {
  const [world, packed] = await Promise.all([
    read(worldUrl).then((r) => r.json() as Promise<World>),
    read(provincesUrl).then((r) => r.arrayBuffer()),
  ]);
  const lines = (inner: boolean) =>
    lineCells(mesh(world, world.objects.countries, (a, b) => (a !== b) === inner).coordinates as unknown as LonLat[][], 1);
  const [coast, borders] = [lines(false), lines(true)];
  const provinces = lineCells(unpackLines(new Uint8Array(packed)), 1);
  send({ kind: 'lines', coast, borders, provinces }, [...coast, ...borders, ...provinces].map((cell) => cell.buffer));

  land = feature(world, world.objects.land).features.flatMap(({ geometry }) => {
    const shape = geometry as Polygon | MultiPolygon;
    const polygons = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
    return polygons.flat().map((ring) => {
      const outline = flatRing(ring as unknown as LonLat[]);
      const box = { west: Infinity, east: -Infinity, south: Infinity, north: -Infinity };
      for (const [lon, lat] of outline) {
        box.west = Math.min(box.west, lon);
        box.east = Math.max(box.east, lon);
        box.south = Math.min(box.south, lat);
        box.north = Math.max(box.north, lat);
      }
      return { points: new Float32Array(outline.flat()), ...box };
    });
  });
}

/** Paints the land inside a window, so coasts stay sharp in a close view. */
function paint(window: MapWindow, size: number): void {
  const canvas = new OffscreenCanvas(size, size);
  const draw = canvas.getContext('2d')!;
  const [sx, sy] = [size / window.width, size / window.height];
  draw.beginPath();
  for (const { points, west, east, south, north } of land) {
    if (north < window.south || south > window.south + window.height) continue;
    for (const turn of [-360, 0, 360]) {
      if (east + turn < window.west || west + turn > window.west + window.width) continue;
      // Row 0 of the picture is the south edge, as in the texture for the whole globe.
      for (let i = 0; i < points.length; i += 2) {
        const x = (points[i]! + turn - window.west) * sx;
        const y = (points[i + 1]! - window.south) * sy;
        if (i === 0) draw.moveTo(x, y);
        else draw.lineTo(x, y);
      }
      draw.closePath();
    }
  }
  draw.fillStyle = '#fff';
  draw.fill('evenodd');
  const image = canvas.transferToImageBitmap();
  send({ kind: 'land', window, image }, [image]);
}

self.onmessage = ({ data }: MessageEvent<DetailRequest>) => {
  if (data.kind === 'land') paint(data.window, data.size);
  else load(data.world, data.provinces).catch((error: unknown) => send({ kind: 'failed', message: String(error) }));
};
