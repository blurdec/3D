import * as THREE from 'three';
import { early } from '../early';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { PAINT } from '../goods';
import { patch, shared } from './shared';
import { COAT_FRAGMENT, COAT_VERTEX, fillStuff, PILE_BASE, PILE_VERTEX, STUFF_VERTEX, stuffFragment } from './stuff';

/*
 * Everything Blender made (art/blender) wears one of two materials. Colours sit on the points, and the
 * first UV pair is not for pictures: u says how glossy a point is and v how it shines. glTF counts v from the
 * other end, so it is turned round here. In the town a point with u of a half or more takes the
 * colour of its own copy, 1 in v is a lamp, and anything between is a window that lights up once that
 * share of people is awake.
 */
const VERTEX = (more = '', extra = { common: '', begin: '' }): Record<string, string> => ({
  common: extra.common + ' varying vec2 vKind; varying vec3 vOwn; uniform float time; uniform vec3 walls[8];',
  begin_vertex: `vKind = vec2(uv.x, 1. - uv.y); vOwn = vec3(0.);
  #ifdef USE_INSTANCING
    vOwn = instanceMatrix[3].xyz;
  #endif
  #ifdef USE_BATCHING
    vOwn = batchingMatrix[3].xyz;
  #endif
  ${extra.begin}
  ${more}`,
});
const HEAD = 'uniform vec3 low, top; uniform float glow, awake, sunPower; varying vec2 vKind; varying vec3 vOwn;';
/** Felt catches light at its edges. */
const FELT = (much: number): string => `{ float edge = 1. - saturate(dot(geometryNormal, geometryViewDir)); reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(low, vec3(1., .97, .94), .6) * edge * edge * ${much.toFixed(2)} * mix(1., .4, glow); }`;
const PANE = 'abs(vKind.x - .4) < .008 && vKind.y > .02 && vKind.y < .97';
const uniforms = { noise: shared.noise, stuffed: shared.stuffed, low: shared.low, top: shared.top, glow: shared.glow, awake: shared.awake, sunPower: shared.sunPower, time: shared.time, snowy: shared.snow, /** The alpha of a copy says which paint its walls have: 2 and up. */ walls: { value: Object.values(PAINT).map((c) => new THREE.Color(c)) } };

