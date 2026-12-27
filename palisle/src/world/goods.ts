import * as THREE from 'three';
import { boxOf, TURN, type Placed } from '../build';
import { colorOf } from '../decor';
import { good$, OWN_TONE, type GoodId } from '../goods';
import { shapesOf } from './shapes';
import { toyMaterial } from './toy';

/* Everything from the shops that stands on the island: one mesh for all of it. */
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
  let batch: THREE.BatchedMesh | undefined, room = 0, all: One[] = [], held: string | undefined, turn = 0;
  const known = new Map<string, THREE.BufferGeometry>(), ids = new Map<string, number>(), high = new Map<string, number>(), full = (): boolean => !!batch && room >= all.length && all.every((o) => ids.has(o.p.g));
  function open(want: number): void {
    Promise.all([...new Set(all.map((o) => o.p.g).filter((g) => !known.has(g)))].map(shapesOf)).then((packs) => {
      for (const pack of packs) for (const [name, g] of pack) known.set(name, g);
      if (full() || !known.size) { draw(); return; }
      if (batch) { group.remove(batch); batch.dispose(); }
      const list = [...known.values()];
      room = Math.max(32, want * 2, all.length);
      batch = new THREE.BatchedMesh(room, list.reduce((n, g) => n + g.attributes.position!.count, 0), list.reduce((n, g) => n + g.index!.count, 0), toyMaterial());
      for (const [name, g] of known) { ids.set(name, batch.addGeometry(g)); high.set(name, g.boundingBox!.max.y); }
      for (let i = 0; i < room; i++) { batch.addInstance(0); batch.setVisibleAt(i, false); batch.setColorAt(i, color.set('#ffffff')); }
      batch.castShadow = batch.receiveShadow = true; batch.frustumCulled = false; batch.sortObjects = false;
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
  /** Is it under the finger? */
  hit(ray: THREE.Ray): boolean;
  move(dt: number, still: boolean): boolean;
}
export function buildGhost(ground: (x: number, z: number) => number): Ghost {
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
  group.add(mesh, floor); group.visible = false;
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
    fit(size, up) { mesh.scale.setScalar(size); mesh.position.y += up - raised; raised = up; },
    hit: (ray) => group.visible && (ray.intersectsSphere(ball.set(mesh.position.clone().setY(base + tall * 0.5), Math.max(wide, tall * 0.5, 0.5) + 0.12)) || ray.intersectsBox(box.setFromObject(floor))),
    move(dt, still) {
      if (!group.visible) return false;
      time += dt; const want = still ? 0.12 : 0.13 + Math.sin(time * 3.2) * 0.03, next = still ? want : lift + (want - lift) * (1 - Math.exp(-dt * 12)), moved = Math.abs(next - lift) > 1e-4;
      lift = next; mesh.position.y = base + lift + raised; return moved;
    },
  };
}
