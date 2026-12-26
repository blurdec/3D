import * as THREE from 'three';
import type { Species } from '../card';
import { turnTo } from './buddy';
import { isle, fromTown, LANES, stageAt, townAt, WALK } from './here';
import { GUEST as SEAT, height, settled } from './layout';
import { buildPal, type Clip, type Pal } from './pals';
import { phone } from './shared';
import type { Outfit } from '../wardrobe';

/* The other animals. Each one moves in with its home, and then walks about the island. */
export interface Folk { group: THREE.Group; /** Who has moved in. */ come(who: readonly Species[], rounds: number, outfits: Readonly<Record<Species, Outfit>>): void; move(dt: number, focus: boolean): void; heads(): readonly { who: Species; at: THREE.Vector3 }[] }

type Point = readonly [x: number, z: number];
const lane = (i: number): Point[] => LANES[i]!.points.map((p) => fromTown(p.u, p.v));
const ROUTES: readonly (() => Point[])[] = [() => [...WALK], () => lane(2), () => lane(3), () => lane(1).slice(0, 26), () => lane(4)];
const STOPS: Record<Species, readonly Clip[]> = { cat: ['Sitting', 'Special'], dog: ['Special', 'Waving'], rabbit: ['Snacking', 'Idle'], bear: ['Waving', 'Sitting'], fox: ['Special', 'Idle'], panda: ['Sitting', 'Snacking'] };

export function buildFolk(changed: () => void, still: () => boolean): Folk {
  const group = new THREE.Group(), MOST = phone ? 3 : 5;
  interface One { who: Species; pal?: Pal; route: Point[]; at: number; way: 1 | -1; rest: number; seated: boolean }
  let all: One[] = [], stage = 0, looks: Readonly<Record<Species, Outfit>> | undefined;
  const y = (x: number, z: number): number => height(stage, x, z) + 0.02;
  return {
    group,
    come(who, rounds, outfits) {
      stage = stageAt(rounds); looks = outfits;
      for (const o of all) o.pal?.dress(outfits[o.who], changed);
      const now = who.slice(0, Math.min(MOST, isle ? [0, 2, 4, 5][stage]! : settled(townAt(rounds))));
      if (now.join() === all.map((o) => o.who).join()) return;
      for (const o of all) o.pal?.leave();
      all = now.map((w, i) => { const route = ROUTES[i]!(); return { who: w, route, at: Math.floor(route.length * (0.25 + i * 0.13)), way: 1, rest: 0, seated: false }; });
      for (const o of all) buildPal(o.who, true).then((pal) => {
        if (!all.includes(o)) return;
        o.pal = pal; const [x, z] = o.route[o.at]!; pal.group.position.set(x, y(x, z), z); pal.group.scale.setScalar(0.86); pal.play(still() ? 'Sitting' : 'Walking', 0); pal.move(Math.random() * 2); group.add(pal.group); pal.dress(looks![o.who], changed); changed();
      }, (e: unknown) => console.error(e));
    },
    move(dt, focus) {
      if (still()) return;
      all.forEach((o, i) => {
        const { pal } = o;
        if (!pal) return;
        const g = pal.group;
        // The first neighbour comes over to read along.
        const sit = i === 0 && focus && Math.hypot(g.position.x - SEAT.x, g.position.z - SEAT.z) < 4.5;
        if (sit || (o.seated && focus)) {
          const dx = SEAT.x - g.position.x, dz = SEAT.z - g.position.z, d = Math.hypot(dx, dz);
          if (d > 0.04) { pal.play('Walking'); g.rotation.y = turnTo(g.rotation.y, Math.atan2(dx, dz), dt * 4); const s = Math.min(d, dt * 0.5); g.position.x += (dx / d) * s; g.position.z += (dz / d) * s; } else { o.seated = true; g.rotation.y = turnTo(g.rotation.y, -0.42, dt * 3); pal.play('Reading'); }
          g.position.y = y(g.position.x, g.position.z); pal.move(dt); return;
        }
        if (o.seated) { o.seated = false; o.at = o.route.length - 1; o.way = -1; pal.play('Walking'); }
        if (o.rest > 0) { o.rest -= dt; if (o.rest <= 0 || pal.done) { o.rest = 0; pal.play('Walking'); } pal.move(dt); return; }
        const [tx, tz] = o.route[o.at]!, dx = tx - g.position.x, dz = tz - g.position.z, d = Math.hypot(dx, dz), s = Math.min(d, dt * 0.46);
        if (d < 0.05) {
          if (o.at + o.way < 0 || o.at + o.way >= o.route.length) o.way = o.way === 1 ? -1 : 1;
          o.at += o.way;
          if (Math.random() < 0.05) { o.rest = 7 + Math.random() * 8; pal.play(STOPS[o.who][Math.floor(Math.random() * 2)]!); }
        } else { g.position.x += (dx / d) * s; g.position.z += (dz / d) * s; g.rotation.y = turnTo(g.rotation.y, Math.atan2(dx, dz), dt * 3); }
        g.position.y = y(g.position.x, g.position.z); pal.move(dt);
      });
    },
    heads: () => all.flatMap((o) => (o.pal ? [{ who: o.who, at: o.pal.group.position.clone().setY(o.pal.group.position.y + 0.5) }] : [])),
  };
}
