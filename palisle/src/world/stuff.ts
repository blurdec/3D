import * as THREE from 'three';
import type { Species } from '../card';
import { phone, shared } from './shared';

/*
 * What things are made of. An experiment that can be switched off: with the switch (src/stuffed.ts) off, every surface looks as it did.
 * The models carry only colours, so a part (points that hang together) is told apart by its colour and by what it belongs to.
 */
const WOOD = 1, STONE = 2, GLAZE = 3, LEAF = 4, CLOTH = 5, KNIT = 6, METAL = 7, PLASTER = 8, PETAL = 9, SUGAR = 10, STRAW = 11, JELLY = 12;

const PLANTS = /^(bougain|bud|daisy|grandtree|lavender|palm|pine|raintree|sapling|shrub|sprout|trumpet|tuft|tulips|sunflowers|hedge|topcat|bloomarch|bloomcart|corner_plant)|_[012]$/;
/** Leaves one can tell apart are smooth with veins. Leaves in their hundreds are a soft heap. */
const THIN = /^(palm|tulips|daisy|tuft|sprout|lavender|sunflowers|corner_plant)|_[012]$/;
const ROCKS = /^(boulder|pebble|slab|stack|tilestone|tilebrick|toro|birdbath|frogpool)/;
const SOFT = /^(mat$|rug_)/, SAND = /^sandcastle/, SNOW = /snowman|globe/, SWEETS = /^(carrotcake|cookies|jelly|macaron|mochi|parfait|pumpkinpie|shortcake|tart|cake|donut|fe_cake)/;
const GLAZED = /^(teaset|tub|piano|jars|starlamp|moonlamp|toadstool|glowcaps|lamp_|pot|planter|corner_tank)/, TIMBER = /^(picket|rowboat|longtail|sailboat|mailbox|signpost|bookcase|easel|studydesk|table_|shelf_|dresser|bridge|pier|rail|seat|home_floor|scaffold|bed_wood|tilewood|swing)/;
const CARRIED = /:prop_(book|desk|pencil)/;
const TOWN = /^(cot_|castle_|home$|home_|nook_|bakery|bookshop|cafe|florist|greenhouse|parlour|stationer|camerahouse|joiner|mailhouse|museumhouse|townhall|library|clock|watermill|windmill|lighthouse|fountain|pond|sails)/;
const WOVEN = /^straw|basket/, WOOLLY = /^(sweater|santa|turtle|sprout|frog|berry|pumpkin|lotus|acorn)/, SHINY = /^(crown|bell|monocle)/;

