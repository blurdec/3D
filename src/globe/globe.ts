import {
  BufferAttribute, BufferGeometry, ClampToEdgeWrapping, CustomBlending, DataTexture, DoubleSide, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, LineSegments, Matrix4, MaxEquation, Mesh, OneFactor, PerspectiveCamera,
  PlaneGeometry, RedFormat, RepeatWrapping, Scene, ShaderMaterial, Texture, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { lastHour } from '../data/filter';
import type { Quake } from '../data/quake';
import { distanceKm, dotRadius, EARTH_KM, toLonLat, toUnit, type LonLat, type Unit } from '../geo';
import { feltKm, glowKm, intensity, peak, quakeColor, STRENGTH_COLORS, strengthLevel, sourceTerms } from '../shaking';
import { MAP, rgb } from '../theme';
import { lineCells, unpackLines } from './lines';
import type { DetailAnswer, DetailRequest, MapWindow } from './detail.worker';
import { Labels, type Spot } from './labels';
import {
  earthFragment, earthVertex, glowFragment, glowVertex, haloFragment, haloVertex, lineFragment, lineVertex, plateVertex, ringFragment, ringVertex,
} from './shaders';
import {
  covers, cruise, dotScale, fitDistance, flightAt, flightSeconds, isFacing, nearestLon, pickDot, spring, windowAround,
  type Dot, type Motion, type View,
} from './view';
import type { WorldShapes } from './world';

const FOV = 30;
const SLOPE = 2 * Math.tan((FOV * Math.PI) / 360);
const FILL = 0.92;
/** The closest view, in kilometres per pixel. Close enough to tell small provinces apart. */
const CLOSEST = 0.16;
const MAX_LEVEL = 0.35;
const MAX_LAT = 84;
/** The view rests on Southeast Asia, with Japan and Indonesia in sight. */
const HOME: View = { lon: 112, lat: 12, level: 0 };
/** The opening starts over the Americas and crosses the Pacific, along most of the world's earthquakes. */
const FAR_SIDE: View = { lon: -105, lat: 6, level: 0.14 };
const THAILAND = { lon: 101, lat: 13.2, km: 1750 };
const AROUND_THAILAND = { lon: 100.5, lat: 13.5, km: 3300 };

/** How quickly the view follows its target. Higher is quicker. */
const PACE = { drag: 34, glide: 4.2, key: 9, fly: 13 } as const;
/** Events that get a ripple of their own in the replay. */
const MAX_RIPPLES = 400;
/** From this many kilometres per pixel the detailed map takes over. */
const DETAIL_FROM = 6;
const DETAIL_SIZE = 2048;

/** Width of a plate boundary in CSS pixels. */
const PLATE_WIDTH = 1.8;

/** Weaker shaking than this is hardly visible on the map. */
const VISIBLE = 2.6;
/** Straight line through the globe, in its radii, between two places this far apart. */
const chord = (km: number) => 2 * Math.sin(km / EARTH_KM / 2);

/** Smallest size of an event on the globe, in pixels, so a small or very deep one can still be found. */
const markRadius = (quake: Quake) => Math.min(13, dotRadius(quake.mag) * 0.8 + 2.4);

/** Parts of the canvas that lie under panels, in CSS pixels. */
export interface Inset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface GlobeEvents {
  pick(id: string | null): void;
  hover(id: string | null): void;
  lost(lost: boolean): void;
  /** Runs after each drawn frame, for things that follow a place on the globe. */
  frame(): void;
}

function gridLines(step: number): Float32Array<ArrayBuffer> {
  const points: number[] = [];
  const add = (lon: number, lat: number) => points.push(...toUnit(lon, lat));
  for (let lon = -180; lon < 180; lon += step) {
    for (let lat = -90 + step; lat < 90 - step; lat += 2) add(lon, lat), add(lon, lat + 2);
  }
  for (let lat = -90 + step; lat < 90; lat += step) {
    for (let lon = -180; lon < 180; lon += 2) add(lon, lat), add(lon + 2, lat);
  }
  return new Float32Array(points);
}

/** A square from -1 to 1, cut into `cuts` by `cuts` pieces so it can follow the curve of the globe. */
function patch(cuts: number): InstancedBufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  for (let y = 0; y <= cuts; y++) {
    for (let x = 0; x <= cuts; x++) {
      position.push((x / cuts) * 2 - 1, (y / cuts) * 2 - 1, 0);
      if (x === cuts || y === cuts) continue;
      const a = y * (cuts + 1) + x;
      index.push(a, a + 1, a + cuts + 1, a + cuts + 1, a + 1, a + cuts + 2);
    }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  geometry.instanceCount = 0;
  return geometry;
}

/** Replaces the numbers of each event. The old buffers are freed, since the amount changes with every filter. */
function fillInstances(mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>, cuts: number, columns: Record<string, [number, number[]]>) {
  mesh.geometry.dispose();
  const geometry = patch(cuts);
  let count = 0;
  for (const [name, [size, values]] of Object.entries(columns)) {
    geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(values), size));
    count = values.length / size;
  }
  geometry.instanceCount = count;
  mesh.geometry = geometry;
}

