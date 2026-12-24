import * as THREE from 'three';
import { inland } from './layout';
import { shared, SKY_GLSL } from './shared';
import { BOX } from './terrain';

export interface Ocean { mesh: THREE.Mesh; colors: { shallow: THREE.Color; deep: THREE.Color }; blend(from: number, to: number, t: number): void; fog: { near: { value: number }; far: { value: number } } }

export function buildOcean(): Ocean {
  // Small triangles near the land, larger ones out towards the horizon.
  const counts: number[] = [], pos: number[] = [0, 0, 0], tri: number[] = [];
  for (let r = 1.7, gap = 1.7; r < 480; r += gap, gap = r < 62 ? 1.7 : gap * 1.22) {
    const n = Math.max(8, Math.round((2 * Math.PI * r) / Math.max(1.9, gap * 1.2)));
    counts.push(n);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  }
  let from = 1;
  counts.forEach((n, r) => {
    if (!r) for (let j = 0; j < n; j++) tri.push(0, from + ((j + 1) % n), from + j);
    else {
      const m = counts[r - 1]!, inner = from - m;
      for (let i = 0, j = 0; i < m || j < n;) {
        const a = inner + (i % m), b = from + (j % n);
        if (j >= n || (i < m && (i + 1) / m < (j + 1) / n)) { tri.push(a, inner + ((i + 1) % m), b); i++; } else { tri.push(a, from + ((j + 1) % n), b); j++; }
      }
    }
    from += n;
  });
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(tri);

  // Steps from the shore, before and after the land grows.
  const N = 200, half = new Uint16Array(N * N * 2), map = new THREE.DataTexture(half, N, N, THREE.RGFormat, THREE.HalfFloatType), known = new Map<number, Float32Array>();
  map.magFilter = map.minFilter = THREE.LinearFilter;
  const survey = (stage: number): Float32Array => {
    let s = known.get(stage);
    if (!s) { s = new Float32Array(N * N); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) s[i + k * N] = Math.max(-40, inland(stage, BOX.x0 + ((i + 0.5) / N) * (BOX.x1 - BOX.x0), BOX.z0 + ((k + 0.5) / N) * (BOX.z1 - BOX.z0))); known.set(stage, s); }
    return s;
  };
  const colors = { shallow: new THREE.Color(), deep: new THREE.Color() }, rise = { value: 1 }, fog = { near: { value: 90 }, far: { value: 400 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: true, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      time: shared.time, noise: shared.noise, top: shared.top, low: shared.low, sunDir: shared.sunDir, sunColor: shared.sunColor, sunPower: shared.sunPower,
      shallow: { value: colors.shallow }, deep: { value: colors.deep }, shore: { value: map }, box: { value: new THREE.Vector4(BOX.x0, BOX.z0, BOX.x1 - BOX.x0, BOX.z1 - BOX.z0) }, rise, near: fog.near, far: fog.far,
    },
    vertexShader: /* glsl */`
      uniform float time, rise; uniform sampler2D shore; uniform vec4 box; varying vec3 vAt; varying vec2 vTilt; varying float vOff;
      float off(vec2 p) { vec2 q = (p - box.xy) / box.zw; vec2 d = texture2D(shore, clamp(q, 0., 1.)).rg; vec2 o = max(abs(q - .5) - .5, 0.) * box.zw; return -mix(d.r, d.g, rise) + length(o); }
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.)).xyz;
        vOff = off(p.xz);
        float calm = mix(.12, 1., smoothstep(0., 14., vOff)) * (1. - smoothstep(120., 260., length(p.xz)));
        vec2 slope = vec2(0.); float y = 0.;
        vec4 waves[4];
        waves[0] = vec4(.80, .60, .42, .085); waves[1] = vec4(-.35, .94, .66, .055); waves[2] = vec4(.98, -.20, 1.05, .032); waves[3] = vec4(.55, -.83, 1.7, .018);
        for (int i = 0; i < 4; i++) { vec4 w = waves[i]; float f = dot(w.xy, p.xz) * w.z + time * sqrt(w.z) * 1.35; y += sin(f) * w.w; slope += w.xy * w.z * w.w * cos(f); }
        p.y += y * calm; vTilt = slope * calm; vAt = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */`${SKY_GLSL}
      uniform float time, near, far; uniform sampler2D noise; uniform vec3 shallow, deep; varying vec3 vAt; varying vec2 vTilt; varying float vOff;
      void main() {
        vec2 w = vAt.xz; vec3 V = cameraPosition - vAt; float dist = length(V); V /= dist;
        vec4 a = texture2D(noise, w * .03 + time * vec2(.0042, .0026)), b = texture2D(noise, w * .072 - time * vec2(.0074, .0051));
        float away = smoothstep(30., 220., dist);
        vec2 ripple = (a.ba - .5) * .8 + (b.ba - .5) * .7;
        vec3 N = normalize(vec3(-vTilt.x - ripple.x * mix(.3, .12, away), 1., -vTilt.y - ripple.y * mix(.3, .12, away)));
        float nv = max(dot(N, V), .02), F = .02 + .5 * pow(1. - nv, 4.);
        vec3 R = reflect(-V, N); R.y = abs(R.y) + .05;
        // Three calm blues from the shore outwards, with soft edges between them.
        float out2 = vOff + (a.r - .5) * 5.;
        vec3 body = mix(shallow, mix(shallow, deep, .5), smoothstep(3., 5.4, out2));
        body = mix(body, deep, smoothstep(9., 15., out2 + (b.r - .5) * 3.));
        body += (smoothstep(.52, .62, b.r) - .3) * .035 * min(sunPower, 1.) * (1. - away);
        // Curved lines of light that wander over the water.
        float line = abs(b.r - .5 + (a.r - .5) * .6), glint = smoothstep(.022, .006, line) * smoothstep(.45, .62, a.g) * (1. - smoothstep(35., 120., dist));
        vec3 H = normalize(V + sunDir), S = normalize(vec3(N.x * 1.35, N.y, N.z * 1.35));
        float spark = smoothstep(.5, .9, pow(max(dot(S, H), 0.), 260.)) * .8;
        float cover = smoothstep(-.5, 1.4, vOff) * .34 + .6 * smoothstep(.4, 5., vOff) + .06 * smoothstep(3., 9., vOff);
        // Foam: a rounded white hem at the waterline that breathes in and out, and a thinner one following it.
        float breath = sin(time * .55 + a.r * 9.) * .16, edge = vOff + (b.r - .5) * .7 + breath;
        float hem = smoothstep(-.35, -.1, edge) * (1. - smoothstep(.3, .46, edge));
        float roll = fract(time * .06 + a.r * .6), second = smoothstep(.16, .06, abs(edge - 2.6 + roll * 1.9)) * smoothstep(0., .25, roll) * (1. - roll);
        float foam = clamp(hem * .95 + second * .75 + glint * .35, 0., 1.);
        vec3 white = mix(low, vec3(1.), .8) * clamp(.42 + sunPower * .22, .4, 1.);
        vec3 color = body * cover * (1. - F) + skyBase(normalize(R)) * F + mix(sunColor, vec3(1.), .4) * spark * min(sunPower, 1.4);
        float alpha = max(cover, F);
        color = mix(color, white, foam); alpha = max(alpha, foam);
        float haze = smoothstep(near, far, dist);
        color = mix(color, low, haze); alpha = mix(alpha, 1., haze);
        gl_FragColor = vec4(color, alpha);
        gl_FragColor.rgb = gl_FragColor.rgb / max(alpha, .001);
        #include <colorspace_fragment>
        gl_FragColor.rgb *= alpha;
      }`,
  }));
  mesh.position.set(-10, 0, -26);
  mesh.frustumCulled = false; mesh.renderOrder = 1;
  return {
    mesh, colors, fog,
    blend(a, b, t) {
      rise.value = t;
      if (map.userData.pair === `${a},${b}`) return;
      map.userData.pair = `${a},${b}`;
      const p = survey(a), q = survey(b);
      for (let i = 0; i < N * N; i++) { half[i * 2] = THREE.DataUtils.toHalfFloat(p[i]!); half[i * 2 + 1] = THREE.DataUtils.toHalfFloat(q[i]!); }
      map.needsUpdate = true;
    },
  };
}
