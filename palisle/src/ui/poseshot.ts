/* One of the animals in the clothes it wears now, as a picture with a clear background. Needs 3D; without it the cards use photos. */
import * as THREE from 'three';
import type { Pose, Species } from '../card';
import type { Outfit } from '../wardrobe';
import { buildPal, type Clip } from '../world/pals';

/** The clip, the moment in it, and which way the animal turns. */
const DOES: Record<Pose, readonly [clip: Clip, at: number, turn: number]> = { smile: ['Idle', 0.6, 0.12], wave: ['Waving', 0.9, 0.1], read: ['Reading', 1.2, 0.42], write: ['Writing', 1.2, 0.42], sleep: ['Sleeping', 1, 0.5], cheer: ['Celebrating', 0.55, 0.12], snack: ['Snacking', 1.1, 0.34] };
const N = 900;

/** Drawn on black and on white: what differs is what one can see through. A coat only looks right on a canvas that is not clear itself. */
export async function poseshot(who: Species, outfit: Outfit, pose: Pose): Promise<string> {
  const [clip, at, turn] = DOES[pose], pal = await buildPal(who), canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-0.86, 0.86, 0.86, -0.86, 0.1, 30);
  try {
    await new Promise<void>((done) => { if (Object.keys(outfit).length) pal.dress(outfit, done); else done(); setTimeout(done, 8000); });
    renderer.setPixelRatio(1); renderer.setSize(N, N, false); renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true;
    const sun = new THREE.DirectionalLight('#fff1dc', 2.5); sun.position.set(-2, 4, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.8, bottom: -1, near: 1, far: 9 });
    const stand = new THREE.Group(); stand.rotation.y = turn; stand.add(pal.group);
    scene.add(new THREE.HemisphereLight('#ffffff', '#f3dcd2', 2.2), sun, stand);
    // A step before the moment and one onto it, so nothing blinks right then.
    pal.play(clip, 0); pal.move(Math.max(0.01, at - 0.2)); pal.move(0.2);
    camera.position.set(0, 1.35, 4); camera.lookAt(0, 0.62, 0);
    const read = (c: string): Uint8ClampedArray => { scene.background = new THREE.Color(c); renderer.render(scene, camera); const flat = document.createElement('canvas'); flat.width = flat.height = N; const g = flat.getContext('2d', { willReadFrequently: true })!; g.drawImage(canvas, 0, 0); return g.getImageData(0, 0, N, N).data; };
    const dark = read('#000000'), light = read('#ffffff'), out = new ImageData(N, N);
    let l = N, r = 0, t = N, b = 0;
    for (let i = 0; i < dark.length; i += 4) {
      const a = 1 - Math.max(0, light[i]! - dark[i]!, light[i + 1]! - dark[i + 1]!, light[i + 2]! - dark[i + 2]!) / 255;
      if (a < 0.02) continue;
      for (let k = 0; k < 3; k++) out.data[i + k] = dark[i + k]! / a;
      out.data[i + 3] = a * 255;
      if (a > 0.1) { const x = (i / 4) % N, y = Math.floor(i / 4 / N); l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    }
    if (r <= l || b <= t) throw new Error('nothing drawn');
    const all = document.createElement('canvas'); all.width = all.height = N; all.getContext('2d')!.putImageData(out, 0, 0);
    const cut = document.createElement('canvas'); cut.width = r - l + 1; cut.height = b - t + 1; cut.getContext('2d')!.drawImage(all, -l, -t);
    return cut.toDataURL('image/png');
  } finally { renderer.dispose(); renderer.forceContextLoss(); }
}
