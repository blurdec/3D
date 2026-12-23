import * as THREE from 'three';
import { bakeSky, buildSurface, WaterMaps } from './water';
import { buildSchool } from './fish';
import { buildAngler, buildDumbo, buildJellies, buildManta, buildSiphonophore, buildWhale, type Creature } from './creatures';
import { buildViper } from './viper';
import { buildFloor, ground } from './floor';
import { buildParticles } from './particles';
import { Post } from './post';
import { Title, TITLE_DISTANCE } from './title';
import { shared, view } from './shared';
import { BED, metresAt } from '../dive';

type Key = readonly [number, number];
const curve = (keys: readonly Key[], x: number): number => {
  if (x <= keys[0]![0]) return keys[0]![1];
  for (let i = 1; i < keys.length; i++) if (x <= keys[i]![0]) {
    const [a, u] = keys[i - 1]!, [b, v] = keys[i]!, t = (x - a) / (b - a);
    return u + (v - u) * t * t * (3 - 2 * t);
  }
  return keys[keys.length - 1]![1];
};
// Keys below run by scene height, deepest first.
const PITCH: Key[] = [[-484, -0.2], [-478, -0.24], [-440, -0.06], [-300, 0], [-206, 0.02], [-160, 0.07], [-112, 0.04], [-85, 0.14], [-60, 0.36], [-38, 0.10], [-22, 0.13], [-9, 0.46], [-1, 0.16], [0.2, -0.03], [2, -0.045]];
const EXPOSE: Key[] = [[-484, 1.35], [-300, 1.4], [-240, 1.9], [-206, 3.8], [-160, 6.2], [-112, 2.7], [-60, 1.55], [-20, 1.3], [-0.5, 1.1], [0.2, 0.95]];
const LAMP: Key[] = [[-484, 1.2], [-384, 0.85], [-316, 1.1], [-265, 0.42], [-253, 0.75], [-248, 0.75], [-238, 0.5], [-190, 0]];

const MIN_RATIO = 0.5;

export interface OceanOptions { small: boolean; still: boolean; title: string[] }

export class Ocean {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(55, 1, 0.3, 1300);
  private water: WaterMaps;
  private post: Post;
  private title: Title;
  private shift = -1;
  private creatures: Creature[] = [];
  private zones: { o: THREE.Object3D; from: number; to: number }[] = [];
  private y = 1.9; private goal = 1.9; private speed = 0;
  private aim = new THREE.Vector2(); private look = new THREE.Vector2(); private lead = new THREE.Vector2();
  private ratio: number; private readonly maxRatio: number; private span = 0; private count = 0; private settle = true; private trial: number | null = null; private tuned = false; private calm = 0; private retried = false; private stalls = 0;
  private w = 1; private h = 1;
  time = 40;
  moving = true;

