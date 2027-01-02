import * as THREE from 'three';
import { boxOf, TURN, type Kept, type Placed } from '../build';
import { markAt } from '../ui/shots';
import { PHOTOS } from '../ui/portraits';
import { PATH } from './layout';
import type { Shapes } from './toy';
import { colorOf } from '../decor';
import { good$, OWN_TONE, type GoodId } from '../goods';
import { Batch } from './batch';
import { shapesOf } from './shapes';
import { toyMaterial } from './toy';

/* Everything from the shops that stands on the island: one mesh for each shape. */
export interface Goods {
  group: THREE.Group;
  reset(all: readonly Placed[]): void;
  /** Leave this one out: it is being held. */
  hide(id: string | undefined): void;
  /** How far one has sprung up, 0 to 1. */
  pose(id: string, v: number): void;
  land(): void;
  watch(eye: THREE.Vector3, scale: number): void;
  /** Tall things between the camera and `head` step down, and come back later. */
  clear(eye: THREE.Vector3, head: THREE.Vector3 | undefined, dt: number): boolean;
  /** What the line of sight meets first, and how far away. */
  hit(ray: THREE.Ray): { id: string; far: number } | undefined;
  shape(g: GoodId): Promise<THREE.BufferGeometry>;
  /** How one stands right now, for what belongs to it. */
  stand(id: string): { m: THREE.Matrix4; shown: boolean; away: boolean } | undefined;
  /** Goes up whenever any of them changed. */
  readonly turn: number;
}
export const dyeOf = (g: GoodId, c?: Placed['c']): string => { const d = c ?? good$(g).dye; return d ? colorOf(d) : OWN_TONE[g] ?? '#ffffff'; };

