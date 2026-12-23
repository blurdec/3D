import * as THREE from 'three';
import { offshore, type Land } from './layout';
import { discTriangles } from './sculpt';

export interface Water {
  mesh: THREE.Mesh;
  colors: { shallow: THREE.Color; mid: THREE.Color; deep: THREE.Color; foam: THREE.Color };
  time: { value: number };
  /** Redraw the shallows around these lands. `up` is how far each has risen from the sea, 0 to 1. */
  shores(lands: readonly { land: Land; up: number }[]): void;
}

export function buildWater(): Water {
  // Small triangles near the island, larger ones out towards the horizon.
  const counts: number[] = [], xz: number[] = [0, 0];
  for (let r = 1.2, step = 1.2; r < 330; r += step, step = r < 24 ? 1.2 : step * 1.16) {
    const n = Math.max(6, Math.round((2 * Math.PI * r) / Math.max(1.35, step * 1.1)));
    counts.push(n);
    for (let i = 0; i < n; i++) { const a = ((i + (counts.length % 2) * 0.5) / n) * Math.PI * 2; xz.push(Math.cos(a) * r, Math.sin(a) * r); }
  }
  const n = xz.length / 2, pos = new Float32Array(n * 3), shore = new THREE.BufferAttribute(new Float32Array(n).fill(20), 1);
  for (let i = 0; i < n; i++) { pos[i * 3] = xz[i * 2]!; pos[i * 3 + 2] = xz[i * 2 + 1]!; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('shore', shore);
  g.setIndex(discTriangles(counts).tri);

  const colors = { shallow: new THREE.Color('#cdf3e8'), mid: new THREE.Color('#a9e6e2'), deep: new THREE.Color('#8bd3e0'), foam: new THREE.Color('#ffffff') };
  const time = { value: 0 }, material = new THREE.MeshLambertMaterial({ flatShading: true });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { time, shallow: { value: colors.shallow }, mid: { value: colors.mid }, deep: { value: colors.deep }, foam: { value: colors.foam } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float time; attribute float shore; varying float vShore; varying vec2 vSea;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vShore = shore; vSea = position.xz;
        float wave = sin(vSea.x * .55 + time * .9) * .5 + sin(vSea.y * .7 - time * .7 + vSea.x * .25) * .35 + sin((vSea.x + vSea.y) * 1.3 + time * 1.4) * .15;
        transformed.y += wave * mix(.05, .2, smoothstep(0., 7., shore));`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float time; uniform vec3 shallow, mid, deep, foam; varying float vShore; varying vec2 vSea;`)
      .replace('#include <color_fragment>', `
        float d = vShore + sin(vSea.x * 1.1 + time * .6) * .1 + sin(vSea.y * 1.4 - time * .5) * .1;
        vec3 sea = mix(mix(shallow, mid, smoothstep(0., 3.2, d)), deep, smoothstep(2.5, 13., d));
        float beat = fract(time * .11), edge = 1. - smoothstep(.16, .24, d);
        float ring = (1. - smoothstep(.04, .1, abs(d - .3 - beat * 1.9))) * (1. - beat) * smoothstep(0., .15, beat) * .75;
        diffuseColor.rgb = mix(sea, foam, max(edge, ring) * .92);`);
  };
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return {
    mesh, colors, time,
    shores(lands) {
      for (let i = 0; i < n; i++) {
        let d = 20;
        for (const { land, up } of lands) d = Math.min(d, offshore(land, xz[i * 2]!, xz[i * 2 + 1]!) + (1 - up) * 10);
        shore.setX(i, d);
      }
      shore.needsUpdate = true;
    },
  };
}
