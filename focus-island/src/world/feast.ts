import * as THREE from 'three';
import { FESTIVALS, type FestId } from '../seasons';
import { isle, seabed } from './here';
import { CAT, dice, height, inland, landOf, OPENS } from './layout';
import { phone, shared } from './shared';
import { airShapes, shapesOf } from './shapes';
import { toyMaterial } from './toy';

/* What a festival adds on its evenings: bats, sky lanterns and krathongs, or fireworks far out over the sea. */
export interface Feast { group: THREE.Group; show(id: FestId | undefined): void; move(time: number, dt: number, quiet: boolean, still: boolean): void }

/** With all the land that can be bought, so no boat ends up on it. */
const BATS = 7, LANTERNS = phone ? 12 : 20, BOATS = 9, SHELLS = 3, SPARKS = phone ? 90 : 150;
export function buildFeast(changed: () => void): Feast {
  const group = new THREE.Group(), roll = dice(1231), o = new THREE.Object3D(), side = new THREE.Object3D(), m = new THREE.Matrix4(), material = toyMaterial(0, false, false);
  o.add(side);
  const many = (shape: THREE.BufferGeometry | undefined, n: number): THREE.InstancedMesh => { const x = new THREE.InstancedMesh(shape, material, n); x.frustumCulled = false; group.add(x); return x; };
  let kind: 'bats' | 'lanterns' | 'fireworks' | undefined, parts: { bats?: THREE.InstancedMesh; wings?: THREE.InstancedMesh; lanterns?: THREE.InstancedMesh; boats?: THREE.InstancedMesh; sparks?: THREE.Points } = {};

  const flock = Array.from({ length: BATS }, (_, i) => ({ r: 2.6 + roll() * 3.4, h: 2.5 + roll() * 2.1, a: roll() * 6.3, v: (0.34 + roll() * 0.2) * (i % 3 ? 1 : -1), z: -1 - roll() * 3.5 }));
  const lamps = Array.from({ length: LANTERNS }, (_, i) => ({ x: (roll() - 0.5) * 46, z: i < 5 ? -7 - roll() * 7 : -16 - roll() * 34, a: roll(), v: 0.012 + roll() * 0.008, s: 1.1 + roll() * 0.8 }));
  /** Places on the water in front of the beach. */
  const boats: { x: number; z: number; a: number }[] = [];
  /** All the land there can be here, so no boat ends up on it. */
  const EVERY = landOf(isle, OPENS, isle ? 0 : 7);
  for (let tries = 0; boats.length < BOATS && tries < 900; tries++) { const x = (roll() - 0.5) * 34, z = (roll() - 0.5) * 32, d = inland(EVERY, x, z); if (d < -1.6 && d > -6.5 && z > -9 && boats.every((b) => Math.hypot(b.x - x, b.z - z) > 3)) boats.push({ x, z, a: roll() * 6.3 }); }

  /* Fireworks: soft dots that open into a ball, hang for a moment and fade. */
  const shells = Array.from({ length: SHELLS }, () => new THREE.Vector4(0, 0, 0, 9)), tints = Array.from({ length: SHELLS }, () => new THREE.Color());
  const PAIRS = ['#ffd27a', '#ffb0c8', '#a9dcff', '#c9b8ff', '#bff0c8'];
  let next = 1.5, turn = 0;
  function sparks(): THREE.Points {
    const n = SHELLS * SPARKS, way = new Float32Array(n * 4), own = new Float32Array(n), g = new THREE.BufferGeometry();
    for (let i = 0; i < n; i++) { const y = 1 - (2 * ((i % SPARKS) + 0.5)) / SPARKS, a = (i % SPARKS) * 2.39996, r = Math.sqrt(1 - y * y); way.set([Math.cos(a) * r, y, Math.sin(a) * r, 0.82 + roll() * 0.3], i * 4); own[i] = Math.floor(i / SPARKS); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('way', new THREE.BufferAttribute(way, 4)); g.setAttribute('own', new THREE.BufferAttribute(own, 1));
    const p = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { shells: { value: shells }, tints: { value: tints }, dots: { value: 900 } },
      vertexShader: `attribute vec4 way; attribute float own; uniform vec4 shells[${SHELLS}]; uniform vec3 tints[${SHELLS}]; uniform float dots; varying vec3 vTone; varying float vFade;
        void main() {
          vec4 s = shells[int(own + .5)]; float t = s.w;
          vec3 p = s.xyz + way.xyz * way.w * 9. * (1. - exp(-t * 2.6)) - vec3(0., .75 * t * t, 0.);
          vFade = smoothstep(0., .08, t) * (1. - smoothstep(1.1, 2.7, t)) * (.75 + .25 * sin(t * 26. + way.x * 40.) * step(1.2, t));
          vTone = mix(vec3(1.), tints[int(own + .5)], smoothstep(0., .5, t));
          vec4 v = viewMatrix * vec4(p, 1.); gl_Position = vFade > .01 ? projectionMatrix * v : vec4(2., 2., 2., 1.); gl_PointSize = clamp(.62 * dots / -v.z, 2., 22.);
        }`,
      fragmentShader: `varying vec3 vTone; varying float vFade; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vTone * vTone, (1. - smoothstep(.05, .5, d)) * vFade * .85);
          #include <colorspace_fragment>
        }`,
    }));
    p.frustumCulled = false; p.renderOrder = 2; group.add(p);
    return p;
  }

  return {
    group,
    show(id) {
      const want = id && FESTIVALS[id].night;
      if (want === kind) return;
      kind = want; group.clear(); parts = {};
      if (kind === 'fireworks') parts.sparks = sparks();
      else if (kind) Promise.all([airShapes(), kind === 'lanterns' ? shapesOf('krathong').then((s) => s.get('krathong')) : undefined]).then(([air, boat]) => {
        if (kind !== want) return;
        if (want === 'bats') parts = { bats: many(air.get('bat'), BATS), wings: many(air.get('batwing'), BATS * 2) };
        else parts = { lanterns: many(air.get('lonelantern'), LANTERNS), boats: many(boat, boats.length) };
        for (const x of Object.values(parts)) x.visible = false;
        changed();
      }, (e: unknown) => { kind = undefined; console.error(e); });
    },
    move(time, dt, quiet, still) {
      const night = shared.glow.value > 0.6, { bats, wings, lanterns, boats: fleet, sparks: dots } = parts;
      if (bats && wings) {
        bats.visible = wings.visible = night;
        if (night) {
          flock.forEach((b, i) => {
            const t = b.a + time * b.v, flap = Math.sin(time * 11 + b.a * 9) * 0.62;
            o.position.set(CAT.x + Math.cos(t) * b.r, height(seabed(), CAT.x, CAT.z) + b.h + Math.sin(t * 2.7) * 0.35, CAT.z + b.z + Math.sin(t) * b.r * 0.55);
            o.rotation.set(0.1, Math.atan2(-Math.sin(t) * b.v, Math.cos(t) * 0.55 * b.v), 0, 'YXZ'); o.scale.setScalar(1.55); o.updateMatrix(); bats.setMatrixAt(i, o.matrix);
            for (const g of [1, -1]) { side.position.set(g * 0.05, 0.02, 0); side.rotation.set(0, 0, g * flap); side.scale.set(g, 1, 1); side.updateMatrix(); wings.setMatrixAt(i * 2 + (g > 0 ? 0 : 1), m.multiplyMatrices(o.matrix, side.matrix)); }
          });
          bats.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
        }
      }
      if (lanterns && fleet) {
        lanterns.visible = night; fleet.visible = true;
        if (night) lamps.forEach((l, i) => {
          const t = (l.a + time * l.v) % 1, full = Math.min(1, t * 9, (1 - t) * 6);
          o.position.set(l.x + Math.sin(time * 0.2 + l.a * 20) * 0.7 + t * 3, 1.5 + t * 27, l.z); o.rotation.set(Math.sin(time * 0.5 + l.a * 9) * 0.05, l.a * 6, Math.cos(time * 0.4 + l.a * 7) * 0.05); o.scale.setScalar(l.s * full + 1e-4); o.updateMatrix(); lanterns.setMatrixAt(i, o.matrix);
        });
        boats.forEach((b, i) => { o.position.set(b.x + Math.sin(time * 0.11 + b.a) * 0.5, Math.sin(time * 1.1 + b.a) * 0.035 - 0.03, b.z + Math.cos(time * 0.09 + b.a) * 0.5); o.rotation.set(Math.sin(time * 0.9 + b.a) * 0.04, b.a + time * 0.05, 0); o.scale.setScalar(1.15); o.updateMatrix(); fleet.setMatrixAt(i, o.matrix); });
        lanterns.instanceMatrix.needsUpdate = fleet.instanceMatrix.needsUpdate = true;
      }
      if (dots) {
        dots.visible = night && !still;
        (dots.material as THREE.ShaderMaterial).uniforms.dots!.value = innerHeight * Math.min(devicePixelRatio, 2) * 1.6;
        for (const s of shells) s.w = Math.min(s.w + dt, 9);
        // Nothing new goes up while someone is reading.
        if (dots.visible && !quiet && (next -= dt) < 0) {
          next = 2.2 + Math.random() * 3.4; const i = (turn = (turn + 1) % SHELLS);
          shells[i]!.set(-6 + (Math.random() - 0.5) * 46, 17 + Math.random() * 12, -52 - Math.random() * 18, 0); tints[i]!.set(PAIRS[Math.floor(Math.random() * PAIRS.length)]!);
        }
      }
    },
  };
}
