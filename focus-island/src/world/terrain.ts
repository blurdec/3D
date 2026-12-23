import * as THREE from 'three';
import { height, inland } from './layout';
import { patch, phone, shared } from './shared';

/** The part of the world that has a sea bed, and all the land there will ever be. */
export const BOX = { x0: -62, x1: 38, z0: -84, z1: 26 };

/** Rows closer together where people look most, further apart elsewhere. */
function rows(from: number, to: number, a: number, b: number): number[] {
  const near = phone ? 0.55 : 0.42, wide = phone ? 1.05 : 0.8, out = [from];
  while (out.at(-1)! < to) { const v = out.at(-1)!; out.push(v + (v >= a && v < b ? near : wide)); }
  return out;
}

export interface Terrain {
  mesh: THREE.Mesh;
  /** Go from the land after one growth to the land after another; `t` from 0 to 1. */
  blend(from: number, to: number, t: number): void;
  /** Ground level as it is right now. */
  ground(x: number, z: number): number;
}

export function buildTerrain(): Terrain {
  const xs = rows(BOX.x0, BOX.x1, -15, 23), zs = rows(BOX.z0, BOX.z1, -13, 15), W = xs.length, D = zs.length, n = W * D;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), coast = new Float32Array(n);
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) { pos[(i + k * W) * 3] = xs[i]!; pos[(i + k * W) * 3 + 2] = zs[k]!; }
  const known = new Map<number, { h: Float32Array; c: Float32Array }>();
  function survey(stage: number): { h: Float32Array; c: Float32Array } {
    let s = known.get(stage);
    if (!s) {
      s = { h: new Float32Array(n), c: new Float32Array(n) };
      for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) { const p = i + k * W; s.c[p] = inland(stage, xs[i]!, zs[k]!); s.h[p] = s.c[p]! < -16 ? -4 : height(stage, xs[i]!, zs[k]!); }
      known.set(stage, s);
    }
    return s;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('coast', new THREE.BufferAttribute(coast, 1));

  const material = new THREE.MeshStandardMaterial({ roughness: 1 });
  patch(material, { noise: shared.noise, stains: shared.stains, stainBox: shared.stainBox, time: shared.time, glow: shared.glow }, {
    common: 'attribute float coast; varying float vCoast; varying vec3 vAt, vUp;',
    begin_vertex: 'vCoast = coast; vAt = position; vUp = normal;',
  }, {
    common: `float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      uniform sampler2D noise, stains; uniform vec4 stainBox; uniform float time, glow; varying float vCoast; varying vec3 vAt, vUp;
      float wetness, stone; vec4 stain;`,
    color_fragment: `
      vec4 n1 = texture2D(noise, vAt.xz * .021), n2 = texture2D(noise, vAt.xz * .13 + .3), n3 = mix(texture2D(noise, vAt.xz * .9), texture2D(noise, mat2(.8, .6, -.6, .8) * vAt.xz * .21), smoothstep(14., 70., length(vViewPosition)) * .75), n4 = texture2D(noise, vAt.xz * .37 + vAt.y * .2);
      float steep = 1. - normalize(vUp).y, wallward = smoothstep(.08, .26, steep);
      // On steep ground a picture from above would smear, so look from the side.
      vec2 face = vec2((vAt.x - vAt.z) * .7, vAt.y * 1.15 + (vAt.x + vAt.z) * .12);
      n4 = mix(n4, texture2D(noise, face * .34), wallward); n3 = mix(n3, texture2D(noise, face * .95), wallward);
      vec3 sand = mix(vec3(.72, .60, .42), vec3(.88, .79, .62), n2.r) * (.93 + .14 * n3.g);
      wetness = 1. - smoothstep(.03, .24, vAt.y + (n2.r - .5) * .12);
      sand *= mix(vec3(1.), vec3(.72, .67, .62), wetness);
      // Shells and driftwood along the high water line.
      sand *= 1. - .28 * smoothstep(.62, .75, n3.g) * smoothstep(.12, .0, abs(vAt.y - .42 - (n2.r - .5) * .2));
      vec3 grass = mix(vec3(.42, .54, .20), vec3(.60, .68, .28), n1.r);
      grass = mix(grass, vec3(.72, .68, .36), smoothstep(.55, .85, n2.r) * .45);
      grass *= .84 + .32 * mix(n3.r, n3.g, .5);
      vec3 rock = mix(vec3(.40, .36, .32), vec3(.62, .57, .50), n4.r) * (.72 + .5 * n3.g);
      rock *= .82 + .3 * sin(vAt.y * 7. + n2.r * 9. + n4.r * 5.) * .5 + .12;
      rock *= mix(vec3(1.), vec3(.5, .5, .47), wetness);
      float green = smoothstep(2.1, 3.1, vCoast + (n2.r - .5) * 1.7 + (n3.r - .5) * .7);
      stone = smoothstep(.2, .42, steep + (n4.r - .5) * .22);
      stain = texture2D(stains, (vAt.xz - stainBox.xy) / stainBox.zw);
      vec3 earth = mix(vec3(.46, .36, .25), vec3(.60, .49, .35), n2.r) * (.8 + .4 * n3.g);
      vec3 ground = mix(sand, grass, green);
      ground = mix(ground, earth, clamp(stain.g * 1.6 - .3 * (1. - n3.r), 0., 1.));
      ground = mix(ground, rock, stone);
      // Lanes of small round stones, with grass between them at the edges.
      float laid = smoothstep(.62, .95, stain.g);
      if (laid > .01) {
        vec2 q = vAt.xz * 4.3 + (n2.ba - .5) * .5, c = floor(q), f = fract(q); float d1 = 9., d2 = 9., id = 0.;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 g = vec2(float(i), float(j)); float h = hash2(c + g), k = hash2(c + g + 31.); float d = length(g + .5 + (vec2(h, k) - .5) * .62 - f); if (d < d1) { d2 = d1; d1 = d; id = h; } else if (d < d2) d2 = d; }
        float far = smoothstep(16., 55., length(vViewPosition)), gap = mix(smoothstep(.02, .17, d2 - d1), .8, far);
        vec3 cobble = mix(vec3(.80, .73, .62), vec3(.64, .60, .55), id) * (.82 + .3 * n3.g) * mix(1.06 - d1 * .3, 1., far), between = mix(vec3(.50, .42, .30), grass * .8, smoothstep(.45, .7, n2.r));
        ground = mix(ground, mix(between, cobble, gap), laid);
      }
      diffuseColor.rgb = pow(ground, vec3(2.2)) * (1. - stain.r * .72);`,
    // Pools of lamplight.
    emissivemap_fragment: 'totalEmissiveRadiance += (diffuseColor.rgb * 1.6 + .015) * vec3(1., .52, .2) * stain.b * glow * 1.15;',
    roughnessmap_fragment: 'roughnessFactor = mix(.96, .42, wetness * (1. - stone * .4));',
    normal_fragment_maps: `
      vec2 lean = (n4.ba - .5) * (.7 + stone * 2.6) + (n2.ba - .5) * .5 + (texture2D(noise, vAt.xz * 1.3 + vAt.y).ba - .5) * (.5 + stone) * (1. - smoothstep(12., 50., length(vViewPosition)));
      normal = normalize((viewMatrix * vec4(normalize(vUp) - vec3(lean.x, stone * lean.y * .6, lean.y) * (1. - wetness * .75), 0.)).xyz);`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = mesh.receiveShadow = true;
  let a = 0, b = 0, t = 1;
  return {
    mesh,
    blend(from, to, share) {
      const p = survey(from), q = survey(to);
      a = from; b = to; t = share;
      for (let i = 0; i < n; i++) { pos[i * 3 + 1] = p.h[i]! + (q.h[i]! - p.h[i]!) * t; coast[i] = p.c[i]! + (q.c[i]! - p.c[i]!) * t; }
      for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) {
        const l = Math.max(i - 1, 0), r = Math.min(i + 1, W - 1), u = Math.max(k - 1, 0), d = Math.min(k + 1, D - 1), y = (x: number, z: number): number => pos[(x + z * W) * 3 + 1]!;
        const nx = -(y(r, k) - y(l, k)) / (xs[r]! - xs[l]!), nz = -(y(i, d) - y(i, u)) / (zs[d]! - zs[u]!), m = 1 / Math.hypot(nx, 1, nz);
        nor.set([nx * m, m, nz * m], (i + k * W) * 3);
      }
      for (const name of ['position', 'normal', 'coast']) g.attributes[name]!.needsUpdate = true;
      if (t === 0 || t === 1 || !g.index) {
        // Leave out the deep sea bed: nobody can see it.
        const tri: number[] = [];
        for (let k = 0; k < D - 1; k++) for (let i = 0; i < W - 1; i++) {
          const v = i + k * W, deep = (j: number): boolean => Math.max(p.h[j]!, q.h[j]!) < -2.6;
          if (deep(v) && deep(v + 1) && deep(v + W) && deep(v + W + 1)) continue;
          if ((i + k) % 2) tri.push(v, v + W, v + 1, v + 1, v + W, v + W + 1); else tri.push(v, v + W + 1, v + 1, v, v + W, v + W + 1);
        }
        g.setIndex(tri); g.computeBoundingSphere();
      }
    },
    ground: (x, z) => { const q = height(b, x, z); return t === 1 ? q : height(a, x, z) * (1 - t) + q * t; },
  };
}
