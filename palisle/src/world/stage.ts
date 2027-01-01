import { gearOf, level, type Gear, type Level } from '../gear';
import type { CameraPreset } from '../camera-preset';
import gsap from 'gsap';
import * as THREE from 'three';
import { shared } from './shared';
import { frameBudget, pixelSteps } from './frame-budget';
import { screenEdges } from './screen-edges';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const FLATTEST = 1.38; // radians from straight up: the camera always stays well above the sea

export interface Frame { time: number; dt: number }
/** Red, green and blue, 0 to 255. */
export type Shade = readonly [number, number, number];
export interface Spot { x: number; y: number; z: number; away: number; tilt: number }
/** Another scene in place of the island, with a camera of its own. */
export interface Inside {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  /** Fit on this much of the screen, which is `high` dots high in all. */
  fit(freeW: number, freeH: number, high: number): void;
  /** Dragged this many dots. */
  turn(dx: number, dy: number): void;
  zoom(by: number): void;
  framing(): Extract<CameraPreset, { kind: 'room' }>;
  setFraming(view: Extract<CameraPreset, { kind: 'room' }>): void;
}
export interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  still: boolean;
  /** Points the opening view must show. */
  frame(points: readonly THREE.Vector3[], smooth: boolean): void;
  /** Fly to a place. Without one, back to the view of everything. */
  visit(to?: Spot): void;
  /** Slide over if this place is out of sight. */
  bring(x: number, y: number, z: number): void;
  /** Use only this part of the screen, whatever stands on it. Without one, the part between the clock and the buttons. */
  within(box?: { x: number; y: number; width: number; height: number }, smooth?: boolean): void;
  /** Remember the view as it is now. Calling what comes back flies there again. */
  keep(): () => void;
  /** The view that is kept: close to the companion, or everything. */
  settle(near: boolean, smooth: boolean): void;
  framing(): CameraPreset;
  setFraming(view: CameraPreset): boolean;
  /** Where the companion is, and how much around it must be seen. */
  hero: { x: number; y: number; z: number; tilt: number; turn: number; high: number; wide: number; near?: number };
  /** Has someone moved the camera since it last came to rest by itself? */
  readonly held: boolean;
  /** Seconds since a hand last moved the camera. */
  readonly idle: number;
  /** Is there nothing to see where someone zoomed to? Then the camera goes back by itself after a while. */
  lost: () => boolean;
  /** Told when the view leaves the usual one, and when it comes back. */
  moved: (away: boolean) => void;
  /** Is the camera down with the companion? */
  readonly near: boolean;
  /** Half the frames are enough while nobody is watching. */
  easy: boolean;
  /** Draws nothing for as long as nobody can see it. */
  doze(on: boolean): void;
  /** The colours along the top and the bottom of the picture, told whenever the view has come to rest. */
  edges: (top: Shade, foot: Shade) => void;
  /** The graphics card lost everything and got it back. */
  revived: () => void;
  /** Is this where stroking starts? If so, `stroke` hears how far the finger has moved, until it lifts. */
  touching: (ray: THREE.Ray) => boolean;
  stroke: (length: number, over: boolean, ray: THREE.Ray) => void;
  /** One finger, or the left button, slides along the island instead of turning it. */
  slide(on: boolean): void;
  /** A picture of the part of the screen inside `box`, `wide` dots across. */
  /** Nobody has moved the view, so it is where the next visit begins. */
  readonly home: boolean;
  /** The whole picture as it is on the screen. */
  picture(wide: number): HTMLCanvasElement;
  snap(box: { x: number; y: number; width: number; height: number }, wide: number): HTMLCanvasElement;
  /** A picture of the whole island, whatever the camera looks at. */
  portrait(wide: number, high: number): HTMLCanvasElement;
  /** The camera that is looking now. */
  readonly view: THREE.PerspectiveCamera;
  /** Show this instead of the island, or the island again. */
  enter(next: Inside | undefined): void;
  /** Called with the line of sight when someone taps. Say true when something was there. */
  tap: (ray: THREE.Ray) => boolean;
  /** How high the camera must stay at a place, so it never ends up inside a hill or a building. */
  floor: (x: number, z: number) => number;
  /** How much the picture may ask of the device. */
  gear(l: Level): void;
  readonly work: Gear;
  qualityChanged: (work: Gear) => void;
  /** Something worth seeing happens: draw smoothly for a while. */
  lively(): void;
  /** Something moved: draw again, and redo the shadows if asked. */
  touch(shadows?: boolean): void;
  each(fn: (f: Frame) => void): void;
}

