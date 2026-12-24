import * as THREE from 'three';
import { lightAt, lightFrom } from '../daylight';
import { CAT, height } from './layout';
import type { Ocean } from './ocean';
import { phone, shared } from './shared';
import type { Sky } from './sky';

export interface Lighting {
  /** Everything that must cast and catch shadows. */
  cover(points: readonly THREE.Vector3[]): void;
  set(hour: number): void;
  /** Make the light again after the graphics card lost it. */
  forget(): void;
}

/** The sun or moon, the light of the sky, and the haze, all from the hour of the day. */
export function buildLighting(scene: THREE.Scene, renderer: THREE.WebGLRenderer, sky: Sky, ocean: Ocean): Lighting {
  const sun = new THREE.DirectionalLight(), fog = new THREE.Fog('#fff', 100, 440), cam = sun.shadow.camera;
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(phone ? 2048 : 4096);
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2;
  scene.add(sun, sun.target); scene.fog = fog;
  ocean.fog.near.value = fog.near; ocean.fog.far.value = fog.far;

  /** The lantern on the rug. At night it is what lights the companion's face. */
  const lantern = new THREE.PointLight('#ffbe78', 0, 9, 1.5);
  lantern.position.set(CAT.x + 0.62, height(0, CAT.x, CAT.z) + 1.05, CAT.z + 1.25); scene.add(lantern);

  let points: readonly THREE.Vector3[] = [], baked = -9;
  const turn = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  /** The shadow picture is just large enough for the land, seen from the sun. */
  function fit(): void {
    if (!points.length) return;
    const mid = new THREE.Box3().setFromPoints(points as THREE.Vector3[]).getCenter(sun.target.position), box = new THREE.Box3();
    sun.position.copy(mid).addScaledVector(shared.sunDir.value, 160);
    turn.lookAt(sun.position, mid, up).extractBasis(x, y, z);
    for (const p of points) { v.subVectors(p, mid); box.expandByPoint(new THREE.Vector3(v.dot(x), v.dot(y), v.dot(z))); }
    cam.left = box.min.x - 2; cam.right = box.max.x + 2; cam.bottom = box.min.y - 2; cam.top = box.max.y + 2; cam.near = 160 - box.max.z - 4; cam.far = 160 - box.min.z + 6;
    // As wide as one dot of the shadow picture, or the ground would be covered in the shadows of its own dots.
    sun.shadow.normalBias = Math.max(0.03, ((cam.right - cam.left) / sun.shadow.mapSize.x) * 1.5);
    cam.updateProjectionMatrix();
  }
  return {
    forget() { baked = -9; sky.forget(); },
    cover(next) { points = next; fit(); },
    set(hour) {
      const l = lightAt(hour), put = (to: THREE.Color, [r, g, b]: readonly [number, number, number]): THREE.Color => to.setRGB(r, g, b, THREE.SRGBColorSpace);
      shared.sunDir.value.set(...lightFrom(hour));
      put(shared.sunColor.value, l.sun); put(shared.top.value, l.top); put(shared.low.value, l.low); put(shared.cloud.value, l.cloud);
      put(ocean.colors.shallow, l.shallow); put(ocean.colors.deep, l.deep); put(fog.color, l.low);
      shared.sunPower.value = l.sunPower; shared.glow.value = l.glow; shared.awake.value = l.awake;
      sun.color.copy(shared.sunColor.value); sun.intensity = l.sunPower; lantern.intensity = l.glow * 5.5;
      scene.environmentIntensity = l.fillPower;
      sky.stars.opacity = Math.max(0, l.glow * 1.3 - 0.35); 
      fit();
      // Baking the sky into light takes a few milliseconds, so only when it looks different.
      if (Math.abs(hour - baked) > 0.12) { baked = hour; scene.environment = sky.light(renderer); }
    },
  };
}
