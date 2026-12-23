import * as THREE from 'three';
import { dice } from './layout';
import { shared, SKY_GLSL } from './shared';

export interface Sky { mesh: THREE.Mesh; /** The same sky lighting everything from all sides. */ light(renderer: THREE.WebGLRenderer): THREE.Texture; stars: THREE.PointsMaterial }

export function buildSky(): Sky {
  const floor = { value: new THREE.Color() }, inside = { value: 0 };
  const make = (own: Record<string, THREE.IUniform>): THREE.ShaderMaterial => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
    uniforms: { ...own, time: shared.time, noise: shared.noise, top: shared.top, low: shared.low, sunDir: shared.sunDir, sunColor: shared.sunColor, sunPower: shared.sunPower, cloud: shared.cloud, glow: shared.glow },
    vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${SKY_GLSL}
      uniform float time, glow, inside; uniform sampler2D noise; uniform vec3 cloud, ground; varying vec3 v;
      float puff(vec2 p) { return texture2D(noise, p * .11).r * .62 + texture2D(noise, p * .31 + 3.).r * .27 + texture2D(noise, p * .93).r * .11; }
      void main() {
        vec3 d = normalize(v), c = skyBase(d);
        float up = max(d.y, 0.);
        if (d.y > .0) {
          vec2 p = d.xz / (up + .16) * 1.15 + vec2(time * .006, time * .002);
          float n = puff(p), cover = smoothstep(.47, .72, n), toSun = puff(p + sunDir.xz * .22);
          vec3 lit = cloud + sunColor * min(sunPower, 1.4) * .22 * clamp(.5 + (n - toSun) * 4., 0., 1.);
          vec3 shade = mix(low, top, .35) * .55 + cloud * .4;
          c = mix(c, mix(shade, lit, clamp(.55 + (n - toSun) * 3.2, 0., 1.)), cover * smoothstep(.012, .1, up) * .92);
        }
        // The disc of the sun or moon.
        float disc = smoothstep(.99955, .9997, dot(d, sunDir));
        c = mix(c, mix(sunColor * 1.25, vec3(1., .98, .93), glow), disc * (1. - inside));
        if (inside > .5) c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(1.03, 1., .95), .42); // the blue of the whole sky would drown the colours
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
    light(renderer) {
      pmrem ??= new THREE.PMREMGenerator(renderer);
      // What bounces up from grass and stone.
      floor.value.set('#77705a').multiplyScalar(0.12 + 0.5 * Math.min(1, shared.sunPower.value / 2.5));
      const next = pmrem.fromScene(alone, 0.02, 1, 1000);
      last?.dispose(); last = next;
      return next.texture;
    },
  };
}
