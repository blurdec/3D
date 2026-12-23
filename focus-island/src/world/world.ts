import gsap from 'gsap';
import * as THREE from 'three';
import { allLands, UNLOCKS, type Island } from '../island';
import { buildBridge, buildHouse, buildLighthouse, type Building } from './buildings';
import { buildBurst } from './burst';
import { buildLand } from './land';
import { height, ISLET, MAIN, outline, WATERLINE, WING } from './layout';
import { buildProps } from './props';
import { buildSapling } from './sapling';
import { buildClouds, buildSky } from './sky';
import { buildStage } from './stage';
import { buildWater } from './water';

const DEEP = 5; // how far under the sea the new land starts

export interface World {
  /** Show this island. Anything it did not have before springs up. */
  update(next: Island): void;
}

/**
 * The scene. `growth` tells how far the current focus round has come, 0 to 1. `opening` is the island
 * as it was last seen, so a round that ended while the page was closed still gets its moment.
 */
export function createWorld(canvas: HTMLCanvasElement, panel: HTMLElement, growth: () => number, opening: Island): World {
  const stage = buildStage(canvas, panel), { scene, camera } = stage;
  const sky = buildSky(), clouds = buildClouds(), water = buildWater(), sapling = buildSapling(), burst = buildBurst();
  const wing = buildLand(WING);
  let up = 0; // how far the new land has risen, 0 to 1
  const ground = (x: number, z: number): number => Math.max(height(MAIN, x, z), up ? height(WING, x, z) - (1 - up) * DEEP : -Infinity);
  const props = buildProps(ground);
  scene.add(sky.mesh, clouds.mesh, water.mesh, buildLand(MAIN), buildLand(ISLET), wing, sapling.group, props.group, burst.mesh);
  scene.fog!.color = sky.low;
  sapling.group.scale.setScalar(1.5);

  const sun = new THREE.DirectionalLight('#fff1dc', 2.1), fill = new THREE.HemisphereLight('#e3f3ff', '#f4e6d0', 1.75);
  sun.position.set(-14, 24, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
  sun.shadow.radius = 3; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 1, far: 80 });
  scene.add(sun, sun.target, fill);

  const shadows = (): void => stage.touch(true);
  function setWing(v: number): void {
    up = v;
    wing.visible = v > 0;
    wing.position.y = -(1 - v) * DEEP;
    water.shores([{ land: MAIN, up: 1 }, { land: ISLET, up: 1 }, ...(v ? [{ land: WING, up: v }] : [])]);
    props.poseAll();
    sapling.group.position.set(0, ground(0, 0) - 0.05, 0);
    shadows();
  }

  const make: Record<string, () => Building> = { house: buildHouse, bridge: buildBridge, lighthouse: buildLighthouse }, built = new Map<string, Building>();
  function frame(rounds: number, smooth: boolean): void {
    stage.frame(allLands(rounds).flatMap((l) => {
      const rim = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, d = outline(l, a) * WATERLINE; return new THREE.Vector3(l.x + Math.cos(a) * d, 0, l.z + Math.sin(a) * d); });
      return [...rim, new THREE.Vector3(l.x, l === ISLET ? 6.2 : 3.4, l.z)];
    }), smooth);
  }

  let shown: Island | undefined, want = opening;
  function sync(): void {
    const next = want, before = shown;
    shown = next;
    const same = before && next.items.length >= before.items.length && before.seed === next.seed, lively = !!same && !stage.still;
    if (next.items !== before?.items) {
      props.reset(next.items);
      if (lively) next.items.forEach((item, i) => {
        const old = before.items[i];
        if (old && old.grown === item.grown) return;
        const s = { v: old ? 0.8 : 0 }, late = Math.max(0, i - before.items.length) * 0.13;
        props.pose(i, s.v);
        gsap.to(s, { v: 1, duration: 1.25, delay: 0.15 + late, ease: 'elastic.out(1, 0.55)', onStart: () => burst.at(item.x, ground(item.x, item.z), item.z), onUpdate: () => { props.pose(i, s.v); shadows(); } });
      });
    }
    for (const u of UNLOCKS) {
      const has = next.rounds >= u.at;
      if (u.id === 'wing') {
        if (has === up > 0) continue;
        if (has && lively) { const s = { v: 0.001 }; gsap.to(s, { v: 1, duration: 3.4, delay: 0.9, ease: 'power2.out', onUpdate: () => setWing(s.v) }); } else setWing(has ? 1 : 0);
        frame(next.rounds, lively);
      } else if (has && !built.has(u.id)) {
        const b = make[u.id]!();
        built.set(u.id, b); scene.add(b.group);
        if (lively) { b.group.visible = false; gsap.delayedCall(0.9, () => { b.group.visible = true; b.rise(shadows); }); }
      } else if (!has && built.has(u.id)) { scene.remove(built.get(u.id)!.group); built.delete(u.id); }
    }
    shadows();
  }

  setWing(opening.rounds >= 40 ? 1 : 0);
  frame(opening.rounds, false);
  let grown = -1, shaded = -1;
  stage.each(({ time, dt }) => {
    // Frames stop while the page is hidden, so whatever was earned then springs up when you come back.
    if (want !== shown) sync();
    water.time.value = props.time.value = time;
    clouds.drift(time, camera);
    sapling.sway(time);
    sky.mesh.position.copy(camera.position);
    const target = growth(), next = grown < 0 || stage.still ? target : grown + (target - grown) * (1 - Math.exp(-dt * 3));
    if (Math.abs(next - grown) > 0.0002) { grown = next; sapling.grow(grown); stage.touch(); }
    if (Math.abs(grown - shaded) > 0.006) { shaded = grown; shadows(); }
  });
  return { update(next) { want = next; } };
}