export interface RenderEvents {
  frame(width: number, height: number, gear: number): void;
  lost(): void;
  restored(): void;
  failed(error: unknown): void;
}

/** Renderer, camera and the frame loop. The island keeps clear of the clock above it and the buttons below it. */
export function buildStage(canvas: HTMLCanvasElement, [above, below]: readonly [HTMLElement, HTMLElement], gl: WebGL2RenderingContext, lightStart: boolean, events: RenderEvents, signal: AbortSignal): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
  const maxBuffer = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number;
  const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
  const cautious = lightStart;
  let recovering = false, first = true, checkBuffer = true, failed = false, contextLost = false;

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Shadows are drawn again only when something on the island changes, not every frame.
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.6, 1300);

  const quiet = matchMedia('(prefers-reduced-motion: reduce)'), coarse = matchMedia('(pointer: coarse)').matches;
  const touchBudget = coarse || navigator.maxTouchPoints > 0;
  const controls = new OrbitControls(camera, canvas);
  // Drag to turn, two fingers or the right button to move along the ground, zoom towards the pointer.
  controls.screenSpacePanning = false;
  controls.rotateSpeed = 0.6;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = FLATTEST;
  controls.dampingFactor = 0.07;
  let dirty = true, touched = false, near = false, held = false, idle = 0, holding = false, sliding = false, most = 230, snug = 3.4;
  controls.addEventListener('change', () => { dirty = true; });
  // Taking hold of the view ends any flight.
  controls.addEventListener('start', () => { touched = held = holding = true; idle = 0; glide?.kill(); me.moved(true); });
  controls.addEventListener('end', () => { holding = false; idle = 0; me.lively(); });
  let visiting = false, inside: Inside | undefined;
  /**
   * Beside the companion, or at a place, the view turns around what it came for and never slides off it. Only
   * over the whole island it moves about, towards the pointer, and there it stays high enough to see something.
   * A camera that is outside these limits already, or on a flight, is not pushed.
   */
  function bounds(): void {
    const free = sliding || (!near && !visiting), d = camera.position.distanceTo(controls.target), flying = !!glide?.isActive();
    controls.zoomToCursor = controls.enablePan = free;
    // Over the whole island a scroll on a trackpad must not end in a field of nothing but grass, so it stops while the surroundings still show.
    controls.minDistance = flying ? 0.5 : Math.min(d, sliding ? 7 : free ? THREE.MathUtils.clamp(far * 0.45, 7.5, 17) : visiting ? 2.4 : snug * 0.7);
    controls.maxDistance = flying ? 400 : Math.max(d, free ? most : Math.min(most, 26));
  }
  /** The camera that is looking now. */
  const view = (): THREE.PerspectiveCamera => inside?.camera ?? camera, grip = (): void => { controls.enabled = !inside; };
  const calm = (): void => { controls.enableDamping = !quiet.matches; dirty = true; };
  quiet.addEventListener('change', calm); calm();

  /* The opening view stands as close as it can with every point of `fit` on the free part of the screen. */
  let fit: readonly THREE.Vector3[] = [], W = 0, H = 0, freeW = 1, freeH = 1, far = 40;
  const center = new THREE.Vector3(0, 0.8, 0), way = new THREE.Vector3(-0.3, 0.4, 1).normalize();
  const side = new THREE.Vector3(0, 1, 0).cross(way).normalize(), rise = way.clone().cross(side), flat = way.clone().setY(0).normalize(), v = new THREE.Vector3();
  function distance(from: THREE.Vector3): number {
    const unit = H / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    let d = 1;
    for (const p of fit) {
      v.subVectors(p, from);
      const need = Math.max((Math.abs(v.dot(side)) * unit) / (freeW * 0.48), (Math.abs(v.dot(rise)) * unit) / (freeH * 0.47));
      d = Math.max(d, need + v.dot(way));
    }
    return d;
  }
  let glide: gsap.core.Tween | undefined;
  const land = new THREE.Box3();
  /** Work out the view of everything and go there. `keep` leaves a view someone chose alone. */
  function aim(smooth: boolean, keep = false): void {
    if (!fit.length) return;
    land.setFromPoints(fit as THREE.Vector3[]);
    const box = new THREE.Box3().setFromPoints(fit as THREE.Vector3[]), to = box.getCenter(new THREE.Vector3()).setY(0.8);
    let d = distance(to);
    // Near things look larger, so the middle of the land is not the middle of the picture. Shift until it is.
    for (let i = 0; i < 6; i++) {
      let l = 1e9, r = -1e9, low = 1e9, high = -1e9;
      for (const p of fit) { v.subVectors(p, to); const z = d - v.dot(way), x = v.dot(side) / z, y = v.dot(rise) / z; l = Math.min(l, x); r = Math.max(r, x); low = Math.min(low, y); high = Math.max(high, y); }
      to.addScaledVector(side, ((l + r) / 2) * d).addScaledVector(flat, -((low + high) / 2) * d / way.y);
      d = distance(to);
    }
    const from = center.clone(), d0 = far, was = new THREE.Vector3();
    most = Math.min(d * 1.4, 230);
    // Looking at one place, or on the way there: stay. Only remember where the view of everything is now.
    if (near || (touched && (keep || glide?.isActive() || controls.target.distanceTo(center) > 1.5))) { center.copy(to); far = d; dirty = true; return; }
    const go = (t: number): void => {
      was.copy(center); center.lerpVectors(from, to, t); far = THREE.MathUtils.lerp(d0, d, t);
      // Once someone has turned the island, their view is theirs: only follow the middle.
      if (touched) { controls.target.add(center).sub(was); camera.position.add(center).sub(was); } else { controls.target.copy(center); camera.position.copy(center).addScaledVector(way, far); }
      dirty = true;
    };
    glide?.kill();
    if (smooth) { const s = { t: 0 }; glide = gsap.to(s, { t: 1, duration: 2.6, ease: 'power2.inOut', onUpdate: () => go(s.t) }); } else go(1);
  }
  function fly(target: THREE.Vector3, from: THREE.Vector3, long = 1.5): void {
    const at = controls.target.clone(), was = camera.position.clone(), go = (t: number): void => {
      controls.target.lerpVectors(at, target, t); camera.position.lerpVectors(was, from, t);
      camera.position.y += Math.sin(t * Math.PI) * at.distanceTo(target) * 0.22; dirty = true; // over the rooftops
    };
    touched = true; glide?.kill();
    if (quiet.matches || !long) { go(1); return; }
    // A finger resting on the screen must not strand the camera halfway, so it lets go until it has arrived.
    const s = { t: 0 }, free = grip;
    controls.enabled = false;
    glide = gsap.to(s, { t: 1, duration: long, ease: 'power3.inOut', onUpdate: () => go(s.t), onComplete: free, onInterrupt: free });
  }
  /** Double tap the ground to go there. Double tap again to see everything. */
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.2), sight = (e: MouseEvent): THREE.Ray => { ray.setFromCamera(new THREE.Vector2((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2), view()); return ray.ray; };
  let down: PointerEvent | undefined, hit = false;
  /* A finger that lands on the head strokes it instead of turning the view. This listens before the controls do. */
  let hand: { id: number; first: PointerEvent; x: number; y: number; far: number } | undefined, relay = false;
  const letGo = (): void => { hand = undefined; if (!glide?.isActive()) grip(); };
  canvas.addEventListener('pointerdown', (e) => {
    if (relay) return;
    if (hand) {
      // A second finger wants to zoom, so hand both of them over.
      const { first, x, y } = hand; if (hand.far > 0) me.stroke(hand.far, true, sight(first)); letGo(); relay = true;
      canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: first.pointerId, pointerType: first.pointerType, isPrimary: true, clientX: x, clientY: y, button: 0, buttons: 1, bubbles: true })); relay = false;
      return;
    }
    if (e.isPrimary && e.button === 0 && (controls.enabled || inside) && me.touching(sight(e))) { hand = { id: e.pointerId, first: e, x: e.clientX, y: e.clientY, far: 0 }; controls.enabled = false; canvas.setPointerCapture(e.pointerId); }
  }, { capture: true });
  canvas.addEventListener('pointermove', (e) => {
    if (!hand || e.pointerId !== hand.id) return;
    hand.far += Math.hypot(e.clientX - hand.x, e.clientY - hand.y); hand.x = e.clientX; hand.y = e.clientY;
    if (hand.far > 7) me.stroke(hand.far, false, sight(e));
  });
  for (const k of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(k, (e) => { if (hand?.id === e.pointerId) { if (hand.far > 7) me.stroke(hand.far, true, sight(e)); letGo(); } });
  canvas.addEventListener('pointerdown', (e) => { down = e.isPrimary ? e : undefined; });
  canvas.addEventListener('pointerup', (e) => { if (down && e.isPrimary && e.timeStamp - down.timeStamp < 400 && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 7) hit = me.tap(sight(e)); });
  /* Inside, one finger turns the room and two bring it closer. */
  const fingers = new Map<number, { x: number; y: number }>(), apart = (): number => { const [a, b] = [...fingers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  canvas.addEventListener('pointerdown', (e) => { if (!inside || hand) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (e.isTrusted) canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f || !inside) return;
    const was = apart(), dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; me.lively(); dirty = true;
    if (was) inside.zoom(apart() / was); else inside.turn(dx, dy);
  });
  for (const k of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(k, (e) => fingers.delete(e.pointerId));
  canvas.addEventListener('wheel', (e) => { if (inside) { e.preventDefault(); inside.zoom(Math.exp(-e.deltaY * 0.0012)); me.lively(); dirty = true; } }, { passive: false });
  canvas.addEventListener('dblclick', (e) => {
    if (hit || inside) return;
    const to = sight(e).intersectPlane(ground, new THREE.Vector3()), at = controls.target, zoomed = camera.position.distanceTo(at) < far * 0.55;
    if (zoomed || !to || !land.containsPoint(to.setY(1))) me.visit(); else visiting = false, fly(to, camera.position.clone().sub(at).setLength(Math.max(12, far * 0.32)).add(to));
  });
  let left = 0, top = 0, room: { x: number; y: number; width: number; height: number } | undefined;
  let shift: gsap.core.Tween | undefined;
  /** With `long` above nothing, the picture slides to its new place instead of jumping. */
  function layout(long = 0): void {
    const was = { left, top, fov: camera.fov };
    shift?.kill();
    W = Math.max(1, innerWidth); H = Math.max(1, innerHeight);
    const a = above.getBoundingClientRect(), b = below.getBoundingClientRect(), beside = a.right < W * 0.6;
    // On a phone held sideways the clock stands beside the island instead.
    const x0 = room ? room.x : beside ? Math.max(a.right, b.right) : 0, y0 = room ? room.y : beside ? 0 : a.bottom - 14, y1 = room ? room.y + room.height : beside ? H : b.top;
    freeW = room ? room.width : W - x0; freeH = y1 - y0;
    camera.fov = freeW < freeH ? 44 : 36;
    left = W / 2 - (x0 + freeW / 2); top = H / 2 - (y0 + freeH / 2);
    const to = { left, top, fov: camera.fov };
    const set = (l: number, t: number, fov: number): void => { for (const c of [camera, view()]) { c.aspect = W / H; if (c === camera) c.fov = fov; c.setViewOffset(W, H, l, t, W, H); c.updateProjectionMatrix(); } dirty = true; };
    if (long && !quiet.matches && !inside) {
      const s = { t: 0 };
      set(was.left, was.top, was.fov);
      shift = gsap.to(s, { t: 1, duration: long, ease: 'power2.inOut', onUpdate: () => set(THREE.MathUtils.lerp(was.left, to.left, s.t), THREE.MathUtils.lerp(was.top, to.top, s.t), THREE.MathUtils.lerp(was.fov, to.fov, s.t)) });
    } else set(to.left, to.top, to.fov);
    steps = pixelSteps(devicePixelRatio, W, H, touchBudget);
    step = Math.min(step, steps.length - 1);
    setRatio();
    edgeSample.discard();
    told = false; rest = 0;
    inside?.fit(freeW, freeH, H);
    aim(false, true);
    if (near && !held && !visiting) close(long);
  }
  /** Near the companion: all of it on the free part of the screen, the tree and the house behind. */
  function close(long: number): void {
    const { x, y, z, tilt, turn, high, wide, near: least = 3.4 } = me.hero, unit = H / (2 * Math.tan(THREE.MathUtils.degToRad(freeW < freeH ? 44 : 36) / 2)), at = new THREE.Vector3(x, y, z);
    const d = Math.max((high * unit) / freeH, (wide * unit) / freeW, least), dir = new THREE.Vector3(Math.sin(turn), tilt, Math.cos(turn)).normalize();
    fly(at, at.clone().addScaledVector(dir, d), long); snug = d; held = false;
  }

  let selected = level(), gear = gearOf(selected), steps: number[] = [], step = 0;
  const budget = frameBudget();
  // Three requires WebGL 2, but its public type also includes WebGL 1.
  const edgeSample = screenEdges(gl);
  function setRatio(): void {
    const wanted = selected === 'auto' ? steps[step]! : Math.min(devicePixelRatio, gear.dots);
    const safe = Math.min(maxBuffer / Math.max(1, W, H), viewport[0]! / Math.max(1, W), viewport[1]! / Math.max(1, H));
    const cap = recovering ? Math.sqrt(800_000 / Math.max(1, W * H)) : cautious && selected === 'auto' ? 1.25 : Infinity;
    const ratio = Math.min(wanted, cap, safe);
    if (W && H && !gl.isContextLost() && (first || renderer.getPixelRatio() !== ratio || canvas.width !== Math.floor(W * ratio) || canvas.height !== Math.floor(H * ratio))) {
      // Apply the new dimensions and ratio together. Safari need not allocate a full buffer at the old ratio first.
      renderer.setDrawingBufferSize(W, H, ratio);
      checkBuffer = true;
    }
    shared.light.value = gear.light || recovering || (cautious && selected === 'auto');
    budget.reset();
    dirty = true;
  }
  function dress(next: Level): void {
    selected = next;
    gear = recovering || (cautious && next === 'auto') ? gearOf('low') : gearOf(next);
    steps = pixelSteps(devicePixelRatio, W, H, touchBudget);
    step = 0;
    setRatio();
  }
  dress(selected);
  /* Loading stutters on any device, so the first moments are not judged. */
  const SETTLE_MS = 4000;
  let judged = performance.now() + SETTLE_MS;
  function watch(ms: number): void {
    if (selected !== 'auto' || recovering || performance.now() < judged) return;
    if (budget.lower(ms)) {
      if (step >= steps.length - 1) return;
      step++;
    } else if (step && budget.recovered()) step--;
    else return;
    // Shadow passes are expensive even after reducing canvas resolution.
    const auto = gearOf(cautious ? 'low' : 'auto');
    gear = step ? { ...auto, light: true, fine: step > 1 ? 0.25 : 0.5, shade: step > 1 ? 0.3 : 0.18 } : auto;
    setRatio();
    me.qualityChanged(gear);
  }

  const seen = new THREE.Vector3(), looked = new THREE.Quaternion();
  let rest = 0, told = false;
  /** Is it time to read the edges of the next picture? */
  function due(dt: number): boolean {
    const c = view();
    if (seen.distanceToSquared(c.position) > 1e-4 || looked.angleTo(c.quaternion) > 0.002) { seen.copy(c.position); looked.copy(c.quaternion); edgeSample.discard(); rest = 0; told = false; return false; }
    rest += dt;
    return told ? rest > 30 : rest > 0.35;
  }

  const work: ((f: Frame) => void)[] = [];
  let time = 0, spare = 0, lull = 0, dozing = false, animateUntil = 0, lastFrame = 0, throttled = false;
  let shadowDirty = true, lastShadow = -Infinity;
  const MOST_MISSES = 20;
  let misses = 0;
  function draw(_: number, ms: number): void {
    if (document.hidden || dozing || failed) return;
    if (gl.isContextLost()) { tellLoss(); return; }
    try { drawFrame(ms); } catch (error) {
      dirty = true;
      // One bad frame is told and drawn again. Only a row of them, or no buffer at all, takes the island away.
      if (++misses === 1) setTimeout(() => { throw error; });
      if (misses < MOST_MISSES) return;
      failed = true;
      gsap.ticker.remove(draw);
      events.failed(error);
    }
  }
  function drawFrame(ms: number): void {
    const now = performance.now();
    const active = holding || glide?.isActive() || now < animateUntil;
    spare += ms; lull = active ? 0 : lull + ms;
    // Focus's quiet view and battery saving keep their slower cadence.
    // Behind an open menu the island is scenery: drawn half as often, so the menu answers sooner.
    const covered = document.querySelector('.sheet:popover-open') ? 30 : 0;
    const interval = Math.max(covered, active ? gear.busy : Math.max(me.easy ? 30 : 0, lull > 2500 ? gear.rest : gear.busy));
    if (interval && !throttled) budget.reset();
    throttled = interval > 0;
    if (spare < interval) return;
    ms = spare; spare = 0;
    const dt = Math.min(ms / 1000, 0.1);
    if (!quiet.matches) { time += dt; dirty = true; }
    if (!inside) {
      idle = holding ? 0 : idle + ms / 1000; stay();
      if (held && idle > 3 && !near && !visiting && !sliding && !glide?.isActive() && camera.position.distanceTo(controls.target) < 20 && me.lost()) me.visit();
    }
    for (const fn of work) fn({ time, dt });
    const read = !recovering && due(ms / 1000), colors = edgeSample.poll();
    if (colors) me.edges(...colors);
    const shade = shadowDirty && now - lastShadow >= gear.shade * 1000;
    if (!dirty && !read && !shade) return;
    dirty = false;
    // Measure real elapsed time, including compositor/GPU backpressure, independently of GSAP's clock.
    if (lastFrame && !throttled && !quiet.matches) watch(now - lastFrame);
    lastFrame = now;
    if (shade) {
      lastShadow = now;
      shadowDirty = false;
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(inside?.scene ?? scene, view());
    misses = 0;
    if (checkBuffer && !gl.isContextLost()) {
      if (!gl.drawingBufferWidth || !gl.drawingBufferHeight || gl.getError() === gl.OUT_OF_MEMORY) {
        // Resizing the buffer once is cheaper than rebuilding an entire scene and all its textures.
        if (recovering) { misses = MOST_MISSES; throw new Error('3D drawing buffer could not be allocated'); }
        recovering = true;
        dress(selected); me.qualityChanged(gear); me.touch(true);
        return;
      }
      checkBuffer = false;
    }
    if (first && !gl.isContextLost() && renderer.info.render.calls > 0) {
      first = false;
      events.frame(gl.drawingBufferWidth, gl.drawingBufferHeight, renderer.getPixelRatio());
    }
    if (read && !recovering) { rest = 0; told = edgeSample.start(); }
  }
  /** Stay near the land, and above whatever stands under the camera. */
  function stay(): void {
    const c = controls.target, x = THREE.MathUtils.clamp(c.x, land.min.x, land.max.x), z = THREE.MathUtils.clamp(c.z, land.min.z, land.max.z);
    if (x !== c.x || z !== c.z) { camera.position.x += x - c.x; camera.position.z += z - c.z; c.x = x; c.z = z; }
    if (!glide?.isActive() && !visiting && !near) c.y += (0.8 - c.y) * 0.1;
    bounds(); controls.update();
    const low = me.floor(camera.position.x, camera.position.z);
    if (camera.position.y < low) { camera.position.y = low; camera.lookAt(c); dirty = true; }
  }
  const nap = (): void => {
    lastFrame = spare = 0;
    budget.reset();
    judged = performance.now() + SETTLE_MS;
    if (document.hidden || dozing) { edgeSample.discard(); gsap.ticker.sleep(); } else gsap.ticker.wake();
  };
  document.addEventListener('visibilitychange', nap, { signal });
  const relayout = (): void => layout();
  const watcher = new ResizeObserver(relayout); watcher.observe(above); watcher.observe(below);
  addEventListener('resize', relayout, { signal });
  // Register after Three's handlers so its restored renderer exists before touching GPU resources.
  function tellLoss(): void {
    if (contextLost || failed) return;
    contextLost = true; edgeSample.discard(); events.lost();
  }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); tellLoss(); }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    if (failed) return;
    try {
      contextLost = false; recovering = first = true;
      lastShadow = -Infinity;
      dress(selected); layout(); me.qualityChanged(gear); me.revived(); me.touch(true);
      events.restored(); nap();
    } catch (error) { failed = true; gsap.ticker.remove(draw); events.failed(error); }
  }, { signal });
  signal.addEventListener('abort', () => {
    failed = true; gsap.ticker.remove(draw); watcher.disconnect(); controls.dispose();
    glide?.kill(); shift?.kill(); edgeSample.discard(); renderer.dispose();
    if (!gl.isContextLost()) renderer.forceContextLoss();
  }, { once: true });

  const me: Stage = {
    scene, camera, renderer, floor: () => 1, tap: () => false, touching: () => false, stroke: () => {}, easy: false, revived: () => {}, edges: () => {}, qualityChanged: () => {}, lost: () => false, moved: () => {},
    hero: { x: 0, y: 1, z: 0, tilt: 0.3, turn: 0, high: 2.6, wide: 2.2 },
    doze(on) { dozing = on; nap(); },
    get held() { return held; },
    get idle() { return idle; },
    get view() { return view(); },
    get near() { return near && !visiting; },
    within(box, smooth) { if (box?.x === room?.x && box?.y === room?.y && box?.width === room?.width && box?.height === room?.height) return; room = box; const long = smooth ? 0.9 : 0; layout(long); if (near && !visiting) close(long); },
    keep() {
      const at = controls.target.clone(), from = camera.position.clone(), was = { near, visiting, held, touched };
      return () => { ({ near, visiting, held } = was); fly(at, from, 1.1); touched = was.touched; me.moved(visiting); };
    },
    enter(next) {
      if (next) glide?.kill();
      inside = next; fingers.clear(); hand = undefined; grip(); layout();
      dirty = shadowDirty = true; lastShadow = -Infinity;
    },
    slide(on) {
      sliding = on;
      controls.touches = on ? { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE } : { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
      controls.mouseButtons = on ? { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE } : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    },
    settle(on, smooth) { me.moved(false); near = on; visiting = false; if (on) close(smooth ? 1.9 : 0); else if (smooth) me.visit(); else { touched = false; aim(false); } },
    framing() { return inside?.framing() ?? { kind: 'island', target: controls.target.toArray(), eye: camera.position.toArray(), manual: visiting }; },
    setFraming(view) {
      if (view.kind === 'room') {
        if (!inside) return false;
        inside.setFraming(view);
      } else {
        if (inside) return false;
        visiting = view.manual ?? true;
        fly(new THREE.Vector3(...view.target), new THREE.Vector3(...view.eye), 0);
      }
      me.lively(); me.touch();
      return true;
    },
    visit(to) {
      me.moved(!!to);
      visiting = !!to;
      if (!to && near) { close(1.7); return; }
      if (!to) { held = false; fly(center.clone(), center.clone().addScaledVector(way, far)); touched = false; return; }
      const at = new THREE.Vector3(to.x, to.y, to.z), dir = new THREE.Vector3(way.x, to.tilt, way.z).normalize();
      // Narrow screens need to stand further back.
      fly(at, at.clone().addScaledVector(dir, to.away * Math.max(1, 0.72 * (freeH / freeW), 380 / freeH)));
    },
    bring(x, y, z) {
      const p = new THREE.Vector3(x, y, z), q = p.clone().project(camera), u = (q.x + 1) * W / 2, w = (1 - q.y) * H / 2, r = room ?? { x: 0, y: 0, width: W, height: H };
      if (glide?.isActive() || (u > r.x + 54 && u < r.x + r.width - 54 && w > r.y + 70 && w < r.y + r.height - 44)) return;
      fly(p, camera.position.clone().sub(controls.target).add(p), 0.7);
    },
    get still() { return quiet.matches; },
    frame(points, smooth) { fit = points; aim(smooth && !quiet.matches); },
    get home() { return !held && !visiting && !inside && !sliding && !glide?.isActive(); },
    picture(wide) {
      const out = document.createElement('canvas'), c = renderer.domElement;
      out.width = wide; out.height = Math.round((c.height / c.width) * wide);
      renderer.render(scene, view()); out.getContext('2d')!.drawImage(c, 0, 0, out.width, out.height);
      return out;
    },
    snap(box, wide) {
      const out = document.createElement('canvas'), ratio = renderer.getPixelRatio();
      out.width = wide; out.height = Math.round((box.height / box.width) * wide);
      // Drawn anew at the size of the picture, so a small phone still makes a sharp one. The screen is put back before anyone sees it.
      const c = view(), all = inside?.scene ?? scene;
      c.setViewOffset(W, H, left + box.x, top + box.y, box.width, box.height); c.updateProjectionMatrix();
      try {
        renderer.setDrawingBufferSize(out.width, out.height, 1);
        renderer.render(all, c); out.getContext('2d')!.drawImage(canvas, 0, 0, out.width, out.height);
      } finally {
        c.setViewOffset(W, H, left, top, W, H); c.updateProjectionMatrix();
        if (!gl.isContextLost()) { renderer.setDrawingBufferSize(W, H, ratio); renderer.render(all, c); }
      }
      return out;
    },
    portrait(wide, high) {
      const out = document.createElement('canvas'), ratio = renderer.getPixelRatio(), c = new THREE.PerspectiveCamera(30, wide / high, camera.near, camera.far), box = new THREE.Box3().setFromPoints(fit as THREE.Vector3[]), at = box.getCenter(new THREE.Vector3()).setY(1), p = new THREE.Vector3();
      out.width = wide; out.height = high;
      // From a little higher than the usual view, as close as the land allows, and shifted until it is in the middle.
      const dir = new THREE.Vector3(way.x, 0.52, way.z).normalize(), tan = Math.tan(THREE.MathUtils.degToRad(15));
      let d = 60;
      for (let i = 0; i < 12; i++) {
        c.position.copy(at).addScaledVector(dir, d); c.lookAt(at); c.updateMatrixWorld(); c.updateProjectionMatrix();
        let l = 9, r = -9, low = 9, top = -9;
        for (const q of fit) { p.copy(q).project(c); l = Math.min(l, p.x); r = Math.max(r, p.x); low = Math.min(low, p.y); top = Math.max(top, p.y); }
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(c.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion);
        at.addScaledVector(right, ((l + r) / 2) * d * tan * c.aspect).addScaledVector(up, ((low + top) / 2) * d * tan);
        d *= Math.max((r - l) / 2 / 0.92, (top - low) / 2 / 0.84);
      }
      // Near enough that the houses can be told apart. The far shores may be cut off.
      c.position.copy(at).addScaledVector(dir, d * 0.7); c.lookAt(at);
      try {
        renderer.setDrawingBufferSize(wide, high, 1); renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, c); out.getContext('2d')!.drawImage(canvas, 0, 0, wide, high);
      } finally {
        if (!gl.isContextLost()) { renderer.setDrawingBufferSize(W, H, ratio); renderer.render(inside?.scene ?? scene, view()); }
      }
      return out;
    },
    gear(l) { dress(l); me.qualityChanged(gear); }, get work() { return gear; }, lively() { animateUntil = performance.now() + 1500; },
    touch(shadows = false) { dirty = true; if (shadows) shadowDirty = true; },
    each(fn) { work.push(fn); },
  };
  gsap.ticker.add(draw);
  layout(); nap();
  return me;
}
