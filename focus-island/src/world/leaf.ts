import * as THREE from 'three';
import { dice } from './layout';
import { patch, phone, shared } from './shared';

/** Pictures in the leaf sheet, four to a row. */
export const CELL = { leaves: 0, blossom: 1, needles: 2, frond: 3, grass: 4, daisy: 5, lavender: 6, bark: 7, bracts: 8, young: 9, reed: 10 } as const;
const ACROSS = 4, EDGE = 0.03;

/**
 * The leaf sheet, painted at start. Red is how bright, green is how much of the plant's own colour it
 * takes (the rest is leaf green), blue is the yellow middle of a flower.
 */
function paintSheet(): THREE.DataTexture {
  const S = phone ? 192 : 256, N = S * ACROSS, canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const c = canvas.getContext('2d', { willReadFrequently: true })!, roll = dice(77), { PI, sin, cos, sqrt } = Math;
  const ink = (bright: number, own = 0, yolk = 0): string => `rgb(${Math.round(bright * 255)} ${Math.round(own * 255)} ${Math.round(yolk * 255)})`;
  const cell = (n: number, draw: () => void): void => {
    c.save(); c.translate((n % ACROSS) * S, Math.floor(n / ACROSS) * S); c.beginPath(); c.rect(0, 0, S, S); c.clip(); c.translate(S * EDGE, S * EDGE); c.scale(S * (1 - 2 * EDGE), S * (1 - 2 * EDGE)); draw(); c.restore();
  };
  /** One pointed leaf with a lighter side and a rib. */
  const leaf = (x: number, y: number, a: number, long: number, wide: number, b: number, own = 0): void => {
    c.save(); c.translate(x, y); c.rotate(a);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(long * 0.45, -wide, long, 0); c.quadraticCurveTo(long * 0.45, wide, 0, 0); c.fillStyle = ink(b, own); c.fill();
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(long * 0.45, -wide, long, 0); c.closePath(); c.fillStyle = ink(b * 0.84, own); c.fill();
    c.restore();
  };
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, b: number, bend = 0): void => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2, x1, y1); c.lineWidth = w; c.strokeStyle = ink(b); c.stroke(); };
  const inDisc = (r: number): [number, number] => { const a = roll() * PI * 2, d = sqrt(roll()) * r; return [0.5 + cos(a) * d, 0.5 + sin(a) * d]; };
  c.lineCap = 'round';

  const spray = (n: number, count: number, long: number, wide: number, twigs: number): void => cell(n, () => {
    for (let i = 0; i < twigs; i++) { const a = (i / twigs) * PI * 2 + roll(); line(0.5, 0.5, 0.5 + cos(a) * 0.36, 0.5 + sin(a) * 0.36, 0.012, 0.35); }
    for (let i = 0; i < count; i++) {
      const [x, y] = inDisc(0.4), a = Math.atan2(y - 0.5, x - 0.5) + (roll() - 0.5) * 2.2, s = 0.75 + roll() * 0.5;
      leaf(x, y, a, long * s, wide * s, 0.42 + 0.5 * (i / count) + roll() * 0.12);
    }
  });
  spray(CELL.leaves, 190, 0.115, 0.034, 7);
  spray(CELL.young, 74, 0.18, 0.062, 6);
  cell(CELL.blossom, () => {
    for (let i = 0; i < 26; i++) { const [x, y] = inDisc(0.4); leaf(x, y, roll() * 7, 0.12, 0.035, 0.5 + roll() * 0.2); }
    for (let i = 0; i < 62; i++) {
      const [x, y] = inDisc(0.4), r = 0.034 + roll() * 0.026, b = 0.62 + 0.3 * (i / 62) + roll() * 0.1, turn = roll() * 7;
      for (let p = 0; p < 5; p++) { const a = turn + (p / 5) * PI * 2; c.beginPath(); c.ellipse(x + cos(a) * r * 0.62, y + sin(a) * r * 0.62, r * 0.66, r * 0.5, a, 0, 7); c.fillStyle = ink(b * (0.86 + roll() * 0.14), 1); c.fill(); }
      c.beginPath(); c.arc(x, y, r * 0.24, 0, 7); c.fillStyle = ink(0.85, 0.6, 0.5); c.fill();
    }
  });
  cell(CELL.bracts, () => {
    for (let i = 0; i < 70; i++) { const [x, y] = inDisc(0.42); leaf(x, y, roll() * 7, 0.1, 0.04, 0.45 + roll() * 0.3); }
    for (let i = 0; i < 74; i++) {
      const [x, y] = inDisc(0.4), turn = roll() * 7, b = 0.62 + 0.3 * (i / 74) + roll() * 0.1;
      for (let p = 0; p < 3; p++) leaf(x, y, turn + (p / 3) * PI * 2, 0.062, 0.034, b * (0.85 + roll() * 0.15), 1);
      c.beginPath(); c.arc(x, y, 0.007, 0, 7); c.fillStyle = ink(1, 0, 0.4); c.fill();
    }
  });
  cell(CELL.needles, () => {
    line(0, 0.5, 0.94, 0.5, 0.022, 0.4);
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) line(0.08 + k * 0.095, 0.5, 0.2 + k * 0.095, 0.5 + s * (0.3 - k * 0.025), 0.012, 0.4);
    for (let i = 0; i < 520; i++) {
      const k = Math.floor(roll() * 10), s = roll() < 0.5 ? -1 : 1, t = roll(), x = k < 9 ? 0.08 + k * 0.095 + 0.12 * t : 0.1 + roll() * 0.84, y = k < 9 ? 0.5 + s * (0.3 - k * 0.025) * t : 0.5;
      const a = s * (0.35 + roll() * 0.9), l = 0.075 + roll() * 0.05;
      line(x, y, x + cos(a) * l, y + sin(a) * l, 0.008, 0.45 + roll() * 0.55);
    }
  });
  cell(CELL.frond, () => {
    for (let i = 0; i < 44; i++) for (const s of [-1, 1]) {
      const t = i / 44, x = 0.04 + t * 0.9, l = 0.46 * sin(PI * (0.14 + t * 0.8)) ** 0.7, a = s * (1.25 - t * 0.75), b = 0.6 + roll() * 0.4;
      c.beginPath(); c.moveTo(x, 0.5); c.quadraticCurveTo(x + cos(a) * l * 0.5 + 0.02, 0.5 + sin(a) * l * 0.62, x + cos(a) * l * 1.1, 0.5 + sin(a) * l); c.lineWidth = 0.0125; c.strokeStyle = ink(b); c.stroke();
    }
    line(0, 0.5, 0.97, 0.5, 0.02, 0.95);
  });
  const blades = (count: number, tall: number, b: number, own = 0): void => {
    for (let i = 0; i < count; i++) {
      const x = 0.5 + (roll() + roll() - 1) * 0.42, h = tall * (0.35 + roll() * 0.65) * (1 - Math.abs(x - 0.5) * 1.1), lean = (x - 0.5) * 0.5 + (roll() - 0.5) * 0.24, w = 0.016 + roll() * 0.012, y = 1 - h;
      c.beginPath(); c.moveTo(x - w, 1); c.quadraticCurveTo(x - w * 0.5 + lean * 0.3, 1 - h * 0.6, x + lean, y); c.quadraticCurveTo(x + w * 0.9 + lean * 0.3, 1 - h * 0.55, x + w, 1); c.fillStyle = ink(b + roll() * (0.95 - b), own); c.fill();
    }
  };
  cell(CELL.grass, () => blades(30, 1, 0.5, 1));
  cell(CELL.reed, () => { blades(26, 0.96, 0.45); for (let i = 0; i < 5; i++) { const x = 0.25 + roll() * 0.5, y = 0.06 + roll() * 0.2; line(x, y, 0.5 + (x - 0.5) * 0.6, 1, 0.012, 0.7); c.lineWidth = 0.032; c.strokeStyle = ink(0.5, 0, 0.75); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 0.12); c.stroke(); } });
  cell(CELL.daisy, () => {
    blades(34, 0.6, 0.45);
    for (let i = 0; i < 15; i++) {
      const x = 0.12 + roll() * 0.76, y = 0.12 + roll() * 0.42, r = 0.05 + roll() * 0.022, squash = 0.55 + roll() * 0.4;
      line(x, y, x + (0.5 - x) * 0.3, 1, 0.01, 0.6);
      for (let p = 0; p < 11; p++) { const a = (p / 11) * PI * 2; c.beginPath(); c.ellipse(x + cos(a) * r * 0.66, y + sin(a) * r * 0.66 * squash, r * 0.42, r * 0.2, Math.atan2(sin(a) * squash, cos(a)), 0, 7); c.fillStyle = ink(0.88 + roll() * 0.12, 1); c.fill(); }
      c.beginPath(); c.ellipse(x, y, r * 0.34, r * 0.34 * squash, 0, 0, 7); c.fillStyle = ink(0.95, 0, 1); c.fill();
    }
  });
  cell(CELL.lavender, () => {
    blades(30, 0.5, 0.5);
    for (let i = 0; i < 24; i++) {
      const x = 0.1 + roll() * 0.8, top = 0.04 + roll() * 0.28, lean = (x - 0.5) * 0.25;
      line(x - lean, 1, x, top + 0.2, 0.01, 0.62, -lean * 0.3);
      for (let k = 0; k < 13; k++) for (const s of [-1, 0, 1]) { c.beginPath(); c.ellipse(x + s * 0.017, top + k * 0.021, 0.015, 0.012, s * 0.6, 0, 7); c.fillStyle = ink(0.6 + roll() * 0.4, 1); c.fill(); }
    }
  });
  cell(CELL.bark, () => {
    c.fillStyle = ink(0.6, 1); c.fillRect(-0.1, -0.1, 1.2, 1.2);
    for (let i = 0; i < 260; i++) { const x = roll() * 1.1 - 0.05, y = roll() * 1.2 - 0.1; line(x, y, x + (roll() - 0.5) * 0.05, y + 0.08 + roll() * 0.2, 0.006 + roll() * 0.016, 0, (roll() - 0.5) * 0.05); c.strokeStyle = ink(0.35 + roll() * 0.55, 1); c.stroke(); }
  });

  // Give the empty parts the colour of what is around them, so leaves get no dark rims in the distance.
  const px = c.getImageData(0, 0, N, N).data, out = new Uint8Array(px.length);
  for (let n = 0; n < ACROSS * ACROSS; n++) {
    const x0 = (n % ACROSS) * S, y0 = Math.floor(n / ACROSS) * S, sum = [0, 0, 0, 0];
    const each = (fn: (i: number) => void): void => { for (let y = y0; y < y0 + S; y++) for (let x = x0; x < x0 + S; x++) fn((x + y * N) * 4); };
    each((i) => { const a = px[i + 3]!; for (let k = 0; k < 3; k++) sum[k]! += px[i + k]! * a; sum[3]! += a; });
    const mean = sum[3]! ? sum.map((v) => v / sum[3]!) : sum;
    each((i) => { const bare = px[i + 3]! < 24; for (let k = 0; k < 3; k++) out[i + k] = bare ? mean[k]! : px[i + k]!; out[i + 3] = px[i + 3]!; });
  }
  const t = new THREE.DataTexture(out, N, N);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
