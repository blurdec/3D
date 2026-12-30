import * as THREE from 'three';
import type { Species } from '../card';
import { PAINT, type GoodId } from '../goods';
import { SPOT_IDS, type Home, type Piece, type RoomId, type Spot } from '../rooms';
import type { Temper } from '../temper';
import type { Outfit } from '../wardrobe';
import { buildBuddy, type Buddy, type Mood, type Nest } from './buddy';
import { dyeOf } from './goods';
import { buildExhibits, type Show } from './museum';
import { buildPal, type Clip, type Pal } from './pals';
import { roomShapes, shapesOf } from './shapes';
import { phone, shared } from './shared';
import type { Inside as Scene } from './stage';
import { toyMaterial, type Shapes } from './toy';

/* A room with two walls and an open front, as in a doll's house. Models: art/blender/rooms.py and indoor.py. */
type At = readonly [x: number, z: number, turn: number];
/** Where the companion settles, and where whoever minds the place stands. */
const PLACES: Readonly<Record<RoomId, readonly [pal: At, other: At]>> = {
  home: [[-0.42, 0.78, 0.5], [0.55, 1.25, 0.1]], hall: [[-0.72, 1.18, 0.45], [-0.95, -0.72, 0.6]], cafe: [[-0.12, 1.02, 0.5], [0.95, -0.72, 0.35]],
  library: [[-0.45, 0.72, 0.55], [1.18, 1.28, 0.2]], bakery: [[-0.72, 0.98, 0.5], [0.45, -0.38, 0.45]], florist: [[-0.62, 0.82, 0.5], [1.5, 0.02, 0.35]],
  boutique: [[-0.2, 0.72, 0.5], [1.45, 0.42, 0.35]], furniture: [[-0.5, 0.98, 0.5], [0.92, 0.2, 0.4]], post: [[-0.2, 1.05, 0.5], [0.25, -1.22, 0.45]],
  stationer: [[-0.5, 0.85, 0.5], [1.62, 0.5, 0.3]], bookshop: [[-0.45, 0.95, 0.5], [0.42, -0.05, 0.4]],
  museum: [[-0.35, 0.72, 0.5], [-1.12, 1.42, 0.5]], secret: [[-0.72, 0.9, 0.5], [0.72, -0.72, 0.35]],
  studio: [[-0.28, 0.2, 0.5], [1.05, 1.22, -0.5]], lighthouse: [[-0.35, 1.02, 0.5], [1.52, -0.42, 0.35]],
};
/** Where furniture stands, as art/blender/roomshots.py has it. */
const SPOT: Readonly<Record<Spot, readonly [x: number, y: number, z: number, turn: number]>> = { bed: [-1.25, 0, -0.82, 0], table: [0.98, 0, 0.42, 0], rug: [-0.45, 0, 0.75, 0], lamp: [-0.2, 0, -1.4, 0], shelf: [1.3, 0, -1.5, 0], wall: [0.35, 1.62, -1.735, 0], corner: [-1.6, 0, 1.25, 0.5] };
/** How high the pillow side of a bed is, and where on it one lies. */
const BEDS: Partial<Record<GoodId, readonly [y: number, z: number]>> = { bed_wood: [0.36, 0.05], bed_cloud: [0.36, 0.1], bed_tent: [0.2, 0.05] };
const BOX = new THREE.Box3(new THREE.Vector3(-2.12, -0.12, -1.82), new THREE.Vector3(2.12, 2.56, 1.82));
const SIZE = 0.86;

export interface Visit { room: RoomId; /** Whose room it looks like, when it is a home. */ home?: Home; lamp?: boolean; main: Species; other?: Species; outfits: Readonly<Record<Species, Outfit>>; size: number; temper: Temper; /** What the museum has to show. */ show?: Show }
export interface Inside extends Scene {
  readonly buddy: Buddy;
  /** Get a room ready. It can be shown once this is done. */
  open(v: Visit): Promise<void>;
  /** Something about it changed: furniture, paint, clothes. */
  change(v: Visit): void;
  /** Close to the companion, or the whole room. */
  near(on: boolean): void;
  music(on: boolean): void;
  /** The other animal and what someone taps on. */
  other(): { who: Species; at: THREE.Vector3 } | undefined;
  spot(ray: THREE.Ray): Spot | undefined;
  /** Look at one spot while it is furnished. */
  look(spot: Spot | undefined): void;
  move(dt: number, mood: Mood): void;
  quality(fine: number): void;
  /** The light of this hour. */
  light(): void;
  leave(): void;
}