export class Globe {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.05, 10);
  private readonly earth: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly halo: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly rings: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** The shaking is drawn on its own first. The earth then takes its colours from that picture. */
  private readonly glow: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly glowScene = new Scene();
  private readonly glowTarget = new WebGLRenderTarget(1, 1, { depthBuffer: false, magFilter: LinearFilter, minFilter: LinearFilter });
  private glowStale = true;
  private readonly plain = new Group();
  private readonly fine = new Group();
  private readonly provinces = new Group();
  private readonly plates: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private platesWanted = false;
  private readonly labels: Labels;
  private worker: Worker | null = null;
  private window: MapWindow | null = null;
  private painting = false;
  private readonly shared = {
    uTime: { value: 0 },
    uPixel: { value: 0.001 },
    uScale: { value: 1 },
    /** Position of the replay from 0 to 1. Far beyond 1 when nothing is being replayed. */
    uPlay: { value: 9 },
    /** One second of replay, in the same units. */
    uSecond: { value: 0.001 },
    uStill: { value: 0 },
    uPicked: { value: -10 },
    uCamera: { value: new Vector3(0, 0, 4) },
  };
  private readonly surface = {
    uDetail: { value: new Texture() },
    uGlow: { value: this.glowTarget.texture },
    uWindow: { value: new Vector4(0, 0, 1, 1) },
    uDetailed: { value: 0 },
    uScreen: { value: new Vector2(1, 1) },
    uDensity: { value: 1 },
    uCircle: { value: [new Vector4(), new Vector4()] },
    uCircleAlpha: { value: [0, 0] },
  };
  private readonly watcher: ResizeObserver;

  private quakes: Quake[] = [];
  private units: Unit[] = [];
  private births = new Map<string, number>();
  /** Events that no longer match the filter, while they fade away. */
  private leaving: { quake: Quake; died: number }[] = [];
  private period = { from: 0, to: 1 };
  private pointed: Quake | null = null;
  private selected: Quake | null = null;
  /** Events from the last hour, which ripple. */
  private recent: Quake[] = [];
  private ripples = 0;

  private width = 1;
  private height = 1;
  private density = 1;
  private inset: Inset = { top: 0, right: 0, bottom: 0, left: 0 };
  private panels: readonly Spot[] = [];
  private lon: Motion;
  private lat: Motion;
  private level: Motion;
  private shiftX: Motion = { value: 0, velocity: 0 };
  private shiftY: Motion = { value: 0, velocity: 0 };
  private readonly goal: View & { shiftX: number; shiftY: number };
  private pace: number = PACE.fly;
  /** A planned camera move. The springs follow it, so interrupting one never makes the view jump. */
  private flight: { began: number; seconds: number; at: (t: number) => View } | null = null;

  private readonly fingers = new Map<number, { x: number; y: number }>();
  private travelled = 0;
  private flick = { x: 0, y: 0, at: 0 };
  private pointer: { x: number; y: number } | null = null;
  private hovered: string | null = null;

  private last = 0;
  private drawn = 0;
  private dirty = true;
  private fading = false;
  private animateUntil = 0;
  private readonly probe = new Vector3();
  private readonly probeMatrix = new Matrix4();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    names: HTMLCanvasElement,
    world: WorldShapes,
    private readonly events: GlobeEvents,
    private calm: boolean,
  ) {
    const start = calm ? HOME : FAR_SIDE;
    this.goal = { ...start, shiftX: 0, shiftY: 0 };
    this.lon = { value: start.lon, velocity: 0 };
    this.lat = { value: start.lat, velocity: 0 };
    this.level = { value: start.level, velocity: 0 };
    this.labels = new Labels(names);

    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, depth: false, premultipliedAlpha: true });
    this.renderer.setClearColor(0x000000, 0);

    const mask = new DataTexture(world.mask.data, world.mask.width, world.mask.height, RedFormat);
    mask.magFilter = LinearFilter;
    mask.minFilter = LinearMipmapLinearFilter;
    mask.wrapS = RepeatWrapping;
    mask.wrapT = ClampToEdgeWrapping;
    mask.generateMipmaps = true;
    mask.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    mask.needsUpdate = true;

    const flat = { transparent: true, depthWrite: false, depthTest: false } as const;
    this.halo = new Mesh(new PlaneGeometry(3.4, 3.4), new ShaderMaterial({ ...flat, vertexShader: haloVertex, fragmentShader: haloFragment }));
    this.earth = new Mesh(
      new PlaneGeometry(2.06, 2.06),
      new ShaderMaterial({
        ...flat,
        vertexShader: earthVertex,
        fragmentShader: earthFragment,
        uniforms: {
          ...this.surface,
          uCamera: this.shared.uCamera,
          uMask: { value: mask },
          uSea: { value: rgb(MAP.sea) },
          uLand: { value: rgb(MAP.land) },
          uRamp: { value: STRENGTH_COLORS.map((color) => new Vector3(...rgb(color))) },
          uCircleColor: { value: rgb(MAP.selected) },
        },
      }),
    );
    const lines = (color: string, opacity: number) =>
      new ShaderMaterial({
        ...flat,
        vertexShader: lineVertex,
        fragmentShader: lineFragment,
        uniforms: { uCamera: this.shared.uCamera, uColor: { value: rgb(color) }, uOpacity: { value: opacity } },
      });
    const [border, coast, inner] = [lines(MAP.border, 1), lines(MAP.coast, 1), lines(MAP.province, 0)];
    const add = (group: Group, cells: Float32Array<ArrayBuffer>[], material: ShaderMaterial) => {
      for (const cell of cells) {
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new BufferAttribute(cell, 3));
        group.add(new LineSegments(geometry, material));
      }
    };
    const grid = new Group();
    add(grid, [gridLines(15)], lines(MAP.grid, 0.4));
    add(this.plain, world.borders, border);
    add(this.plain, world.coast, coast);
    this.addDetail = (answer) => {
      add(this.fine, answer.borders, border);
      add(this.fine, answer.coast, coast);
      add(this.provinces, answer.provinces, inner);
    };
    this.showProvinces = (alpha) => {
      this.provinces.visible = alpha > 0;
      inner.uniforms.uOpacity!.value = alpha;
    };
    this.fine.visible = this.provinces.visible = false;

    this.plates = new Mesh(
      patch(1),
      new ShaderMaterial({
        ...flat,
        side: DoubleSide,
        vertexShader: plateVertex,
        fragmentShader: lineFragment,
        uniforms: {
          uCamera: this.shared.uCamera, uView: { value: new Vector2(1, 1) }, uWidth: { value: PLATE_WIDTH }, uColor: { value: rgb(MAP.plate) }, uOpacity: { value: 0 },
        },
      }),
    );
    this.plates.visible = this.plates.frustumCulled = false;
    this.rings = new Mesh(patch(1), new ShaderMaterial({ ...flat, vertexShader: ringVertex, fragmentShader: ringFragment, uniforms: this.shared }));
    this.glow = new Mesh(
      patch(4),
      new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
        vertexShader: glowVertex,
        fragmentShader: glowFragment,
        uniforms: this.shared,
        blending: CustomBlending,
        blendEquation: MaxEquation,
        blendSrc: OneFactor,
        blendDst: OneFactor,
      }),
    );
    this.shared.uStill.value = calm ? 1 : 0;
    this.rings.frustumCulled = this.glow.frustumCulled = this.earth.frustumCulled = this.halo.frustumCulled = false;
    this.glowScene.add(this.glow);
    [this.halo, this.earth, grid, this.provinces, this.plain, this.fine, this.plates, this.rings].forEach((part, i) => {
      part.traverse((node) => (node.renderOrder = i));
      this.scene.add(part);
    });

    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(canvas);
    this.resize();
    this.listen();

    this.renderer.setAnimationLoop((ms) => this.tick(ms / 1000));
  }

  private addDetail: (answer: Extract<DetailAnswer, { kind: 'lines' }>) => void;
  private showProvinces: (alpha: number) => void;

  // --- What the page can ask for -------------------------------------------------

  /** Shows these events. `period` is the time range they cover, used by the replay. */
  setQuakes(quakes: Quake[], period: { from: number; to: number }): void {
    const start = this.shared.uTime.value;
    const kept = new Set(quakes.map((q) => q.id));
    this.leaving = [
      ...this.leaving.filter(({ quake, died }) => start - died < 0.3 && !kept.has(quake.id)),
      ...(this.calm ? [] : this.quakes.filter((q) => !kept.has(q.id)).map((quake) => ({ quake, died: start }))),
    ];
    const first = this.births.size === 0;
    const before = this.births;
    this.period = period;
    this.quakes = [...quakes].sort((a, b) => (b.mag ?? 0) - (a.mag ?? 0));
    this.units = this.quakes.map((q) => toUnit(q.lon, q.lat));

    // Events already on the globe stay put. New ones come in, spread over a moment.
    this.births = new Map(
      this.quakes.map((q, i) => [
        q.id,
        before.get(q.id) ?? (this.calm || first ? -10 : start + 0.25 * (i / Math.max(1, this.quakes.length))),
      ]),
    );
    this.animateUntil = start + 1;

    this.drawGlow();
    this.recent = lastHour(this.quakes, period.to);
    this.drawRings();
  }

  setCountries(...places: Parameters<Labels['setCountries']>): void {
    this.labels.setCountries(...places);
    this.dirty = true;
  }

  setProvinces(...places: Parameters<Labels['setProvinces']>): void {
    this.labels.setProvinces(...places);
    this.dirty = true;
  }

  /** Shows only what had happened by this point of the period, or everything when null. */
  setPlay(at: number | null, secondsLong: number): void {
    this.shared.uPlay.value = at ?? 9;
    this.shared.uSecond.value = at === null ? 0.001 : 1 / secondsLong;
    this.dirty = this.glowStale = true;
  }

  /** The opening: across the Pacific to Southeast Asia. */
  enter(seconds: number): void {
    if (this.calm) return;
    const from = { ...FAR_SIDE, lon: nearestLon(HOME.lon + 140, FAR_SIDE.lon) };
    this.lon.value = this.goal.lon = from.lon;
    this.fly((t) => flightAt(from, HOME, t), seconds);
  }

  /** Once around the world while a replay runs. Stays still when the person has zoomed in on a place. */
  goRound(seconds: number): void {
    if (this.calm || this.goal.level < -0.25) return;
    const from = this.view;
    this.fly((t) => ({ ...from, lon: from.lon - 360 * cruise(t) }), seconds);
  }

  /** Marks an event. `move` turns the globe to it, `zoom` also comes closer. */
  select(quake: Quake | null, how: { move?: boolean; zoom?: boolean } = {}): void {
    if (quake && quake.id !== this.selected?.id) this.shared.uPicked.value = this.shared.uTime.value;
    this.selected = quake;
    this.animateUntil = this.shared.uTime.value + 0.6;
    this.drawRings();
    if (!quake || !how.move) return;
    // Close enough to see the whole area that felt it, with the names around it.
    const across = Math.max(900, Math.min(5000, feltKm(quake.mag, quake.depth) * 2.6));
    this.flyTo({ lon: quake.lon, lat: quake.lat, level: how.zoom ? this.levelFor(across) : this.goal.level });
  }

  /** Marks the event of the row under the mouse. */
  point(quake: Quake | null): void {
    if (this.pointed === quake) return;
    this.pointed = quake;
    this.drawRings();
  }

  goWorld(): void {
    this.flyTo(HOME);
  }

  /** To Thailand, or to everything around it that counts as near. */
  goThailand(around = false): void {
    const { lon, lat, km } = around ? AROUND_THAILAND : THAILAND;
    this.flyTo({ lon, lat, level: this.levelFor(km) });
  }

  zoomBy(step: number): void {
    this.flight = null;
    this.go(this.goal.lon, this.goal.lat, this.goal.level + step, PACE.key);
  }

  /** Reads the boundaries between plates. They stay hidden until showPlates. */
  async loadPlates(url: string): Promise<void> {
    if (this.plates.geometry.instanceCount > 0) return;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Plate boundaries: HTTP ${response.status}`);
    const pieces = lineCells(unpackLines(new Uint8Array(await response.arrayBuffer())), 1.5).flatMap((cell) => [...cell]);
    const both = new InstancedInterleavedBuffer(new Float32Array(pieces), 6);
    this.plates.geometry.dispose();
    this.plates.geometry = patch(1);
    this.plates.geometry.setAttribute('aFrom', new InterleavedBufferAttribute(both, 3, 0));
    this.plates.geometry.setAttribute('aTo', new InterleavedBufferAttribute(both, 3, 3));
    this.plates.geometry.instanceCount = pieces.length / 6;
  }

  showPlates(on: boolean): void {
    this.platesWanted = on;
    this.dirty = true;
  }

  /** Where the panels are, so no name is written under them. */
  setPanels(panels: readonly Spot[]): void {
    this.panels = panels;
    this.dirty = true;
  }

  /** `inset` is what panels cover for good. `card` is a panel that comes and goes, so the globe only moves aside for it. */
  setInset(inset: Inset, card: Partial<Inset> = {}): void {
    this.inset = inset;
    this.goal.shiftX = (inset.right - inset.left + (card.right ?? 0)) / 2;
    this.goal.shiftY = (inset.bottom - inset.top + (card.bottom ?? 0)) / 2;
    this.shared.uScale.value = dotScale((this.free * FILL) / 2);
    if (this.calm || this.shared.uTime.value < 0.2) {
      this.shiftX = { value: this.goal.shiftX, velocity: 0 };
      this.shiftY = { value: this.goal.shiftY, velocity: 0 };
    }
    this.dirty = true;
  }

  setCalm(calm: boolean): void {
    this.glowStale = true;
    this.calm = calm;
    this.shared.uStill.value = calm ? 1 : 0;
    if (calm) this.arrive();
    this.dirty = true;
  }

  /** Position on the canvas in CSS pixels, or null behind the horizon (or within `margin` of it). */
  locate(lon: number, lat: number, margin = 0): { x: number; y: number } | null {
    return this.project(toUnit(lon, lat), margin);
  }

  // --- Movement -------------------------------------------------------------------

  private go(lon: number, lat: number, level: number, pace: number): void {
    Object.assign(this.goal, this.within({ lon, lat, level }));
    this.pace = pace;
    if (this.calm) this.arrive();
  }

  private flyTo(target: View): void {
    const from = this.view;
    const to = this.within(target);
    if (this.calm) this.go(to.lon, to.lat, to.level, PACE.fly);
    else this.fly((t) => flightAt(from, to, t), flightSeconds(from, to));
  }

  private fly(at: (t: number) => View, seconds: number): void {
    this.flight = { began: this.shared.uTime.value, seconds, at };
    this.pace = PACE.fly;
  }

  private get view(): View {
    return { lon: this.lon.value, lat: this.lat.value, level: this.level.value };
  }

  private within({ lon, lat, level }: View): View {
    return {
      lon: nearestLon(this.lon.value, lon),
      lat: Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)),
      level: Math.max(this.levelAt(CLOSEST), Math.min(MAX_LEVEL, level)),
    };
  }

  /** Zoom level at which one pixel covers this many kilometres. */
  private levelAt(kmPerPixel: number): number {
    return Math.log((kmPerPixel / EARTH_KM) * (this.height / SLOPE) / this.fitHeight);
  }

  /** Zoom level at which this many kilometres fill the open part of the canvas. */
  private levelFor(km: number): number {
    return Math.min(0, this.levelAt(km / this.free));
  }

  /** Jumps to the target without the movement in between. */
  private arrive(): void {
    if (this.flight) Object.assign(this.goal, this.flight.at(1));
    this.flight = null;
    for (const key of ['lon', 'lat', 'level', 'shiftX', 'shiftY'] as const) this[key] = { value: this.goal[key], velocity: 0 };
    this.dirty = true;
  }

  /** Side of the largest square that no fixed panel covers. */
  private get free(): number {
    const { top, right, bottom, left } = this.inset;
    return Math.max(120, Math.min(this.width - left - right, this.height - top - bottom));
  }

  private get fitHeight(): number {
    return fitDistance(FOV, this.free, this.height, FILL) - 1;
  }

  private tick(now: number): void {
    const dt = Math.min(0.05, Math.max(0, now - this.last));
    this.last = now;
    this.shared.uTime.value += dt;

    if (this.flight) {
      const t = (this.shared.uTime.value - this.flight.began) / this.flight.seconds;
      Object.assign(this.goal, this.flight.at(Math.min(1, t)));
      if (t >= 1) this.flight = null;
    }
    let moving = this.flight !== null;
    for (const key of ['lon', 'lat', 'level', 'shiftX', 'shiftY'] as const) {
      const pace = key.startsWith('shift') ? 6 : key === 'level' && !this.flight ? PACE.key : this.pace;
      const next = spring(this[key], this.goal[key], pace, dt);
      const rest = key.startsWith('shift') ? 0.05 : 0.0005;
      if (Math.abs(next.value - this.goal[key]) < rest && Math.abs(next.velocity) < rest) {
        if (this[key].value !== this.goal[key]) moving = true;
        this[key] = { value: this.goal[key], velocity: 0 };
      } else {
        this[key] = next;
        moving = true;
      }
    }
    if (this.fadePlates(dt)) this.dirty = true;
    if (this.shared.uTime.value < this.animateUntil) this.glowStale = true;
    const animating = this.ripples > 0 && !this.calm;
    if (!moving && !animating && !this.dirty && !this.fading && this.shared.uTime.value > this.animateUntil) return;
    if (moving || this.dirty) this.glowStale = true;
    this.dirty = false;
    this.draw();
    if (moving) this.checkHover();
    this.events.frame();
  }

  /** Fades the plate boundaries in or out. True while they still change. */
  private fadePlates(dt: number): boolean {
    const alpha = this.plates.material.uniforms.uOpacity!;
    const goal = this.platesWanted ? 1 : 0;
    if (alpha.value === goal) return false;
    alpha.value = this.calm ? goal : Math.max(0, Math.min(1, alpha.value + (goal ? dt : -dt) / 0.3));
    this.plates.visible = alpha.value > 0;
    return true;
  }

  private draw(): void {
    const distance = 1 + this.fitHeight * Math.exp(this.level.value);
    const [x, y, z] = toUnit(this.lon.value, this.lat.value);
    this.camera.position.set(x * distance, y * distance, z * distance);
    this.camera.lookAt(0, 0, 0);
    this.camera.near = (distance - 1) * 0.5;
    this.camera.far = distance + 1;
    this.camera.setViewOffset(this.width, this.height, this.shiftX.value, this.shiftY.value, this.width, this.height);
    this.camera.updateMatrixWorld();
    this.shared.uCamera.value.copy(this.camera.position);
    this.shared.uPixel.value = this.pixel;
    // The globe's outline is a little wider than its radius, because the camera is close to it.
    const rim = distance / Math.sqrt(distance ** 2 - 1);
    for (const plane of [this.halo, this.earth]) {
      plane.quaternion.copy(this.camera.quaternion);
      plane.scale.setScalar(rim);
    }
    this.showDetail();

    if (this.glowStale) {
      this.glowStale = false;
      this.renderer.setRenderTarget(this.glowTarget);
      this.renderer.render(this.glowScene, this.camera);
      this.renderer.setRenderTarget(null);
    }
    this.renderer.render(this.scene, this.camera);

    const now = this.shared.uTime.value;
    const mark = this.selected && this.locate(this.selected.lon, this.selected.lat);
    this.fading = this.labels.draw({
      camera: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      matrix: this.probeMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse).elements,
      width: this.width,
      height: this.height,
      density: this.density,
      kmPerPixel: this.kmPerPixel,
      taken: mark ? [...this.panels, { ...mark, width: 26, height: 26 }] : this.panels,
      dt: this.calm ? Infinity : now - this.drawn,
    });
    this.drawn = now;
  }

  /** Size of one CSS pixel at the closest point of the globe, in globe radii. */
  private get pixel(): number {
    return (SLOPE * this.fitHeight * Math.exp(this.level.value)) / this.height;
  }

  /** Kilometres that one CSS pixel covers at the closest point. */
  get kmPerPixel(): number {
    return this.pixel * EARTH_KM;
  }

  // --- Detailed map ------------------------------------------------------------------

  /** Loads the detailed map in the background. Until it arrives, or when it cannot, the plain one stays. */
  loadDetail(worldUrl: string, provincesUrl: string): void {
    if (typeof OffscreenCanvas === 'undefined') return;
    this.worker = new Worker(new URL('./detail.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }: MessageEvent<DetailAnswer>) => {
      if (data.kind === 'lines') this.addDetail(data);
      else if (data.kind === 'land') this.setLand(data.window, data.image);
      else console.error(data.message);
      this.dirty = true;
    };
    this.ask({ kind: 'load', world: worldUrl, provinces: provincesUrl });
  }

  private ask(request: DetailRequest): void {
    this.worker?.postMessage(request);
  }

  private setLand(window: MapWindow, image: ImageBitmap): void {
    this.surface.uDetail.value.dispose();
    const texture = new Texture(image);
    texture.flipY = false;
    texture.generateMipmaps = false;
    texture.minFilter = texture.magFilter = LinearFilter;
    texture.needsUpdate = true;
    this.surface.uDetail.value = texture;
    this.surface.uWindow.value.set(window.west, window.south, window.width, window.height);
    this.window = window;
    this.painting = false;
  }

  private showDetail(): void {
    const scale = this.kmPerPixel;
    const ready = this.fine.children.length > 0;
    const close = ready && scale < DETAIL_FROM;
    this.fine.visible = close;
    this.plain.visible = !close;
    this.showProvinces(ready ? Math.max(0, Math.min(1, (8 - scale) / 4)) : 0);
    this.surface.uDetailed.value = close && this.window ? 1 : 0;
    if (!close || this.painting) return;
    const degrees = (this.pixel * 180) / Math.PI;
    const seen = windowAround(this.lon.value, this.lat.value, this.width * degrees, this.height * degrees, 1.15);
    if (this.window && covers(this.window, seen) && this.window.height < seen.height * 5) return;
    this.painting = true;
    this.ask({ kind: 'land', window: windowAround(this.lon.value, this.lat.value, this.width * degrees, this.height * degrees, 2.2), size: DETAIL_SIZE });
  }

  private resize(): void {
    this.width = Math.max(1, this.canvas.clientWidth);
    this.height = Math.max(1, this.canvas.clientHeight);
    this.density = Math.min(2, window.devicePixelRatio);
    this.renderer.setPixelRatio(this.density);
    this.renderer.setSize(this.width, this.height, false);
    this.surface.uDensity.value = this.density;
    this.plates.material.uniforms.uView!.value.set(this.width, this.height);
    this.surface.uScreen.value.set(this.canvas.width, this.canvas.height);
    // The shaking is soft, so one sample per CSS pixel is enough.
    this.glowTarget.setSize(Math.ceil(this.width), Math.ceil(this.height));
    this.glowStale = true;
    this.shared.uScale.value = dotScale((this.free * FILL) / 2);
    this.camera.aspect = this.width / this.height;
    this.draw();
    this.dirty = true;
  }

  // --- Events ---------------------------------------------------------------------

  /** Where an event falls in the shown period, from 0 to 1. */
  private when(quake: Quake): number {
    return (quake.time - this.period.from) / (this.period.to - this.period.from);
  }

  private drawGlow(): void {
    const drawn = [...this.leaving, ...this.quakes.map((quake) => ({ quake, died: 1e9 }))];
    fillInstances(this.glow, 4, {
      aCenter: [3, drawn.flatMap(({ quake }) => toUnit(quake.lon, quake.lat))],
      aShake: [3, drawn.flatMap(({ quake }) => sourceTerms(quake.mag ?? 0, quake.depth))],
      aSize: [3, drawn.flatMap(({ quake }) => [chord(glowKm(quake.mag, quake.depth)), strengthLevel(peak(quake)), markRadius(quake)])],
      aLife: [3, drawn.flatMap(({ quake, died }) => [died < 1e9 ? -9 : this.when(quake), this.births.get(quake.id) ?? -10, died])],
    });
    this.dirty = this.glowStale = true;
  }

  private drawRings(): void {
    const ring = (kind: number, color?: string) => (quake: Quake) => ({ quake, kind, color: color ?? quakeColor(quake) });
    const pointed = this.pointed && this.pointed.id !== this.selected?.id ? this.pointed : null;
    const marks = [
      ...this.quakes.slice(0, MAX_RIPPLES).filter((q) => (q.mag ?? 0) >= 4).map(ring(2)),
      ...this.recent.map(ring(0)),
      ...(pointed ? [pointed].map(ring(3, MAP.selected)) : []),
      ...(this.selected ? [this.selected].map(ring(1, MAP.selected)) : []),
    ];
    this.ripples = this.recent.length;
    fillInstances(this.rings, 1, {
      aCenter: [3, marks.flatMap(({ quake }) => toUnit(quake.lon, quake.lat))],
      aRadius: [1, marks.map(({ quake }) => markRadius(quake))],
      aColor: [3, marks.flatMap(({ color }) => rgb(color))],
      aWhen: [1, marks.map(({ quake, kind }) => (kind % 2 === 1 ? -9 : this.when(quake)))],
      aKind: [1, marks.map(({ kind }) => kind)],
    });
    // A thin circle shows how far away the event can be felt.
    [this.selected, pointed].forEach((quake, i) => {
      const km = quake ? feltKm(quake.mag, quake.depth) : 0;
      this.surface.uCircleAlpha.value[i] = km > 0 ? [0.75, 0.4][i]! : 0;
      if (quake) this.surface.uCircle.value[i]!.set(...toUnit(quake.lon, quake.lat), chord(km));
    });
    this.dirty = true;
  }

  private project(point: Unit, margin = 0): { x: number; y: number } | null {
    const { x, y, z } = this.camera.position;
    const distance = Math.hypot(x, y, z);
    if (!isFacing(point, [x / distance, y / distance, z / distance], distance, margin)) return null;
    const p = this.probe.set(point[0], point[1], point[2]).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height };
  }

  /** Coordinates under a point of the canvas, or null beside the globe. */
  private placeAt(x: number, y: number): LonLat | null {
    const from = this.camera.position;
    const ray = this.probe.set((x / this.width) * 2 - 1, 1 - (y / this.height) * 2, 0.5).unproject(this.camera).sub(from).normalize();
    const along = -ray.dot(from);
    const inside = along ** 2 - from.lengthSq() + 1;
    if (inside < 0) return null;
    const hit = ray.multiplyScalar(along - Math.sqrt(inside)).add(from);
    return toLonLat([hit.x, hit.y, hit.z]);
  }

  /** The event under the pointer: the closest mark, or else the one that shakes this place the most. */
  private quakeAt(x: number, y: number, reach: number): Quake | null {
    const seen: Quake[] = [];
    const spots: Dot[] = [];
    this.units.forEach((unit, i) => {
      const quake = this.quakes[i]!;
      const at = this.when(quake) <= this.shared.uPlay.value ? this.project(unit) : null;
      if (!at) return;
      seen.push(quake);
      spots.push({ ...at, radius: markRadius(quake) * this.shared.uScale.value * 0.8 });
    });
    const marked = seen[pickDot(spots, x, y, reach)];
    if (marked) return marked;
    const place = this.placeAt(x, y);
    if (!place) return null;
    let best: Quake | null = null;
    let strongest = VISIBLE;
    for (const quake of seen) {
      if (quake.mag === null || quake.mag < 4) continue;
      const shaking = intensity(quake.mag, quake.depth, distanceKm(place, [quake.lon, quake.lat]));
      if (shaking > strongest) [best, strongest] = [quake, shaking];
    }
    return best;
  }

  private checkHover(): void {
    const quake = this.pointer && this.fingers.size === 0 ? this.quakeAt(this.pointer.x, this.pointer.y, 8) : null;
    this.canvas.style.cursor = quake ? 'pointer' : '';
    if ((quake?.id ?? null) === this.hovered) return;
    this.hovered = quake?.id ?? null;
    this.events.hover(this.hovered);
  }

  // --- Mouse, touch, wheel and keyboard ---------------------------------------------

  private listen(): void {
    const { canvas } = this;
    const at = (e: MouseEvent) => {
      const box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      if (this.fingers.size === 0) this.travelled = 0;
      this.fingers.set(e.pointerId, at(e));
      this.flick = { x: 0, y: 0, at: e.timeStamp };
      // Stop where the globe is now, so a touch catches it.
      this.flight = null;
      Object.assign(this.goal, this.view);
      this.pace = PACE.drag;
    });

    canvas.addEventListener('pointermove', (e) => {
      const now = at(e);
      if (e.pointerType === 'mouse') this.pointer = now;
      const before = this.fingers.get(e.pointerId);
      if (!before) {
        this.checkHover();
        return;
      }
      const spread = () => {
        const [a, b] = [...this.fingers.values()];
        return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
      };
      const oldSpread = spread();
      this.fingers.set(e.pointerId, now);
      const share = 1 / this.fingers.size;
      const dx = (now.x - before.x) * share;
      const dy = (now.y - before.y) * share;
      this.travelled += Math.hypot(dx, dy);

      const degrees = (this.pixel * 180) / Math.PI;
      const turn = {
        x: (-dx * degrees) / Math.max(0.35, Math.cos((this.goal.lat * Math.PI) / 180)),
        y: dy * degrees,
      };
      const level = oldSpread > 0 ? this.goal.level + Math.log(oldSpread / Math.max(1, spread())) : this.goal.level;
      this.goal.lon += turn.x;
      this.go(this.goal.lon, this.goal.lat + turn.y, level, PACE.drag);

      const ms = Math.max(1, e.timeStamp - this.flick.at);
      const blend = Math.min(1, ms / 50);
      this.flick = {
        x: this.flick.x + (turn.x / ms - this.flick.x) * blend,
        y: this.flick.y + (turn.y / ms - this.flick.y) * blend,
        at: e.timeStamp,
      };
    });

    const release = (e: PointerEvent) => {
      if (!this.fingers.delete(e.pointerId) || this.fingers.size > 0) return;
      if (e.type === 'pointerup' && this.travelled < 6) {
        const { x, y } = at(e);
        this.events.pick(this.quakeAt(x, y, e.pointerType === 'mouse' ? 8 : 20)?.id ?? null);
        return;
      }
      if (this.calm || e.timeStamp - this.flick.at > 80) return;
      this.go(this.goal.lon + this.flick.x * 260, this.goal.lat + this.flick.y * 260, this.goal.level, PACE.glide);
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', () => {
      this.pointer = null;
      this.checkHover();
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const lines = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
      const before = this.goal.level;
      this.zoomBy(Math.max(-0.5, Math.min(0.5, e.deltaY * lines * (e.ctrlKey ? 0.01 : 0.0016))));
      // Keep the place under the mouse where it is.
      const { x, y } = at(e);
      const place = this.placeAt(x, y);
      if (!place) return;
      const pull = 1 - Math.exp(this.goal.level - before);
      this.go(
        this.goal.lon + (nearestLon(this.goal.lon, place[0]) - this.goal.lon) * pull,
        this.goal.lat + (place[1] - this.goal.lat) * pull,
        this.goal.level,
        PACE.key,
      );
    }, { passive: false });

    canvas.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const step = 14 * Math.min(1, Math.exp(this.goal.level));
      const moves: Record<string, [number, number, number]> = {
        ArrowLeft: [-step, 0, 0], ArrowRight: [step, 0, 0], ArrowUp: [0, step, 0], ArrowDown: [0, -step, 0],
        '+': [0, 0, -0.35], '=': [0, 0, -0.35], '-': [0, 0, 0.35],
      };
      const move = moves[e.key];
      if (!move) return;
      e.preventDefault();
      this.flight = null;
      this.go(this.goal.lon + move[0], this.goal.lat + move[1], this.goal.level + move[2], PACE.key);
    });

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.events.lost(true);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.dirty = true;
      this.events.lost(false);
    });
  }
}
