import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { MultiPolygon, Polygon } from 'geojson';
import type { LonLat } from '../geo';
import { lineCells } from './lines';
import { flatRing } from './view';

export type World = Topology<{ countries: GeometryCollection; land: GeometryCollection }>;

const MASK_WIDTH = 4096;

export interface WorldShapes {
  coast: Float32Array<ArrayBuffer>[];
  borders: Float32Array<ArrayBuffer>[];
  /** Flat map, one byte per pixel, 255 on land. The first row is the south pole. */
  mask: { data: Uint8Array<ArrayBuffer>; width: number; height: number };
}

const lines = (topology: World, inner: boolean) =>
  lineCells(mesh(topology, topology.objects.countries, (a, b) => (a !== b) === inner).coordinates as unknown as LonLat[][], 1.5);

function landMask(topology: World): WorldShapes['mask'] {
  const width = MASK_WIDTH;
  const height = width / 2;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const draw = canvas.getContext('2d', { willReadFrequently: true });
  if (!draw) throw new Error('2D canvas is not available');

  draw.beginPath();
  for (const { geometry } of feature(topology, topology.objects.land).features) {
    const shape = geometry as Polygon | MultiPolygon;
    const polygons = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
    for (const ring of polygons.flat()) {
      const outline = flatRing(ring as unknown as LonLat[]);
      // Drawn three times, so the part that runs over one side of the map comes in on the other.
      for (const turn of [-360, 0, 360]) {
        outline.forEach(([lon, lat], i) => {
          const x = ((lon + turn + 180) / 360) * width;
          const y = ((90 - lat) / 180) * height;
          if (i === 0) draw.moveTo(x, y);
          else draw.lineTo(x, y);
        });
        draw.closePath();
      }
    }
  }
  draw.fillStyle = '#fff';
  draw.fill('evenodd');

  const pixels = draw.getImageData(0, 0, width, height).data;
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const from = (height - 1 - y) * width;
    for (let x = 0; x < width; x++) data[y * width + x] = pixels[(from + x) * 4 + 3]!;
  }
  canvas.width = canvas.height = 0;
  return { data, width, height };
}

export async function loadWorld(url: string): Promise<WorldShapes> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Map file: HTTP ${response.status}`);
  const topology = (await response.json()) as World;
  return { coast: lines(topology, false), borders: lines(topology, true), mask: landMask(topology) };
}