interface Part { r: number; g: number; b: number; best: number; dyed: boolean; gloss: number; shine: number }
function kindOf(name: string, p: Part, worn: boolean, high: number): number {
  const [r, g, b] = [p.r, p.g, p.b].map((v) => v ** (1 / 2.2)) as [number, number, number], hi = Math.max(r, g, b), lo = Math.min(r, g, b), c = hi - lo, l = (hi + lo) / 2;
  const h = c < 0.02 ? 0 : 60 * (hi === r ? ((g - b) / c + 6) % 6 : hi === g ? (b - r) / c + 2 : (r - g) / c + 4);
  const wood = h >= 14 && h <= 41 && c > 0.2 && l < 0.79, green = h > 68 && h < 165 && c > 0.13, gold = h > 36 && h < 54 && c > 0.42 && l > 0.45, grey = c < 0.11 && l < 0.93, cream = c < 0.22 && l > 0.7;
  if (p.shine > 0.02 && !SOFT.test(name)) return 0; // lamps and window panes are right as they are
  if (worn) return gold && !p.dyed ? METAL : SHINY.test(name) && p.dyed ? GLAZE : WOVEN.test(name) ? (p.dyed ? CLOTH : STRAW) : WOOLLY.test(name) ? KNIT : CLOTH;
  // Books and a cushion lie on the rug and belong to the same shape.
  if (name === 'mat' && high > 0.1) return CLOTH;
  if (name === 'fox:wear_hat') return c > 0.45 ? CLOTH : STRAW;
  if (name === 'rabbit:wear_hat') return green ? LEAF : PETAL;
  if (name === 'cat:wear_hat') return CLOTH;
  if (SOFT.test(name) || /wear_(scarf|hat)$/.test(name)) return KNIT;
  if (/:wear_|:prop_/.test(name)) return CARRIED.test(name) ? (wood ? WOOD : 0) : name.endsWith('prop_mug') ? GLAZE : name.endsWith('prop_treat') ? SUGAR : CLOTH;
  if (SAND.test(name) || (SNOW.test(name) && l > 0.85 && c < 0.12)) return SUGAR;
  if (PLANTS.test(name)) return green ? (THIN.test(name) ? PETAL : LEAF) : p.dyed ? (/^(grandtree|raintree|pine|hedge|topcat|shrub|trumpet|bougain)/.test(name) ? LEAF : PETAL) : wood ? WOOD : grey ? STONE : PETAL;
  if (ROCKS.test(name)) return green ? LEAF : wood ? WOOD : STONE;
  if (SWEETS.test(name)) return /^(jelly|mochi)/.test(name) && c > 0.3 ? JELLY : wood ? SUGAR : GLAZE;
  if (green) return LEAF;
  if (p.gloss > 0.3) return p.gloss > 0.75 ? 0 : GLAZE;
  if (wood) return WOOD;
  if (TIMBER.test(name)) return gold ? METAL : WOOD;
  if (name === 'home_wall') return p.dyed || cream ? PLASTER : 0;
  if (TOWN.test(name)) return p.dyed || c > 0.24 ? GLAZE : grey && l < 0.88 ? STONE : cream ? PLASTER : 0;
  if (GLAZED.test(name)) return GLAZE;
  if (gold) return METAL;
  return p.dyed || c > 0.2 ? CLOTH : grey && l < 0.86 ? STONE : cream ? CLOTH : 0;
}

/** Which points hang together, also across the seams where a sharp edge has two of them in one place. */
function parts(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, index: ArrayLike<number>, seams = true): (i: number) => number {
  const up = Uint32Array.from({ length: pos.count }, (_, i) => i), at = new Map<number, number>(), near = (v: number): number => Math.max(0, Math.min(65535, Math.round(v * 1500) + 32768));
  const root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; };
  if (seams) for (let i = 0; i < pos.count; i++) { const k = (near(pos.getX(i)) * 65536 + near(pos.getY(i))) * 65536 + near(pos.getZ(i)), first = at.get(k); if (first === undefined) at.set(k, i); else up[root(i)] = root(first); }
  for (let i = 0; i < index.length; i += 3) { const a = root(index[i]!); up[root(index[i + 1]!)] = a; up[root(index[i + 2]!)] = a; }
  return root;
}
/** Write on every point what it is made of: the kind, which way its part is long, and a number of its own. */
export function fillStuff(g: THREE.BufferGeometry, name: string, worn = false): THREE.BufferGeometry {
  const pos = g.getAttribute('position'), color = g.getAttribute('color'), uv = g.getAttribute('uv'), n = pos.count, out = new Uint8Array(n * 4), root = parts(pos, g.index!.array), all = new Map<number, Part & { lo: number[]; hi: number[]; code?: [number, number] }>();
  for (let i = 0; i < n; i++) {
    const k = root(i), r = color.getX(i), gr = color.getY(i), b = color.getZ(i), sum = r + gr + b, u = uv.getX(i);
    let p = all.get(k);
    if (!p) all.set(k, (p = { r, g: gr, b, best: -1, dyed: u >= 0.5, gloss: 0, shine: 0, lo: [9e9, 9e9, 9e9], hi: [-9e9, -9e9, -9e9] }));
    // The brightest point has the least of the baked shade in it, so it shows the true colour.
    if (sum > p.best) { p.best = sum; p.r = r; p.g = gr; p.b = b; p.dyed = u >= 0.5; }
    p.gloss = Math.max(p.gloss, (u - (u >= 0.5 ? 0.502 : 0)) * 2); p.shine = Math.max(p.shine, 1 - uv.getY(i));
    for (let a = 0; a < 3; a++) { const v = pos.getComponent(i, a); p.lo[a] = Math.min(p.lo[a]!, v); p.hi[a] = Math.max(p.hi[a]!, v); }
  }
  let no = 0;
  for (let i = 0; i < n; i++) {
    const p = all.get(root(i))!;
    if (!p.code) { const s = [0, 1, 2].map((a) => p.hi[a]! - p.lo[a]!); p.code = [kindOf(name, p, worn, p.hi[1]!), s.indexOf(Math.max(...s))]; p.best = (no++ * 97) % 251; }
    out[i * 4] = p.code[0]; out[i * 4 + 1] = p.code[1]; out[i * 4 + 2] = p.best;
  }
  g.setAttribute('stuff', new THREE.BufferAttribute(out, 4));
  return g;
}

