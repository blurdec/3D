import gsap from 'gsap';
import * as THREE from 'three';
import natureFile from '../assets/3d/nature.glb?url';
import type { Species } from '../card';
import type { Island } from '../island';
import type { Wear } from '../pal';
import type { Temper } from '../temper';
import type { Clip } from './pals';
import { buildBuddy, type Mood } from './buddy';
import { buildBurst } from './burst';
import { buildFolk } from './folk';
import { CAT, castleAt, fromTown, height, inland, KEEP_Y, LOTS, OWN, SPECIAL, stageAt, townAt, type Built } from './layout';
import { buildLife } from './life';
import { buildLighting } from './lighting';
import { EARNED, type Earned, type Mark } from './marks';
import { buildOcean } from './ocean';
import { PLACES, type Place } from './places';
import { buildProps } from './props';
import { makeNoise, phone, shared } from './shared';
import { buildSky } from './sky';
import { buildStage, type Shade } from './stage';
import { buildStains } from './stains';
import { BOX, buildTerrain } from './terrain';
import { fetchShapes } from './toy';
import { buildVillage } from './village';

export type { Mood } from './buddy';
/** The companion as it is now, and who else may live here. */
export interface Company { who: Species; wear: Wear | undefined; size: number; temper: Temper; neighbours: readonly Species[] }
export interface World {
  /** Show this island. Anything it did not have before springs up. */
  update(next: Island, company: Company): void;
  /** Fly to a place, or back to the view that is kept. */
  visit(place?: Place): void;
  /** Stay close to the companion, or see the whole island. */
  settle(near: boolean): void;
  /** The companion jumps for joy, and then the camera shows what the round brought. */
  cheer(): void;
  /** The companion holds this pose for a photo. Without one, everything goes on. */
  pose(clip: Clip | undefined): void;
  /** Show things inside this part of the screen only, or on all of it again. */
  within(box: { x: number; y: number; width: number; height: number } | undefined): void;
  /** A picture of the part of the screen inside `box`, `wide` dots across. */
  snap(box: { x: number; y: number; width: number; height: number }, wide: number): HTMLCanvasElement;
}
export interface Ways {
  /** How far the current focus round has come, 0 to 1. */
  growth(): number;
  /** The time of day, 0 to 24. */
  hour(): number;
  mood(): Mood;
  /** What an animal says when someone taps it. */
  talk(who: Species): string;
  /** The companion was stroked. Says something once the hand lifts. */
  purr(): string;
  /** Someone tapped a place. */
  visited(place: Place): void;
  /** Everything but the time has stepped aside. */
  calm(): boolean;
  /** The colours along the top and the bottom of the picture. */
  edges(top: Shade, foot: Shade): void;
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
export async function createWorld(canvas: HTMLCanvasElement, around: readonly [above: HTMLElement, below: HTMLElement], bubble: HTMLElement, { growth, hour, mood, talk, purr, visited, calm, edges }: Ways, opening: Island, first: Company, near: boolean): Promise<World> {
  const nature = await fetchShapes(natureFile);
  shared.noise.value = makeNoise();
  const stains = buildStains(), stage = buildStage(canvas, around), { scene, camera, renderer } = stage;
  const shadows = (): void => stage.touch(true), still = (): boolean => stage.still;
  const sky = buildSky(), ocean = buildOcean(), terrain = buildTerrain(), village = buildVillage(nature, shadows), props = buildProps(terrain.ground, nature), burst = buildBurst(), life = buildLife(nature), lighting = buildLighting(scene, renderer, sky, ocean);
  const buddy = buildBuddy(shadows, still), folk = buildFolk(shadows, still);
  scene.add(sky.mesh, ocean.mesh, terrain.mesh, props.group, village.group, village.castleGroup, burst.mesh, life.group, buddy.group, folk.group);
  stage.revived = () => { lighting.forget(); lit = -1; stains.again(); };

  /* Land and lanes. */
  let land = stageAt(opening.rounds), rising: gsap.core.Timeline | undefined;
  function settle(from: number, to: number, t: number, paved: number): void { terrain.blend(from, to, t); ocean.blend(from, to, t); props.land(from, to, t); village.land(from, to, paved); shadows(); }
  let all: THREE.Vector3[] = [], low = false;
  const AROUND = Array.from({ length: 24 }, (_, i) => new THREE.Vector3(CAT.x + Math.cos(i * Math.PI / 6) * 21, i < 12 ? 0 : 7, CAT.z + Math.sin(i * Math.PI / 6) * 21));
  function frame(rounds: number, smooth: boolean): void {
    const s = stageAt(rounds), rim = shore(s), up = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z), tops = [up(0, 5, 0)];
    if (rounds >= 20) tops.push(up(19.4, 8.4, -9));
    if (s) for (const [u, v] of [[-14, 21], [14, 21], [-14, 8], [14, 8]] as const) { const [x, z] = fromTown(u, v); tops.push(up(x, 5, z)); }
    if (s > 1) { const [x, z] = fromTown(SPECIAL.castle.u, SPECIAL.castle.v); tops.push(up(x, KEEP_Y + 2 + castleAt(rounds) * 0.85, z)); }
    stage.frame([...rim, ...tops], smooth);
    all = [...rim, ...tops.map((p) => p.clone().setY(p.y + 2)), ...(s > 1 ? rim.map((p) => p.clone().multiplyScalar(0.9).setY(12)) : [])];
    lighting.cover(low ? AROUND : all);
  }
  /** Beside the companion the shadows cover only what is close, so they are three times as fine. */
  function closer(): void {
    const near = Math.hypot(camera.position.x - CAT.x, camera.position.y, camera.position.z - CAT.z) < (low ? 19 : 16);
    if (near !== low) { low = near; lighting.cover(low ? AROUND : all); shadows(); }
  }