/** `sway` is how far the top of a plant moves in the wind. `inside` turns the windows into a view of the sky. `out` is for what stands outdoors all the time: snow settles on it. */
export function toyMaterial(sway = 0, inside = false, out = !inside, size = 1): THREE.MeshStandardMaterial {
  const S = stuffFragment(size);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  m.defines = { ...m.defines, USE_UV: '' };
  const wind = sway ? `{ float gust = sin(time * .9 + vOwn.x * .35 + vOwn.z * .3) + .5 * sin(time * 2.1 + vOwn.x * 1.3 + position.y * 2.); transformed.xz += vec2(1., .45) * gust * position.y * position.y * ${sway.toFixed(4)}; }` : '';
  patch(m, uniforms, {
    ...VERTEX(wind, STUFF_VERTEX),
    color_vertex: `{ float own = step(.5, uv.x); vColor.rgb = color.rgb;
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb *= mix(vec3(1.), instanceColor.rgb, own);
      #endif
      #ifdef USE_BATCHING_COLOR
        vec4 dye = getBatchingColor(getIndirectIndex(gl_DrawID)); int wall = int(dye.a + .5) - 2;
        vColor.rgb *= mix(wall < 0 ? vec3(1.) : walls[wall], dye.rgb, own);
      #endif
    }`,
  }, {
    common: `${HEAD} ${out ? 'uniform float snowy;' : ''} ${S.common}`,
    color_fragment: S.color, metalnessmap_fragment: S.metal,
    // Snow lies on whatever faces up, with an edge like icing. Lamps and windows stay clear.
    // The edge of the snow follows the shape itself and not the little bumps of its surface.
    normal_fragment_maps: `vec3 smoothed = normal; ${S.normal}` + (out ? `if (snowy > 0. && vKind.y < .02) { float lie = dot(viewMatrix[1].xyz, smoothed), edge = mix(1.05, .42, snowy) + .07 * sin(vOwn.x * 9. + vOwn.z * 7. + vViewPosition.x * 5.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.90, .94, 1.), smoothstep(edge, edge + .16, lie) * .94); }` : ''),
    // From inside, a pane shows the sky and nothing of its own colour. Panes share one gloss (kit.window), which tells them from lampshades.
    ...(inside && { map_fragment: `if (${PANE}) diffuseColor.rgb *= .12;` }),
    roughnessmap_fragment: 'roughnessFactor = mix(.9, .18, clamp((vKind.x - step(.501, vKind.x) * .502) * 2., 0., 1.)); ' + S.rough,
    emissivemap_fragment: `{ float lamp = step(.97, vKind.y), pane = step(.02, vKind.y) * (1. - lamp) * step(fract(vKind.y * 7.3 + vOwn.x * 1.7 + vOwn.z * 2.3), awake);
      totalEmissiveRadiance += vec3(1., .64, .3) * (lamp * 1.9${inside ? '' : ' + pane * 1.15'}) * glow; ${inside ? `if (${PANE}) totalEmissiveRadiance += mix(low, top, .4) * .95; else totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .72, .44) * step(.02, vKind.y) * (1. - lamp) * vKind.y * 1.5 * glow;` : ''} }`,
    lights_fragment_end: FELT(0.3) + S.light,
  });
  return m;
}
/** The animals: softer still, and the spark in their eyes never goes out. */
export function plushMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  m.defines = { ...m.defines, USE_UV: '' };
  patch(m, uniforms, VERTEX('', PILE_VERTEX), {
    common: `${HEAD} uniform float stuffed; varying float vPile;`, color_fragment: PILE_BASE,
    roughnessmap_fragment: 'roughnessFactor = mix(.9, .3, vKind.x);',
    emissivemap_fragment: 'totalEmissiveRadiance += diffuseColor.rgb * (step(.97, vKind.y) * glow * 2.5 + step(.4, vKind.y) * .55);',
    lights_fragment_end: FELT(0.5),
  });
  return m;
}

/** The pile on an animal (stuff.ts). */
export function coatMaterial(own: Record<string, THREE.IUniform>): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  // Alpha only says how much of a pixel a hair covers. The canvas itself must stay solid.
  m.alphaToCoverage = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendEquationAlpha = THREE.MaxEquation; m.defines = { ...m.defines, USE_UV: '' };
  patch(m, { ...uniforms, ...own }, VERTEX('', COAT_VERTEX), { common: `${HEAD} ${COAT_FRAGMENT.common}`, color_fragment: COAT_FRAGMENT.color, lights_fragment_end: FELT(0.75) });
  return m;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const kept = new Map<string, Promise<GLTF>>();
/** Fetch a model once. A failed fetch may be tried again. */
export function fetchModel(url: string): Promise<GLTF> {
  let p = kept.get(url);
  if (!p) { p = (async () => { const had = await early(url); return had ? loader.parseAsync(had, '') : loader.loadAsync(url); })(); kept.set(url, p); p.catch(() => kept.delete(url)); }
  return p;
}
export type Shapes = ReadonlyMap<string, THREE.BufferGeometry>;
/** Every named shape in a file of things that stand still, in the units and place Blender gave them. */
export async function fetchShapes(url: string): Promise<Shapes> {
  const { scene } = await fetchModel(url), out = new Map<string, THREE.BufferGeometry>();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (o instanceof THREE.Mesh) out.set(o.name, fillStuff(plain(o.geometry as THREE.BufferGeometry, o.matrixWorld), o.name)); });
  kept.delete(url); // the plain copies are all that is needed from here on
  return out;
}
/** Packed numbers back to ordinary ones, so shapes from different files can share one buffer. */
function plain(g: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]] as const) {
    const from = g.getAttribute(name), to = new Float32Array(from.count * size);
    for (let i = 0; i < from.count; i++) for (let k = 0; k < size; k++) to[i * size + k] = from.getComponent(i, k);
    out.setAttribute(name, new THREE.BufferAttribute(to, size));
  }
  out.setIndex(Array.from(g.index!.array)).applyMatrix4(m);
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
