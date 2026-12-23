import * as THREE from 'three';
import { buildLand } from './land';
import { ground, ISLET, MAIN } from './layout';
import { buildSapling } from './sapling';
import { buildClouds, buildSky } from './sky';
import { buildStage } from './stage';
import { buildWater } from './water';

/** The island. `growth` tells how far the current focus round has come, 0 to 1. */
export function createWorld(canvas: HTMLCanvasElement, panel: HTMLElement, growth: () => number): void {
  const stage = buildStage(canvas, panel), { scene, camera } = stage;
  const sky = buildSky(), clouds = buildClouds(), water = buildWater(), sapling = buildSapling();
  scene.add(sky.mesh, clouds.mesh, water.mesh, buildLand(MAIN), buildLand(ISLET), sapling.group);
  scene.fog!.color = sky.low;
  water.shores([{ land: MAIN, up: 1 }, { land: ISLET, up: 1 }]);
  sapling.group.position.set(0, ground([MAIN], 0, 0) - 0.05, 0);
  sapling.group.scale.setScalar(1.5);

  const sun = new THREE.DirectionalLight('#fff1dc', 2.1), fill = new THREE.HemisphereLight('#e3f3ff', '#f4e6d0', 1.75);
  sun.position.set(-14, 24, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
  sun.shadow.radius = 3; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
  scene.add(sun, sun.target, fill);

  let shown = -1, shaded = -1;
  stage.each(({ time, dt }) => {
    water.time.value = time;
    clouds.drift(time, camera);
    sapling.sway(time);
    sky.mesh.position.copy(camera.position);
    const want = growth(), next = shown < 0 || stage.still ? want : shown + (want - shown) * (1 - Math.exp(-dt * 3));
    if (Math.abs(next - shown) > 0.0002) { shown = next; sapling.grow(shown); stage.touch(); }
    if (Math.abs(shown - shaded) > 0.006) { shaded = shown; stage.touch(true); }
  });
  stage.frame(new THREE.Vector3(1.2, 0.8, -0.5), 11.6);
  stage.touch(true);
}
