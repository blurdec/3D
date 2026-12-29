/*
 * The companion with an instrument. The instrument is the one from the shop, made small enough to play, and every
 * note sends a paw (or the stick in it) to the very drum, key, bar or string that sounded. Nothing loops on its own.
 */
import * as THREE from 'three';
import type { Instrument } from '../studio';
import { padOf, type Pad } from '../studio-sound';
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
const white = (i: number): number => ([0, 2, 4, 5, 7, 9, 11, 12].includes(i) ? [0, 2, 4, 5, 7, 9, 11, 12].indexOf(i) : [0, 2, 4, 5, 7, 9, 11, 12].indexOf(i - 1) + .5);

export const FIT: Record<Instrument, Fit> = {
  drums: { scale: .62, at: [.03, 0, .4], stick: true, key: () => DRUM.kick, rest: { R: [-.3, .52, -.02], L: [.3, .57, -.05] } },
  xylophone: { scale: .66, at: [0, .02, .34], stick: true, key: (i) => [-.33 + white(i) * .094, .2, .02], rest: { R: [-.18, .34, .02], L: [.18, .34, .02] } },
  kalimba: { scale: .56, at: [0, .19, .26], lean: .75, give: .18, key: (i) => [-.17 + (TINES[i] ?? white(i)) * .048, .27, .04], rest: { R: [-.14, .3, .05], L: [.14, .3, .05] } },
  // Its keys face the player. Both are turned side on, so that the keys and the paws can be seen.
  piano: { scale: .42, at: [0, 0, .29], turn: Math.PI, face: 1.45, key: (i) => [-.32 + white(i) * .09, .53, .13], rest: { R: [.14, .62, .13], L: [-.14, .62, .13] } },
  // Held across the body, in front of the tummy, the neck up to its left.
  guitar: { scale: .62, at: [-.24, .06, .29], lean: -1.0, give: .18, key: (i) => [-.045 + (i / 12) * .09, .42, .13], rest: { R: [0, .42, .2], L: [0, .8, .08] } },
  ukulele: { scale: .74, at: [-.22, .07, .28], lean: -1.0, give: .18, key: (i) => [-.035 + (i / 12) * .07, .33, .13], rest: { R: [0, .33, .19], L: [0, .6, .09] } },
};
const HELD: Partial<Record<Instrument, true>> = { guitar: true, ukulele: true };
/** How it shows that it is enjoying itself. */
const MOODS = ['joy', 'shut', 'nod', 'hop', 'wiggle', 'sway'] as const;
type Mood = (typeof MOODS)[number];
const DOWN = .045, STAY = .05, UP = .2;

