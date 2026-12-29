import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Species } from '../card';
import { isCloth, type ClothId, type Slot } from '../clothes';
import { PALS } from '../early';
import type { Outfit, Worn } from '../wardrobe';
import { patternOf, sew, sewnOf, skinOf, spaceOf, tailor, type Pattern, type Sewn } from './sewing';
import { coat, fillStuff, type Coat } from './stuff';
import { coatMaterial, fetchModel, plushMaterial, toyMaterial } from './toy';
import type { Face } from '../banter';

/* The animals. Blender made the bodies, the bones and every movement (art/blender/pals.py, rig.py, moves.py). */
const FILES = PALS;
export type Clip = 'Idle' | 'Sitting' | 'Reading' | 'Writing' | 'Studying' | 'Walking' | 'Sleeping' | 'Stretching' | 'Drinking' | 'Snacking' | 'Waving' | 'Celebrating' | 'Special';
/** Small movements laid over whatever else is going on. */
type Extra = 'Blink' | 'EarTwitch' | 'TailWag';
const ONCE: readonly Clip[] = ['Waving', 'Celebrating', 'Stretching'];
const FACE = new Set(['eyes', 'joy', 'mouth', 'shut', 'yum']);

export type Side = 'L' | 'R';

export interface Pal {
  readonly who: Species;
  readonly group: THREE.Group;
  /** What it is doing now. */
  readonly doing: Clip;
  /** Change to something else. Things that happen once come to rest and then `done` is true. */
  play(clip: Clip, fade?: number): void;
  readonly done: boolean;
  /** What it wears from now on. Clothes may need a moment to arrive; `then` is called when they are on. */
  dress(outfit: Outfit, then?: () => void): void;
  /** Close its eyes in delight for a while, and lean into the hand. */
  bliss(seconds: number): void;
  /** Pull this face for a while. */
  face(which: Face, seconds: number): void;
  /** Nod or shake its head for a while, on top of whatever it is doing. */
  sway(how: 'nod' | 'shake', seconds: number): void;
  listen(on: boolean, still: boolean): void;
  move(dt: number): void;
  /** After `move`: turn an arm so that its paw goes to this place in the world, stretching at most `give`. Says where the paw got to. */
  reach(side: Side, to: THREE.Vector3, give: number): THREE.Vector3 | undefined;
  /** Where the tip of this paw is now, in the world. */
  paw(side: Side, to: THREE.Vector3): THREE.Vector3 | undefined;
  /** After `move`: a nod and a tilt of the head on top of the pose. */
  lean(nod: number, tilt: number): void;
  /** Take it out of the scene and give back what only it was using. */
  leave(): void;
}

