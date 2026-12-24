import gsap from 'gsap';
import * as THREE from 'three';
import type { Island } from '../island';
import { buildBurst } from './burst';
import { bridge, house, lighthouse, pier, type Mark } from './home';
import { castleAt, fromTown, height, inland, KEEP_Y, LOTS, SPECIAL, stageAt, townAt, type Built } from './layout';
import { buildLighting } from './lighting';
import { clockTower, library, pond, sails, watermill, windmill } from './marks';
import { buildOcean } from './ocean';
import { buildPet, type Mood, type Pet } from './pet';
import { CAT, PLACES, type Place } from './places';
import { buildProps } from './props';
import { makeNoise, phone, shared } from './shared';
import { buildSky } from './sky';
import { buildStage } from './stage';
import { buildStains } from './stains';
import { BOX, buildTerrain } from './terrain';
import { buildVillage } from './village';

export interface World {
  /** Show this island. Anything it did not have before springs up. */
  update(next: Island): void;
  /** Fly to a place, or back to the view of everything. */
  visit(place?: Place): void;
  /** The cat jumps for joy. */
  cheer(): void;
}
export interface Ways {
  /** How far the current focus round has come, 0 to 1. */
  growth(): number;
  /** The time of day, 0 to 24. */
  hour(): number;
  mood(): Mood;
  /** What the cat says when someone taps it. */
  talk(): string;
  /** Someone tapped a place. */
  visited(place: Place): void;
}

/** Points along the waterline of the land at a stage. */
function shore(stage: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [], STEP = 2.5;
  for (let x = BOX.x0; x < BOX.x1; x += STEP) for (let z = BOX.z0; z < BOX.z1; z += STEP) {
    if (inland(stage, x, z) > 0 && [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]].some(([a, b]) => inland(stage, x + a!, z + b!) <= 0)) out.push(new THREE.Vector3(x, 0, z));
  }
  return out;
}

/**
 * The scene. `opening` is the island as it was last seen, so a round that ended while the page was
 * closed still gets its moment.
 */
