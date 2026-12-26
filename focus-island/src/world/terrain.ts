import * as THREE from 'three';
import { height, inland, turf } from './layout';
import { patch, phone, shared } from './shared';

/** The part of the world that has a sea bed, and all the land there will ever be. */
export const BOX = { x0: -62, x1: 38, z0: -84, z1: 30 };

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
  const xs = rows(BOX.x0, BOX.x1, -25, 23), zs = rows(BOX.z0, BOX.z1, -13, 25), W = xs.length, D = zs.length, n = W * D;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), coast = new Float32Array(n);
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) { pos[(i + k * W) * 3] = xs[i]!; pos[(i + k * W) * 3 + 2] = zs[k]!; }
  const known = new Map<number, { h: Float32Array; c: Float32Array }>();
  function survey(stage: number): { h: Float32Array; c: Float32Array } {
    let s = known.get(stage);
    if (!s) {
      s = { h: new Float32Array(n), c: new Float32Array(n) };
      for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) { const p = i + k * W, x = xs[i]!, z = zs[k]!, d = inland(stage, x, z); s.c[p] = d > 1.6 ? turf(stage, x, z, d) : d; s.h[p] = d < -16 ? -4 : height(stage, x, z); }
      known.set(stage, s);
    }
    return s;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('coast', new THREE.BufferAttribute(coast, 1));

  const material = new THREE.MeshStandardMaterial({ roughness: 1 });
  patch(material, { noise: shared.noise, stains: shared.stains, stainBox: shared.stainBox, time: shared.time, glow: shared.glow, grassy: shared.grass, grid: shared.grid, snowy: shared.snow, wet: shared.wet }, {
    common: 'attribute float coast; varying float vCoast; varying vec3 vAt, vUp;',
    begin_vertex: 'vCoast = coast; vAt = position; vUp = normal;',
  }, {
    common: `float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      uniform sampler2D noise, stains; uniform vec4 stainBox; uniform vec3 grassy[5], grid; uniform float time, glow, snowy, wet; varying float vCoast; varying vec3 vAt, vUp;
      float wetness, stone; vec4 stain;`,
    color_fragment: `
      vec4 n1 = texture2D(noise, vAt.xz * .021), n2 = texture2D(noise, vAt.xz * .13 + .3), n4 = texture2D(noise, vAt.xz * .37 + vAt.y * .2);
      float steep = 1. - normalize(vUp).y;
      wetness = 1. - smoothstep(.02, .2, vAt.y + (n2.r - .5) * .1);
      vec3 sand = mix(vec3(.965, .885, .745), vec3(1., .945, .84), n2.r) * mix(vec3(1.), vec3(.93, .87, .82), wetness);
      // Grass in large soft patches, with a paler rim where it meets the sand, like felt cut with scissors.
      vec3 grass = mix(grassy[0], grassy[1], smoothstep(.3, .7, n1.r));
      grass = mix(grass, grassy[2], smoothstep(.52, .66, n2.r) * .5);
      grass = mix(grass, grassy[3], smoothstep(.60, .74, n4.r) * .35);
      float turf = vCoast + (n2.r - .5) * 1.3, green = smoothstep(2.35, 2.75, turf);
      grass = mix(grassy[4], grass, smoothstep(2.6, 3.7, turf));
      vec3 rock = mix(vec3(.86, .80, .83), vec3(.95, .90, .88), smoothstep(.35, .65, n4.r));
      rock = mix(rock, vec3(.80, .74, .80), .35 * smoothstep(.4, .6, fract(vAt.y * .9 + n2.r * 1.2)));
      stone = smoothstep(.24, .4, steep + (n4.r - .5) * .16);
      stain = texture2D(stains, (vAt.xz - stainBox.xy) / stainBox.zw);
      vec3 ground = mix(sand, grass, green);
      ground = mix(ground, vec3(.90, .80, .64), clamp(stain.g * 1.5 - .15, 0., 1.) * .8);
      ground = mix(ground, rock, stone);
      // Lanes of rounded cream bricks, a peach or lilac one here and there.
      float laid = smoothstep(.66, .8, stain.g);
      if (laid > .01) {
        vec2 q = vAt.xz * 3.1 + (n2.ba - .5) * .35, c = floor(q), f = fract(q); float d1 = 9., d2 = 9., id = 0.;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 g = vec2(float(i), float(j)); float h = hash2(c + g), k = hash2(c + g + 31.); float d = length(g + .5 + (vec2(h, k) - .5) * .5 - f); if (d < d1) { d2 = d1; d1 = d; id = h; } else if (d < d2) d2 = d; }
        float far = smoothstep(18., 60., length(vViewPosition)), gap = mix(smoothstep(.05, .16, d2 - d1), .86, far);
        vec3 brick = id > .86 ? vec3(.98, .84, .76) : id < .1 ? vec3(.91, .86, .95) : mix(vec3(.985, .93, .82), vec3(.96, .885, .78), fract(id * 7.));
        ground = mix(ground, mix(vec3(.87, .79, .64), brick, gap), laid);
      }
      if (grid.z > 0.) {
        vec2 g = abs(fract(vAt.xz * 2. + .5) - .5); float far = distance(vAt.xz, grid.xy), e = fwidth(vAt.x) * 2.;
        ground = mix(ground, vec3(1.), (1. - smoothstep(.07, .1 + e, length(g))) * grid.z * (1. - smoothstep(2., 5.5, far)) * step(.7, vCoast) * .85);
      }
      // Snow comes in patches that grow together. Lanes are swept, and the sea keeps the beach clear.
      if (snowy > 0.) {
        float deepth = n2.r * .62 + n1.r * .2 + n4.r * .18, line = mix(1.05, .25, snowy), lie = smoothstep(line, line + .1, deepth) * smoothstep(.12, .5, vAt.y + (n4.r - .5) * .3) * (1. - stone * .75) * (1. - laid * .8);
        ground = mix(ground, mix(vec3(.90, .92, .975), vec3(.975, .985, 1.), smoothstep(.35, .7, n4.r)), lie * .96);
      }
      ground *= 1. - wet * .13;
      diffuseColor.rgb = pow(ground, vec3(2.2)) * (1. - stain.r * .42);`,
    // Pools of lamplight.
    emissivemap_fragment: 'totalEmissiveRadiance += (diffuseColor.rgb * 1.2 + .02) * vec3(1., .62, .28) * stain.b * glow * 1.1;',
    roughnessmap_fragment: 'roughnessFactor = mix(.95, .5, max(wetness * (1. - stone * .4), wet * .75));',
    normal_fragment_maps: `
      vec2 lean = (n2.ba - .5) * (.28 + stone * .8) + (n4.ba - .5) * stone * .7;
      normal = normalize((viewMatrix * vec4(normalize(vUp) - vec3(lean.x, 0., lean.y) * (1. - wetness * .75), 0.)).xyz);`,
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