let sheet: THREE.DataTexture | undefined;
export const leafSheet = (): THREE.DataTexture => (sheet ??= paintSheet());

/** Collects trunks and leaves into one geometry. */
export class Grower {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; leaf: number[] = []; birth: number[] = []; tri: number[] = [];
  private push(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, sway: number, shade: number, from: THREE.Vector3, when: number): number {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v); this.leaf.push(sway, shade); this.birth.push(from.x, from.y, from.z, when);
    return this.pos.length / 3 - 1;
  }
  static at(cell: number, u: number, v: number): [number, number] { return [((cell % ACROSS) + EDGE + u * (1 - 2 * EDGE)) / ACROSS, (Math.floor(cell / ACROSS) + EDGE + v * (1 - 2 * EDGE)) / ACROSS]; }
  /** A bent, tapering branch. `when` 2 means it only thickens as the tree grows. */
  tube(line: readonly THREE.Vector3[], radii: readonly number[], sides: number, sway: number, when = 2, shade = 0.9): void {
    const first = this.pos.length / 3, side = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
    line.forEach((at, i) => {
      dir.subVectors(line[Math.min(i + 1, line.length - 1)]!, line[Math.max(i - 1, 0)]!).normalize();
      if (!i) side.set(dir.y, -dir.x, 0.3).cross(dir).normalize(); else side.addScaledVector(dir, -side.dot(dir)).normalize();
      up.crossVectors(dir, side);
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2; n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); p.copy(at).addScaledVector(n, radii[i]!);
        const [u, v] = Grower.at(CELL.bark, s / sides, i % 2 ? 1 : 0), t = i / (line.length - 1);
        this.push(p, n, u, v, sway * t * t, shade, when === 2 ? at : line[0]!, when);
      }
    });
    for (let i = 0; i < line.length - 1; i++) for (let s = 0; s < sides; s++) { const a = first + i * (sides + 1) + s, b = a + sides + 1; this.tri.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  /** A flat picture of leaves. `core` is what its light bends around. */
  card(mid: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, cell: number, core: THREE.Vector3, sway: number, shade: number, from = mid, when = 0, lift = 0.35): void {
    const first = this.pos.length / 3, p = new THREE.Vector3(), n = new THREE.Vector3();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      p.copy(mid).addScaledVector(right, a).addScaledVector(up, b); n.subVectors(p, core).normalize(); n.y += lift; n.normalize();
      const [u, v] = Grower.at(cell, (a + 1) / 2, (1 - b) / 2);
      this.push(p, n, u, v, sway, shade, from, when);
    }
    this.tri.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  build(hero = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry().setIndex(this.tri);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('leaf', new THREE.Float32BufferAttribute(this.leaf, 2));
    if (hero) g.setAttribute('birth', new THREE.Float32BufferAttribute(this.birth, 4));
    g.computeBoundingSphere();
    return g;
  }
}