  /* Large things, each fetched when it is first needed. */
  const built = new Map<Earned, { kind: string; mark?: Mark }>();
  /* Houses: how far each has risen. */
  let blocks: { b: Built; v: number }[] = [];
  /** What the last round brought, for the camera. */
  let news: Place | undefined;

  let shown: Island | undefined, want = opening, company = first, ready = false;
  function sync(): void {
    const next = want, before = shown;
    shown = next;
    const same = before && next.items.length >= before.items.length && before.seed === next.seed && next.rounds >= before.rounds, lively = !!same && !stage.still;
    stand(next.rounds, lively, 0.7);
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
        news = { id: 'news', name: '', at: 0, x: item.x, y: terrain.ground(item.x, item.z) + 0.8, z: item.z, away: 9, tilt: 0.42, r: 0 };
        gsap.to(s, { v: 1, duration: 1.25, delay: 0.15 + late, ease: 'elastic.out(1, 0.55)', onStart: () => burst.at(item.x, terrain.ground(item.x, item.z), item.z), onUpdate: () => { if (shown?.items[i]) props.pose(i, s.v); shadows(); } });
      });
    }
    props.stones(next.rounds >= 10 ? 17 : next.rounds >= 5 ? 9 : 0);
    stains.paint(next, wait ? stageAt(before!.rounds) : to);
    if (lively && castleAt(next.rounds) > castleAt(before.rounds)) {
      const s = { v: 0 }, show = (): void => { village.castle(next.rounds, s.v); shadows(); };
      show(); gsap.to(s, { v: 1, duration: 2.6, delay: 0.7 + wait, ease: 'power3.out', onUpdate: show });
    } else village.castle(next.rounds, 1);
    const town = townAt(next.rounds);
    if (!lively) { blocks = town.map((b) => ({ b, v: 1 })); village.buildings(blocks); } else {
      const was = new Map(blocks.map((x) => [x.b.lot, x])), fresh: { b: Built; v: number }[] = [];
      blocks = town.map((b) => { const old = was.get(b.lot); if (old && old.b.tier === b.tier) return old; const x = { b, v: 0 }; fresh.push(x); return x; });
      // A small building sinks away before the larger one takes its place. A shop or a home only grows.
      for (const x of fresh) if (OWN.has(x.b.lot) && was.has(x.b.lot)) x.v = 0.82;
      const going = fresh.flatMap((x) => { const old = was.get(x.b.lot); return old && !OWN.has(x.b.lot) ? [old] : []; }), show = (): void => { village.buildings([...blocks, ...going.filter((g) => g.v > 0)]); shadows(); };
      for (const g of going) gsap.to(g, { v: 0, duration: 0.5, delay: 0.3 + wait, ease: 'power2.in', onUpdate: show });
      fresh.forEach((x, i) => {
        const l = LOTS[x.b.lot]!, [px, pz] = fromTown(l.u, l.v);
        news = { id: 'news', name: '', at: 0, x: px, y: l.y + 1.2, z: pz, away: 12, tilt: 0.42, r: 0 };
        gsap.to(x, { v: 1, duration: 1.8, delay: 0.75 + wait + i * 0.12, ease: 'back.out(1.25)', onUpdate: show, onStart: () => burst.at(px, l.y, pz) });
      });
      show();
    }
    const place = lively ? PLACES.findLast((p) => p.at > before.rounds && p.at <= next.rounds) : undefined;
    if (place) news = place;
    ready = true; shadows();
  }
  /** Put up what this many rounds have earned. A different companion has a different house. */
  function stand(rounds: number, lively: boolean, wait: number): void {
    for (const e of EARNED) {
      const has = rounds >= e.at, kind = e.kind(company.who), old = built.get(e);
      if (old && (!has || old.kind !== kind)) { if (old.mark) scene.remove(old.mark.group); built.delete(e); }
      if (!has || built.has(e)) continue;
      const mine: { kind: string; mark?: Mark } = { kind };
      built.set(e, mine);
      e.make(company.who).then((mark) => {
        if (built.get(e) !== mine) return;
        mine.mark = mark; scene.add(mark.group); mark.move?.(shared.time.value, hour());
        if (lively && ready) { const s = mark.group.scale, full = s.x; mark.group.visible = false; s.set(full * 0.9, 0.01, full * 0.9); gsap.to(s, { x: full, y: full, z: full, duration: 1.7, delay: wait, ease: 'elastic.out(1, 0.7)', onStart: () => { mark.group.visible = true; burst.at(mark.group.position.x, mark.group.position.y, mark.group.position.z); }, onUpdate: shadows }); }
        shadows();
      }, (x: unknown) => { built.delete(e); console.error(x); });
    }
  }
  function meet(next: Company, rounds: number): void {
    company = next; buddy.invite(next.who, next.wear, next.size, next.temper); village.neighbours(next.neighbours); folk.come(next.neighbours, rounds);
  }

  /* What can be tapped. */
  const above = new THREE.Vector3(), ball = new THREE.Sphere();
  let hush = 0, speaker: (() => THREE.Vector3) | undefined;
  function say(words: string, at: () => THREE.Vector3): void {
    speaker = at; bubble.textContent = words; bubble.classList.add('on');
    clearTimeout(hush); hush = window.setTimeout(() => bubble.classList.remove('on'), 4200);
    stage.touch();
  }
  const crown = (): THREE.Vector3 => { const v = buddy.head(new THREE.Vector3()); return v.setY(v.y + 0.42); };
  let posing = false, hearts = 0;
  /** A small heart that floats up from its head. */
  function heart(): void {
    above.copy(crown()).project(camera);
    const h = document.createElement('i'), x = ((above.x + 1) / 2) * innerWidth + (Math.random() - 0.5) * 70, y = ((1 - above.y) / 2) * innerHeight + 24;
    h.className = 'love'; h.style.translate = `${x}px ${y}px`; h.style.setProperty('--drift', `${(Math.random() - 0.5) * 50}px`);
    h.onanimationend = () => h.remove(); bubble.after(h);
  }
  stage.touching = (ray) => !posing && ray.intersectsSphere(ball.set(buddy.head(above), 0.4 * buddy.group.scale.y));
  stage.stroke = (far, over) => {
    buddy.stroke();
    const n = Math.floor(far / 90);
    if (n > hearts) { hearts = n; if (!stage.still) heart(); navigator.vibrate?.(8); }
    if (!over) return;
    if (far > 80) say(purr(), crown);
    hearts = 0;
  };
  stage.tap = (ray) => {
    if (posing) return false;
    if (ray.intersectsSphere(ball.set(buddy.head(above).setY(above.y - 0.42), 0.62))) { buddy.greet(); say(talk(company.who), crown); return true; }
    for (const { who, at } of folk.heads()) if (ray.intersectsSphere(ball.set(at, 0.6))) { say(talk(who), () => { const v = folk.heads().find((h) => h.who === who)?.at ?? at; return v.setY(v.y + 0.75); }); return true; }
    const close = PLACES.filter((p) => p.at > 0 && (shown?.rounds ?? 0) >= p.at && ray.intersectsSphere(ball.set(above.set(p.x, p.y, p.z), p.r))).sort((a, b) => ray.origin.distanceTo(above.set(a.x, a.y, a.z)) - ray.origin.distanceTo(ball.center.set(b.x, b.y, b.z)))[0];
    if (!close) return false;
    stage.visit(close); visited(close);
    return true;
  };
  /** Keep the speech bubble over the head of whoever is speaking. */
  function follow(): void {
    if (!speaker || !bubble.classList.contains('on')) return;
    above.copy(speaker()).project(camera);
    bubble.style.transform = `translate(${((above.x + 1) / 2) * innerWidth}px, ${((1 - above.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
  }

  stage.edges = edges;
  stage.floor = (x, z) => Math.max(terrain.ground(x, z), 0) + 0.7 + (land ? village.roof(x, z) : 0);
  let grown = -1, shaded = -1, lit = -1, shade = 0;
  const eye = new THREE.Vector3(), ground = height(0, CAT.x, CAT.z);
  stage.hero = { x: CAT.x - 0.22, y: ground + 0.72, z: CAT.z, tilt: 0.24, turn: -0.12, high: 2.15, wide: 2.05 };
  sync(); meet(first, opening.rounds);
  // Open on the whole island, then come down to the companion.
  if (near) { if (!stage.still) gsap.delayedCall(0.9, () => { if (!stage.held) stage.settle(true, true); }); else stage.settle(true, false); }
  stage.each(({ time, dt }) => {
    // Frames stop while the page is hidden, so whatever was earned then springs up when you come back.
    if (want !== shown) sync();
    const feel = mood(), scale = phone ? 1.4 : 1;
    shared.time.value = time;
    stage.easy = calm();
    for (const { mark } of built.values()) mark?.move?.(time, hour());
    life.move(time, shown?.rounds ?? 0, camera.position);
    buddy.move(dt, feel); folk.move(dt, feel === 'focus'); follow();
    village.watch(camera, scale); props.watch(eye.copy(camera.position), scale);
    closer();
    if (props.clear(eye, stage.near ? buddy.head(above) : undefined, stage.still ? 1 : dt)) shadows();
    // The animals carry their shadows with them. Ten times a second is enough for soft ones.
    if (!stage.still && (shade += dt) > 0.1) { shade = 0; shadows(); }
    // The sun moves slowly: once every half minute is plenty.
    if (Math.abs(hour() - lit) > 0.008) { lit = hour(); lighting.set(lit); shadows(); }
    sky.mesh.position.copy(camera.position);
    const target = growth(), next = grown < 0 || stage.still ? target : grown + (target - grown) * (1 - Math.exp(-dt * 3));
    if (Math.abs(next - grown) > 0.0002) { grown = next; props.tree(grown); stage.touch(); }
    if (Math.abs(grown - shaded) > 0.006) { shaded = grown; shadows(); }
  });
  let tour: gsap.core.Tween | undefined;
  return {
    update(next, now) { want = next; meet(now, next.rounds); if (shown) stand(next.rounds, false, 0); },
    visit(place) {
      tour?.kill();
      // The tree of the round may still be a seedling, so go as close as its size asks for.
      const g = place?.id === 'tree' ? 0.3 + 0.7 * growth() : 1;
      stage.visit(place && g < 1 ? { ...place, y: place.y - 1.25 * (1 - g), away: place.away * g } : place);
    },
    settle(on) { tour?.kill(); stage.settle(on, true); },
    pose(clip) { posing = !!clip; tour?.kill(); bubble.classList.remove('on'); buddy.pose(clip, camera.position); },
    within: (box) => stage.within(box),
    snap: (box, wide) => stage.snap(box, wide),
    cheer() {
      buddy.cheer();
      // The round is over, so a short look at what it brought does not disturb anyone.
      if (stage.still || stage.held) return;
      tour?.kill();
      tour = gsap.delayedCall(2.7, () => { if (!news || stage.held) return; stage.visit(news); news = undefined; tour = gsap.delayedCall(5, () => { if (!stage.held) stage.visit(); }); });
    },
  };
}
