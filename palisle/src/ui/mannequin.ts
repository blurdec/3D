import * as THREE from 'three';
import type { Species } from '../card';
import type { Slot } from '../clothes';
import type { Outfit } from '../wardrobe';
import { buildPal, type Pal } from '../world/pals';

/** One of the animals before the mirror, in what it wears. Drag to look around it. */
export interface Mannequin {
  readonly canvas: HTMLCanvasElement;
  show(who: Species, outfit: Outfit): void;
  /** Look at the part of it where this is worn. */
  look(slot: Slot): void;
  edit(drag?: (phase: 'start' | 'move' | 'end' | 'cancel', x: number, y: number) => void): void;
  /** It likes what it sees. */
  glad(): void;
  /** Off the screen again. It is kept for the next time. */
  stop(): void;
}
/** Which way it turns, what the camera looks at and from how far. */
const VIEWS: Readonly<Record<Slot, readonly [turn: number, high: number, far: number]>> = { head: [0.3, 0.76, 3.3], face: [0.12, 0.7, 2.75], neck: [0.18, 0.56, 2.75], body: [0.34, 0.5, 3.3], back: [2.7, 0.52, 3.5] };

/** Room for the faces at the left edge: one column, or two on a low screen, as #closet-folk in styles.css has them. */
const low = matchMedia('(max-height: 760px)');
/** The light behind it, as .mirror in styles.css has it. It is part of the picture: a coat only looks right on a canvas one cannot see through. */
function backdrop(): THREE.Texture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, n = (c.width = c.height = 256);
  g.fillStyle = '#e3eef8'; g.fillRect(0, 0, n, n); g.setTransform(n * 0.62, 0, 0, n * 0.7, n / 2, n * 0.62);
  const light = g.createRadialGradient(0, 0, 0, 0, 0, 1); light.addColorStop(0, '#fffdf8'); light.addColorStop(1, '#e3eef8'); g.fillStyle = light; g.fillRect(-1, -1, 2, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

let kept: ((failed: (e: unknown) => void) => Mannequin) | undefined;
/**
 * There is one mirror for the whole visit. The coats belong to the island as well, and they hold on to every renderer that
 * ever drew them, so a new one each time the closet opens would never be let go.
 */
export const mannequin = (failed: (e: unknown) => void): Mannequin => (kept ??= build())(failed);

function build(): (failed: (e: unknown) => void) => Mannequin {
  const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30), still = matchMedia('(prefers-reduced-motion: reduce)');
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true;
  const sun = new THREE.DirectionalLight('#fff1dc', 2.5); sun.position.set(-2, 4, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.8, bottom: -1, near: 1, far: 9 });
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.75, 0.05, 64), new THREE.MeshStandardMaterial({ color: '#fff7ec', roughness: 0.95 })), turning = new THREE.Group();
  rug.position.y = -0.025; rug.receiveShadow = true; turning.add(rug);
  scene.add(new THREE.HemisphereLight('#ffffff', '#f3dcd2', 2.2), sun, turning);
  scene.background = backdrop();
  let pal: Pal | undefined, want: Species | undefined, wearing: Outfit = {}, on = false, tick = 0, failed: (e: unknown) => void = () => {}, then = 0, W = 0, H = 0, from: number | undefined, own: number | undefined, next = 6;
  let [turn, high, far] = VIEWS.head, to = VIEWS.head;
  let drag: Parameters<Mannequin['edit']>[0], pointer: number | undefined, startX = 0, startY = 0;
  canvas.onpointerdown = (e) => {
    if (pointer !== undefined || e.button !== 0) return;
    pointer = e.pointerId; startX = from = e.clientX; startY = e.clientY;
    canvas.setPointerCapture(pointer); drag?.('start', 0, 0);
  };
  canvas.onpointermove = (e) => {
    if (pointer !== e.pointerId || from === undefined) return;
    if (drag) drag('move', e.clientX - startX, e.clientY - startY);
    else { own = (own ?? turn) + (e.clientX - from) * 0.012; turn = own; from = e.clientX; }
  };
  const finish = (e: PointerEvent): void => {
    if (pointer !== e.pointerId) return;
    pointer = from = undefined;
    drag?.(e.type === 'pointerup' ? 'end' : 'cancel', e.clientX - startX, e.clientY - startY);
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = finish;
  function draw(now: number): void {
    if (!on) return;
    tick = requestAnimationFrame(draw);
    const dt = Math.min((now - then) / 1000, 0.1), ease = still.matches ? 1 : 1 - Math.exp(-dt * 7); then = now;
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) { W = canvas.clientWidth; H = canvas.clientHeight; if (W && H) { renderer.setSize(W, H, false); camera.aspect = W / H; camera.setViewOffset(W, H, low.matches ? -36 : -20, 0, W, H); } }
    if (!W || !H) return;
    turn += ((own ?? to[0]) - turn) * ease; high += (to[1] - high) * ease; far += (to[2] - far) * ease;
    // Tall hats and long ears stay in the picture.
    turning.rotation.y = turn; camera.position.set(0, high + 0.34 * (far / 3), far); camera.lookAt(0, high, 0);
    if (pal && !still.matches) {
      next -= dt;
      if (pal.done || (pal.doing === 'Idle' && next < 0)) { pal.play(pal.doing === 'Idle' && Math.random() < 0.4 ? 'Waving' : 'Idle'); next = 7 + Math.random() * 5; }
      pal.move(dt);
    }
    renderer.render(scene, camera); canvas.style.visibility = '';
  }
  const it: Mannequin = {
    canvas,
    show(who, outfit) {
      wearing = outfit;
      if (want === who) { pal?.dress(outfit); return; }
      want = who;
      // Nobody has looked at the mirror yet, so the one of last time need not wait in it.
      if (pal && canvas.style.visibility) { turning.remove(pal.group); pal = undefined; }
      buildPal(who).then((fresh) => {
        if (want !== who) return;
        // The one before stays until this one is dressed.
        fresh.dress(wearing, () => { if (want !== who || pal === fresh) return; if (pal) turning.remove(pal.group); pal = fresh; fresh.play('Idle', 0); fresh.move(0.2); turning.add(fresh.group); });
        if (!pal && !Object.keys(wearing).length) { pal = fresh; fresh.move(0.2); turning.add(fresh.group); }
      }, (e: unknown) => { if (want === who) { want = undefined; if (on) failed(e); } });
    },
    look(slot) { to = VIEWS[slot]; own = undefined; },
    edit(next) { drag = next; },
    glad() { if (!still.matches) { pal?.bliss(1.4); pal?.play('Celebrating', 0.2); } },
    stop() { drag = pointer = from = undefined; on = false; cancelAnimationFrame(tick); canvas.remove(); renderer.setSize(1, 1, false); W = H = 0; },
  };
  return (f) => {
    failed = f; cancelAnimationFrame(tick); own = from = undefined; next = 6; then = performance.now(); on = true;
    // Black until something is drawn on it.
    canvas.style.visibility = 'hidden'; tick = requestAnimationFrame(draw); return it;
  };
}
