import * as THREE from 'three';
import type { Cast } from './sculpt';
import { patch, phone, shared } from './shared';

/* Fur: the same skin drawn many times over, each time a little further out, with only the hairs left in. */
const LAYERS = phone ? 10 : 14;

const lamp = { value: new THREE.Vector3() };
/** Where the lantern stands, so that fur near it glows at night. */
export const lampAt = lamp.value;
const GLOW = '{ vec3 away = lampAt - vPlace; float d = dot(away, away); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .64, .34) * glow * (.25 + max(0., dot(normalize(vFace), normalize(away)))) * .20 / (.05 + d); }';
let skin: THREE.MeshStandardMaterial | undefined, fur: THREE.MeshStandardMaterial | undefined;
export function skins(): [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] {
  if (!skin || !fur) {
    const uniforms = { lampAt: lamp, glow: shared.glow }, place = 'vPlace = (modelMatrix * vec4(transformed, 1.)).xyz; vFace = mat3(modelMatrix) * normal;', vary = 'varying vec3 vPlace, vFace;\n';
    skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
    patch(skin, uniforms, { common: vary, begin_vertex: place }, { common: `${vary}uniform vec3 lampAt; uniform float glow;`, emissivemap_fragment: GLOW });
    fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
    patch(fur, uniforms, {
      common: `${vary}attribute float layer, hair; attribute vec3 comb; varying vec3 vRoot, vOut; varying float vLayer, vHair;`,
      // Hairs stand up at the root and lie down along the comb towards the tip.
      begin_vertex: `vRoot = position; vOut = normal; vLayer = layer; vHair = hair; transformed += hair * (normal * (layer * .80 - layer * layer * .30) + comb * layer * layer * .85); ${place}`,
    }, {
      common: `${vary}varying vec3 vRoot, vOut; varying float vLayer, vHair; uniform vec3 lampAt; uniform float glow;
vec3 hash33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
const mat3 ASKEW = mat3(.74, .48, -.47, -.61, .77, -.18, .28, .42, .86);`,
      color_fragment: `if (vHair < .0012) discard;
vec3 cellAt = ASKEW * vRoot * 235., id = floor(cellAt), luck = hash33(id), off = fract(cellAt) - .5 - (luck - .5) * .55, n3 = normalize(ASKEW * vOut); off -= n3 * dot(off, n3);
float pick = luck.x, clump = hash33(floor(ASKEW * vRoot * 52. + luck * .8) + 7.).y, near = 1. - smoothstep(.35, .9, length(fwidth(cellAt)) * .6), high = .42 + .40 * pick + .18 * clump;
// Seen from far away single hairs are smaller than a dot, so the coat turns into one soft layer.
if (vLayer > mix(.55, high, near) || length(off) > mix(9., .62 * (1.04 - vLayer / high), near)) discard;
diffuseColor.rgb *= mix(.62, 1.10, smoothstep(0., .9, vLayer)) * mix(1., .84 + .30 * pick, near) * (.95 + .10 * clump);`,
      emissivemap_fragment: GLOW,
    });
  }
  return [skin, fur];
}

export interface Furry { group: THREE.Group; layers(n: number): void }
/** One part of an animal, from what the worker made. */
export function furry(under: Cast, over: Cast): Furry {
  const [skinOf, furOf] = skins(), group = new THREE.Group(), fill = <G extends THREE.BufferGeometry>(g: G, c: Cast): G => {
    g.setIndex(new THREE.BufferAttribute(c.index, 1)); g.setAttribute('position', new THREE.BufferAttribute(c.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(c.normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(c.color, 3));
    return g;
  };
  const body = new THREE.Mesh(fill(new THREE.BufferGeometry(), under), skinOf), g = fill(new THREE.InstancedBufferGeometry(), over), layer = new THREE.InstancedBufferAttribute(new Float32Array(LAYERS), 1), coat = new THREE.Mesh(g, furOf);
  g.setAttribute('hair', new THREE.BufferAttribute(over.hair, 1)); g.setAttribute('comb', new THREE.BufferAttribute(over.comb, 3)); g.setAttribute('layer', layer);
  body.castShadow = body.receiveShadow = coat.receiveShadow = true; group.add(body, coat);
  const layers = (n: number): void => { n = Math.min(LAYERS, n); if (n === g.instanceCount) return; g.instanceCount = n; for (let i = 0; i < n; i++) layer.setX(i, (i + 1) / n); layer.needsUpdate = true; };
  layers(LAYERS);
  return { group, layers };
}