export function buildGoods(ground: (x: number, z: number) => number, changed: () => void): Goods {
  const group = new THREE.Group(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), color = new THREE.Color(), box = new THREE.Box3(), at = new THREE.Vector3(), line = new THREE.Ray();
  interface One { p: Placed; v: number; duck: number; away: boolean; high: number; m: THREE.Matrix4; shown: boolean }
  let batch: Batch | undefined, room = 0, all: One[] = [], held: string | undefined, turn = 0;
  const known = new Map<string, THREE.BufferGeometry>(), ids = new Map<string, number>(), high = new Map<string, number>(), full = (): boolean => !!batch && room >= all.length && all.every((o) => ids.has(o.p.g));
  function open(want: number): void {
    Promise.all([...new Set(all.map((o) => o.p.g).filter((g) => !known.has(g)))].map(shapesOf)).then((packs) => {
      for (const pack of packs) for (const [name, g] of pack) known.set(name, g);
      if (full() || !known.size) { draw(); return; }
      if (batch) { group.remove(batch); batch.dispose(); }
      room = Math.max(32, want * 2, all.length);
      batch = new Batch(room, toyMaterial());
      for (const [name, g] of known) { ids.set(name, batch.addGeometry(g)); high.set(name, g.boundingBox!.max.y); }
      group.add(batch); draw(); changed();
    }, (e: unknown) => console.error(e));
  }
  const tilt = new THREE.Quaternion(), normal = new THREE.Vector3();
  /** Set `p` and `q` so this lies on the ground: a tile leans with the slope and shows whole, the rest stands upright. */
  function rest({ g, x, z, r }: Placed): void {
    const [w, d] = good$(g).size, a = r * TURN, c = Math.cos(a), n = Math.sin(a), mid = ground(x, z), spot = (u: number, v: number): [number, number, number] => { const i = (u * w * c + v * d * n) / 2, k = (v * d * c - u * w * n) / 2; return [i, k, ground(x + i, z + k) - mid]; };
    const E = spot(1, 0)[2] - spot(-1, 0)[2], S = spot(0, 1)[2] - spot(0, -1)[2], edge = [-1, 0, 1].flatMap((u) => [-1, 0, 1].map((v) => spot(u, v)));
    q.setFromAxisAngle(up, a);
    if (!good$(g).flat) { p.set(x, mid - 0.01 + Math.min(...edge.map((e) => e[2])) * 0.6, z); return; }
    const sx = (E / w) * c + (S / d) * n, sz = (S / d) * c - (E / w) * n;
    q.premultiply(tilt.setFromUnitVectors(up, normal.set(-sx, 1, -sz).normalize()));
    p.set(x, mid + 0.004 + Math.max(...edge.map(([i, k, y]) => y - i * sx - k * sz)) * 0.9, z);
  }
  function one(i: number): void {
    const o = all[i]!, v = o.v * (1 - o.duck);
    if (!batch) return;
    turn++; o.shown = v > 0.01 && o.p.id !== held && ids.has(o.p.g);
    batch.setVisibleAt(i, o.shown);
    rest(o.p); p.y += o.p.y ?? 0; const k = o.p.s ?? 1; batch.setMatrixAt(i, o.m.compose(p, q, s.set((0.85 + 0.15 * v) * k, Math.max(v, 0.01) * k, (0.85 + 0.15 * v) * k)));
  }
  function draw(): void {
    if (!batch) return;
    for (let i = 0; i < room; i++) if (i >= all.length) batch.setVisibleAt(i, false);
    turn++;
    all.forEach((o, i) => { o.high = (high.get(o.p.g) ?? 1) * (o.p.s ?? 1) + (o.p.y ?? 0); if (ids.has(o.p.g)) batch!.setGeometryIdAt(i, ids.get(o.away ? `${o.p.g}_far` : o.p.g)!); batch!.setColorAt(i, color.set(dyeOf(o.p.g, o.p.c))); one(i); });
  }
  return {
    group,
    reset(next) {
      const was = new Map(all.map((o) => [o.p.id, o]));
      all = next.map((n) => { const o = was.get(n.id); return { p: n, v: 1, duck: o?.duck ?? 0, away: o?.away ?? true, high: 1, m: o?.m ?? new THREE.Matrix4(), shown: false }; });
      draw(); if (all.length && !full()) open(all.length);
    },
    hide(id) { if (id === held) return; held = id; draw(); },
    pose(id, v) { const i = all.findIndex((o) => o.p.id === id); if (i >= 0) { all[i]!.v = v; one(i); } },
    land() { all.forEach((_, i) => one(i)); },
    watch(eye, scale) {
      if (batch) all.forEach((o, i) => { const d = Math.hypot(eye.x - o.p.x, eye.y - 1.4, eye.z - o.p.z) * scale, away = d > (o.away ? 13 : 15); if (away !== o.away) { o.away = away; turn++; if (ids.has(o.p.g)) batch!.setGeometryIdAt(i, ids.get(away ? `${o.p.g}_far` : o.p.g)!); } });
    },
    clear(eye, head, dt) {
      let moved = false;
      const dx = head ? head.x - eye.x : 0, dz = head ? head.z - eye.z : 0, d = Math.hypot(dx, dz) || 1;
      all.forEach((o, i) => {
        const [w, k] = good$(o.p.g).size, r = Math.hypot(w, k) / 2 * (o.p.s ?? 1);
        let want = 0;
        if (head && o.high > 0.35) { const x = o.p.x - eye.x, z = o.p.z - eye.z, along = (x * dx + z * dz) / d, side = Math.abs(x * dz - z * dx) / d; if (along > -r && along < d - 0.75 && eye.y + (head.y - eye.y) * Math.min(1, (along + r) / d) < o.high + 1 && side < 1.15 * (along / d) + r) want = 1; }
        if (o.duck === want) return;
        const next = o.duck + Math.max(-dt * 2.6, Math.min(dt * 2.6, want - o.duck));
        o.duck = Math.abs(next - want) < 0.001 ? want : next; one(i); moved = true;
      });
      return moved;
    },
    hit(ray) {
      let best: { id: string; far: number } | undefined;
      for (const o of all) {
        if (o.duck > 0.5) continue;
        // In the directions of the thing itself its box is straight. A little larger, for fingers.
        const b = boxOf(o.p.g, o.p), y = ground(o.p.x, o.p.z), c = Math.cos(-b.turn), n = Math.sin(-b.turn), far = (v: THREE.Vector3): THREE.Vector3 => v.set(v.x * c + v.z * n, v.y, v.z * c - v.x * n);
        line.origin.copy(ray.origin).sub(at.set(b.x, y, b.z)); far(line.origin); far(line.direction.copy(ray.direction));
        box.min.set(-b.w - 0.08, -0.05, -b.d - 0.08); box.max.set(b.w + 0.08, good$(o.p.g).flat ? 0.08 : o.high, b.d + 0.08);
        if (!line.intersectBox(box, at)) continue;
        const d = at.distanceTo(line.origin) + (good$(o.p.g).flat ? 0.3 : 0);
        if (!best || d < best.far) best = { id: o.p.id, far: d };
      }
      return best;
    },
    shape: async (g) => (await shapesOf(g)).get(g)!,
    stand: (id) => all.find((o) => o.p.id === id),
    get turn() { return turn; },
  };
}

