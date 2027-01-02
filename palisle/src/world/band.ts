/*
 * The companion with an instrument. The instrument is the one from the shop, made small enough to play, and every
 * note sends a paw (or the stick in it) to the very drum, key, bar or string that sounded. Nothing loops on its own.
 */
import * as THREE from 'three';
import type { Instrument } from '../studio';
import { PADS, padOf, type Pad } from '../studio-sound';
import { dyeOf } from './goods';
import type { Pal, Side } from './pals';
import { shapesOf } from './shapes';
import { toyMaterial } from './toy';

/** A place in the model of an instrument, as Blender built it (art/blender/instruments.py, goods.py). */
type Point = readonly [x: number, y: number, z: number];
interface Fit {
  scale: number; at: Point; turn?: number; lean?: number;
  /** A stick reaches the last bit, or the paw itself does. */
  stick?: boolean;
  /** How far a paw may stretch, where the usual is not enough. */
  give?: number;
  /** Which way the companion turns, so that the keys can be seen. */
  face?: number;
  /** Where key `i` (C to the C above, 0 to 12) sounds. */
  key(i: number): Point;
  /** Where the paws wait. Right is the companion's own, on the left of the screen. */
  rest: Record<Side, Point>;
}
const DRUM: Record<Exclude<Pad, 'clap'>, Point> = { kick: [0, .29, .1], snare: [-.3, .41, -.065], tom: [.3, .46, -.1], hat: [-.47, .56, -.1], cymbal: [.37, .71, -.3] };
/* Tines of a kalimba, the lowest in the middle. The same order as in the studio. */
const TINES: Record<number, number> = { 11: 0, 7: 1, 4: 2, 0: 3, 2: 4, 5: 5, 9: 6, 12: 7 };
const WHITES = [0, 2, 4, 5, 7, 9, 11, 12];
const white = (i: number): number => (WHITES.includes(i) ? WHITES.indexOf(i) : WHITES.indexOf(i - 1) + .5);

export const FIT: Record<Instrument, Fit> = {
  drums: { scale: .62, at: [.03, 0, .4], stick: true, key: () => DRUM.kick, rest: { R: [-.3, .52, -.02], L: [.3, .57, -.05] } },
  xylophone: { scale: .66, at: [0, .02, .34], stick: true, key: (i) => [-.33 + white(i) * .094, .2, .02], rest: { R: [-.18, .34, .02], L: [.18, .34, .02] } },
  kalimba: { scale: .62, at: [0, .24, .27], lean: .75, give: .18, key: (i) => [-.17 + (TINES[i] ?? white(i)) * .048, .27, .04], rest: { R: [-.14, .3, .05], L: [.14, .3, .05] } },
  // Its keys face the player. Both are turned side on, so that the keys and the paws can be seen.
  piano: { scale: .42, at: [0, 0, .29], turn: Math.PI, face: 1.45, key: (i) => [-.32 + white(i) * .09, .53, .13], rest: { R: [.14, .62, .13], L: [-.14, .62, .13] } },
  // Held against the chest, the neck up to its left where the other paw holds it. The models are 1.19 and .91 tall
  // on their blocks: the sound hole is at .52 and .40, the middle of the neck at .82 and .64.
  // The strumming paw goes across the strings, from the lowest down to the highest.
  guitar: { scale: .71, at: [-.36, .12, .33], lean: -1.15, give: .2, key: (i) => [-.045 + (i / 12) * .09, .57 - (i / 12) * .1, .14], rest: { R: [0, .52, .14], L: [0, .82, .08] } },
  ukulele: { scale: .87, at: [-.34, .14, .33], lean: -1.15, give: .2, key: (i) => [-.035 + (i / 12) * .07, .44 - (i / 12) * .08, .14], rest: { R: [0, .40, .14], L: [0, .64, .08] } },
};
const HELD: Partial<Record<Instrument, true>> = { guitar: true, ukulele: true };
/** How it shows that it is enjoying itself. */
const MOODS = ['joy', 'shut', 'nod', 'hop', 'wiggle', 'sway'] as const;
type Mood = (typeof MOODS)[number];
const DOWN = .06, STAY = .05, UP = .28, MOOD = 1.6;
const ease = (u: number): number => u * u * (3 - 2 * u);
/** How much of the way to a new value one frame goes. */
const near = (dt: number, speed: number): number => 1 - Math.exp(-dt * speed);