export const STUFF_VERTEX = { common: 'attribute vec4 stuff; varying vec3 vStuff, vAt, vFace;', begin: 'vStuff = stuff.xyz; vAt = position; vFace = normal;' };
/** `size` is how many units of the model make one of the island: clothes are measured against a body, not in metres. */
export const stuffFragment = (size = 1): Record<'common' | 'color' | 'rough' | 'metal' | 'normal' | 'light', string> => ({
  common: `uniform sampler2D noise; uniform float stuffed; varying vec3 vStuff, vAt, vFace;
  float sheen = 0., bumpy = 0., gloss = -1., metal = 0., through = 0., plane = 0.;
  // Two neighbouring pixels that look at the pattern from different sides have no slope between them.
  vec3 tilt(vec3 n, vec3 p, float h) { vec3 dx = dFdx(p), dy = dFdy(p), a = cross(dy, n), b = cross(n, dx); float det = dot(dx, a); vec2 steep = vec2(length(dx), length(dy)) * 1.2, slope = clamp(vec2(dFdx(h), dFdy(h)), -steep, steep) * vec2(lessThan(abs(vec2(dFdx(plane), dFdy(plane))), vec2(.5))); return normalize(abs(det) * n - sign(det) * (slope.x * a + slope.y * b)); }`,
  color: `{ int kind = stuffed > 0. ? int(vStuff.x + .5) : 0; int along = int(vStuff.y + .5); float own = floor(vStuff.z + .5) / 251.;
    vec3 at = vAt * ${size.toFixed(3)}, f = abs(normalize(vFace)), ax = dFdx(at), ay = dFdy(at); float fine = length(ax) + length(ay), calm = 1. - smoothstep(.006, .03, fine);
    // Look at the pattern from the side the surface faces.
    vec2 p, px, py; if (f.y > f.x && f.y > f.z) { p = at.xz; px = ax.xz; py = ay.xz; plane = 1.; } else if (f.x > f.z) { p = at.zy; px = ax.zy; py = ay.zy; plane = 2.; } else { p = at.xy; px = ax.xy; py = ay.xy; }
    // A wall is one coat of plaster, however many pieces it was built from.
    vec2 shift = kind == ${PLASTER} ? vec2(0.) : vec2(own * 7.3, own * 3.1);
    if (kind == ${WOOD}) {
      bool turn = f.y > f.x && f.y > f.z ? along == 2 : along == 1; if (turn) { p = p.yx; px = px.yx; py = py.yx; }
      vec2 s = vec2(.16, 1.5); vec4 n = textureGrad(noise, p * s + shift, px * s, py * s); float wide = p.y * 34. + n.r * 9., keep = 1. - smoothstep(.35, 1.1, fine * 34.);
      float line = mix(.5, pow(.5 + .5 * sin(wide), 2.), keep), pore = n.g;
      diffuseColor.rgb *= mix(vec3(.74, .62, .52), vec3(1.12, 1.10, 1.06), clamp(1. - line * .55 - (pore - .5) * .7, 0., 1.)) * (.93 + .14 * own); bumpy = -line * .0022 * keep; gloss = .58 - .14 * line;
    } else if (kind == ${STONE}) {
      vec4 a = textureGrad(noise, p * .55 + shift, px * .55, py * .55), b = textureGrad(noise, p * 2.6 + shift, px * 2.6, py * 2.6);
      float speck = smoothstep(.62, .74, b.g) - smoothstep(.68, .8, 1. - b.g) * .9; diffuseColor.rgb *= (.86 + .26 * a.r) * (1. + speck * .16); bumpy = (a.r * .035 + b.r * .008) * calm; gloss = .97;
    } else if (kind == ${GLAZE}) {
      vec4 a = textureGrad(noise, p * .8 + shift, px * .8, py * .8); diffuseColor.rgb *= (.90 + .20 * own) * mix(.90, 1.08, a.r); diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.12)); bumpy = a.r * .010; gloss = .17 + .12 * a.g;
    } else if (kind == ${LEAF}) {
      vec4 a = textureGrad(noise, p * .7 + shift, px * .7, py * .7), b = textureGrad(noise, p * 3.1 + shift, px * 3.1, py * 3.1); float tuft = b.r * .6 + b.g * .4;
      // The shade between the leaves is a deeper note of their own colour, so pink trees stay pink.
      vec3 deep = .60 + .40 * diffuseColor.rgb / max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, .01)); diffuseColor.rgb *= mix(deep * .88, vec3(1.24, 1.21, 1.10), smoothstep(.18, .82, tuft)) * mix(.94, 1.07, a.r); bumpy = (a.r * .05 + b.r * .012) * calm; gloss = 1.; sheen = .55; through = .10;
    } else if (kind == ${CLOTH}) {
      const float F = 150.; float keep = 1. - smoothstep(.5, 1.5, fine * F); vec2 w = p * F; float over = sin(w.x) * sin(w.y), rib = abs(sin(w.x * .5 + 1.57 * step(0., over)));
      vec4 a = textureGrad(noise, p * 1.4 + shift, px * 1.4, py * 1.4); diffuseColor.rgb *= (1. + over * .13 * keep) * mix(.93, 1.06, a.r); bumpy = (over * .5 + rib * .3) * .0026 * keep + a.r * .006; gloss = 1.; sheen = .8;
    } else if (kind == ${KNIT}) {
      const float F = 21.; float keep = 1. - smoothstep(.35, .9, fine * F * 1.4); vec2 w = p * vec2(F, F * 1.25), c = vec2(fract(w.x) - .5, 0.); float side = abs(c.x) * 2.; c.y = fract(w.y - side * .62);
      float yarn = smoothstep(0., .55, 1. - abs(c.y - .5) * 2.) * smoothstep(0., .4, 1. - abs(side - .5) * 2.); vec4 a = textureGrad(noise, p * 6. + shift, px * 6., py * 6.);
      yarn = mix(.62, yarn, keep); diffuseColor.rgb *= mix(.86, 1.05, yarn) * mix(.96, 1.04, a.g); // Stitches a few pixels wide are colour only: raised, a low sun or the moon turns them into dark bars.
      bumpy = yarn * .0024 * (1. - smoothstep(.10, .34, fine * F)); gloss = 1.; sheen = 1.;
    } else if (kind == ${METAL}) {
      vec2 s = vec2(.5, 5.); vec4 a = textureGrad(noise, p * s + shift, px * s, py * s); diffuseColor.rgb *= vec3(1.04, .84, .52); metal = .78; gloss = .22 + .2 * a.g;
    } else if (kind == ${PLASTER}) {
      vec4 a = textureGrad(noise, p * .42 + shift, px * .42, py * .42), b = textureGrad(noise, p * vec2(1.5, 2.3) + shift, px * vec2(1.5, 2.3), py * vec2(1.5, 2.3));
      diffuseColor.rgb *= mix(vec3(.93, .90, .87), vec3(1.03), smoothstep(.2, .7, a.r)) * (1. + (b.r - .5) * .07); bumpy = b.r * .018 * calm; gloss = 1.;
    } else if (kind == ${PETAL}) {
      vec4 a = textureGrad(noise, p * vec2(5., 1.2) + shift, px * vec2(5., 1.2), py * vec2(5., 1.2)); diffuseColor.rgb *= mix(.90, 1.07, a.r); bumpy = a.r * .004; gloss = .62; sheen = .7; through = .22;
    } else if (kind == ${SUGAR}) {
      vec4 a = textureGrad(noise, p * 2.2 + shift, px * 2.2, py * 2.2), b = textureGrad(noise, p * 7. + shift, px * 7., py * 7.); diffuseColor.rgb *= mix(.92, 1.05, a.r) * (1. + (b.g - .5) * .28); bumpy = b.g * .006 + a.r * .012; gloss = mix(1., .25, smoothstep(.66, .74, b.g)); through = .08;
    } else if (kind == ${STRAW}) {
      const float F = 60.; float keep = 1. - smoothstep(.4, 1.2, fine * F); vec2 w = p * F; float row = step(0., sin(w.y * .5)), band = pow(abs(sin(w.x * .25 + row * 1.57)), .6);
      diffuseColor.rgb *= mix(1., mix(.62, 1.12, band * abs(cos(w.y * .5))), keep); bumpy = band * .006 * keep; gloss = .7; sheen = .3;
    } else if (kind == ${JELLY}) { gloss = .06; through = .45; diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.15)); }
  }`,
  rough: 'if (gloss >= 0.) roughnessFactor = gloss;',
  metal: 'metalnessFactor = max(metalnessFactor, metal);',
  normal: `if (stuffed > 0.) normal = tilt(normal, -vViewPosition, bumpy / ${size.toFixed(3)});`,
  // Loose threads and thin leaves: light at the edge, and light that comes through.
  light: '{ float rim = 1. - saturate(dot(geometryNormal, geometryViewDir)); reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(low, vec3(1., .97, .94), .5) * rim * rim * sheen * .5 * mix(1., .35, glow) + diffuseColor.rgb * through * mix(1., .25, glow); }',
});

