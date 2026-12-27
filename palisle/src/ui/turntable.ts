import * as THREE from 'three';
import { isShape, type FindShape } from '../finds';
import type { Dye, GoodId } from '../goods';
import { dyeOf } from '../world/goods';
import { shapesOf } from '../world/shapes';
import { toyMaterial } from '../world/toy';

/** One thing on a small round table, turning slowly. Drag to look around it. */
export interface Turntable { readonly canvas: HTMLCanvasElement; show(g: GoodId | FindShape, c: Dye | undefined): void; stop(): void }
let kept: ((failed: (e: unknown) => void) => Turntable) | undefined;
/** There is one table for the whole visit, as with the mirror: the shapes on it belong to the island and never let go of a renderer that drew them. */
export const turntable = (failed: (e: unknown) => void): Turntable => (kept ??= build())(failed);

function build(): (failed: (e: unknown) => void) => Turntable {
  const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60), still = matchMedia('(prefers-reduced-motion: reduce)');
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true;
  const sun = new THREE.DirectionalLight('#fff1dc', 2.6); sun.position.set(-3, 6, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 14 });
  scene.add(new THREE.HemisphereLight('#ffffff', '#f3dcd2', 2.1), sun);
  const mesh = new THREE.InstancedMesh(new THREE.BufferGeometry(), toyMaterial(0, false, false), 1), turning = new THREE.Group(), table = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 0.1, 64), new THREE.MeshStandardMaterial({ color: '#fff4e6', roughness: 0.9 }));
  mesh.setMatrixAt(0, new THREE.Matrix4()); mesh.setColorAt(0, new THREE.Color('#fff')); mesh.castShadow = mesh.receiveShadow = table.receiveShadow = true; mesh.frustumCulled = false; table.position.y = -0.05;
  turning.add(mesh, table); scene.add(turning);
  let want: GoodId | FindShape | undefined, on: object | undefined, tick = 0, speed = 0.45, from: number | undefined, then = 0, W = 0, H = 0;
  canvas.onpointerdown = (e) => { from = e.clientX; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => { if (from === undefined) return; turning.rotation.y += (e.clientX - from) * 0.012; from = e.clientX; speed = 0; };
  canvas.onpointerup = canvas.onpointercancel = () => { from = undefined; speed = still.matches ? 0 : 0.45; };
  function draw(now: number): void {
    if (!on) return;
    tick = requestAnimationFrame(draw);
    const dt = Math.min((now - then) / 1000, 0.1); then = now; turning.rotation.y += speed * dt;
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) { W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
    renderer.render(scene, camera); canvas.style.visibility = '';
  }
  return (failed) => {
    // Whoever took it last has it: a window that closes later does not stop it for another.
    const mine = (on = {}); cancelAnimationFrame(tick); want = from = undefined; speed = still.matches ? 0 : 0.45; mesh.visible = false; then = performance.now(); canvas.style.visibility = 'hidden'; tick = requestAnimationFrame(draw);
    return {
    canvas,
    show(g, c) { if (on !== mine) return; want = g; shapesOf(g).then((known) => { if (on === mine && want === g) lay(known.get(g)!, isShape(g) ? '#ffffff' : dyeOf(g, c), g.startsWith('fly_')); }, failed); },
    stop() { if (on !== mine) return; on = undefined; cancelAnimationFrame(tick); canvas.remove(); renderer.setSize(1, 1, false); W = H = 0; },
    };
  };
  /** A butterfly lies flat in its own file, so it is tipped up to show its wings. */
  function lay(shape: THREE.BufferGeometry, tone: string, tipped: boolean): void {
      mesh.visible = true; mesh.rotation.x = tipped ? 0.95 : 0; mesh.position.y = 0;
      const b = tipped ? shape.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().makeRotationX(0.95)) : shape.boundingBox!;
      if (tipped) { const up = 0.06 - b.min.y; mesh.position.y = up; b.translate(new THREE.Vector3(0, up, 0)); }
      const wide = Math.max(Math.hypot(b.max.x, b.max.z), Math.hypot(b.min.x, b.min.z), 0.4), r = wide * 1.08, high = b.max.y;
      if (mesh.geometry !== shape) { mesh.geometry = shape; turning.rotation.y = -0.42; }
      mesh.setColorAt(0, new THREE.Color(tone)); mesh.instanceColor!.needsUpdate = true; table.scale.setScalar(r); table.position.y = -0.05 * r;
      const size = Math.max(high * 0.62, r * 0.92, 0.5), far = size / Math.tan(THREE.MathUtils.degToRad(13)) * 1.12;
      camera.position.set(0, high * 0.42 + far * 0.36, far * 0.93); camera.lookAt(0, high * 0.42, 0);
      const s = Math.max(high, r) * 1.6; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s }); sun.shadow.camera.updateProjectionMatrix();
  }
}