export function createWorld(canvas: HTMLCanvasElement, around: readonly [above: HTMLElement, below: HTMLElement], bubble: HTMLElement, { growth, hour, mood, talk, visited }: Ways, opening: Island): World {
  shared.noise.value = makeNoise();
  const stains = buildStains(), stage = buildStage(canvas, around), { scene, camera, renderer } = stage;
  const sky = buildSky(), ocean = buildOcean(), terrain = buildTerrain(), village = buildVillage(), props = buildProps(terrain.ground), burst = buildBurst(), lighting = buildLighting(scene, renderer, sky, ocean);
  scene.add(sky.mesh, ocean.mesh, terrain.mesh, props.group, village.group, burst.mesh);
  const shadows = (): void => stage.touch(true);

  /* Land and lanes. */
  let land = stageAt(opening.rounds), rising: gsap.core.Timeline | undefined;
  function settle(from: number, to: number, t: number, paved: number): void { terrain.blend(from, to, t); ocean.blend(from, to, t); props.land(from, to, t); village.land(from, to, paved); shadows(); }
  function frame(rounds: number, smooth: boolean): void {
    const s = stageAt(rounds), rim = shore(s), up = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z), tops = [up(0, 5, 0)];
    if (rounds >= 20) tops.push(up(19.4, 8.4, -9));
    if (s) for (const [u, v] of [[-14, 21], [14, 21], [-14, 8], [14, 8]] as const) { const [x, z] = fromTown(u, v); tops.push(up(x, 5, z)); }
    if (s > 1) { const [x, z] = fromTown(SPECIAL.castle.u, SPECIAL.castle.v); tops.push(up(x, KEEP_Y + 2 + castleAt(rounds) * 0.85, z)); }
    stage.frame([...rim, ...tops], smooth);
    lighting.cover([...rim, ...tops.map((p) => p.clone().setY(p.y + 2)), ...(s > 1 ? rim.map((p) => p.clone().multiplyScalar(0.9).setY(12)) : [])]);
  }

  /* Large things, each made when it is first needed. */
  const MARKS: { at: number; make(): Mark }[] = [
    { at: 5, make: house }, { at: 10, make: () => bridge((x, z) => height(0, x, z)) }, { at: 20, make: () => lighthouse((x, z) => height(0, x, z)) }, { at: 55, make: pier }, { at: 55, make: sails },
    { at: 70, make: clockTower }, { at: 85, make: library }, { at: 100, make: pond }, { at: 120, make: windmill }, { at: 150, make: watermill },
  ];
  const built = new Map<(typeof MARKS)[number], Mark>();
  /* Houses: how far each has risen. */
  let blocks: { b: Built; v: number }[] = [];

  let shown: Island | undefined, want = opening;
  function sync(): void {
    const next = want, before = shown;
    shown = next;
    const same = before && next.items.length >= before.items.length && before.seed === next.seed && next.rounds >= before.rounds, lively = !!same && !stage.still;
    if (before && next.rounds === before.rounds && next.items === before.items) return;
    const to = stageAt(next.rounds);
    let wait = 0; // new land first, then what stands on it
    if (to !== land || !before) {
      const from = land;
      land = to; rising?.kill(); frame(next.rounds, lively);
      if (lively && to > from) {
        const s = { land: 0, paved: 0 }, show = (): void => settle(from, to, s.land, s.paved);
        rising = gsap.timeline({ delay: 0.8, onUpdate: show }).to(s, { land: 1, duration: 4.2, ease: 'power2.inOut' }).to(s, { paved: 1, duration: 2.6, ease: 'power1.inOut' }, '-=0.6');
        show(); wait = 6.4;
        gsap.delayedCall(4.4, () => { if (shown) stains.paint(shown, land); });
      } else settle(to, to, 1, 1);
    } else if (stageAt(before.rounds) && castleAt(before.rounds) !== castleAt(next.rounds)) frame(next.rounds, lively);
    if (next.items !== before?.items) {
      props.reset(next.items);
      if (lively) next.items.forEach((item, i) => {
        const old = before.items[i];
        if (old && old.grown === item.grown) return;
        const s = { v: old ? 0.8 : 0 }, late = Math.max(0, i - before.items.length) * 0.13;
        props.pose(i, s.v);
        gsap.to(s, { v: 1, duration: 1.25, delay: 0.15 + late, ease: 'elastic.out(1, 0.55)', onStart: () => burst.at(item.x, terrain.ground(item.x, item.z), item.z), onUpdate: () => { if (shown?.items[i]) props.pose(i, s.v); shadows(); } });
      });
    }
    props.stones(next.rounds >= 10 ? 17 : next.rounds >= 5 ? 9 : 0);
    stains.paint(next, wait ? stageAt(before!.rounds) : to);
    for (const m of MARKS) {
      const has = next.rounds >= m.at;
      if (has && !built.has(m)) {
        const b = m.make(); built.set(m, b); scene.add(b.group);
        if (lively) { b.group.visible = false; b.group.scale.set(0.9, 0.01, 0.9); gsap.to(b.group.scale, { x: 1, y: 1, z: 1, duration: 1.7, delay: 0.7 + wait, ease: 'elastic.out(1, 0.7)', onStart: () => { b.group.visible = true; }, onUpdate: shadows }); }
      } else if (!has && built.has(m)) { scene.remove(built.get(m)!.group); built.delete(m); }
    }
    if (lively && castleAt(next.rounds) > castleAt(before.rounds)) {
      const s = { v: 0 }, show = (): void => { village.castle(next.rounds, s.v); shadows(); };
      show(); gsap.to(s, { v: 1, duration: 2.6, delay: 0.7 + wait, ease: 'power3.out', onUpdate: show });
    } else village.castle(next.rounds, 1);
    const town = townAt(next.rounds);
    if (!lively) { blocks = town.map((b) => ({ b, v: 1 })); village.buildings(blocks); } else {
      const was = new Map(blocks.map((x) => [x.b.lot, x])), fresh: { b: Built; v: number }[] = [];
      blocks = town.map((b) => { const old = was.get(b.lot); if (old && old.b.tier === b.tier) return old; const x = { b, v: 0 }; fresh.push(x); return x; });
      // A small building sinks away before the larger one takes its place.
      const going = fresh.flatMap((x) => { const old = was.get(x.b.lot); return old ? [old] : []; }), show = (): void => { village.buildings([...blocks, ...going.filter((g) => g.v > 0)]); shadows(); };
      for (const g of going) gsap.to(g, { v: 0, duration: 0.5, delay: 0.3 + wait, ease: 'power2.in', onUpdate: show });
      fresh.forEach((x, i) => gsap.to(x, { v: 1, duration: 1.8, delay: 0.75 + wait + i * 0.12, ease: 'back.out(1.25)', onUpdate: show, onStart: () => { const l = LOTS[x.b.lot]!, [px, pz] = fromTown(l.u, l.v); burst.at(px, l.y, pz); } }));
      show();
    }
    shadows();
  }

  /* The cat, and what can be tapped. */
  const spot = new THREE.Group(), above = new THREE.Vector3(), ball = new THREE.Sphere();
  let pet: Pet | undefined;
  spot.position.set(CAT.x, height(0, CAT.x, CAT.z) + 0.01, CAT.z); spot.rotation.y = -0.3; spot.scale.setScalar(1.15); scene.add(spot);
  buildPet(() => stage.touch(), () => stage.still).then((p) => { pet = p; spot.add(p.group); shadows(); stage.touch(); }, (e: unknown) => console.error(e));
  let hush = 0;
  stage.tap = (ray) => {
    if (pet && ray.intersectsSphere(ball.set(above.copy(spot.position).setY(spot.position.y + 0.4), 0.52))) {
      pet.hop(); bubble.textContent = talk(); bubble.classList.add('on');
      clearTimeout(hush); hush = window.setTimeout(() => bubble.classList.remove('on'), 4200);
      stage.touch();
      return true;
    }
    const near = PLACES.filter((p) => p.at > 0 && (shown?.rounds ?? 0) >= p.at && ray.intersectsSphere(ball.set(above.set(p.x, p.y, p.z), p.r))).sort((a, b) => ray.origin.distanceTo(above.set(a.x, a.y, a.z)) - ray.origin.distanceTo(ball.center.set(b.x, b.y, b.z)))[0];
    if (!near) return false;
    stage.visit(near); visited(near);
    return true;
  };
  /** Keep the speech bubble over the cat's head. */
  function follow(): void {
    if (!bubble.classList.contains('on')) return;
    above.copy(spot.position).setY(spot.position.y + 0.95).project(camera);
    bubble.style.transform = `translate(${((above.x + 1) / 2) * innerWidth}px, ${((1 - above.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
  }

  stage.floor = (x, z) => Math.max(terrain.ground(x, z), 0) + 0.9 + (land ? village.roof(x, z) : 0);
  sync();
  let grown = -1, shaded = -1, lit = -1;
  stage.each(({ time, dt }) => {
    // Frames stop while the page is hidden, so whatever was earned then springs up when you come back.
    if (want !== shown) sync();
    shared.time.value = time;
    for (const m of built.values()) m.move?.(time, hour());
    pet?.move(time, mood(), camera.position); follow(); village.watch(camera, phone ? 1.5 : 1);
    // The sun moves slowly: once every half minute is plenty.
    if (Math.abs(hour() - lit) > 0.008) { lit = hour(); lighting.set(lit); shadows(); }
    sky.mesh.position.copy(camera.position);
    const target = growth(), next = grown < 0 || stage.still ? target : grown + (target - grown) * (1 - Math.exp(-dt * 3));
    if (Math.abs(next - grown) > 0.0002) { grown = next; props.tree(grown); stage.touch(); }
    if (Math.abs(grown - shaded) > 0.006) { shaded = grown; shadows(); }
  });
  return { update(next) { want = next; }, visit: stage.visit, cheer: () => pet?.hop(3) };
}
