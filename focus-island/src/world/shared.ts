import * as THREE from 'three';
import { switched } from '../stuffed';
import { dice } from './layout';

/** Values every material reads, so one change reaches the whole scene. */
export const shared = {
  time: { value: 0 },
  noise: { value: null as THREE.Texture | null },
  /** Towards the sun, or the moon at night. */
  sunDir: { value: new THREE.Vector3(0, 1, 0) },
  sunColor: { value: new THREE.Color() },
  sunPower: { value: 1 },
  top: { value: new THREE.Color() },
  low: { value: new THREE.Color() },
  cloud: { value: new THREE.Color() },
  /** 0 by day, 1 at night: lamps. And the share of windows with someone at home. */
  glow: { value: 0 },
  awake: { value: 0 },
  /** The weather, each from 0 to 1: how grey the sky is, how much snow lies, how wet the ground is, and a rainbow. */
  over: { value: 0 }, snow: { value: 0 }, wet: { value: 0 }, bow: { value: 0 },
  /** 1 while every surface shows what it is made of (stuff.ts), 0 for the plain look. */
  stuffed: switched,
  /** The device cannot keep up: animals get by with a thinner coat. */
  light: { value: false },
  /** Soft darkness and bare earth around things on the ground, painted from above. */
  stains: { value: null as THREE.Texture | null },
  stainBox: { value: new THREE.Vector4() },
  /** Five shades of grass (src/theme.ts). */
  grass: { value: Array.from({ length: 5 }, () => new THREE.Vector3()) },
  /** Where the grid shows while someone is arranging things: x, z, and how strongly. */
  grid: { value: new THREE.Vector3() },
};
export const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;

/** 256 by 256 of noise that repeats without a seam: soft, fine, and the slope of the soft one in x and z. */
export function makeNoise(): THREE.DataTexture {
  const N = 256, roll = dice(12), field = (cells: number): Float32Array => {
    const lattice = Float32Array.from({ length: cells * cells }, roll), out = new Float32Array(N * N), s = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x / N) * cells, v = (y / N) * cells, i = Math.floor(u), k = Math.floor(v), a = s(u - i), b = s(v - k), at = (p: number, q: number): number => lattice[(p % cells) + (q % cells) * cells]!;
      out[x + y * N] = (at(i, k) * (1 - a) + at(i + 1, k) * a) * (1 - b) + (at(i, k + 1) * (1 - a) + at(i + 1, k + 1) * a) * b;
    }
    return out;
  };
  const [a, b, c, d, e] = [4, 9, 19, 41, 83].map(field) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
  const soft = a.map((v, i) => v * 0.42 + b[i]! * 0.27 + c[i]! * 0.16 + d[i]! * 0.1 + e[i]! * 0.05), fine = d.map((v, i) => v * 0.45 + e[i]! * 0.55), px = new Uint8Array(N * N * 4);
  const byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = x + y * N, gx = soft[((x + 1) % N) + y * N]! - soft[((x + N - 1) % N) + y * N]!, gz = soft[x + ((y + 1) % N) * N]! - soft[x + ((y + N - 1) % N) * N]!;
    px.set([byte((soft[i]! - 0.5) * 1.7 + 0.5), byte(fine[i]!), byte(gx * 6 + 0.5), byte(gz * 6 + 0.5)], i * 4);
  }
  const t = new THREE.DataTexture(px, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Colour of the sky in a direction. Used by the sky itself, reflections on the sea, and the haze. */
export const SKY_GLSL = /* glsl */`
uniform vec3 top, low, sunDir, sunColor;
uniform float sunPower;
vec3 skyBase(vec3 d) {
  float h = max(d.y, 0.), s = max(dot(d, sunDir), 0.);
  vec3 c = mix(low, top, 1. - exp(-h * 5.));
  return c + sunColor * min(sunPower, 1.6) * (pow(s, 6.) * .1 + pow(s, 48.) * .22);
}`;

/** Tilt a surface by a height given in the shader, without a texture. */
export const BUMP_GLSL = /* glsl */`
vec3 bump(vec3 n, vec3 p, float h) {
  vec3 dx = dFdx(p), dy = dFdy(p), a = cross(dy, n), b = cross(n, dx);
  float det = dot(dx, a);
  return normalize(abs(det) * n - sign(det) * (dFdx(h) * a + dFdy(h) * b));
}
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;

/** Add code to a built-in material. Each patch says what to put before or after which part. */
export function patch(m: THREE.Material, uniforms: Record<string, THREE.IUniform>, vertex: Record<string, string>, fragment: Record<string, string>): void {
  // Three.js would otherwise take all patched materials for the same one and mix up their shaders.
  const key = JSON.stringify([vertex, fragment]);
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    const put = (code: string, parts: Record<string, string>): string => {
      for (const [name, text] of Object.entries(parts)) {
        const tag = `#include <${name}>`;
        if (!code.includes(tag)) throw new Error(`No ${tag} in this shader`);
        code = code.replace(tag, `${tag}\n${text}`);
      }
      return code;
    };
    s.vertexShader = put(s.vertexShader, vertex); s.fragmentShader = put(s.fragmentShader, fragment);
  };
}