/* ---- the animals. Each is sewn from a cloth of its own, and the pile stands up from it. */
/** Length of the pile, how thick it stands, how it curls, how it hangs, and how uneven it is. */
const PILES: Record<Species, { long: number; thick: number; curl: number; hang: number; rough: number }> = {
  cat: { long: 0.030, thick: 62, curl: 0.1, hang: 0.12, rough: 0.35 }, // short velvet plush
  dog: { long: 0.052, thick: 25, curl: 1.0, hang: 0.1, rough: 0.5 }, // curly bouclé
  rabbit: { long: 0.075, thick: 66, curl: 0.25, hang: 0.3, rough: 0.8 }, // long, light angora
  bear: { long: 0.055, thick: 31, curl: 0.55, hang: 0.05, rough: 0.6 }, // teddy fleece
  fox: { long: 0.068, thick: 50, curl: 0.12, hang: 0.55, rough: 0.7 }, // brushed wool, combed down
  panda: { long: 0.060, thick: 40, curl: 0.35, hang: 0.18, rough: 0.55 }, // cotton plush
};
export const LAYERS = phone ? 10 : 16;
export const PILE_VERTEX = { common: 'attribute float pile; varying float vPile; varying vec3 vAt;', begin: 'vPile = pile; vAt = position;' };
export const PILE_BASE = 'if (stuffed > 0.) diffuseColor.rgb *= mix(1., .70, vPile);';

