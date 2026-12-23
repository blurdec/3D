import { toUnit, type Unit } from '../geo';

export type LabelKind = 'country' | 'province';

export interface Spot {
  /** Middle of the text, in CSS pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
}

const AIR = 5;
const CELL = 96;

/** Which names can be written without touching a panel, or a name that comes before them. */
export function fit(spots: readonly Spot[], taken: readonly Spot[] = []): boolean[] {
  const cells = new Map<number, Spot[]>();
  const keysOf = (x0: number, x1: number, y0: number, y1: number) => {
    const keys: number[] = [];
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
      for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) keys.push(cx * 4096 + cy);
    }
    return keys;
  };
  const claim = (spot: Spot, keys: number[]) => {
    for (const key of keys) {
      const cell = cells.get(key);
      if (cell) cell.push(spot);
      else cells.set(key, [spot]);
    }
  };
  for (const spot of taken) claim(spot, keysOf(spot.x - spot.width / 2, spot.x + spot.width / 2, spot.y - spot.height / 2, spot.y + spot.height / 2));

  return spots.map((spot) => {
    const x0 = spot.x - spot.width / 2 - AIR;
    const x1 = spot.x + spot.width / 2 + AIR;
    const y0 = spot.y - spot.height / 2 - 1;
    const y1 = spot.y + spot.height / 2 + 1;
    const keys = keysOf(x0, x1, y0, y1);
    const blocked = keys.some((key) => cells.get(key)?.some((other) =>
      x0 < other.x + other.width / 2 && x1 > other.x - other.width / 2 && y0 < other.y + other.height / 2 && y1 > other.y - other.height / 2));
    if (blocked) return false;
    claim(spot, keys);
    return true;
  });
}

/** True when the edge of the picture does not cut the name off. */
export const whole = ({ x, y, width: w, height: h }: Spot, width: number, height: number): boolean =>
  x - w / 2 >= AIR && x + w / 2 <= width - AIR && y - h / 2 >= 0 && y + h / 2 <= height;

/** Closer than this, in kilometres per pixel, every place shows its name. */
const EVERY: Record<LabelKind, number> = { country: 1, province: 0.3 };

/** True when a place of `size` km has room for a name of `width` px. */
export function bigEnough(kind: LabelKind, size: number, width: number, kmPerPixel: number): boolean {
  if (kmPerPixel <= EVERY[kind]) return true;
  const room = size / kmPerPixel;
  return kind === 'country' ? room >= Math.max(14, width * 0.55) : room >= Math.max(26, width * 0.62);
}

interface Place {
  kind: LabelKind;
  unit: Unit;
  size: number;
  name: string;
  /** Always written first, as long as it is on this side of the globe. */
  first: boolean;
  width: number;
  alpha: number;
}

export interface LabelView {
  /** Camera position in globe radii. */
  camera: Unit;
  /** The camera's view-projection matrix, column by column. */
  matrix: ArrayLike<number>;
  width: number;
  height: number;
  density: number;
  kmPerPixel: number;
  /** Places on the canvas that stay free of names: panels, and the mark of the chosen event. */
  taken: readonly Spot[];
  /** Seconds since the last frame. Infinity shows and hides names at once. */
  dt: number;
}

const FAMILY = "'LINE Seed Sans TH', 'Noto Sans Thai', 'Hiragino Sans', 'PingFang SC', 'Apple SD Gothic Neo', system-ui, sans-serif";
const STYLE: Record<LabelKind, { font: string; height: number; color: string; halo: string }> = {
  country: { font: `700 14px ${FAMILY}`, height: 17, color: '#12252c', halo: 'rgb(255 255 255 / 0.9)' },
  province: { font: `400 12.5px ${FAMILY}`, height: 15, color: '#33474e', halo: 'rgb(255 255 255 / 0.85)' },
};
const FADE_SECONDS = 0.18;

