import gsap from 'gsap';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const FLATTEST = 1.29; // radians from straight up: the camera always stays well above the sea

export interface Frame { time: number; dt: number }
export interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  still: boolean;
  /** The circle the opening view should fit. */
  frame(center: THREE.Vector3, radius: number): void;
  /** Something moved: draw again, and redo the shadows if asked. */
  touch(shadows?: boolean): void;
  each(fn: (f: Frame) => void): void;
}

/** Renderer, camera and the frame loop. `panel` is the part of the screen the island must keep clear of. */
export function buildStage(canvas: HTMLCanvasElement, panel: HTMLElement): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Shadows are drawn again only when something on the island changes, not every frame.
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 1, 900), fog = new THREE.Fog('#fbeee0', 50, 200);
  scene.fog = fog;

  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.rotateSpeed = 0.6;
  controls.minPolarAngle = 0.45;
  controls.maxPolarAngle = FLATTEST;
  controls.dampingFactor = 0.07;
  let dirty = true, touched = false;
  controls.addEventListener('change', () => { dirty = true; });
  controls.addEventListener('start', () => { touched = true; });
  const calm = (): void => { controls.enableDamping = !quiet.matches; dirty = true; };
  quiet.addEventListener('change', calm); calm();

  let W = 0, H = 0, radius = 12;
  const center = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3(-0.34, 0.44, 1).normalize();
  function layout(): void {
    W = innerWidth; H = innerHeight;
    const box = panel.getBoundingClientRect(), under = box.width > W * 0.7;
    // The free part of the screen: above the timer on a phone held upright, right of it elsewhere.
    const x0 = under ? 0 : box.right, y1 = under ? box.top : H, y0 = under ? 58 : H * 0.14, freeW = W - x0, freeH = y1 - y0;
    camera.fov = under ? 44 : 38;
    camera.aspect = W / H;
    camera.setViewOffset(W, H, W / 2 - (x0 + freeW / 2), H / 2 - (y0 + freeH / 2), W, H);
    const unit = H / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    const fit = Math.max((radius * 2 * unit) / (freeW * 0.96), (radius * 1.5 * unit) / (freeH * 0.92));
    controls.minDistance = Math.min(14, fit * 0.6); controls.maxDistance = fit * 1.5;
    if (!touched) camera.position.copy(center).addScaledVector(way, fit);
    camera.updateProjectionMatrix();
    controls.target.copy(center);
    controls.update();
    renderer.setSize(W, H, false);
    dirty = true;
  }

  /* Phones that cannot keep up get fewer pixels. One step at a time, and only if the last step helped. */
  const steps = [Math.min(devicePixelRatio, 2), 1.5, 1.25, 1].filter((v, i, all) => i === 0 || v < all[0]!);
  let step = 0, count = 0, spent = 0, before = 0, settled = false;
  const setRatio = (): void => { renderer.setPixelRatio(steps[step]!); dirty = true; };
  setRatio();
  function watch(dt: number): void {
    if (settled || dt > 0.25) return;
    spent += dt; if (++count < 90) return;
    const mean = spent / count; count = spent = 0;
    if (before && mean > before * 0.92) { step--; settled = true; setRatio(); return; }
    if (mean < 1 / 50 || step === steps.length - 1) { before = 0; return; }
    before = mean; step++; setRatio();
  }

  const work: ((f: Frame) => void)[] = [];
  let time = 0;
  function draw(_: number, ms: number): void {
    if (document.hidden) return;
    const dt = Math.min(ms / 1000, 0.1);
    if (!quiet.matches) { time += dt; dirty = true; watch(ms / 1000); }
    controls.update();
    for (const fn of work) fn({ time, dt });
    if (!dirty) return;
    dirty = false;
    const far = camera.position.distanceTo(controls.target);
    fog.near = far + 22; fog.far = far + 190;
    renderer.render(scene, camera);
  }
  gsap.ticker.add(draw);
  const nap = (): void => { if (document.hidden) gsap.ticker.sleep(); else gsap.ticker.wake(); };
  document.addEventListener('visibilitychange', nap);
  new ResizeObserver(layout).observe(panel);
  addEventListener('resize', layout);
  layout(); nap();

  return {
    scene, camera, renderer,
    get still() { return quiet.matches; },
    frame(c, r) { center.copy(c); radius = r; layout(); },
    touch(shadows = false) { dirty = true; if (shadows) renderer.shadowMap.needsUpdate = true; },
    each(fn) { work.push(fn); },
  };
}