const grown = new WeakMap<THREE.BufferGeometry, THREE.InstancedBufferGeometry>();
/** Something worn, the bones it hangs on, and the matrix that takes its points to the first of them. */
export interface Worn { shape: THREE.BufferGeometry; root: THREE.Matrix4; bones: readonly string[] }
/** An arm beside a skirt or a tail behind it is not under it: which of them a point belongs to, or 0 for the rest of the body. */
function limbOf(g: THREE.BufferGeometry, bones: readonly string[]): (i: number) => number {
  const at = g.getAttribute('skinIndex'), much = g.getAttribute('skinWeight'), side = bones.map((b) => (/^(arm|hand)L/.test(b) ? 1 : /^(arm|hand)R/.test(b) ? 2 : b.startsWith('tail') ? 3 : 0));
  return (i) => { let best = 0; for (let k = 1; k < 4; k++) if (much.getComponent(i, k) > much.getComponent(i, best)) best = k; return side[at.getComponent(i, best)]!; };
}
const pressed = new WeakMap<object, WeakMap<object, Float32Array>>();
/** Where cloth lies on the pile, and how firmly: hairs under a hat or a sleeve lie flat, and next to it they stand up again. */
export function pressOf(g: THREE.BufferGeometry, { root, bones }: Omit<Worn, 'shape'>, long: number, w: Worn): Float32Array {
  // The same piece in another colour has the same points.
  const pos = g.getAttribute('position'), over = w.shape.getAttribute('position'); let known = pressed.get(over);
  if (!known) pressed.set(over, (known = new WeakMap()));
  let out = known.get(pos);
  if (out) return out;
  known.set(pos, (out = new Float32Array(pos.count)));
  const WIDE = 0.055, cells = new Map<number, number[]>(), key = (x: number, y: number, z: number): number => ((x + 512) * 1024 + y + 512) * 1024 + z + 512, v = new THREE.Vector3(), n = new THREE.Vector3(), turn = new THREE.Matrix3().getNormalMatrix(root), pile = g.getAttribute('pile'), normal = g.getAttribute('normal');
  const mine = limbOf(g, bones), its = limbOf(w.shape, w.bones), index = w.shape.index!;
  const add = (limb: number): void => { const k = key(Math.floor(v.x / WIDE), Math.floor(v.y / WIDE), Math.floor(v.z / WIDE)), c = cells.get(k); if (c) c.push(v.x, v.y, v.z, limb); else cells.set(k, [v.x, v.y, v.z, limb]); };
  for (let i = 0; i < over.count; i++) { v.fromBufferAttribute(over, i).applyMatrix4(w.root); add(its(i)); }
  // The middle of every triangle too: flat cloth has few points of its own.
  for (let i = 0; i < index.count; i += 3) { v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(n.fromBufferAttribute(over, index.getX(i + k))); v.divideScalar(3).applyMatrix4(w.root); add(its(index.getX(i))); }
  const high = long * new THREE.Vector3().setFromMatrixScale(root).x * 1.3 + 0.012, far = Math.ceil(high / WIDE);
  for (let i = 0; i < pos.count; i++) {
    if (!pile.getX(i)) continue;
    v.fromBufferAttribute(pos, i).applyMatrix4(root); n.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
    const X = Math.floor(v.x / WIDE), Y = Math.floor(v.y / WIDE), Z = Math.floor(v.z / WIDE); const limb = mine(i); let near = WIDE * WIDE;
    for (let x = X - far; x <= X + far; x++) for (let y = Y - far; y <= Y + far; y++) for (let z = Z - far; z <= Z + far; z++) {
      const c = cells.get(key(x, y, z)); if (!c) continue;
      for (let k = 0; k < c.length; k += 4) { if (c[k + 3] !== limb) continue; const a = c[k]! - v.x, b = c[k + 1]! - v.y, d = c[k + 2]! - v.z, up = a * n.x + b * n.y + d * n.z; if (up > -0.02 && up < high) near = Math.min(near, a * a + b * b + d * d - up * up); }
    }
    const t = Math.max(0, Math.min(1, (WIDE - Math.sqrt(Math.max(0, near))) / 0.03)); out[i] = t * t * (3 - 2 * t);
  }
  return out;
}
/** How long the pile is on each point: none on the eyes, the nose and the mouth, and short around them. */
export function grow(g: THREE.BufferGeometry): THREE.InstancedBufferGeometry {
  let out = grown.get(g);
  if (out) return out;
  const pos = g.getAttribute('position'), uv = g.getAttribute('uv'), n = pos.count, index = g.index!.array, root = parts(pos, index, false), size = new Map<number, number>(), face: number[] = [], pile = new Float32Array(n), skin = (i: number): boolean => uv.getX(i) < 0.04 && 1 - uv.getY(i) < 0.02;
  for (let i = 0; i < n; i++) { size.set(root(i), (size.get(root(i)) ?? 0) + 1); if (!skin(i)) face.push(pos.getX(i), pos.getY(i), pos.getZ(i)); }
  const head = [...size].sort((a, b) => b[1] - a[1])[0]![0];
  for (let i = 0; i < n; i++) {
    if (!skin(i) || size.get(root(i))! < 130) continue;
    let near = 1; const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), top = root(i) === head;
    if (top) for (let k = 0; k < face.length; k += 3) { const d = (face[k]! - x) ** 2 + (face[k + 1]! - y) ** 2 + (face[k + 2]! - z) ** 2; if (d < near) near = d; }
    const t = Math.max(0, Math.min(1, (Math.sqrt(near) - 0.012) / 0.13)); pile[i] = t * t * (3 - 2 * t) * (top ? 1 : 0.72);
  }
  g.setAttribute('pile', new THREE.BufferAttribute(pile, 1));
  out = new THREE.InstancedBufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a);
  const keep: number[] = []; for (let i = 0; i < index.length; i += 3) if (pile[index[i]!]! + pile[index[i + 1]!]! + pile[index[i + 2]!]! > 0.02) keep.push(index[i]!, index[i + 1]!, index[i + 2]!);
  out.setIndex(keep); out.boundingSphere = g.boundingSphere; out.boundingBox = g.boundingBox;
  grown.set(g, out);
  return out;
}
export interface Coat { mesh: THREE.SkinnedMesh; /** What lies on the pile from now on. */ press(worn: readonly Worn[]): void; /** Not drawn at all while the plain look is on. */ keep(): void }
/** The pile of one animal: the same body again and again, each a little further out and with less left of every hair. */
export function coat(on: THREE.SkinnedMesh, who: Species, far: boolean, make: (own: Record<string, THREE.IUniform>) => THREE.MeshStandardMaterial): Coat {
  const g = grow(on.geometry as THREE.BufferGeometry), { long, thick, curl, hang, rough } = PILES[who], n = far ? Math.round(LAYERS / 2) : LAYERS, flat = new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count), 1);
  const shape = new THREE.InstancedBufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) shape.setAttribute(name, a); shape.setAttribute('press', flat); shape.setIndex(g.index); shape.boundingSphere = g.boundingSphere; shape.boundingBox = g.boundingBox; shape.instanceCount = n;
  const layers = { value: n }, mesh = new THREE.SkinnedMesh(shape, make({ coat: { value: new THREE.Vector4(long, thick, curl, hang) }, uneven: { value: rough }, layers }));
  mesh.bind(on.skeleton, on.bindMatrix); mesh.name = 'coat'; mesh.receiveShadow = true; mesh.castShadow = false; mesh.frustumCulled = false; mesh.raycast = () => { /* the body is what one touches */ };
  mesh.position.copy(on.position); mesh.quaternion.copy(on.quaternion); mesh.scale.copy(on.scale);
  return { mesh, press(worn) { const all = worn.map((w) => pressOf(g, { root: on.skeleton.boneInverses[0]!, bones: on.skeleton.bones.map((b) => b.name) }, long, w)); (flat.array as Float32Array).forEach((_, i, to) => { to[i] = Math.max(0, ...all.map((p) => p[i]!)); }); flat.needsUpdate = true; }, keep() { mesh.visible = shared.stuffed.value > 0; shape.instanceCount = layers.value = shared.light.value ? Math.ceil(n * 0.6) : n; } };
}
export const COAT_VERTEX = {
  common: 'attribute float pile, press; varying float vPile, vLayer; varying vec3 vAt; uniform vec4 coat; uniform float layers;',
  begin: `vLayer = float(gl_InstanceID + 1) / layers; vPile = pile * (1. - press); vAt = position;
    transformed += (normal + vec3(0., -coat.w * vLayer, 0.)) * coat.x * vLayer * vPile;`,
};
export const COAT_FRAGMENT = {
  common: 'uniform vec4 coat; uniform float uneven; varying float vPile, vLayer; varying vec3 vAt; vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }',
  // A hair stands in every small cube of space. The further out, the fewer reach, and the thinner they are.
  color: `if (vPile < .02) discard;
  { vec3 q = vAt * coat.y; q += coat.z * vec3(sin(vLayer * 5. + q.y * 1.3), cos(vLayer * 4. + q.z * 1.1), sin(vLayer * 4.5 + q.x * 1.2)) * .42;
    vec3 cell = floor(q), r = hash3(cell), d = fract(q) - .5 - (r - .5) * .5; float high = 1. - uneven * r.x * .75, left = 1. - vLayer / high, wide = mix(.62, .80, coat.z) * sqrt(max(left, 0.)), far = length(d), soft = fwidth(far) + .04;
    float a = left <= 0. ? 0. : 1. - smoothstep(wide - soft, wide + soft, far); if (a < .06) discard;
    diffuseColor.a = a; diffuseColor.rgb *= mix(.70, 1.12, pow(vLayer, .8)) * mix(.94, 1.06, r.y); }`,
};
