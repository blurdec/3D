import * as THREE from 'three';
import type { Dye, GoodId } from '../goods';
import { dyeOf, goodsShapes } from '../world/goods';
import { toyMaterial } from '../world/toy';

/** One thing on a small round table, turning slowly. Drag to look around it. */
export interface Turntable { show(g: GoodId, c: Dye | undefined): void; stop(): void }
export async function buildTurntable(canvas: HTMLCanvasElement): Promise<Turntable> {
  const shapes = await goodsShapes(), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60), still = matchMedia('(prefers-reduced-motion: reduce)');
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true;
  const sun = new THREE.DirectionalLight('#fff1dc', 2.6); sun.position.set(-3, 6, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 14 });
  scene.add(new THREE.HemisphereLight('#ffffff', '#f3dcd2', 2.1), sun);
  const mesh = new THREE.InstancedMesh(new THREE.BufferGeometry(), toyMaterial(), 1), turning = new THREE.Group(), table = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 0.1, 64), new THREE.MeshStandardMaterial({ color: '#fff4e6', roughness: 0.9 }));
  mesh.setMatrixAt(0, new THREE.Matrix4()); mesh.setColorAt(0, new THREE.Color('#fff')); mesh.castShadow = mesh.receiveShadow = table.receiveShadow = true; mesh.frustumCulled = false; table.position.y = -0.05;
  turning.add(mesh, table); scene.add(turning);
  let on = true, speed = 0.45, from: number | undefined, then = performance.now(), W = 0, H = 0;
  canvas.onpointerdown = (e) => { from = e.clientX; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => { if (from === undefined) return; turning.rotation.y += (e.clientX - from) * 0.012; from = e.clientX; speed = 0; };
  canvas.onpointerup = canvas.onpointercancel = () => { from = undefined; speed = still.matches ? 0 : 0.45; };
  if (still.matches) speed = 0;
  function draw(now: number): void {
    if (!on) return;
    requestAnimationFrame(draw);
    const dt = Math.min((now - then) / 1000, 0.1); then = now; turning.rotation.y += speed * dt;
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) { W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(draw);
  return {
    show(g, c) {
      const shape = shapes.get(g)!, b = shape.boundingBox!, wide = Math.max(Math.hypot(b.max.x, b.max.z), Math.hypot(b.min.x, b.min.z), 0.4), r = wide * 1.08, high = b.max.y;
      if (mesh.geometry !== shape) { mesh.geometry = shape; turning.rotation.y = -0.42; }
      mesh.setColorAt(0, new THREE.Color(dyeOf(g, c))); mesh.instanceColor!.needsUpdate = true; table.scale.set(r, 1, r);
      const size = Math.max(high * 0.62, r * 0.92, 0.5), far = size / Math.tan(THREE.MathUtils.degToRad(13)) * 1.12;
      camera.position.set(0, high * 0.42 + far * 0.36, far * 0.93); camera.lookAt(0, high * 0.42, 0);
      const s = Math.max(high, r) * 1.6; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s }); sun.shadow.camera.updateProjectionMatrix();
    },
    stop() { on = false; mesh.material.dispose(); table.geometry.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