  private constructor(canvas: HTMLCanvasElement, private opt: OceanOptions) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    view.calm = opt.still;
    this.maxRatio = Math.min(window.devicePixelRatio || 1, opt.small ? 1.6 : 1.5);
    this.ratio = this.maxRatio;
    this.water = new WaterMaps(opt.small ? 256 : 512);
    this.title = new Title(r.capabilities.getMaxAnisotropy());
    this.post = new Post(opt.small ? 2 : 4, opt.small ? 16 : 28, 0.5);
  }

  /** Build everything in small steps, so the page stays responsive while the scene gets ready. */
  static async create(canvas: HTMLCanvasElement, opt: OceanOptions, w: number, h: number): Promise<Ocean> {
    const o = new Ocean(canvas, opt), s = opt.small, q = s ? 1.3 : 1;
    const breathe = () => new Promise<void>((r) => setTimeout(r, 0));
    const zone = (x: THREE.Object3D, from: number, to: number) => { o.scene.add(x); o.zones.push({ o: x, from, to }); };
    const creature = (...c: Creature[]) => { for (const x of c) { o.creatures.push(x); o.scene.add(x.object); } };
    const steps: (() => void)[] = [
      () => bakeSky(o.renderer, s ? 1024 : 2048),
      () => { const [dome, surf] = buildSurface(s ? 150 : 260); o.scene.add(dome!); zone(surf!, -140, 50); },
      () => { o.title.write(opt.title); zone(o.title.object, -16, 50); },
      () => zone(buildSchool({ count: s ? 900 : 2200, center: [1.2, -25, -15.5], size: [0.55, 0.95], mode: 'ball', extent: [8.2, 6.2], speed: 1.9, slim: 1, seed: 3 }), -78, 0),
      () => zone(buildSchool({ count: s ? 26 : 46, center: [0, -67, -15], size: [1.5, 2.3], mode: 'stream', extent: [34, 4.6], speed: 1.35, slim: 1.12, seed: 8 }), -112, -22),
      () => zone(buildSchool({ count: s ? 260 : 560, center: [0, -205, -10], size: [0.32, 0.6], mode: 'stream', extent: [20, 4.4], speed: 0.8, slim: 1.15, glow: 0.7, seed: 13 }), -232, -178),
      () => creature(buildManta(), ...buildJellies(), buildSiphonophore()),
      () => creature(buildWhale(0.085 * q)),
      () => creature(buildViper(0.021 * q)),
      () => creature(buildAngler(0.026 * q)),
      () => creature(buildDumbo(0.03 * q)),
      () => zone(buildFloor(s ? 1500 : 3600, 0.035 * q), -490, -455),
      () => { for (const p of buildParticles(s ? 1600 : 3600, s ? 380 : 800)) o.scene.add(p); },
    ];
    for (const step of steps) { step(); await breathe(); }
    o.resize(w, h);
    // Compile every shader and upload every mesh now, not the first time it swims into view.
    o.renderer.setRenderTarget(o.post.main);
    await o.renderer.compileAsync(o.scene, o.camera);
    for (const y of [1.9, -4, -30, -62, -120, -160, -206, -252, -268, -316, -384, -480]) { o.y = o.goal = y; o.frame(0); await breathe(); }
    return o;
  }

  resize(w: number, h: number): void {
    this.w = w; this.h = h;
    const c = this.camera, tall = h > w;
    view.tall = tall;
    c.aspect = w / h; c.fov = tall ? 66 : 54;
    this.shift = -1; this.frameShift();
    this.fitTitle();
    this.applyRatio();
  }
  /** Centred at the surface; further down, the picture moves away from the text. */
  private frameShift(): void {
    const t = Math.min(1, Math.max(0, (-this.y - 2) / 12)), k = t * t * (3 - 2 * t);
    if (k === this.shift) return; this.shift = k;
    const { w, h, camera: c } = this;
    if (h > w) c.setViewOffset(w, h, 0, h * (0.06 + 0.09 * k), w, h); else c.setViewOffset(w, h, -w * 0.13 * k, 0, w, h);
    c.updateProjectionMatrix();
  }
  private fitTitle(): void {
    const c = this.camera; this.title.fit(2 * Math.tan((c.fov * Math.PI) / 360) * TITLE_DISTANCE * c.aspect, this.h > this.w);
  }
  setTitle(lines: string[]): void { this.title.write(lines); this.fitTitle(); }
  private applyRatio(): void {
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.w, this.h, false);
    this.post.resize(Math.round(this.w * this.ratio), Math.round(this.h * this.ratio));
  }

  /** Head for a scene height. With `now`, be there at once. */
  dive(height: number, now = false): void { this.goal = height; if (now || this.opt.still) { this.y = height; this.speed = 0; } }
  point(x: number, y: number): void { this.aim.set(x, y); }

  /** Depth the camera is really at, which trails the scroll slightly. */
  get metres(): number { return Math.max(0, metresAt(this.y)); }
  get under(): boolean { return this.y < 0; }
  get settled(): boolean { return Math.abs(this.y - this.goal) < 0.01 && this.look.distanceToSquared(this.aim) < 1e-5; }
  get stats(): { ratio: number; calls: number; triangles: number } {
    return { ratio: +this.ratio.toFixed(2), calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles };
  }

  /**
   * Trade sharpness for speed only when that really helps. Some systems cap the page at 30 frames a second
   * (battery saving, for one); fewer pixels change nothing there, so go back to full sharpness and stay.
   */
  private adapt(dt: number): void {
    // A covered or unfocused window is slowed down by the browser, which says nothing about this machine.
    // One long frame is a hiccup; several in a row mean the graphics are too much for it.
    this.stalls = dt > 0.12 ? this.stalls + 1 : 0;
    if (this.tuned || (dt > 0.12 && this.stalls < 4) || dt > 3 || !document.hasFocus()) { this.span = this.count = 0; return; }
    this.span += dt; this.count++;
    if (this.span < 1) return;
    const ms = (this.span / this.count) * 1000; this.span = 0; this.count = 0;
    if (this.settle) { this.settle = false; return; } // skip the second in which the size changed
    if (this.trial === null) {
      if (ms < 20) {
        // Running well at a reduced size: try full sharpness again once, later on.
        if (this.ratio < this.maxRatio && !this.retried && ++this.calm > 10) { this.retried = true; this.setRatio(this.maxRatio); }
        return;
      }
      this.trial = ms; this.setRatio(Math.max(MIN_RATIO, this.ratio * 0.74));
    } else if (ms < 18.5) {
      this.trial = null; this.calm = 0; // fast enough now, keep this size
    } else if (this.ratio > MIN_RATIO) {
      this.setRatio(Math.max(MIN_RATIO, this.ratio * 0.74));
    } else {
      if (ms > this.trial * 0.92) this.setRatio(this.maxRatio);
      this.tuned = true;
    }
  }
  private setRatio(r: number): void { this.ratio = r; this.settle = true; this.applyRatio(); }

  frame(raw: number): void {
    const dt = Math.min(raw, 0.1);
    if (this.moving) { this.time += Math.min(raw, 0.25); this.adapt(raw); }
    // Critically damped spring: starts and stops gently, never overshoots.
    // It uses the true elapsed time, so a slow machine still keeps up with the text.
    const real = Math.min(raw, 2), w = 4.6, e = Math.exp(-w * real), off = this.y - this.goal, push = (this.speed + w * off) * real;
    this.y = this.goal + (off + push) * e;
    this.speed = (this.speed - w * push) * e;
    const y = this.y;
    if (!this.opt.still) { const k = 1 - Math.exp(-dt * 4); this.lead.lerp(this.aim, k); this.look.lerp(this.lead, k); }

    const t = this.time, sway = this.opt.still ? 0 : 1, c = this.camera, L = this.look;
    c.position.set(Math.sin(t * 0.11) * 0.18 * sway + L.x * 0.45, y + (Math.sin(t * 0.31) * 0.07 - L.y * 0.22) * sway * (y < -1.5 || y > 1 ? 1 : 0.2), 2);
    if (y < BED + 16) c.position.y = Math.max(c.position.y, ground(c.position.x, 2) + 1.5);
    const ph = this.h > this.w ? 0.75 : 1;
    c.rotation.set(curve(PITCH, y) * ph - L.y * 0.045 + Math.sin(t * 0.17) * 0.008 * sway, -L.x * 0.07 + Math.sin(t * 0.09) * 0.014 * sway, Math.sin(t * 0.13) * 0.008 * sway, 'YXZ');
    this.frameShift();
    c.updateMatrixWorld();

    shared.uTime.value = t; shared.uCam.value.copy(c.position);
    c.getWorldDirection(shared.uFwd.value); shared.uRight.value.setFromMatrixColumn(c.matrixWorld, 0);
    shared.uInvVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert();
    shared.uLamp.value = curve(LAMP, y); this.post.exposure.value = curve(EXPOSE, y);

    for (const z of this.zones) z.o.visible = y > z.from && y < z.to;
    for (const a of this.creatures) { a.object.visible = Math.abs(y - a.y) < a.reach; if (a.object.visible) a.update?.(t, y); }
    this.renderer.info.reset();
    if (y > -140) this.water.update(this.renderer);
    this.post.render(this.renderer, this.scene, c);
  }
}