export interface Band {
  /** What it plays from now on. Without one it puts it away. */
  hold(instrument: Instrument | undefined): void;
  /** A note sounded. `key` is where on the instrument, when the player touched it here. */
  note(instrument: Instrument, note: number, key?: number): void;
  /** After the pose of this frame was worked out. */
  move(dt: number, pal: Pal | undefined, still: boolean): void;
  readonly instrument: Instrument | undefined;
  /** Where each paw last struck, for tests. */
  readonly struck: Readonly<Record<Side, { pad?: Pad; key?: number; miss: number }>>;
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
  interface Hit { t: number; at: Point; pad?: Pad; key?: number; miss: number; landed?: boolean }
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
    mood = free[Math.floor(Math.random() * free.length)]!; moodFor = 1.6;
    recent.push(mood); if (recent.length > 3) recent.shift();
    streak = 0; next = 7 + Math.floor(Math.random() * 12);
  }
  return {
    get instrument() { return instrument; },
    struck,
    hold(i) {
      if (i === instrument) return;
      instrument = i; hits.L = hits.R = undefined; streak = 0; mood = undefined;
      if (mesh) { stand.remove(mesh); (mesh.material as THREE.Material).dispose(); mesh = undefined; }
      stand.visible = !!i;
      if (!i) { sticks.L.visible = sticks.R.visible = false; changed(); return; }
      const f = FIT[i];
      stand.position.set(...f.at); stand.scale.setScalar(f.scale); stand.rotation.set(HELD[i] ? 0 : f.lean ?? 0, f.turn ?? 0, HELD[i] ? f.lean ?? 0 : 0); stand.updateMatrix();
      shapesOf(i).then((pack) => {
        const shape = pack.get(i);
        if (instrument !== i || !shape || mesh) return;
        const material = toyMaterial(); material.color.set(dyeOf(i));
        mesh = new THREE.Mesh(shape, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; stand.add(mesh); changed();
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
      const k = key ?? ((note % 12) + 12) % 12, at = f.key(k);
      // A string is strummed by the right paw while the left one holds the neck. Elsewhere the nearer paw goes.
      const side: Side = HELD[i] ? 'R' : place(at, v).x > 0 ? 'L' : 'R';
      hits[side] = { t: 0, at, key: k, miss: 0 }; ripple(at);
      if (HELD[i]) { const neck = f.rest.L; hits.L = { t: 0, at: [neck[0], neck[1] - (k / 12) * .14, neck[2]], miss: 0 }; }
    },
    move(dt, pal, still) {
      clock += dt;
      for (const r of rings) {
        if (!r.m.visible) continue;
        r.t += dt; r.m.scale.setScalar(1 + r.t * 5); (r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, .9 - r.t * 3);
        if (r.t > .3) r.m.visible = false;
      }
      if (!instrument || !pal) return;
      const f = FIT[instrument], playing = clock - last < 1.6;
      group.updateMatrixWorld(true);
      for (const side of ['L', 'R'] as const) {
        const hit = hits[side], rest = f.rest[side];
        let k = 0;
        if (hit) {
          hit.t += dt;
          k = hit.t < DOWN ? .35 + .65 * (hit.t / DOWN) : hit.t < DOWN + STAY ? 1 : Math.max(0, 1 - (hit.t - DOWN - STAY) / UP);
          // However slow the frames, one of them shows the paw on what it struck.
          if (!hit.landed && hit.t >= DOWN) { k = 1; hit.landed = true; } else if (hit.t > DOWN + STAY + UP) hits[side] = undefined;
        }
        // Where the tip of the paw, or of its stick, should be this very moment.
        place(rest, to); if (hit) to.lerp(place(hit.at, v), still ? 1 : k);
        if (hit?.pad === 'clap') to.x += (side === 'L' ? .03 : -.03);
        const stick = f.stick && hit?.pad !== 'clap';
        const paw = pal.reach(side, to.applyMatrix4(group.matrixWorld), stick ? .02 : f.give ?? .1);
        const s = sticks[side];
        s.visible = !!stick && !!paw;
        if (!paw) continue;
        group.worldToLocal(to); group.worldToLocal(paw);
        if (stick) { v.subVectors(to, paw); const long = v.length(); s.position.copy(paw); s.scale.set(1, long, 1); s.quaternion.setFromUnitVectors(up, v.normalize()); }
        if (hit && k === 1) { hit.miss = stick ? 0 : paw.distanceTo(to); struck[side] = { miss: hit.miss, ...(hit.pad && { pad: hit.pad }), ...(hit.key !== undefined && { key: hit.key }) }; }
      }
      if (still) return;
      // The head nods with each note, and everything sways in time while the playing goes on.
      bob = Math.max(0, bob - dt * 5);
      const swing = playing ? Math.sin((clock / Math.max(.25, Math.min(1.2, beat))) * Math.PI) : 0;
      moodFor -= dt; if (moodFor <= 0) mood = undefined;
      let tilt = swing * .08, nod = bob * .11;
      if (mood === 'joy' || mood === 'shut') pal.face(mood, .1);
      else if (mood === 'nod') nod += Math.abs(Math.sin(clock * 9)) * .16;
      else if (mood === 'sway') tilt = Math.sin(clock * 4) * .2;
      pal.lean(nod, tilt);
      group.position.y += mood === 'hop' ? Math.abs(Math.sin(clock * 10)) * .09 * Math.min(1, moodFor) : 0;
      group.rotation.z = mood === 'wiggle' ? Math.sin(clock * 12) * .06 : swing * .025;
      changed();
    },
  };
}