/** Names of countries and provinces, written on a flat canvas over the globe. */
export class Labels {
  private countries: Place[] = [];
  private provinces: Place[] = [];
  private readonly draw2d: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.draw2d = canvas.getContext('2d')!;
  }

  setCountries(places: readonly { name: string; lon: number; lat: number; size: number; first: boolean }[]): void {
    this.countries = this.prepare('country', places);
  }

  setProvinces(places: readonly { name: string; lon: number; lat: number; size: number }[]): void {
    this.provinces = this.prepare('province', places);
  }

  private prepare(kind: LabelKind, places: readonly { name: string; lon: number; lat: number; size: number; first?: boolean }[]): Place[] {
    return places.map(({ name, lon, lat, size, first }) => ({ kind, unit: toUnit(lon, lat), size, name, first: first === true, width: 0, alpha: 0 }));
  }

  /** Writes the names for one frame. True while some of them are still fading in or out. */
  draw({ camera, matrix: m, width, height, density, kmPerPixel, taken, dt }: LabelView): boolean {
    const { draw2d: draw, canvas } = this;
    const [w, h] = [Math.round(width * density), Math.round(height * density)];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    draw.setTransform(density, 0, 0, density, 0, 0);
    draw.clearRect(0, 0, width, height);
    draw.textAlign = 'center';
    draw.textBaseline = 'middle';
    draw.lineJoin = 'round';

    const distance = Math.hypot(...camera);
    // Names near the edge of the globe would lie almost flat, so they wait until they turn this way.
    const horizon = 1 + (distance - 1) * 0.3;
    const seen: { place: Place; spot: Spot }[] = [];
    const collect = (places: Place[]) => {
      let font = false;
      for (const place of places) {
        const [x, y, z] = place.unit;
        // A name that no longer fits may still be fading out.
        const known = place.width > 0;
        if (!known && !place.first && place.size / kmPerPixel < 10 && kmPerPixel > EVERY[place.kind]) continue;
        if (x * camera[0] + y * camera[1] + z * camera[2] < horizon) {
          place.alpha = 0;
          continue;
        }
        const depth = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
        const px = ((m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / depth + 1) * 0.5 * width;
        const py = (1 - (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / depth) * 0.5 * height;
        if (px < -60 || px > width + 60 || py < -20 || py > height + 20) {
          place.alpha = 0;
          continue;
        }
        if (!known) {
          if (!font) draw.font = STYLE[place.kind].font;
          font = true;
          place.width = draw.measureText(place.name).width;
        }
        if (place.alpha === 0 && !place.first && !bigEnough(place.kind, place.size, place.width, kmPerPixel)) continue;
        seen.push({ place, spot: { x: px, y: py, width: place.width, height: STYLE[place.kind].height } });
      }
    };
    collect(this.countries);
    if (kmPerPixel < 12) collect(this.provinces);

    // Largest first. In the closest view the middle of the screen comes first, so any name can be reached by moving to it.
    const near = kmPerPixel < EVERY.province * 1.5;
    const rank = ({ place, spot }: { place: Place; spot: Spot }) => {
      if (place.first) return -1e9;
      if (near) return Math.hypot(spot.x - width / 2, spot.y - height / 2);
      // A name that is already there keeps its place when a neighbour of about the same size comes in.
      return -place.size * (place.kind === 'country' ? 3 : 1) * (place.alpha > 0 ? 1.25 : 1);
    };
    seen.sort((a, b) => rank(a) - rank(b));
    const wanted = seen.filter(({ place, spot }) =>
      whole(spot, width, height) && (place.first || bigEnough(place.kind, place.size, place.width, kmPerPixel)));
    const fits = fit(wanted.map(({ spot }) => spot), taken);
    const shown = new Set(wanted.filter((_, i) => fits[i]).map(({ place }) => place));

    let fading = false;
    let kind: LabelKind | null = null;
    for (const { place, spot } of seen.sort((a, b) => (a.place.kind < b.place.kind ? 1 : a.place.kind > b.place.kind ? -1 : 0))) {
      const goal = shown.has(place) ? 1 : 0;
      const step = dt / FADE_SECONDS;
      place.alpha = goal > place.alpha ? Math.min(goal, place.alpha + step) : Math.max(goal, place.alpha - step);
      if (place.alpha !== goal) fading = true;
      if (place.alpha === 0) continue;
      const style = STYLE[place.kind];
      if (kind !== place.kind) {
        kind = place.kind;
        draw.font = style.font;
        draw.fillStyle = style.color;
        draw.strokeStyle = style.halo;
        draw.lineWidth = 3;
      }
      draw.globalAlpha = place.alpha;
      draw.strokeText(place.name, spot.x, spot.y);
      draw.fillText(place.name, spot.x, spot.y);
    }
    draw.globalAlpha = 1;
    return fading;
  }
}