export interface Band {
  /** What it plays from now on. Without one it puts it away. */
  hold(instrument: Instrument | undefined): void;
  /** A note sounded. `key` is where on the instrument, when the player touched it here. */
  note(instrument: Instrument, note: number, key?: number): void;
  /** After the pose of this frame was worked out. */
  move(dt: number, pal: Pal | undefined, still: boolean): void;
  /** Note or pad at the point of contact on the actual instrument. */
  touch(ray: THREE.Ray): number | undefined;
  readonly instrument: Instrument | undefined;
  /** Where each paw last struck, for tests. */
  readonly struck: Readonly<Record<Side, { pad?: Pad; key?: number; miss: number }>>;
}

/** A guitar from the shop stands on two blocks. In the paws they would hang in the air, so whatever is wholly that low comes off. */
export function offItsStand(shape: THREE.BufferGeometry, below = .14): THREE.BufferGeometry {
  const at = shape.getAttribute('position'), index = shape.index, corner = (i: number): number => (index ? index.getX(i) : i), count = index ? index.count : at.count;
  // Points in the same place are the same point, whatever their shading. Joined points make one piece.
  const places = new Map<string, number>(), up: number[] = [];
  const of = Array.from({ length: at.count }, (_, i) => {
    const key = `${at.getX(i).toFixed(3)},${at.getY(i).toFixed(3)},${at.getZ(i).toFixed(3)}`;
    let n = places.get(key);
    if (n === undefined) places.set(key, n = up.push(up.length) - 1);
    return n;
  });
  const root = (n: number): number => { while (up[n] !== n) n = up[n] = up[up[n]!]!; return n; };
  for (let i = 0; i < count; i += 3) for (const k of [1, 2]) up[root(of[corner(i + k)]!)] = root(of[corner(i)]!);
  const top: number[] = [];
  for (let i = 0; i < at.count; i++) { const r = root(of[i]!); top[r] = Math.max(top[r] ?? -Infinity, at.getY(i)); }
  const kept: number[] = [];
  for (let i = 0; i < count; i += 3) if (top[root(of[corner(i)]!)]! >= below) kept.push(corner(i), corner(i + 1), corner(i + 2));
  const out = shape.clone();
  out.setIndex(kept);
  return out;
}