export function buildInside(changed: () => void, still: () => boolean): Inside {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(21, 1, 1, 80), paint = toyMaterial(0, true);
  const soft = new THREE.HemisphereLight('#fffaf2', '#e6cdbd', 2), sun = new THREE.DirectionalLight('#fff1dc', 2.3), bulb = new THREE.PointLight('#ffc27d', 0, 9, 1.4);
  sun.position.set(4.6, 7.4, 6.2); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.radius = 4; sun.shadow.normalBias = 0.022; sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3, near: 2, far: 20 });
  bulb.position.set(0.3, 2, 0.4);
  scene.add(soft, sun, bulb);
  /* The sky behind it, as a soft wash. */
  const wash = document.createElement('canvas'), pen = wash.getContext('2d')!, back = new THREE.CanvasTexture(wash); wash.width = 4; wash.height = 128; back.colorSpace = THREE.SRGBColorSpace; scene.background = back;

  const nest: Nest = { x: 0, z: 0, turn: 0, walks: false, floor: () => 0.012 };
  const buddy = buildBuddy(changed, still, nest); scene.add(buddy.group);
  let guest: Pal | undefined, visitor: Species | undefined, bored = 4, open: Visit | undefined, turnNo = 0;
  let shell: THREE.Group | undefined, walls: Shapes | undefined;
  const parts = new Map<Spot, { mesh: THREE.InstancedMesh; g: GoodId; pop: number }>(), tone = new THREE.Color(), one = new THREE.Matrix4();
  const solid = (g: THREE.BufferGeometry, c = '#ffffff'): THREE.InstancedMesh => { const m = new THREE.InstancedMesh(g, paint, 1); m.setMatrixAt(0, one); m.setColorAt(0, tone.set(c)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
  const dye = (m: THREE.InstancedMesh, c: string): void => { m.setColorAt(0, tone.set(c)); m.instanceColor!.needsUpdate = true; };

  const exhibits = buildExhibits(solid, still); scene.add(exhibits.group);

  const position = (mesh: THREE.InstancedMesh, slot: Spot, piece: Piece): void => {
    const [x, y, z, turn] = SPOT[slot], pose = piece.pose;
    mesh.position.set(x + (pose?.x ?? 0), y, z + (pose?.z ?? 0));
    mesh.rotation.y = turn + (pose?.r ?? 0) * Math.PI / 180;
  };
  const lampPower = (v: Visit | undefined): number => v?.room === 'home'
    ? !v.home?.pieces.lamp || v.lamp === false ? 0 : v.lamp === true ? 10 : 9 * shared.glow.value
    : 9 * shared.glow.value;
  /** Put the furniture where the home has it. */
  async function furnish(home: Home, mine: number, lively: boolean): Promise<void> {
    await Promise.all(SPOT_IDS.map(async (spot) => {
      const want = home.pieces[spot], old = parts.get(spot);
      if (!want) { if (old) { scene.remove(old.mesh); old.mesh.dispose(); parts.delete(spot); } return; }
      if (old?.g === want.g) { position(old.mesh, spot, want); dye(old.mesh, dyeOf(want.g, want.c)); return; }
      const shape = (await shapesOf(want.g)).get(want.g)!;
      if (mine !== turnNo || open?.home?.pieces[spot]?.g !== want.g) return;
      const now = parts.get(spot); if (now) { scene.remove(now.mesh); now.mesh.dispose(); }
      const latest = open.home.pieces[spot]!, mesh = solid(shape, dyeOf(want.g, latest.c)); position(mesh, spot, latest);
      // A rug lies under everything and throws no shadow of its own.
      if (spot === 'rug') mesh.castShadow = false;
      scene.add(mesh); parts.set(spot, { mesh, g: want.g, pop: lively && !still() ? 0 : 1 });
    }));
    if (mine !== turnNo) return;
    for (const [part, c] of [['home_wall', home.wall ? PAINT[home.wall] : '#fff3e2'], ['home_floor', home.floor ? PAINT[home.floor] : '#f9d9b4']] as const) { const m = shell?.getObjectByName(part); if (m) dye(m as THREE.InstancedMesh, c); }
    const standing = parts.get('lamp')?.mesh.position;
    if (standing) bulb.position.set(standing.x, 1.35, standing.z);
    else bulb.position.set(.3, 2, .4);
    bulb.intensity = lampPower(open);
    if (watched) moving = true;
    changed();
  }
  function clearOut(): void {
    exhibits.clear();
    if (shell) { scene.remove(shell); shell.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); }); shell = undefined; }
    for (const g of walls?.values() ?? []) g.dispose(); walls = undefined;
    for (const { mesh } of parts.values()) { scene.remove(mesh); mesh.dispose(); } parts.clear();
    guest?.leave(); guest = undefined; visitor = undefined;
  }

  /* The camera: a slow swing from one wall to the other, never behind them. */
  const REST = { yaw: 0.6, pitch: 0.44, zoom: 1 }, want = { ...REST }, now = { ...REST }, aim = new THREE.Vector3(), to = new THREE.Vector3(), corner = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), rise = new THREE.Vector3(), mid = BOX.getCenter(new THREE.Vector3()), center = mid.clone();
  let W = 1, H = 1, high = 1, close = false, watched: Spot | undefined, moving = true;
  let beforeMusic: { view: typeof want; close: boolean; watched: Spot | undefined } | undefined;
  const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? BOX.max.x : BOX.min.x, i & 2 ? BOX.max.y : BOX.min.y, i & 4 ? BOX.max.z : BOX.min.z)).filter((c) => !(c.x > 0 && c.y > 1 && c.z > 0));
  function stand(): void {
    dir.set(Math.sin(now.yaw) * Math.cos(now.pitch), Math.sin(now.pitch), Math.cos(now.yaw) * Math.cos(now.pitch)); side.set(dir.z, 0, -dir.x).normalize(); rise.crossVectors(dir, side);
    const unit = high / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    let l = 1e9, r = -1e9, b = 1e9, t = -1e9, d = 6;
    // Two rounds: how large it is from here, and then what perspective adds.
    for (let i = 0; i < 3; i++) {
      l = b = 1e9; r = t = -1e9;
      for (const c of CORNERS) { corner.subVectors(c, mid); const k = d / (d - corner.dot(dir)), x = corner.dot(side) * k, y = corner.dot(rise) * k; l = Math.min(l, x); r = Math.max(r, x); b = Math.min(b, y); t = Math.max(t, y); }
      d = Math.max(((r - l) * unit) / (W * 0.95), ((t - b) * unit) / (H * 0.95));
    }
    center.copy(mid).addScaledVector(side, (l + r) / 2).addScaledVector(rise, (t + b) / 2);
    const k = Math.min(1, Math.max(0, (now.zoom - 1) / 0.9));
    if (beforeMusic) {
      aim.lerpVectors(center, to.set(nest.x, 0.58 * buddy.group.scale.y, nest.z + .12), k);
      d = THREE.MathUtils.lerp(d, Math.max(1.85 * unit / H, 2.15 * unit / W), k);
    } else if (close) { aim.lerpVectors(center, to.set(nest.x, 0.62 * buddy.group.scale.y, nest.z), k); d = THREE.MathUtils.lerp(d, Math.max((1.75 * unit) / H, (1.7 * unit) / W), k); }
    else { const s = watched && parts.get(watched)?.mesh.position; aim.copy(s ? to.set(s.x * 0.8, Math.max(0.55, s.y), s.z * 0.8) : to.set(nest.x, 0.6, nest.z)); aim.lerpVectors(center, aim, k); d /= now.zoom; }
    camera.position.copy(aim).addScaledVector(dir, d); camera.lookAt(aim);
  }
  function glide(dt: number): void {
    const s = still() ? 1 : 1 - Math.exp(-dt * 6); let far = 0;
    for (const k of ['yaw', 'pitch', 'zoom'] as const) { const d = want[k] - now[k]; far = Math.max(far, Math.abs(d)); now[k] = Math.abs(d) < 0.0005 ? want[k] : now[k] + d * s; }
    if (far > 0 || moving) { moving = false; stand(); changed(); }
  }

  /** Whoever else is here has a quiet life of its own. */
  const PASTIME: readonly Clip[] = ['Idle', 'Special', 'Idle', 'Waving', 'Idle', 'Snacking'];
  function mind(dt: number): void {
    if (!guest) return;
    if (still()) return;
    if (guest.done || (bored -= dt) < 0) { bored = 6 + Math.random() * 7; guest.play(PASTIME[Math.floor(Math.random() * PASTIME.length)]!); }
    guest.move(dt);
  }
  /** Asleep in its own bed: 0 on the floor, 1 on the mattress, with a hop between. */
  let hop = 0;
  function tuck(dt: number): void {
    const bed = parts.get('bed'), flat = bed && BEDS[bed.g], sleeping = !!flat && buddy.doing === 'Sleeping', goal = sleeping ? 1 : 0;
    if (hop === goal && !goal) return;
    hop = still() ? goal : hop + Math.max(-dt * 1.4, Math.min(dt * 1.4, goal - hop));
    const [bx, , bz] = SPOT.bed, [y, dz] = flat ?? [0, 0], k = hop * hop * (3 - 2 * hop), g = buddy.group;
    g.position.set(nest.x + (bx - nest.x) * k, 0.012 + y * k + Math.sin(Math.PI * k) * 0.5, nest.z + (bz + dz - nest.z) * k);
    changed();
  }

  const box = new THREE.Box3(), hit = new THREE.Vector3();
  const me: Inside = {
    scene, camera, buddy,
    async open(v) {
      const mine = ++turnNo; open = undefined;
      clearOut();
      const shapes = await roomShapes(v.room);
      if (mine !== turnNo) { for (const g of shapes.values()) g.dispose(); return; }
      open = v; walls = shapes; shell = new THREE.Group();
      for (const [name, g] of shapes) { const m = solid(g); m.name = name; if (name === 'home_floor') m.castShadow = false; shell.add(m); }
      scene.add(shell);
      const [[x, z, turn], [ox, oz, oturn]] = PLACES[v.room]; Object.assign(nest, { x, z, turn }); hop = 0;
      buddy.group.position.set(x, 0, z); buddy.group.rotation.y = turn; buddy.invite(v.main, v.outfits[v.main], v.size, v.temper);
      visitor = v.other;
      const come = v.other && buildPal(v.other).then((p) => { if (mine !== turnNo) return; guest = p; p.group.position.set(ox, 0.012, oz); p.group.rotation.y = oturn; p.group.scale.setScalar(SIZE); p.dress(v.outfits[v.other!], changed); p.play(still() ? 'Idle' : 'Waving', 0); p.move(0.3); scene.add(p.group); bored = 5; });
      await Promise.all([come, v.show && exhibits.set(v.show, () => mine === turnNo), v.home && furnish(v.home, mine, false), (async () => { for (let i = 0; i < 200 && !buddy.here && mine === turnNo; i++) await new Promise((r) => setTimeout(r, 50)); })()]);
      if (mine !== turnNo) return;
      Object.assign(want, REST); Object.assign(now, REST); close = false; watched = undefined; moving = true;
      me.light(); buddy.move(0.01, 'idle'); stand();
    },
    change(v) {
      const was = open;
      if (!was || was.room !== v.room) return;
      open = v;
      if (was.outfits !== v.outfits || was.size !== v.size || was.main !== v.main) { buddy.invite(v.main, v.outfits[v.main], v.size, v.temper); if (v.other && v.other === visitor) guest?.dress(v.outfits[v.other], changed); }
      if (v.home) furnish(v.home, turnNo, true).catch((e: unknown) => console.error(e));
      if (v.show && JSON.stringify(v.show) !== JSON.stringify(was.show)) { const mine = turnNo; exhibits.set(v.show, () => mine === turnNo).then(changed, (e: unknown) => console.error(e)); }
    },
    fit(freeW, freeH, all) { W = Math.max(freeW, 60); H = Math.max(freeH, 60); high = all; moving = true; },
    turn(dx, dy) { want.yaw = THREE.MathUtils.clamp(want.yaw - dx * 0.006, 0.12, 1.42); want.pitch = THREE.MathUtils.clamp(want.pitch + dy * 0.004, 0.16, 1.05); moving = true; },
    zoom(by) { want.zoom = THREE.MathUtils.clamp(want.zoom * by, 1, 2.6); if (want.zoom < 1.02) close = false; moving = true; },
    framing() { return { kind: 'room', ...now }; },
    setFraming({ pitch, yaw, zoom }) {
      watched = undefined;
      Object.assign(want, { pitch, yaw, zoom });
      Object.assign(now, want);
      moving = true;
    },
    music(on) {
      if (on && !beforeMusic) {
        beforeMusic = { view: { ...want }, close, watched };
        Object.assign(want, { yaw: open?.room === 'studio' ? 0.18 : 0.47, pitch: .68, zoom: 1.9 });
      } else if (!on && beforeMusic) {
        Object.assign(want, beforeMusic.view);
        ({ close, watched } = beforeMusic);
        beforeMusic = undefined;
      }
      moving = true;
    },
    near(on) {
      close = on || close; want.zoom = on ? 1.9 : 1;
      // In the studio the photographer stands in the usual line of sight, so look past them.
      if (open?.room === 'studio') Object.assign(want, on ? { yaw: 0.12, pitch: 0.2, zoom: 2.2 } : REST);
      watched = undefined; if (!on && still()) close = false; moving = true;
    },
    look(spot) { close = false; watched = spot; want.zoom = spot ? 1.45 : 1; moving = true; },
    other: () => (guest && visitor ? { who: visitor, at: guest.group.position.clone().setY(0.5) } : undefined),
    spot(ray) {
      let best: Spot | undefined, far = Infinity;
      for (const [spot, { mesh }] of parts) { box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld); const at = ray.intersectBox(box, hit); if (!at) continue; const d = at.distanceTo(ray.origin) + (spot === 'rug' ? 2 : 0); if (d < far) { far = d; best = spot; } }
      return best;
    },
    move(dt, mood) {
      buddy.move(dt, mood); mind(dt); tuck(dt); if (exhibits.move(dt)) changed();
      for (const p of parts.values()) if (p.pop < 1) { p.pop = Math.min(1, p.pop + dt * 2.6); const t = p.pop, s = 1 + Math.sin(t * Math.PI * 1.5) * 0.12 * (1 - t); p.mesh.scale.set(s * (0.8 + 0.2 * t), s * (0.55 + 0.45 * t), s * (0.8 + 0.2 * t)); changed(); }
      glide(dt);
    },
    quality(fine) {
      const side = Math.min(phone ? 1024 : 2048, Math.max(512, 2048 * fine));
      if (sun.shadow.mapSize.x === side) return;
      sun.shadow.map?.dispose(); sun.shadow.map = null;
      sun.shadow.mapSize.setScalar(side); sun.shadow.needsUpdate = true; changed();
    },
    light() {
      const g = shared.glow.value, t = pen.createLinearGradient(0, 0, 0, 128), c = new THREE.Color();
      for (const [at, k] of [[0, 0.1], [0.45, 0.55], [1, 1]] as const) t.addColorStop(at, `#${c.copy(shared.top.value).lerp(shared.low.value, k).getHexString()}`);
      pen.fillStyle = t; pen.fillRect(0, 0, 4, 128); back.needsUpdate = true;
      soft.intensity = 2.05 - 1.15 * g; soft.color.set('#fffaf2').lerp(tone.set('#c9c6ff'), g * 0.7); soft.groundColor.set('#ead3c3').lerp(tone.set('#a07a8a'), g * 0.7);
      sun.intensity = (1.5 + Math.min(shared.sunPower.value, 2.7) * 0.36) * (1 - 0.72 * g); sun.color.set('#fff3e0').lerp(shared.sunColor.value, 0.5);
      bulb.intensity = lampPower(open); changed();
    },
    leave() { turnNo++; open = undefined; clearOut(); },
  };
  return me;
}
