import gsap from 'gsap';
import * as THREE from 'three';
import { furry, lampAt, type Furry } from './fur';
import { Kit, kitMesh, look, S } from './kit';
import { EU, EV, EW, EYE, K, LINE, smile, START, type Casts, type Part } from './mali';
import { blend, clamp, step, tone, type Cast, type V3 } from './sculpt';
import { shared } from './shared';

/** What the timer is doing, which is what the cat does too. */
export type Mood = 'focus' | 'rest' | 'idle';
export interface Pet { group: THREE.Group; move(time: number, mood: Mood, eye: THREE.Vector3): void; hop(times?: number): void }
const { PI, sin, cos, hypot, max, min, exp } = Math;

/** An eye: a clear wet ball with a painted iris. */
function eyeBall(): THREE.Mesh {
  const g = new THREE.SphereGeometry(EYE.r * K, 48, 40).rotateX(PI / 2), p = g.getAttribute('position'), tones = new Float32Array(p.count * 3), iris = tone('#b39a45'), ring = tone('#6b5524'), dark = tone('#050404'), pale = tone('#d8cdbf');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (EYE.r * K), y = p.getY(i) / (EYE.r * K), z = p.getZ(i), out = z > 0 ? hypot(x, y) / 0.93 : 2, hole = hypot(x / 0.97, y) / 0.93, spoke = 0.5 + 0.5 * sin(Math.atan2(y, x) * 40);
    let c = blend(iris, ring, clamp(step(0.6, 1, out) + spoke * 0.3)); c = blend(c, tone('#d9d48a'), 0.35 * step(0.3, -0.8, y)); c = blend(c, dark, step(0.77, 0.71, hole)); c = blend(blend(c, dark, 0.7 * exp(-(((out - 1) / 0.05) ** 2))), pale, step(1.02, 1.08, out)); tones.set(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(tones, 3));
  return new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.07 }));
}
const light = new THREE.MeshBasicMaterial({ color: '#fffdf6' });
/** The two bright spots that make an eye look alive, a large one and a small one opposite. */
const sparkle = (): THREE.Mesh[] => [[-0.27, 0.36, 0.2], [0.26, -0.3, 0.095]].map(([x, y, size]) => {
  const r = EYE.r * K, m = new THREE.Mesh(new THREE.CircleGeometry(size! * r, 20), light); m.position.set(x!, y!, Math.sqrt(1 - x! * x! - y! * y!)).multiplyScalar(r * 1.012); m.lookAt(m.position.clone().multiplyScalar(2)); return m;
});

/** An upper eyelid: half a ball that turns down over the eye, with short fur and a dark edge. */
function eyeLid(fur: V3): Furry {
  const r = EYE.r * K, g = new THREE.SphereGeometry(r * 1.045, 30, 14, 0, PI * 2, 0, PI / 2), position = g.getAttribute('position').array as Float32Array, normal = g.getAttribute('normal').array as Float32Array, n = position.length / 3, color = new Float32Array(n * 3), hair = new Float32Array(n), comb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = position[i * 3 + 1]! / r, up = new THREE.Vector3(0, 1, 0).addScaledVector(new THREE.Vector3().fromArray(normal, i * 3), -normal[i * 3 + 1]!).normalize();
    color.set(blend(LINE, fur, step(0.07, 0.12, y)), i * 3); hair[i] = 0.0065 * step(0.08, 0.2, y); up.toArray(comb, i * 3);
  }
  const c: Cast = { index: new Uint32Array(g.index!.array), position, normal, color, hair, comb };
  return furry(c, c);
}

