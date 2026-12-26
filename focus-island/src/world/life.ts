import * as THREE from 'three';
import type { Festival } from '../seasons';
import { fromTown, stageAt, seabed } from './here';
import { dice, height } from './layout';
import { phone, shared } from './shared';
import { airShapes } from './shapes';
import { toyMaterial, type Shapes } from './toy';

/* Butterflies, birds, petals on the wind, clouds and a balloon: what moves when nobody does anything. */
export interface Life { group: THREE.Group; /** What falls from the sky while a festival is on. */ season(f: Pick<Festival, 'falls' | 'tones'> | undefined): void; /** The colours of the butterflies that have been here. */ flutter(tones: readonly string[]): void; move(time: number, rounds: number, eye: THREE.Vector3): void }

export function buildLife(shapes: Shapes): Life {
  const group = new THREE.Group(), roll = dice(77), material = toyMaterial(0, false, false), m = new THREE.Matrix4(), o = new THREE.Object3D(), side = new THREE.Object3D(), c = new THREE.Color();
  o.add(side);
  const many = (name: string, n: number, tones: readonly string[], each = 1): THREE.InstancedMesh => {
    const x = new THREE.InstancedMesh(shapes.get(name), material, n * each);
    for (let i = 0; i < n * each; i++) x.setColorAt(i, c.set(tones[Math.floor(i / each) % tones.length]!));
    x.frustumCulled = false; group.add(x);
    return x;
  };
  /** Two wings that beat, on a body at `o`. */
  const flap = (mesh: THREE.InstancedMesh, i: number, angle: number, out: number): void => {
    o.updateMatrix();
    for (const g of [1, -1]) { side.position.set(g * out, 0, 0); side.rotation.set(0, 0, g * angle); side.scale.set(g, 1, 1); side.updateMatrix(); mesh.setMatrixAt(i * 2 + (g > 0 ? 0 : 1), m.multiplyMatrices(o.matrix, side.matrix)); }
  };

  const FLY = 9, WILD = ['#ffc4d2', '#bfe0ff', '#ffe08f', '#d9c8fb', '#ffffff'], wings = many('wing', FLY, WILD, 2);
  (wings.material as THREE.Material).side = THREE.DoubleSide;
  const flies = Array.from({ length: FLY }, (_, i) => ({ x: i < 3 ? 1.2 + roll() * 2 : (roll() - 0.5) * 15, z: i < 3 ? 1 + roll() * 1.4 : (roll() - 0.5) * 14, a: roll() * 9, r: 0.7 + roll() * 1.1, v: 0.35 + roll() * 0.3, h: 0.7 + roll() * 0.6 }));
  const BIRDS = phone ? 5 : 8, birds = many('bird', BIRDS, ['#ffffff', '#bfe0ff', '#ffd9c4']), arms = many('feather', BIRDS, ['#ffffff', '#bfe0ff', '#ffd9c4'], 2);
  const flock = Array.from({ length: BIRDS }, (_, i) => ({ r: 15 + roll() * 11, h: 7.5 + roll() * 4, a: roll() * 0.9 + (i % 2) * 3.1, v: 0.09 + roll() * 0.03 }));
  const USUAL = ['#ffc9d6', '#fff0c8', '#cfe8b0', '#ffffff'], FEW = phone ? 16 : 28, PETALS = phone ? 34 : 64, petals = many('feather_far', PETALS, USUAL), feather = petals.geometry;
  petals.count = FEW;
  let falls: Festival['falls'], big = 1;
  const loose = Array.from({ length: PETALS }, () => ({ x: (roll() - 0.5) * 24, z: (roll() - 0.5) * 20, h: 1 + roll() * 3.4, a: roll() * 20, v: 0.35 + roll() * 0.4, s: 0.2 + roll() * 0.18 }));

  /* Round white clouds, some low enough to stand behind the island. */
  const white = new THREE.MeshLambertMaterial({ fog: false }), CLOUDS = 13, fleece = (['cloud_a', 'cloud_b'] as const).map((n) => { const x = new THREE.InstancedMesh(shapes.get(n), white, CLOUDS); x.count = 0; x.frustumCulled = false; group.add(x); return x; });
  const drift = Array.from({ length: CLOUDS }, (_, i) => ({ a: (i / CLOUDS) * Math.PI * 2 + roll() * 0.4, r: 118 + roll() * 55, h: 16 + roll() * 26, s: 7 + roll() * 8, k: i % 3 === 1 ? 1 : 0 }));
  const balloon = new THREE.Mesh(shapes.get('balloon'), material);
  group.add(balloon);

  let known = '';
  return {
    group,
    flutter(tones) {
      const all = tones.length < 3 ? [...tones, ...WILD.slice(0, 4)] : tones, k = all.join();
      if (k === known) return;
      known = k;
      for (let i = 0; i < FLY * 2; i++) wings.setColorAt(i, c.set(all[Math.floor(i / 2) % all.length]!));
      wings.instanceColor!.needsUpdate = true;
    },
    season(f) {
      if (f?.falls === falls) return;
      falls = f?.falls;
      const mine = falls, put = (shape: THREE.BufferGeometry, size: number): void => {
        petals.geometry = shape; big = size; petals.count = mine ? PETALS : FEW;
        for (let i = 0; i < PETALS; i++) petals.setColorAt(i, c.set((f?.tones ?? USUAL)[i % (f?.tones ?? USUAL).length]!));
        petals.instanceColor!.needsUpdate = true;
      };
      if (!mine || mine === 'petal') put(feather, 1); else airShapes().then((s) => { if (mine === falls) put(s.get(`fall_${mine}`)!, mine === 'leaf' ? 0.62 : 0.46); }, (e: unknown) => { falls = undefined; console.error(e); });
    },
    move(time, rounds, eye) {
      const night = shared.glow.value > 0.6, town = stageAt(rounds) > 0, falling = shared.wet.value > 0.15 || shared.snow.value > 0.15;
      // Butterflies wait for better weather, and birds for the rain to end.
      wings.visible = !night && !falling; birds.visible = arms.visible = shared.glow.value < 0.9 && shared.wet.value < 0.15;
      if (wings.visible) {
        flies.forEach((f, i) => {
          const t = time * f.v + f.a, x = f.x + Math.sin(t) * f.r + Math.sin(t * 2.3) * 0.25, z = f.z + Math.cos(t * 0.8) * f.r, dx = Math.cos(t) * f.r + Math.cos(t * 2.3) * 0.57, dz = -Math.sin(t * 0.8) * f.r * 0.8;
          o.position.set(x, Math.max(0.3, height(seabed(), f.x, f.z)) + f.h + Math.sin(t * 3.1) * 0.16, z); o.rotation.set(0.25, Math.atan2(-dx, -dz), 0, 'YXZ'); o.scale.setScalar(1.05);
          flap(wings, i, 0.35 + Math.sin(time * 13 + f.a) * 0.8, 0.008);
        });
        wings.instanceMatrix.needsUpdate = true;
      }
      if (birds.visible) {
        flock.forEach((b, i) => {
          const t = b.a + time * b.v, x = Math.cos(t) * b.r - (town ? 5 : 0), z = Math.sin(t) * b.r * 0.8 - (town ? 12 : 2), glide = Math.sin(time * 0.35 + b.a * 3) > 0.2;
          o.position.set(x, b.h + Math.sin(time * 0.5 + b.a) * 0.5, z); o.rotation.set(0, -t, -0.22, 'YXZ'); o.rotation.y = Math.atan2(Math.sin(t), -Math.cos(t) * 0.8); o.scale.setScalar(1.35);
          o.updateMatrix(); birds.setMatrixAt(i, o.matrix); flap(arms, i, glide ? 0.12 : Math.sin(time * 9 + b.a * 7) * 0.6 + 0.1, 0.06);
        });
        birds.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
      }
      loose.forEach((p, i) => {
        const t = (time * p.v + p.a) % 20, x = p.x - 10 + t;
        o.position.set(x, 1.3 + p.h + Math.sin(t * 1.3) * 0.5 - t * (falls ? 0.15 : 0.09), p.z + Math.sin(t * 0.9 + p.a) * 0.8); o.rotation.set(t * 1.7, t * 0.9, t * 1.2); o.scale.setScalar(p.s * big * Math.min(1, t, 20 - t) * THREE.MathUtils.smoothstep(o.position.distanceTo(eye), 2.5, 7)); o.updateMatrix(); petals.setMatrixAt(i, o.matrix);
      });
      petals.instanceMatrix.needsUpdate = true;
      // Clouds glow with the light of the sky, so their undersides never turn grey.
      white.color.copy(shared.cloud.value).multiplyScalar(0.2); white.emissive.copy(shared.cloud.value).multiplyScalar(night ? 0.42 : 0.82);
      const n = [0, 0];
      drift.forEach((d) => { const a = d.a + time * 0.0022; o.position.set(Math.sin(a) * d.r - 8, d.h, Math.cos(a) * d.r - 22); o.rotation.set(0, a, 0); o.scale.set(d.s * 1.25, d.s, d.s); o.updateMatrix(); fleece[d.k]!.setMatrixAt(n[d.k]!++, o.matrix); });
      fleece.forEach((f, k) => { f.count = n[k]!; f.instanceMatrix.needsUpdate = true; });
      const t = time * 0.012 + 2.4, [bx, bz] = town ? fromTown(20, 4) : [-6, -24];
      balloon.position.set(bx + Math.sin(t) * 22, 13 + Math.sin(time * 0.17) * 1.2, bz + Math.cos(t) * 14); balloon.rotation.y = time * 0.06; balloon.scale.setScalar(1.6);
    },
  };
}
