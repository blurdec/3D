import * as THREE from 'three';
import { dice } from './layout';
import { shared, SKY_GLSL } from './shared';

export interface Sky { mesh: THREE.Mesh; /** The same sky lighting everything from all sides. */ light(renderer: THREE.WebGLRenderer): THREE.Texture; /** The graphics card lost everything it was given. */ forget(): void; stars: THREE.PointsMaterial }

export function buildSky(): Sky {
  const floor = { value: new THREE.Color() }, inside = { value: 0 }, snowy = new THREE.Color('#dfe8f4');
  const make = (own: Record<string, THREE.IUniform>): THREE.ShaderMaterial => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
    uniforms: { ...own, time: shared.time, noise: shared.noise, top: shared.top, low: shared.low, sunDir: shared.sunDir, sunColor: shared.sunColor, sunPower: shared.sunPower, cloud: shared.cloud, glow: shared.glow, over: shared.over, bow: shared.bow },
    vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${SKY_GLSL}
      uniform float time, glow, inside, over, bow; uniform sampler2D noise; uniform vec3 cloud, ground; varying vec3 v;
      float puff(vec2 p) { return texture2D(noise, p * .11).r * .62 + texture2D(noise, p * .31 + 3.).r * .27 + texture2D(noise, p * .93).r * .11; }
      void main() {
        vec3 d = normalize(v), c = skyBase(d);
        float up = max(d.y, 0.);
        // A few thin veils high up. The round clouds are shapes of their own (life.ts).
        if (d.y > .0) { vec2 p = d.xz / (up + .22) + time * .004; float veil = puff(p); c = mix(c, cloud, smoothstep(.5 - over * .22, .75 - over * .1, veil) * smoothstep(.05, .4, up) * mix(.3, .7, over)); }
        // The disc of the sun or moon.
        float disc = smoothstep(.99885, .9991, dot(d, sunDir)) * (1. - over);
        // A rainbow stands over the sea behind the island.
        if (bow > 0. && inside < .5) {
          float t = (acos(clamp(dot(d, normalize(vec3(-.34, -.16, -1.))), -1., 1.)) - .5) / .11;
          vec3 band = t < .5 ? mix(vec3(.80, .72, 1.), mix(vec3(.62, .84, 1.), vec3(.72, .95, .76), smoothstep(.25, .5, t)), smoothstep(0., .25, t)) : mix(vec3(1., .93, .62), mix(vec3(1., .80, .60), vec3(1., .66, .70), smoothstep(.75, 1., t)), smoothstep(.5, .75, t));
          c = mix(c, band * band, smoothstep(0., .14, t) * (1. - smoothstep(.86, 1., t)) * smoothstep(-.01, .1, d.y) * bow * .62);
        }
        c = mix(c, mix(sunColor * 1.25, vec3(1., .98, .93), glow), disc * (1. - inside));
        if (inside > .5) c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(1.03, 1., .95), .3); // the blue of the whole sky would drown the colours
        if (inside > .5 && d.y < 0.) c = mix(low * .55, ground, smoothstep(0., -.25, d.y));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const ball = new THREE.SphereGeometry(500, 32, 20), mesh = new THREE.Mesh(ball, make({ inside, ground: floor }));
  mesh.renderOrder = -10; mesh.frustumCulled = false;

  const roll = dice(9), dots = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i++) { const a = roll() * Math.PI * 2, y = 0.04 + roll() * 0.94, r = Math.sqrt(1 - y * y); dots.set([Math.cos(a) * r * 480, y * 480, Math.sin(a) * r * 480], i * 3); }
  const stars = new THREE.PointsMaterial({ color: '#dfe8ff', size: 1.7, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false, toneMapped: false });
  const points = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dots, 3)), stars);
  points.renderOrder = -9; points.frustumCulled = false;
  mesh.add(points);

  const alone = new THREE.Scene();
  alone.add(new THREE.Mesh(ball, make({ inside: { value: 1 }, ground: floor })));
  let pmrem: THREE.PMREMGenerator | undefined, last: THREE.WebGLRenderTarget | undefined;
  return {
    mesh, stars,
    forget() { pmrem?.dispose(); last?.dispose(); pmrem = last = undefined; },
    light(renderer) {
      pmrem ??= new THREE.PMREMGenerator(renderer);
      // What bounces up from grass and stone.
      floor.value.set('#cfd8a8').lerp(snowy, shared.snow.value * 0.7).multiplyScalar(0.2 + 0.5 * Math.min(1, shared.sunPower.value / 2.5));
      const next = pmrem.fromScene(alone, 0.02, 1, 1000);
      last?.dispose(); last = next;
      return next.texture;
    },
  };
}