/** Mali the cat, who reads along while you focus. */
function assemble(casts: Casts, touch: () => void, still: () => boolean): Pet {
  const iron = look(S.metal, '#4a4038'), part = (draw: (k: Kit) => void): THREE.Mesh => { const k = new Kit(); draw(k); return kitMesh(k.build()); }, lantern = part((k) => {
    k.lathe(0.36, 0.05, [[0.0001, 0], [0.066, 0.002], [0.066, 0.022], [0.05, 0.03]], 10, iron).lathe(0.36, 0.05, [[0.044, 0.03], [0.048, 0.08], [0.04, 0.13]], 10, look(S.lamp, '#ffcf87', 0, -0.9)).lathe(0.36, 0.05, [[0.064, 0.128], [0.03, 0.165], [0.012, 0.175], [0.0001, 0.176]], 10, iron);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + 0.6; k.bar([0.36 + sin(a) * 0.052, 0.025, 0.05 + cos(a) * 0.052], [0.36 + sin(a) * 0.05, 0.132, 0.05 + cos(a) * 0.05], 0.005, iron, 4); }
    for (let i = 0; i < 6; i++) { const at = (t: number): [number, number, number] => [0.36 + cos(t) * 0.036, 0.172 + sin(t) * 0.045, 0.05]; k.bar(at((i / 6) * PI), at(((i + 1) / 6) * PI), 0.004, iron, 4); }
  });
  const whole = new THREE.Group(), neck = new THREE.Group(), hold = new THREE.Group(), group = new THREE.Group(), body = new THREE.Group();
  const make = (k: Part): Furry => furry(...casts[k]), head = make('head'), trunk = make('trunk'), leg = [make('leg'), make('leg')] as const, tail = make('tail'), scarf = make('scarf');
  const parts = [head, trunk, ...leg, tail, scarf];
  head.group.position.set(0, 0.125, 0.025); neck.position.set(0, 0.435, 0.03); neck.add(head.group);
  const balls: THREE.Mesh[] = [], lids: Furry[] = [], lashes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const at = new THREE.Group(), ball = eyeBall(), lid = eyeLid(tone('#dfa066'));
    // Lashes, which the fur of her cheeks would hide if they were only painted on. Over open eyes they would look like a frown.
    const lash = part((k) => { const at = (i: number): V3 => { const a = PI * (0.12 + 0.76 * i / 14), r = EYE.r * K * (1.05 + 0.12 * sin(a)); return [cos(a) * r, 0.0035, sin(a) * r]; }; for (let i = 0; i < 14; i++) k.bar(at(i), at(i + 1), 0.0022, look(S.plaster, '#3a241a'), 5); }); lashes.push(lash); lid.group.add(lash);
    at.position.set(EYE.at[0] * K * s, EYE.at[1] * K, EYE.at[2] * K); at.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(EU[0], EU[1] * s, EU[2] * s), new THREE.Vector3(EV[0] * s, EV[1], EV[2]), new THREE.Vector3(EW[0] * s, EW[1], EW[2])));
    // The eyes look ahead rather than along their sockets, which point a little outwards.
    ball.rotation.y = -s * 0.17; at.add(ball, ...sparkle(), lid.group); head.group.add(at); balls.push(ball); lids.push(lid);
  }
  const hairs = part((k) => {
    for (const s of [-1, 1]) smile(s).forEach((p, i, all) => { const next = all[i + 1]; if (next) k.bar(p, next, 0.0019, look(S.plaster, '#5a3a30'), 5); });
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
      const row = i % 3, col = (i - row) / 3, a: V3 = [s * (0.024 + col * 0.008), -0.048 - row * 0.0085, 0.168 - col * 0.009], long = 0.15 + 0.03 * ((i * 7) % 5) / 4, at = (t: number): V3 => [a[0] + s * long * t, a[1] + long * t * (0.2 - row * 0.15) - 0.035 * t * t, a[2] + long * t * (0.1 - col * 0.1) - 0.04 * t * t];
      for (let j = 0; j < 4; j++) k.bar(at(j / 4), at((j + 1) / 4), 0.0011 * (1 - j / 5), look(S.plaster, '#fffdf8'), 3, 0.0011 * (1 - (j + 1) / 5));
    }
  });
  head.group.add(hairs);
  const paper = look(S.plaster, '#fffaf0'), cover = look(S.cloth, '#5d93bf'), book = part((k) => {
    for (const s of [-1, 1]) k.place(0, 0, 0, 0, () => { k.box(s * 0.076, 0, 0, 0.15, 0.01, 0.2, cover, { bottom: true }).box(s * 0.072, 0.01, 0, 0.138, 0.016, 0.184, paper); for (let i = 0; i < 8; i++) k.box(s * 0.072, 0.0262, -0.068 + i * 0.0185, 0.1 - (i % 3) * 0.012, 0.0006, 0.004, look(S.plaster, '#a99f92')); }, 0, s * 0.1);
  }), leaf = part((k) => k.quad([0, 0, 0.088], [0.135, 0, 0.088], [0.135, 0, -0.088], [0, 0, -0.088], paper, undefined, true));
  const [left, right] = leg; left.group.position.set(-0.056, 0.302, 0.085); right.group.position.set(0.056, 0.302, 0.085);
  // The tail swings from where it grows.
  const wag = new THREE.Group(); wag.position.set(START[0], 0, START[2]); tail.group.position.set(-START[0], 0, -START[2]); wag.add(tail.group);
  leaf.position.y = 0.03; hold.add(book, leaf); hold.position.set(0, 0.012, 0.345); hold.rotation.x = 0.16;
  body.add(trunk.group, scarf.group); whole.add(body, neck, left.group, right.group, wag, hold); group.add(whole, lantern);
  let shown = '', page = 0, blink = 3, layers = 0;
  const ease = { read: 0, nod: 0 }, lamp = new THREE.Vector3(), middle = new THREE.Vector3();
  return {
    group,
    move(time, mood, eye) {
      const asleep = mood === 'idle' && shared.glow.value > 0.6, now = asleep ? 'asleep' : mood;
      if (now !== shown) { shown = now; gsap.to(ease, { read: mood === 'focus' ? 1 : 0, nod: asleep ? 1 : 0, duration: still() ? 0 : 0.9, ease: 'power2.inOut', onUpdate: touch }); }
      const { read, nod } = ease, glad = mood === 'rest' ? 1 : 0;
      group.localToWorld(lampAt.copy(lamp.set(0.36, 0.13, 0.05)));
      // Single hairs only matter close by.
      const away = eye.distanceTo(group.getWorldPosition(middle)), n = away < 5 ? 14 : away < 11 ? 8 : away < 20 ? 4 : 2;
      if (n !== layers) { layers = n; for (const p of parts) p.layers(n); for (const l of lids) l.layers(n); }
      hold.visible = read > 0.02; hold.scale.setScalar(max(read, 0.01));
      // Turn a page every eight seconds, with a paw.
      page = min(1, (time % 8) / 0.9); leaf.rotation.z = 0.12 + page * (PI - 0.24); leaf.visible = page < 1;
      const turn = read * (page < 1 ? sin(page * PI) : 0);
      // A blink now and then, sleepy eyes while reading, shut when asleep.
      if (time > blink + 0.22 || time < blink - 8) blink = time + 2 + ((time * 7.3) % 4);
      const shut = clamp(max(nod * 1.02, time > blink ? sin(((time - blink) / 0.22) * PI) : 0, glad * 0.1)); for (const l of lids) { l.group.rotation.x = -0.72 + 1.38 * shut; l.group.scale.setScalar(1 + 0.18 * step(0.6, 1, shut)); } for (const l of lashes) l.visible = shut > 0.8;
      balls.forEach((b, i) => { b.rotation.x = read * 0.42; b.rotation.y = (i ? -0.17 : 0.17) + read * sin(time * 0.5) * 0.1; });
      const breath = sin(time * (nod > 0.5 ? 1.1 : 1.7)); body.scale.set(1 + breath * 0.008, 1 + breath * 0.006, 1 + breath * 0.012);
      neck.rotation.set(read * (0.26 + sin(time * 0.6) * 0.03) + nod * (0.2 + breath * 0.025), (1 - read) * (1 - nod) * sin(time * 0.45) * 0.35 + read * sin(time * 0.5) * 0.1, glad * sin(time * 2.2) * 0.1 + nod * 0.14);
      neck.position.z = 0.03 + read * 0.025 + nod * 0.015; neck.position.y = 0.435 - nod * 0.02;
      // A wave with one paw while resting.
      left.group.rotation.set(-glad * (2.1 + sin(time * 4.4) * 0.3), 0, -glad * 0.25); right.group.rotation.set(-turn * 0.62, 0, -turn * 0.15);
      wag.rotation.y = sin(time * (nod ? 0.4 : 1.3)) * 0.07 + 0.03;
    },
    hop(times = 1) {
      gsap.killTweensOf([whole.position, whole.scale]); whole.position.y = 0; whole.scale.set(1, 1, 1);
      const t = gsap.timeline({ repeat: times - 1 });
      t.to(whole.scale, { y: 0.8, x: 1.12, z: 1.12, duration: 0.12, ease: 'power2.out' }).to(whole.scale, { y: 1.1, x: 0.94, z: 0.94, duration: 0.16 }, '>').to(whole.position, { y: 0.42, duration: 0.26, ease: 'power2.out' }, '<').to(whole.position, { y: 0, duration: 0.22, ease: 'power2.in' }).to(whole.scale, { y: 0.88, x: 1.08, z: 1.08, duration: 0.08 }).to(whole.scale, { y: 1, x: 1, z: 1, duration: 0.45, ease: 'elastic.out(1, 0.45)' });
    },
  };
}

/** She joins the island as soon as she is ready. `touch` asks for a new frame, `still` says whether nothing may move. */
export const buildPet = (touch: () => void, still: () => boolean): Promise<Pet> => new Promise((done, fail) => {
  const w = new Worker(new URL('./pet.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }: MessageEvent<Casts>) => { w.terminate(); done(assemble(data, touch, still)); };
  w.onerror = (e) => { w.terminate(); fail(new Error(e.message || 'pet worker')); };
});