let material: THREE.MeshStandardMaterial | undefined, things: THREE.MeshStandardMaterial | undefined;
/** `far` animals are lighter to draw: for the neighbours. */
export async function buildPal(who: Species, far = false): Promise<Pal> {
  const { scene, animations } = await fetchModel(FILES[who]), group = new THREE.Group(), body = clone(scene), meshes: THREE.Mesh[] = [];
  let fur: Coat | undefined;
  body.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
  for (const o of meshes) {
    if (o.name.endsWith(far ? '_body' : '_far') || (far && o.name.startsWith('prop_desk'))) { o.removeFromParent(); continue; }
    const skin = /_(body|far)$/.test(o.name);
    // What it carries is made of something else than the animal itself.
    if (!skin && !o.geometry.getAttribute('stuff')) fillStuff(o.geometry as THREE.BufferGeometry, `${who}:${o.name}`);
    o.material = skin ? (material ??= plushMaterial()) : (things ??= toyMaterial(0, false, false, 0.5));
    if (skin && o instanceof THREE.SkinnedMesh) { fur = coat(o, who, far, coatMaterial); o.parent!.add(fur.mesh); }
    o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
    if (o.name.startsWith('wear_')) o.visible = false;
  }
  group.add(body);
  // Before anything moves: where the skin and what comes with the animal stand at rest.
  group.updateMatrixWorld(true);
  const skin = meshes.find((o): o is THREE.SkinnedMesh => o instanceof THREE.SkinnedMesh && /_(body|far)$/.test(o.name) && !!o.parent), skinSpace = skin && spaceOf(skin);
  const given = meshes.flatMap((o) => (o.name.startsWith('wear_') && o instanceof THREE.SkinnedMesh ? [{ o, space: spaceOf(o) }] : []));
  let touch: ReturnType<typeof skinOf> | undefined;
  const skinNow = (): ReturnType<typeof skinOf> | undefined => (touch ??= skin && skinOf(skin, skinSpace!));
  const bones = new Map<string, THREE.Object3D>();
  body.traverse((o) => { if (!(o instanceof THREE.Mesh)) bones.set(o.name, o); });
  const mixer = new THREE.AnimationMixer(body);

  /* A face is there or it is not, so it must never fade halfway between two: it follows the newest movement alone. */
  const faces = new Map<string, Map<string, THREE.KeyframeTrack>>();
  const bare = new Map(animations.map((a) => {
    const own = new Map<string, THREE.KeyframeTrack>(), tracks = a.tracks.filter((t) => { const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(t.name); if (!FACE.has(nodeName)) return true; if (propertyName === 'scale') own.set(nodeName, t); return false; });
    faces.set(a.name, own);
    return [a.name, new THREE.AnimationClip(a.name, a.duration, tracks)] as const;
  }));
  /** Only the bones a small movement is about, as a change on top of the rest. */
  const extra = (name: Extra, only: RegExp): THREE.AnimationAction => {
    const from = bare.get(name)!, c = new THREE.AnimationClip(name, from.duration, from.tracks.filter((t) => only.test(t.name)).map((t) => t.clone()));
    THREE.AnimationUtils.makeClipAdditive(c);
    const a = mixer.clipAction(c); a.setLoop(THREE.LoopOnce, 1); return a;
  };
  const ears = extra('EarTwitch', /^ear.*quaternion$/), tail = extra('TailWag', /^tail.*quaternion$/);
  const face = [...FACE].map((n) => ({ n, bone: bones.get(n)! }));

  let wants = '', moved = '[]', sewn: Sewn[] = [], last: Outfit = {};
  const gifted = new Map<string, Sewn>();
  /** Everything that is on, moved to where its owner wants it. */
  const tailorAll = (): void => { for (const w of [...sewn, ...gifted.values()]) { if (w.mesh.visible) tailor(w, last[w.slot]?.f, skinNow); } };
  const strip = (): void => { for (const { mesh } of sewn) { mesh.removeFromParent(); mesh.skeleton.dispose(); } sewn = []; };
  let doing: Clip = 'Idle', action = mixer.clipAction(bare.get('Idle')!), wait = 1.5, bliss = 0, lean = 0, clock = 0, blink = -1, twitch = 3 + Math.random() * 5;
  let listening = false, pulled: Face | undefined, pulling = 0, swaying: 'nod' | 'shake' = 'nod', swayed = 0;
  // What a nod added to the head last time, taken off again before the movement is worked out anew.
  const extraHead = new THREE.Quaternion(), turned = new THREE.Euler();
  // The same for the arms that `reach` moved and the head that `lean` tipped: back as they were before the next pose.
  const moved_ = new Map<THREE.Object3D, { q: THREE.Quaternion; p: THREE.Vector3 }>();
  const keep = (bone: THREE.Object3D): void => { if (!moved_.has(bone)) moved_.set(bone, { q: bone.quaternion.clone(), p: bone.position.clone() }); };
  const unmove = (): void => { for (const [bone, was] of moved_) { bone.quaternion.copy(was.q); bone.position.copy(was.p); } moved_.clear(); };
  const shoulder = new THREE.Vector3(), wrist = new THREE.Vector3(), turn = new THREE.Quaternion(), parent = new THREE.Quaternion(), want = new THREE.Vector3(), now = new THREE.Vector3();
  action.play();
  const look = (): void => {
    const f = faces.get(doing)!, t = action.time;
    let open = 0;
    for (const { n, bone } of face) {
      const track = f.get(n);
      if (!track) continue;
      let i = track.times.length - 1; while (i > 0 && track.times[i]! > t + 1e-3) i--;
      const v = track.values[i * 3 + 1]!;
      bone.scale.setScalar(v < 0.5 ? 0.0001 : 1);
      if (n === 'eyes') open = v;
    }
    const mood = bliss > 0 ? 'joy' : pulling > 0 ? pulled : undefined;
    if (mood === 'joy') { for (const n of ['eyes', 'shut']) bones.get(n)!.scale.setScalar(0.0001); bones.get('joy')!.scale.setScalar(1); }
    else if (mood === 'shut') { for (const n of ['eyes', 'joy']) bones.get(n)!.scale.setScalar(0.0001); bones.get('shut')!.scale.setScalar(1); }
    else if (mood === 'yum') { bones.get('mouth')?.scale.setScalar(0.0001); bones.get('yum')?.scale.setScalar(1); }
    // Close the eyes for a moment, now and then.
    else if (blink > 0 && open > 0.5) { bones.get('eyes')!.scale.setScalar(0.0001); bones.get('shut')!.scale.setScalar(1); }
  };
  const me: Pal = {
    who, group,
    get doing() { return doing; },
    get done() { return ONCE.includes(doing) && !action.isRunning(); },
    play(clip, fade = 0.45) {
      if (clip === doing && !me.done) return;
      const next = mixer.clipAction(bare.get(clip)!), once = ONCE.includes(clip);
      next.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); next.clampWhenFinished = once;
      next.play(); if (next !== action) { if (fade) action.crossFadeTo(next, fade, false); else action.stop(); }
      action = next; doing = clip;
    },
    dress(outfit, then) {
      const all = Object.entries(outfit) as [Slot, Worn][], key = JSON.stringify(all.map(([slot, w]) => [slot, w.id, w.c ?? '']).sort()), bought = all.filter(([, w]) => isCloth(w.id));
      last = outfit;
      const now = JSON.stringify(all.flatMap(([slot, w]) => (w.f ? [[slot, w.f]] : [])).sort());
      // The same clothes, perhaps moved: nothing has to be sewn again.
      if (key === wants) { if (now !== moved) { moved = now; tailorAll(); then?.(); } return; }
      wants = key; moved = now;
      // Hairs lie flat wherever something is worn, bought or given.
      const press = (sewnOn: readonly Pattern[]): void => fur?.press([...sewnOn.map((p) => ({ shape: p.shape, root: p.rest[0]!, bones: p.bones })), ...meshes.flatMap((o) => (o.visible && o.name.startsWith('wear_') && o instanceof THREE.SkinnedMesh ? [{ shape: o.geometry, root: o.skeleton.boneInverses[0]!, bones: o.skeleton.bones.map((b) => b.name) }] : []))]);
      const gifts = (): void => {
        for (const { o, space } of given) {
          const on = all.find(([, w]) => o.name === `wear_${w.id}`);
          o.visible = !!on;
          if (on && !gifted.has(o.name)) gifted.set(o.name, sewnOf(o, on[0], space));
        }
      };
      if (!bought.length) { strip(); gifts(); press([]); tailorAll(); then?.(); return; }
      // Everything changes at the same moment, so nobody stands there half dressed.
      Promise.all(bought.map(([slot, w]) => patternOf(who, slot, w.id as ClothId, w.c))).then((all) => {
        if (key !== wants) return;
        strip(); gifts(); press(all); sewn = all.map((p, i) => sewnOf(sew(p, bones), bought[i]![0], p.space)); body.add(...sewn.map((w) => w.mesh)); tailorAll(); then?.();
      }, (e: unknown) => { console.error(e); if (key === wants) { wants = ''; gifts(); then?.(); } });
    },
    leave() { group.removeFromParent(); wants = ''; mixer.stopAllAction(); strip(); if (fur) (fur.mesh.material as THREE.Material).dispose(); for (const o of meshes) if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); },
    bliss(seconds) { bliss = Math.max(bliss, seconds); },
    face(which, seconds) { pulled = which; pulling = seconds; },
    sway(how, seconds) { swaying = how; swayed = seconds; },
    listen(on, still) { listening = on && !still; },
    move(dt) {
      bliss -= dt; clock += dt; lean += ((bliss > 0 ? 1 : 0) - lean) * (1 - Math.exp(-dt * 6));
      wait -= dt; twitch -= dt; blink -= dt;
      if (wait < 0) { blink = 0.13; wait = 2.2 + Math.random() * 3.6; }
      if (twitch < 0) { const a = Math.random() < 0.6 ? ears : tail; a.reset().play(); twitch = 4 + Math.random() * 7; }
      pulling -= dt;
      unmove();
      const head = bones.get('head');
      head?.quaternion.multiply(extraHead.invert()); extraHead.identity();
      mixer.update(dt);
      if (swayed > 0 && head) {
        swayed -= dt;
        const k = Math.sin(clock * 11) * 0.22 * Math.min(1, swayed * 3);
        head.quaternion.multiply(extraHead.setFromEuler(turned.set(swaying === 'nod' ? k : 0, swaying === 'shake' ? k * 1.3 : 0, 0)));
      }
      if (listening && doing === 'Sitting') {
        bones.get('head')?.rotateZ(Math.sin(clock * 2.9) * 0.035);
        if (Math.sin(clock * 0.8) > 0.87) blink = 0.12;
      }
      look(); fur?.keep();
      if (lean > 0.01) bones.get('head')!.rotateZ(lean * Math.sin(clock * 4.4) * 0.07);
    },
    reach(side, to, give) {
      const arm = bones.get(`arm${side}`), hand = bones.get(`hand${side}`);
      if (!arm?.parent || !hand) return undefined;
      keep(arm); keep(hand);
      arm.getWorldPosition(shoulder); hand.getWorldPosition(wrist);
      // The paw goes on a little past the bone that leads it.
      const tip = (): THREE.Vector3 => hand.getWorldPosition(now).addScaledVector(want.subVectors(now, arm.getWorldPosition(shoulder)), .5);
      const from = wrist.sub(shoulder).normalize();
      turn.setFromUnitVectors(from, want.subVectors(to, shoulder).normalize());
      arm.parent.getWorldQuaternion(parent);
      arm.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
      arm.updateMatrixWorld(true);
      // Short arms: the paw stretches the last bit of the way, as a soft toy's would.
      const gap = to.clone().sub(tip()), most = give * group.getWorldScale(want).x;
      if (gap.length() > most) gap.setLength(most);
      hand.position.copy(arm.worldToLocal(hand.getWorldPosition(now).add(gap)));
      hand.updateMatrixWorld(true);
      return tip().clone();
    },
    paw(side, to) {
      const arm = bones.get(`arm${side}`), hand = bones.get(`hand${side}`);
      if (!arm || !hand) return undefined;
      return hand.getWorldPosition(to).addScaledVector(want.subVectors(to, arm.getWorldPosition(shoulder)), .5);
    },
    lean(nod, tilt) {
      const head = bones.get('head');
      if (!head) return;
      keep(head); head.rotateX(nod); head.rotateZ(tilt);
    },
  };
  return me;
}