const SWAY = /* glsl */`
  #ifdef HERO
    float own = birth.w > 1.5 ? mix(.45, 1., grow) : smoothstep(birth.w, birth.w + .24, grow) * mix(1.75, 1., grow);
    transformed = birth.xyz + (transformed - birth.xyz) * own;
    transformed *= mix(.2, 1., grow);
    vec3 root = vec3(0.);
  #elif defined( USE_BATCHING )
    vec3 root = vec3(batchingMatrix[3][0], 0., batchingMatrix[3][2]);
  #else
    vec3 root = vec3(instanceMatrix[3][0], 0., instanceMatrix[3][2]);
  #endif
  float gust = time * 1.05 + dot(root.xz, vec2(.31, .19));
  transformed.xz += leaf.x * (vec2(.8, .45) * (sin(gust) * .055 + sin(gust * 2.17 + 1.3) * .022) + .016 * vec2(sin(time * 3.3 + position.y * 5. + position.x * 7.), cos(time * 2.9 + position.z * 7.)));`;
const HEAD = 'attribute vec2 leaf; uniform float time, grow; varying vec2 vLeaf;\n#ifdef HERO\nattribute vec4 birth;\n#endif';

export const grow = { value: 0 };
/** `green` is the colour of whatever the plant's own colour does not cover. */
export function leafMaterial(green: string, hero = false): { material: THREE.MeshStandardMaterial; depth: THREE.MeshDepthMaterial } {
  const uniforms = { time: shared.time, grow, sunDir: shared.sunDir, sunColor: shared.sunColor, sunPower: shared.sunPower, green: { value: new THREE.Color(green) } };
  const material = new THREE.MeshStandardMaterial({ map: leafSheet(), alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, roughness: 0.72, envMapIntensity: 0.85 });
  const depth = new THREE.MeshDepthMaterial({ map: leafSheet(), alphaTest: 0.42 });
  if (hero) material.defines = { ...material.defines, HERO: '' }, depth.defines = { ...depth.defines, HERO: '' };
  patch(material, uniforms, { common: HEAD, begin_vertex: `vLeaf = leaf; ${SWAY}` }, {
    common: 'varying vec2 vLeaf; uniform vec3 green, sunDir, sunColor; uniform float sunPower; vec4 mask;',
    color_fragment: `
      mask = texture2D(map, vMapUv);
      vec3 own = green;
      #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
        own = vColor.rgb;
      #endif
      float wood = step(.75, vMapUv.x) * step(.25, vMapUv.y) * step(vMapUv.y, .5);
      vec3 leafy = mix(green, own, mask.g) * (.12 + pow(mask.r, 1.6) * 1.75);
      leafy = mix(leafy, vec3(.9, .55, .06), mask.b);
      diffuseColor.rgb = mix(leafy, vec3(.21, .155, .11) * (mask.r * 1.5), wood) * vLeaf.y;
      float lod = log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 1024.);
      diffuseColor.a = mask.a * (1. + clamp(lod, 0., 4.) * .16);`,
    normal_fragment_maps: 'normal = normalize(vNormal);',
    emissivemap_fragment: `
      float through = pow(max(dot(-normalize(vViewPosition), normalize((viewMatrix * vec4(sunDir, 0.)).xyz)), 0.), 3.);
      totalEmissiveRadiance += diffuseColor.rgb * sunColor * sunPower * (.05 + .3 * through) * (1. - wood) * vLeaf.y;`,
  });
  patch(depth, uniforms, { common: HEAD, begin_vertex: SWAY }, {});
  return { material, depth };
}