/** The thing in hand, lifted a little, over the ground it would stand on: green when it can, red when it cannot. */
export interface Ghost {
  group: THREE.Group;
  show(shape: THREE.BufferGeometry | undefined, tone: string, size: number): void;
  /** `wide` and `deep` are its footprint, or a circle when there is no `deep`. */
  at(x: number, z: number, turn: number, wide: number, deep: number | undefined, ok: boolean): void;
  hide(): void;
  /** Size and height of the thing in hand. */
  fit(size: number, up: number): void;
  readonly on: boolean;
  /** Faint pictures of what keeps the spot, most of which cannot be seen yet. */
  /** `by` is where the thing in hand is: the signs stay close to it, so they are on the screen. */
  kept(list: readonly Kept[], by?: { x: number; z: number }): void;
  /** Is it under the finger? */
  hit(ray: THREE.Ray): boolean;
  move(dt: number, still: boolean): boolean;
}
/** One sign that stands where something is kept free: a faint picture of it, and its name. */
function sign(name: string, art: string | undefined, sheets: Map<string, HTMLImageElement>, painted: () => void): THREE.Sprite {
  const canvas = document.createElement('canvas'), tex = new THREE.CanvasTexture(canvas);
  canvas.width = 256; canvas.height = 320; tex.colorSpace = THREE.SRGBColorSpace;
  // An animal has a portrait of its own. Anything else that is built has a place on the sheet of marks.
  const at = !art ? undefined : Object.hasOwn(PHOTOS, art) ? { url: PHOTOS[art as keyof typeof PHOTOS], i: 0, cols: 0 } : markAt(art);
  let img = at && sheets.get(at.url);
  if (at && !img) { img = new Image(); img.src = at.url; sheets.set(at.url, img); }
  const draw = (): void => {
    const g = canvas.getContext('2d')!;
    g.clearRect(0, 0, 256, 320);
    if (at && img?.complete && img.width) {
      g.globalAlpha = 0.6;
      if (at.cols) { const cell = img.width / at.cols; g.drawImage(img, (at.i % at.cols) * cell, Math.floor(at.i / at.cols) * cell, cell, cell, 0, 0, 256, 256); }
      else g.drawImage(img, 22, 0, 212, 240);
      g.globalAlpha = 1;
    }
    g.font = '500 30px Mitr, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const wide = Math.min(250, g.measureText(name).width + 34);
    g.fillStyle = 'rgba(255, 252, 244, .92)'; g.beginPath(); g.roundRect(128 - wide / 2, 262, wide, 50, 25); g.fill();
    g.fillStyle = '#4a4458'; g.fillText(name, 128, 288, wide - 16);
    tex.needsUpdate = true;
  };
  draw();
  if (img && !img.complete) img.addEventListener('load', () => { draw(); painted(); }, { once: true });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  sprite.center.set(0.5, 0.12); sprite.renderOrder = 4;
  return sprite;
}
export function buildGhost(ground: (x: number, z: number) => number, nature: Shapes): Ghost {
  const group = new THREE.Group(), empty = new THREE.BufferGeometry(), mesh = new THREE.InstancedMesh(empty, toyMaterial(), 1), N = 9, m = new THREE.Matrix4(), color = new THREE.Color(), ball = new THREE.Sphere(), box = new THREE.Box3();
  mesh.castShadow = true; mesh.frustumCulled = false; mesh.setMatrixAt(0, m.identity()); mesh.setColorAt(0, color.set('#ffffff'));
  const pad = new THREE.BufferGeometry(), spots = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2), tri: number[] = [];
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { uv.set([(i / (N - 1)) * 2 - 1, (k / (N - 1)) * 2 - 1], (i + k * N) * 2); if (i < N - 1 && k < N - 1) { const a = i + k * N; tri.push(a, a + N, a + 1, a + 1, a + N, a + N + 1); } }
  pad.setAttribute('position', new THREE.BufferAttribute(spots, 3)); pad.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); pad.setIndex(tri);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { tone: { value: new THREE.Color() }, half_: { value: new THREE.Vector2(1, 1) }, round: { value: 0.18 } },
    vertexShader: 'varying vec2 at; uniform vec2 half_; void main() { at = uv * half_; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 at; uniform vec2 half_; uniform float round; uniform vec3 tone;
      void main() { vec2 q = abs(at) - half_ + round + .05; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - round, e = fwidth(d); float fill = 1. - smoothstep(-e, e, d), line = fill * smoothstep(-.09 - e, -.09 + e, d);
        gl_FragColor = vec4(tone, fill * .38 + line * .55); }`,
  });
  const floor = new THREE.Mesh(pad, mat); floor.frustumCulled = false; floor.renderOrder = 2;
  const signs = new THREE.Group(), disc = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), shade = new THREE.MeshBasicMaterial({ color: '#8a7fd6', transparent: true, opacity: 0.28, depthTest: false, depthWrite: false }), sheets = new Map<string, HTMLImageElement>();
  let shown = '', late = false;
  // What is kept for something without a picture shows as the shadow of its own shape.
  const shadow = new THREE.MeshBasicMaterial({ color: '#5b4fc0', transparent: true, opacity: 0.36, depthTest: false, depthWrite: false });
  const cast = (name: string, x: number, z: number, size: number): void => { const o = new THREE.Mesh(nature.get(name), shadow); o.position.set(x, ground(x, z) + 0.07, z); o.scale.setScalar(size); o.renderOrder = 3; signs.add(o); };
  // The pictures are fetched with the ghost, so the first sign already has its own.
  { const { url } = markAt('house'), img = new Image(); img.src = url; sheets.set(url, img); }
  const clear = (): void => { for (const o of signs.children) if (o instanceof THREE.Sprite) { o.material.map?.dispose(); o.material.dispose(); } signs.clear(); };
  group.add(mesh, floor, signs); group.visible = false;
  let lift = 0, base = 0, tall = 1, wide = 1, time = 0, raised = 0;
  return {
    group,
    get on() { return group.visible; },
    show(shape, tone, size) { mesh.geometry = shape ?? empty; mesh.visible = !!shape; tall = shape?.boundingBox ? shape.boundingBox.max.y * size : 1; mesh.setColorAt(0, color.set(tone)); mesh.instanceColor!.needsUpdate = true; mesh.scale.setScalar(size); group.visible = true; lift = 0; },
    at(x, z, turn, w, d, ok) {
      const hw = w / 2, hd = (d ?? w) / 2, c = Math.cos(turn), n = Math.sin(turn);
      base = ground(x, z); wide = Math.max(hw, hd); mesh.position.set(x, base + lift + raised, z); mesh.rotation.y = turn;
      for (let i = 0; i < N * N; i++) { const a = uv[i * 2]! * hw, b = uv[i * 2 + 1]! * hd, px = x + a * c + b * n, pz = z - a * n + b * c; spots.set([px, ground(px, pz) + 0.035, pz], i * 3); }
      pad.attributes.position!.needsUpdate = true;
      mat.uniforms.half_!.value.set(hw, hd); mat.uniforms.round!.value = d === undefined ? hw - 0.05 : Math.min(0.18, hw, hd); (mat.uniforms.tone!.value as THREE.Color).set(ok ? '#5fd39a' : '#ff6b6b');
    },
    hide() { group.visible = false; raised = 0; mesh.scale.setScalar(1); },
    kept(list, by = { x: 0, z: 0 }) {
      const key = list.map((k) => `${k.for}:${k.x.toFixed(1)}:${k.z.toFixed(1)}`).join('|') + (list.length ? `@${by.x}:${by.z}` : '');
      if (key === shown) return;
      shown = key; clear();
      for (const k of list.slice(0, 4)) {
        const y = ground(k.x, k.z), under = new THREE.Mesh(disc, shade), over = sign(k.for, k.art, sheets, () => { late = true; }), size = Math.min(3.2, Math.max(1.3, k.r * 1.7));
        under.position.set(k.x, y + 0.06, k.z); under.scale.setScalar(k.r); under.renderOrder = 3;
        const dx = k.x - by.x, dz = k.z - by.z, far = Math.hypot(dx, dz), near = far > 0.35 ? 0.35 / far : 1;
        over.position.set(by.x + dx * near, ground(by.x + dx * near, by.z + dz * near) + 0.1, by.z + dz * near); over.scale.set(size, size * 1.25, 1);
        signs.add(under, over);
        if (k.for === 'ทางเดิน') for (const s of PATH.filter((s) => Math.hypot(s.x - k.x, s.z - k.z) < 2.6)) cast('slab', s.x, s.z, 1.15);
        else if (k.for === 'ถนน' || k.for === 'ลานกลางหมู่บ้าน') for (const [a, c] of [[0, 0], [0.7, 0.15], [-0.7, -0.15], [0.15, -0.7], [-0.15, 0.7]]) cast('slab', k.x + a!, k.z + c!, 1.2);
        else if (k.for === 'ต้นไม้ประจำรอบ') cast('grandtree', k.x, k.z, 0.85);
        else if (k.for === 'เสาไฟ') cast('lanepost', k.x, k.z, 1.2);
      }
    },
    fit(size, up) { mesh.scale.setScalar(size); mesh.position.y += up - raised; raised = up; },
    hit: (ray) => group.visible && (ray.intersectsSphere(ball.set(mesh.position.clone().setY(base + tall * 0.5), Math.max(wide, tall * 0.5, 0.5) + 0.12)) || ray.intersectsBox(box.setFromObject(floor))),
    move(dt, still) {
      if (!group.visible) return false;
      time += dt; const want = still ? 0.12 : 0.13 + Math.sin(time * 3.2) * 0.03, next = still ? want : lift + (want - lift) * (1 - Math.exp(-dt * 12)), moved = late || Math.abs(next - lift) > 1e-4;
      late = false;
      lift = next; mesh.position.y = base + lift + raised; return moved;
    },
  };
}