export function buildBand(group: THREE.Group, changed: () => void): Band {
  const stand = new THREE.Group(), v = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  group.add(stand); stand.visible = false;
  let instrument: Instrument | undefined, mesh: THREE.Mesh | undefined, clock = 0, beat = .5, last = -9, streak = 0, next = 8, bob = 0, mood: Mood | undefined, moodFor = 0;
  const recent: Mood[] = [];
  const stickMat = new THREE.MeshStandardMaterial({ color: '#c99a6b', roughness: .7 }), knobMat = new THREE.MeshStandardMaterial({ color: '#f6a2b4', roughness: .6 });
  const sticks = { L: new THREE.Group(), R: new THREE.Group() };
  for (const s of Object.values(sticks)) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(.015, .018, 1, 8), stickMat), knob = new THREE.Mesh(new THREE.SphereGeometry(.042, 12, 10), knobMat);
    rod.position.y = .5; knob.position.y = 1; s.add(rod, knob); group.add(s); s.visible = false;
  }
  interface Hit { t: number; at: Point; pad?: Pad; key?: number; miss: number; landed?: boolean; from?: THREE.Vector3 }
  /* Where each paw is now, beside the companion. It only ever moves on from here, so nothing snaps back between notes. */
  const paws: Record<Side, THREE.Vector3 | undefined> = { L: undefined, R: undefined };
  const home = new THREE.Vector3(), world = new THREE.Vector3();
  let phase = 0, energy = 0, pace = .5, dip = 0, watching = 0;
  const hits: Record<Side, Hit | undefined> = { L: undefined, R: undefined };
  const struck: Record<Side, { pad?: Pad; key?: number; miss: number }> = { L: { miss: 0 }, R: { miss: 0 } };
  const rings = Array.from({ length: 6 }, () => {
    const m = new THREE.Mesh(new THREE.RingGeometry(.035, .052, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.visible = false; m.renderOrder = 3; group.add(m); return { m, t: 9 };
  });
  let ringAt = 0;
  /** A place on the instrument, as a place beside the companion. */
  const place = (p: Point, out: THREE.Vector3): THREE.Vector3 => out.set(...p).applyMatrix4(stand.matrix);
  function ripple(p: Point): void {
    const r = rings[ringAt++ % rings.length]!;
    place(p, r.m.position); r.m.rotation.x = -Math.PI / 2 + .5; r.t = 0; r.m.visible = true;
  }
  function react(): void {
    const free = MOODS.filter((m) => !recent.includes(m));
    mood = free[Math.floor(Math.random() * free.length)]!; moodFor = MOOD;
    recent.push(mood); if (recent.length > 3) recent.shift();
    streak = 0; next = 7 + Math.floor(Math.random() * 12);
  }
  const raycast = new THREE.Raycaster(), worldPoint = new THREE.Vector3();
  return {
    touch(ray) {
      if (!mesh || !instrument) return;
      mesh.updateWorldMatrix(true, false);
      raycast.ray.copy(ray);
      if (!raycast.intersectObject(mesh).length) return;
      const f = FIT[instrument];
      // The model and the paw rig share landmarks for keys, strings, and pads.
      const points: (Point | undefined)[] = instrument === 'drums'
        ? PADS.map(([p]) => p === 'clap' ? undefined : DRUM[p])
        : Array.from({ length: 13 }, (_, i) => instrument !== 'piano' && !HELD[instrument!] && !WHITES.includes(i) ? undefined : f.key(i));
      let best: number | undefined, distance = Infinity;
      for (const [i, point] of points.entries()) {
        if (!point) continue;
        worldPoint.set(...point).applyMatrix4(stand.matrixWorld);
        const d = ray.distanceSqToPoint(worldPoint);
        if (d < distance) { distance = d; best = i; }
      }
      return best;
    },
    get instrument() { return instrument; },
    struck,
    hold(i) {
      if (i === instrument) return;
      instrument = i; hits.L = hits.R = undefined; streak = 0; mood = undefined;
      if (!i) { paws.L = paws.R = undefined; energy = dip = watching = bob = 0; }
      if (mesh) { stand.remove(mesh); (mesh.material as THREE.Material).dispose(); if (mesh.userData.own) mesh.geometry.dispose(); mesh = undefined; }
      stand.visible = !!i;
      if (!i) { sticks.L.visible = sticks.R.visible = false; changed(); return; }
      const f = FIT[i];
      stand.position.set(...f.at); stand.scale.setScalar(f.scale); stand.rotation.set(HELD[i] ? 0 : f.lean ?? 0, f.turn ?? 0, HELD[i] ? f.lean ?? 0 : 0); stand.updateMatrix();
      shapesOf(i).then((pack) => {
        const shape = pack.get(i);
        if (instrument !== i || !shape || mesh) return;
        const material = toyMaterial(); material.color.set(dyeOf(i));
        mesh = new THREE.Mesh(HELD[i] ? offItsStand(shape) : shape, material); mesh.userData.own = !!HELD[i]; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; stand.add(mesh); changed();
      }, (e: unknown) => console.error(e));
      changed();
    },
    note(i, note, key) {
      if (i !== instrument) return;
      const gap = clock - last;
      // The pace of the playing, for swaying in time. A long silence starts it again.
      if (gap > .09 && gap < 1.4) beat += (gap - beat) * .35; else if (gap >= 2.5) streak = 0;
      last = clock; bob = 1;
      if (++streak >= next) react();
      const f = FIT[i];
      if (i === 'drums') {
        const pad = padOf(note);
        if (pad === 'clap') {
          const middle: Point = [-.05, .5, -.33];
          hits.L = { t: 0, at: middle, pad, miss: 0 }; hits.R = { t: 0, at: middle, pad, miss: 0 }; ripple(middle);
          return;
        }
        const at = DRUM[pad], side: Side = pad === 'snare' || pad === 'hat' ? 'R' : pad === 'kick' ? (hits.R && hits.R.t < DOWN + STAY ? 'L' : 'R') : 'L';
        hits[side] = { t: 0, at, pad, miss: 0 }; ripple(at);
        return;
      }
      // A second octave of keys is played in the same places.
      const k = key === undefined ? ((note % 12) + 12) % 12 : key > 12 ? (key - 1) % 12 + 1 : key, at = f.key(k);
      // A string is strummed by the right paw while the left one holds the neck. Elsewhere the nearer paw goes.
      const side: Side = HELD[i] ? 'R' : place(at, v).x > 0 ? 'L' : 'R';
      hits[side] = { t: 0, at, key: k, miss: 0 }; ripple(at);
      if (HELD[i]) { const neck = f.rest.L; hits.L = { t: 0, at: [neck[0], neck[1] - (k / 12) * .14, neck[2]], miss: 0 }; }
    },
    move(dt, pal, still) {
      clock += dt;
      let rippling = false;
      for (const r of rings) {
        if (!r.m.visible) continue;
        rippling = true;
        r.t += dt; r.m.scale.setScalar(still ? 1 : 1 + r.t * 5);
        (r.m.material as THREE.MeshBasicMaterial).opacity = still ? .9 : Math.max(0, .9 - r.t * 3);
        if (r.t > .3) r.m.visible = false;
      }
      if (!instrument || !pal) return;
      const f = FIT[instrument], playing = clock - last < 1.6;
      const settling = !paws.L || !paws.R || !!hits.L || !!hits.R || group.rotation.x !== 0 || group.rotation.z !== 0;
      if (still) { group.rotation.x = 0; group.rotation.z = 0; }
      group.updateMatrixWorld(true);
      let aim = 0, busy = 0;
      for (const side of ['L', 'R'] as const) {
        const hit = hits[side], rest = f.rest[side];
        place(rest, home);
        // It starts from where the movement has the paw, and goes over to the instrument from there.
        let at = paws[side];
        if (!at) { const now = pal.paw(side, world); at = paws[side] = now ? group.worldToLocal(now).clone() : home.clone(); }
        let on = false, done = false;
        if (hit) {
          hit.t += dt;
          place(hit.at, to);
          if (hit.pad === 'clap') to.x += side === 'L' ? .03 : -.03;
          aim += to.x; busy++;
          hit.from ??= at.clone();
          // However slow the frames, one of them shows the paw on what it struck.
          if (!still && hit.t < DOWN && !hit.landed) {
            const u = ease(hit.t / DOWN);
            at.lerpVectors(hit.from, to, u);
            // A stick is lifted before it comes down.
            if (f.stick) at.y += Math.sin(Math.PI * u) * .05;
          } else if (!hit.landed || hit.t < DOWN + STAY) { at.copy(to); on = !hit.landed || hit.t < DOWN + STAY; hit.landed = true; }
          else { const u = Math.min(1, (hit.t - DOWN - STAY) / UP); at.lerpVectors(to, home, ease(u)); done = u >= 1; }
        } else at.lerp(home, still ? 1 : near(dt, 9));
        // Where the tip of the paw, or of its stick, should be this very moment.
        world.copy(at).applyMatrix4(group.matrixWorld); to.copy(world);
        const stick = f.stick && hit?.pad !== 'clap';
        const paw = pal.reach(side, world, stick ? .02 : f.give ?? .1);
        const s = sticks[side];
        s.visible = !!stick && !!paw;
        if (done) hits[side] = undefined;
        if (!paw) continue;
        group.worldToLocal(to); group.worldToLocal(paw);
        if (stick) { v.subVectors(to, paw); const long = v.length(); s.position.copy(paw); s.scale.set(1, long, 1); s.quaternion.setFromUnitVectors(up, v.normalize()); }
        if (hit && on) { hit.miss = stick ? 0 : paw.distanceTo(to); struck[side] = { miss: hit.miss, ...(hit.pad && { pad: hit.pad }), ...(hit.key !== undefined && { key: hit.key }) }; }
      }
      if (still) { if (settling || rippling) changed(); return; }
      // Everything goes over gently: the sway builds while the playing goes on and dies away after it.
      energy += ((playing ? 1 : 0) - energy) * near(dt, playing ? 4 : 1.8);
      pace += (Math.max(.3, Math.min(1.2, beat)) - pace) * near(dt, 2);
      // Kept as a running angle: a new pace changes how fast it sways, never where it is.
      phase += dt * Math.PI / pace;
      bob = Math.max(0, bob - dt * 4);
      dip += (bob - dip) * near(dt, 14);
      watching += ((busy ? aim / busy : 0) - watching) * near(dt, 5);
      const swing = Math.sin(phase) * energy;
      moodFor -= dt; if (moodFor <= 0) mood = undefined;
      // A mood comes and goes rather than switching on.
      const much = mood ? Math.sin(Math.PI * (1 - moodFor / MOOD)) : 0;
      // Keys, bars and tines are looked down at. The head follows the paw that is playing.
      let tilt = swing * .06 + watching * .2, nod = dip * .09 + (HELD[instrument] ? 0 : energy * .07);
      if (mood === 'joy' || mood === 'shut') pal.face(mood, .1);
      else if (mood === 'nod') nod += Math.abs(Math.sin(clock * 6)) * .1 * much;
      else if (mood === 'sway') tilt += Math.sin(clock * 3) * .12 * much;
      pal.lean(nod, tilt);
      group.position.y += (mood === 'hop' ? Math.abs(Math.sin(clock * 8)) * .05 * much : 0) - dip * .012;
      group.rotation.x = dip * .025;
      group.rotation.z = swing * .024 - watching * .06 + (mood === 'wiggle' ? Math.sin(clock * 7) * .035 * much : 0);
      changed();
    },
  };
}
