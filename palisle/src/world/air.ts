import * as THREE from 'three';
import { SHARE, snowNow } from '../snow';
import type { Air } from '../weather';
import { CAT, dice, height } from './layout';
import { phone, shared } from './shared';
import { airShapes } from './shapes';
import { toyMaterial } from './toy';

/* Rain and snow around whoever looks, rings where drops land, and an umbrella over the rug. */
export interface Weather { group: THREE.Group; set(a: Air): void; move(dt: number, camera: THREE.PerspectiveCamera, still: boolean, pixels: number, ratio: number): boolean }

/** Everything falls inside a box in front of the camera, and what leaves it comes in again on the other side. `rim` is 0 at its walls. */
const BOX = 'const vec3 BOX = vec3(12., 8., 12.); vec3 around(vec3 p, vec3 mid) { return mod(p - mid + BOX * wide * .5, BOX * wide) - BOX * wide * .5 + mid; } float rim(vec3 p, vec3 mid) { vec3 d = abs(p - mid) / (BOX * wide * .5); return 1. - smoothstep(.82, 1., max(d.x, max(d.y, d.z))); }';
/** The pole stands behind the rug, so the face stays free. */
const POLE = { x: CAT.x + 0.1, z: CAT.z - 0.66 };

export function buildAir(ground: (x: number, z: number) => number, redraw: () => void): Weather {
  const group = new THREE.Group(), roll = dice(404), RAIN = phone ? 760 : 1500, SNOW_NEAR = phone ? 380 : 560, SNOW_FAR = phone ? 520 : 820, RINGS = phone ? 22 : 40, low = height(0, POLE.x, POLE.z);
  const seeds = (n: number): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => roll()), 4);
  const uniforms = { time: shared.time, much: { value: 0 }, wide: { value: 1.8 }, eye: { value: new THREE.Vector3() }, mid: { value: new THREE.Vector3() }, low: shared.low, dry: { value: new THREE.Vector4(POLE.x, low + 1.7, POLE.z, 0) } };
  const soft = { transparent: true, depthWrite: false, fog: false, toneMapped: false } as const;

  const plane = new THREE.PlaneGeometry(1, 1), streak = new THREE.InstancedBufferGeometry();
  streak.index = plane.index; streak.setAttribute('position', plane.attributes.position!); streak.setAttribute('seed', seeds(RAIN)); streak.instanceCount = RAIN;
  const rain = new THREE.Mesh(streak, new THREE.ShaderMaterial({
    ...soft, side: THREE.DoubleSide, uniforms,
    vertexShader: `attribute vec4 seed; uniform float time, much, wide; uniform vec3 eye, mid; uniform vec4 dry; varying vec2 vAt; varying float vFade; ${BOX}
      void main() {
        vec3 fall = vec3(.09, -1., .03), p = around(seed.xyz * BOX * wide + fall * time * (6.5 + seed.w * 2.5), mid);
        float far = distance(p, eye);
        vAt = position.xy; vFade = smoothstep(1.4, 3.2, far) * rim(p, mid) * step(seed.w, much);
        if (distance(p.xz, dry.xz) < dry.w && p.y < dry.y) vFade = 0.;
        vec3 side = normalize(cross(fall, p - eye));
        p += normalize(fall) * position.y * (.3 + seed.w * .2) + side * position.x * .023;
        gl_Position = vFade > 0. ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `uniform vec3 low; varying vec2 vAt; varying float vFade;
      void main() { float a = (1. - smoothstep(.2, .5, abs(vAt.x))) * (1. - smoothstep(.1, .5, abs(vAt.y))); gl_FragColor = vec4(mix(low, vec3(1.), .55), a * vFade * .62); 
        #include <colorspace_fragment>
      }`,
  }));

  /* Snow stays where it is in the world, whatever the camera does: a box of flakes around the place looked at, and a wider, thinner one for when one stands far off. */
  const flakes = (count: number, size: THREE.Vector3, outer: boolean): THREE.Points => {
    const dots = new THREE.BufferGeometry();
    dots.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); dots.setAttribute('seed', new THREE.BufferAttribute(seeds(count).array, 4));
    return new THREE.Points(dots, new THREE.ShaderMaterial({
      ...soft, uniforms: { time: shared.time, low: shared.low, centre, proj, dpr, size: { value: size }, outer: { value: outer } },
      vertexShader: `attribute vec4 seed; uniform float time, proj, dpr; uniform bool outer; uniform vec3 size, centre; varying float vFade;
        void main() {
          float t = time * (.22 + seed.w * .2), turn = seed.w * 40.;
          // One light wind from the west, and each flake sways on its own.
          vec3 drift = vec3(time * .16 + sin(time * .7 + turn) * .22, -t, time * .05 + cos(time * .55 + turn) * .18);
          vec3 p = mod(seed.xyz * size + drift - centre + size * .5, size) - size * .5 + centre;
          vec3 inBox = abs(p - centre) / (size * .5);
          vec4 v = viewMatrix * vec4(p, 1.); float far = -v.z;
          gl_Position = projectionMatrix * v;
          float wide = (.026 + fract(seed.w * 13.) * .026) * proj / max(far, .1);
          gl_PointSize = clamp(wide, 1., 6. * dpr);
          // Nothing right in front of the lens, and specks too small to see fade instead of sparkling.
          float fill = 1. - smoothstep(.68, 1., max(inBox.x, max(inBox.y, inBox.z)));
          vec3 inner = abs(p - centre) / vec3(6., 3.5, 6.);
          if (outer) fill *= smoothstep(.62, 1.05, max(inner.x, max(inner.y, inner.z)));
          vFade = smoothstep(1.6, 4.5, far) * fill * smoothstep(.35, 1.3, wide);
          if (vFade <= 0.) gl_Position = vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: `uniform vec3 low; varying float vFade; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(mix(low, vec3(1.), .8), (1. - smoothstep(.2, .5, d)) * vFade * .8);
          #include <colorspace_fragment>
        }`,
    }));
  };
  const snow = new THREE.Group(), centre = { value: new THREE.Vector3() }, proj = { value: 900 }, dpr = { value: 1 };
  const nearSnow = flakes(SNOW_NEAR, new THREE.Vector3(12, 7, 12), false), farSnow = flakes(SNOW_FAR, new THREE.Vector3(34, 11, 34), true);
  snow.add(nearSnow, farSnow);
  for (const o of snow.children) { o.frustumCulled = false; o.renderOrder = 3; }
  let falling = 0, drawn = -1;

  const rings = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    ...soft, uniforms: { low: shared.low, much: uniforms.much },
    vertexShader: 'attribute float age; varying vec2 vAt; varying float vAge; void main() { vAt = uv * 2. - 1.; vAge = age; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 low; uniform float much; varying vec2 vAt; varying float vAge;
      void main() { float d = length(vAt), r = .15 + vAge * .8, w = .16 * (1. - vAge * .5); float a = (1. - smoothstep(0., w, abs(d - r))) * (1. - vAge); if (a < .01) discard; gl_FragColor = vec4(mix(low, vec3(1.), .6), a * much * .6);
        #include <colorspace_fragment>
      }`,
  }), RINGS), age = new THREE.InstancedBufferAttribute(new Float32Array(RINGS), 1), m = new THREE.Matrix4(), ahead = new THREE.Vector3();
  rings.geometry.setAttribute('age', age);
  const drops = Array.from({ length: RINGS }, () => ({ t: roll(), v: 1.5 + roll() * 0.9 }));

  /** Opens when the rain comes, and folds away after it. */
  let shade: THREE.Mesh | undefined, asked = false, open = 0;
  for (const o of [rain, snow, rings]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 3; group.add(o); }
  return {
    group,
    set(a) {
      uniforms.much.value = a.rain; falling = a.snow;
      rain.visible = rings.visible = a.rain > 0.02;
      shared.over.value = a.cloud; shared.snow.value = a.snow; shared.wet.value = a.rain; shared.bow.value = a.bow;
      if (a.rain > 0.02 && !asked) { asked = true; airShapes().then((s) => { shade = new THREE.Mesh(s.get('rainshade'), toyMaterial(0, false, false)); shade.castShadow = shade.receiveShadow = true; shade.position.set(POLE.x, low, POLE.z); shade.visible = false; group.add(shade); }, (e: unknown) => { asked = false; console.error(e); }); }
    },
    move(dt, camera, still, pixels, ratio) {
      const eye = camera.position, look = camera.getWorldDirection(ahead);
      // The boxes wrap around the area in view. Their size and the positions within them stay in world units.
      const reach = look.y < -0.05 ? Math.min(34, Math.max(3, (eye.y - 1.5) / -look.y)) : 8;
      centre.value.copy(eye).addScaledVector(look, reach); centre.value.y = Math.max(centre.value.y, 2.5);
      uniforms.eye.value.copy(eye);
      uniforms.mid.value.copy(centre.value); uniforms.mid.value.y = Math.max(4.8, centre.value.y);
      // Settings can change while the scene skips drawing unchanged frames for reduced motion.
      const amount = falling * SHARE[snowNow()];
      if (amount !== drawn) {
        drawn = amount; snow.visible = amount > 0.02;
        nearSnow.geometry.setDrawRange(0, Math.round(SNOW_NEAR * amount));
        farSnow.geometry.setDrawRange(0, Math.round(SNOW_FAR * amount));
        redraw();
      }
      if (snow.visible) { dpr.value = ratio; proj.value = pixels * camera.projectionMatrix.elements[5]! / 2; }
      if (rings.visible) {
        const span = Math.max(1, (eye.y - 1) / 5), front = Math.atan2(look.x, look.z);
        drops.forEach((d, i) => {
          d.t += dt * d.v;
          if (d.t < 1 && age.getX(i) > 0) { age.setX(i, d.t); return; }
          d.t %= 1;
          // A new place, somewhere in front of the camera, and not under the umbrella.
          const a = (Math.random() - 0.5) * 1.7, r = (2 + Math.random() * 8) * span, x = eye.x + Math.sin(front + a) * r, z = eye.z + Math.cos(front + a) * r, y = Math.max(ground(x, z), 0);
          const s = Math.hypot(x - POLE.x, z - POLE.z) < 1.15 ? 0 : 0.16 + Math.random() * 0.12;
          rings.setMatrixAt(i, m.makeScale(s || 1e-4, 1, s || 1e-4).setPosition(x, y + 0.03, z)); age.setX(i, Math.max(d.t, 0.001));
        });
        age.needsUpdate = rings.instanceMatrix.needsUpdate = true;
      }
      const want = uniforms.much.value > 0.12 ? 1 : 0;
      if (!shade || open === want) return false;
      open = still ? want : want ? Math.min(1, open + dt * 1.6) : Math.max(0, open - dt * 1.6);
      const e = 1 - (1 - open) ** 3;
      shade.visible = open > 0; shade.scale.set(0.12 + 0.88 * e, 0.55 + 0.45 * e, 0.12 + 0.88 * e); uniforms.dry.value.w = open * 1.05;
      return true;
    },
  };
}
