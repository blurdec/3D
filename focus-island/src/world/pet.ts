import gsap from 'gsap';
import * as THREE from 'three';
import { Kit, kitMesh, look, S } from './kit';
import { shared } from './shared';

/** What the timer is doing, which is what the cat does too. */
export type Mood = 'focus' | 'rest' | 'idle';
export interface Pet { group: THREE.Group; move(time: number, mood: Mood): void; hop(times?: number): void }
const { PI, sin, cos } = Math;

/** Mali the cat, who reads along while you focus. Made from turned shapes, like everything else. */
export function buildPet(): Pet {
  const cream = look(S.plaster, '#fff3df'), ginger = look(S.plaster, '#f0ac68'), pink = look(S.plaster, '#f7a8b4'), ink = look(S.metal, '#2c2624'), scarf = look(S.plaster, '#8fd0b6'), white = look(S.lamp, '#ffffff', 0, -2), paper = look(S.plaster, '#fffaf0'), cover = look(S.plaster, '#7fb3dc');
  const part = (draw: (k: Kit) => void): THREE.Mesh => { const k = new Kit(); draw(k); return kitMesh(k.build()); };
  /** A thin line that hangs like a smile, `wide` to each side. */
  const curve = (k: Kit, x: number, y: number, wide: number, z: number, thick = 0.0036): void => { for (let i = 0; i < 6; i++) { const at = (t: number): [number, number, number] => [x + cos(t) * wide, y - sin(t) * wide * 0.8, z]; k.bar(at((i / 6) * PI), at(((i + 1) / 6) * PI), thick, ink, 5); } };
  const body = part((k) => {
    k.lathe(0, 0, [[0.0001, 0], [0.17, 0.005], [0.215, 0.07], [0.205, 0.17], [0.16, 0.28], [0.1, 0.36], [0.0001, 0.38]], 26, cream, undefined, true);
    k.lathe(0, 0, [[0.115, 0.31], [0.15, 0.335], [0.15, 0.36], [0.1, 0.385]], 18, scarf).place(0.07, 0.29, 0.125, 0.2, () => k.box(0, -0.06, 0, 0.055, 0.11, 0.022, scarf), -0.25);
    for (const s of [-1, 1]) k.ball(s * 0.115, 0.045, 0.15, 0.072, cream, 12, 0.72).ball(s * 0.115, 0.05, 0.212, 0.018, pink, 7, 0.8);
  });
  const head = part((k) => {
    k.ball(0, 0.15, 0, 0.205, cream, 28, 0.86);
    for (const s of [-1, 1]) {
      k.place(s * 0.118, 0.255, -0.005, 0, () => k.lathe(0, 0, [[0.08, 0], [0.05, 0.06], [0.006, 0.125]], 12, s > 0 ? ginger : cream), 0.05, s * -0.34);
      k.place(s * 0.118, 0.258, 0.034, 0, () => k.lathe(0, 0, [[0.046, 0], [0.004, 0.082]], 9, pink), 0.1, s * -0.34);
      k.ball(s * 0.128, 0.108, 0.148, 0.027, pink, 9, 0.6);
    }
    k.ball(0, 0.118, 0.195, 0.013, pink, 8, 0.7);
    // A smile: two small curves that meet under the nose.
    for (const s of [-1, 1]) curve(k, s * 0.013, 0.106, 0.013, 0.197);
    // A ginger patch over one ear.
    k.place(0.085, 0.215, 0.02, 0.5, () => k.ball(0, 0, 0, 0.115, ginger, 20, 0.82));
    for (const s of [-1, 1]) for (const y of [0.112, 0.09]) k.bar([s * 0.12, y, 0.17], [s * 0.225, y + (y - 0.1) * 1.4, 0.15], 0.0022, ink, 3);
  });
  const awake = part((k) => { for (const s of [-1, 1]) k.ball(s * 0.08, 0.15, 0.178, 0.026, ink, 12, 1.2).ball(s * 0.08 + 0.009, 0.162, 0.2, 0.0085, white, 7); });
  const shut = part((k) => { for (const s of [-1, 1]) curve(k, s * 0.08, 0.152, 0.024, 0.188, 0.0048); });
  const paw = (): THREE.Mesh => part((k) => k.ball(0, -0.055, 0.045, 0.045, cream, 10).bar([0, 0, 0], [0, -0.05, 0.04], 0.042, cream, 9));
  const left = paw(), right = paw(), book = part((k) => {
    for (const s of [-1, 1]) k.place(0, 0, 0, 0, () => k.box(s * 0.066, 0, 0, 0.13, 0.012, 0.17, cover, { bottom: true }).box(s * 0.063, 0.012, 0, 0.12, 0.014, 0.156, paper), 0, s * 0.22);
  }), leaf = part((k) => k.quad([0, 0, 0.075], [0.115, 0, 0.075], [0.115, 0, -0.075], [0, 0, -0.075], paper, undefined, true)), tail = part((k) => {
    let last: [number, number, number] = [0, 0, 0];
    for (let i = 1; i <= 9; i++) { const t = i / 9, next: [number, number, number] = [sin(t * 2.6) * 0.17, t * 0.05 + t * t * 0.2, -cos(t * 1.4) * 0.02 - sin(t * 2.2) * 0.14]; k.bar(last, next, 0.036 - t * 0.008, i > 6 ? ginger : cream, 9, 0.035 - t * 0.008).ball(...next, 0.0345 - t * 0.008, i > 6 ? ginger : cream, 9); last = next; }
  });
  const iron = look(S.metal, '#4a4038'), lantern = part((k) => {
    k.lathe(0.36, 0.05, [[0.0001, 0], [0.066, 0.002], [0.066, 0.022], [0.05, 0.03]], 10, iron).lathe(0.36, 0.05, [[0.044, 0.03], [0.048, 0.08], [0.04, 0.13]], 10, look(S.lamp, '#ffcf87', 0, -0.9)).lathe(0.36, 0.05, [[0.064, 0.128], [0.03, 0.165], [0.012, 0.175], [0.0001, 0.176]], 10, iron);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + 0.6; k.bar([0.36 + sin(a) * 0.052, 0.025, 0.05 + cos(a) * 0.052], [0.36 + sin(a) * 0.05, 0.132, 0.05 + cos(a) * 0.05], 0.005, iron, 4); }
    for (let i = 0; i < 6; i++) { const at = (t: number): [number, number, number] => [0.36 + cos(t) * 0.036, 0.172 + sin(t) * 0.045, 0.05]; k.bar(at((i / 6) * PI), at(((i + 1) / 6) * PI), 0.004, iron, 4); }
  });
  const whole = new THREE.Group(), neck = new THREE.Group(), hold = new THREE.Group(), group = new THREE.Group();
  neck.position.y = 0.33; neck.add(head, awake, shut); left.position.set(-0.13, 0.27, 0.09); right.position.set(0.13, 0.27, 0.09); tail.position.set(0.05, 0.05, -0.17);
  book.position.y = 0; leaf.position.y = 0.03; hold.add(book, leaf); hold.position.set(0, 0.2, 0.25); hold.rotation.x = 0.85;
  whole.add(body, neck, left, right, tail, hold); group.add(whole, lantern);
  let shown = '', page = 0;
  const ease = { read: 0, nod: 0 };
  return {
    group,
    move(time, mood) {
      const asleep = mood === 'idle' && shared.glow.value > 0.6, now = asleep ? 'asleep' : mood;
      if (now !== shown) { shown = now; gsap.to(ease, { read: mood === 'focus' ? 1 : 0, nod: asleep ? 1 : 0, duration: 0.7, ease: 'power2.inOut' }); }
      const { read, nod } = ease, glad = mood === 'rest' ? 1 : 0;
      shut.visible = nod > 0.5; awake.visible = !shut.visible;
      hold.visible = read > 0.02; hold.scale.setScalar(Math.max(read, 0.01));
      // Turn a page every eight seconds.
      page = Math.min(1, (time % 8) / 0.9); leaf.rotation.z = 0.25 + page * (PI - 0.5); leaf.visible = page < 1;
      body.scale.set(1 + sin(time * 1.7) * 0.008, 1 + sin(time * 1.7) * 0.016, 1);
      neck.rotation.set(read * (0.4 + sin(time * 0.6) * 0.04) + nod * (0.42 + sin(time * 1.1) * 0.05), (1 - read) * (1 - nod) * sin(time * 0.45) * 0.35 + read * sin(time * 0.5) * 0.12, glad * sin(time * 2.2) * 0.12 + nod * 0.12);
      const lift = glad * (1.9 + sin(time * 4.4) * 0.35);
      left.rotation.set(-read * 0.75 - lift, 0, -glad * 0.3); right.rotation.set(-read * 0.75 - glad * (1.9 - sin(time * 4.4) * 0.35), 0, glad * 0.3);
      tail.rotation.set(0, sin(time * (nod ? 0.4 : 1.6)) * 0.35, 0);
    },
    hop(times = 1) {
      gsap.killTweensOf([whole.position, whole.scale]); whole.position.y = 0; whole.scale.set(1, 1, 1);
      const t = gsap.timeline({ repeat: times - 1 });
      t.to(whole.scale, { y: 0.8, x: 1.12, z: 1.12, duration: 0.12, ease: 'power2.out' }).to(whole.scale, { y: 1.1, x: 0.94, z: 0.94, duration: 0.16 }, '>').to(whole.position, { y: 0.42, duration: 0.26, ease: 'power2.out' }, '<').to(whole.position, { y: 0, duration: 0.22, ease: 'power2.in' }).to(whole.scale, { y: 0.88, x: 1.08, z: 1.08, duration: 0.08 }).to(whole.scale, { y: 1, x: 1, z: 1, duration: 0.45, ease: 'elastic.out(1, 0.45)' });
    },
  };
}
