import * as THREE from 'three';
import type { Species } from '../card';
import { buildBand, FIT, type Band } from './band';
import type { Instrument } from '../studio';
import { buildHand, type Hand } from './hand';
import { buildPal, type Clip, type Pal } from './pals';
import { shared } from './shared';
import type { Temper } from '../temper';
import type { Outfit } from '../wardrobe';
import type { Face, Gesture } from '../banter';

export type Mood = 'idle' | 'focus' | 'paused' | 'rest';
type Plan = readonly (readonly [Clip | 'Stroll', share: number])[];
/** What each one likes to do, and how often. During focus they only do quiet things. */
const HABITS: Record<Temper, Record<'focus' | 'rest' | 'idle', Plan>> = {
  cuddly: { focus: [['Reading', 5], ['Writing', 2], ['Studying', 1]], rest: [['Stretching', 3], ['Sleeping', 3], ['Special', 3], ['Drinking', 1]], idle: [['Sitting', 4], ['Special', 3], ['Idle', 1], ['Sleeping', 2]] },
  cheerful: { focus: [['Studying', 4], ['Reading', 3], ['Writing', 2]], rest: [['Stroll', 5], ['Special', 3], ['Drinking', 2], ['Snacking', 2]], idle: [['Idle', 3], ['Waving', 2], ['Special', 3], ['Stroll', 2]] },
  shy: { focus: [['Writing', 4], ['Reading', 4], ['Studying', 1]], rest: [['Snacking', 4], ['Stroll', 2], ['Special', 2], ['Stretching', 2]], idle: [['Sitting', 3], ['Special', 2], ['Snacking', 2], ['Idle', 2]] },
  warm: { focus: [['Reading', 4], ['Studying', 3], ['Writing', 2]], rest: [['Snacking', 4], ['Drinking', 3], ['Stretching', 2], ['Special', 2]], idle: [['Sitting', 3], ['Idle', 2], ['Waving', 2], ['Special', 2]] },
  witty: { focus: [['Studying', 4], ['Writing', 4], ['Reading', 2]], rest: [['Stroll', 4], ['Special', 4], ['Stretching', 1], ['Drinking', 1]], idle: [['Special', 3], ['Idle', 3], ['Waving', 2], ['Stroll', 2]] },
  calm: { focus: [['Reading', 4], ['Studying', 2], ['Writing', 2]], rest: [['Sleeping', 4], ['Snacking', 4], ['Drinking', 2], ['Stretching', 1]], idle: [['Sitting', 4], ['Sleeping', 2], ['Snacking', 2], ['Special', 2]] },
};
const pick = (plan: Plan, not?: string): Clip | 'Stroll' => {
  const list = plan.filter(([c]) => c !== not), all = list.reduce((n, [, w]) => n + w, 0); let r = Math.random() * all;
  return (list.find(([, w]) => (r -= w) < 0) ?? list[0]!)[0];
};
const LAST: Partial<Record<Clip, number>> = { Reading: 70, Writing: 45, Studying: 45, Sleeping: 40, Sitting: 16, Special: 10.1, Idle: 11, Drinking: 10.1, Snacking: 10.1 };
/** A short way round the front of the rug, in steps from its middle. */
const ROUND: readonly (readonly [number, number])[] = [[0.75, 0.95], [0.1, 1.55], [-0.75, 1.5], [-0.2, 0.9], [0, 0]];
const PACE = 0.52;

/** Turn towards an angle the short way round. */
export const turnTo = (from: number, to: number, most: number): number => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + Math.max(-most, Math.min(most, d)); };

/** Where it stays: its spot, which way it looks, how high the floor is, and whether there is room to walk about. */
export interface Nest { x: number; z: number; turn: number; floor(x: number, z: number): number; walks: boolean }

export interface Buddy {
  readonly group: THREE.Group;
  /** Where its head is. */
  head(to: THREE.Vector3): THREE.Vector3;
  /** Bring this one here. Someone else says goodbye first. */
  /** Resolves once it is there, or cannot come. */
  invite(who: Species, outfit: Outfit, size: number, temper: Temper): Promise<void>;
  /** Stroked on the head. */
  stroke(): void;
  /** Hold one pose and look at the camera, for a photo. Without one, go on with the day. */
  pose(clip: Clip | undefined, eye: THREE.Vector3): void;
  move(dt: number, mood: Mood): void;
  /** Someone tapped it. */
  greet(): void;
  /** Answer with a movement and a face. `eye` is where it is looked at from. */
  react(gesture: Gesture, face: Face | undefined, eye: THREE.Vector3): void;
  readonly asleep: boolean;
  cheer(): void;
  /** Do this one thing now, and then go on with the day. */
  act(clip: Clip | 'Stroll'): void;
  /** Look this way while it stays, or the usual way again. */
  face(turn: number | undefined): void;
  /** Go away. Someone may be invited again later. */
  dismiss(): void;
  readonly doing: Clip | undefined;
  listen(on: boolean): void;
  /** Stand with this instrument and play what sounds. Without one, go back to the day. */
  play(instrument: Instrument | undefined): void;
  note(instrument: Instrument, note: number, key?: number): void;
  readonly band: Band;
  /** Sit facing whoever looks from here, holding cards. Without it, go back to the day. */
  study(from: THREE.Vector3 | undefined): void;
  readonly hand: Hand;
  /** Someone is here, dressed and ready to be seen. */
  readonly here: boolean;
}

export function buildBuddy(changed: () => void, still: () => boolean, home: Nest): Buddy {
  const group = new THREE.Group();
  group.position.set(home.x, 0, home.z); group.rotation.y = home.turn;
  let pal: Pal | undefined, want: Species | undefined, outfit: Outfit = {}, size = 1, left = 0, was: Mood | undefined, night = false, leg = -1, pop = 1, busy = false, temper: Temper = 'cuddly', held: Clip | undefined, eye: THREE.Vector3 | undefined;
  let listening = false, toward: number | undefined, request = 0, playing = false;
  const band = buildBand(group, changed), hand = buildHand(group, changed);
  let reader: THREE.Vector3 | undefined;
  /** Looking away or at whoever tapped, for a moment. */
  let aside: { off: number; at?: THREE.Vector3; t: number } | undefined, hop = 0, spin = 0;
  const HOP = 0.7, SPIN = 1;
  const POSES: Partial<Record<Gesture, readonly [Clip, seconds: number]>> = { wave: ['Waving', 6], cheer: ['Celebrating', 6], stretch: ['Stretching', 6], snack: ['Snacking', 7], nap: ['Sleeping', 9], sit: ['Sitting', 7], show: ['Special', 10] };
  const settle = (): void => { if (leg >= 0) { leg = -1; group.position.x = home.x; group.position.z = home.z; } };
  const ahead = (): number => toward ?? home.turn;
  const dress = (): void => pal?.dress(listening ? { ...outfit, head: { id: 'headphones' } } : outfit, changed);
  const start = (what: Clip | 'Stroll'): void => {
    if (!pal) return;
    if (what === 'Stroll' && !home.walks) what = 'Special';
    if (what === 'Stroll') { leg = 0; pal.play('Walking'); left = 99; return; }
    leg = -1; pal.play(what); left = (LAST[what] ?? 6) * (0.85 + Math.random() * 0.4);
  };
  function next(mood: Mood): void {
    if (!pal) return;
    if (listening) { start(mood === 'focus' ? 'Reading' : 'Sitting'); return; }
    if (mood === 'focus') start(pick(HABITS[temper].focus, pal.doing));
    else if (mood === 'paused') start('Sitting');
    else if (night && mood === 'idle') start('Sleeping');
    else start(pick(HABITS[temper][mood], pal.doing));
  }
  async function fetch(): Promise<void> {
    const who = want!, current = ++request;
    try {
      const fresh = await buildPal(who);
      if (current !== request) { fresh.leave(); return; }
      pal?.leave();
      pal = fresh; dress(); pal.listen(listening, still()); group.add(pal.group); was = undefined; pop = still() ? 1 : 0.6; leg = -1;
      group.position.x = home.x; group.position.z = home.z;
      changed();
    } catch (e) { console.error(e); }
  }
  let coming = Promise.resolve();
  return {
    group,
    band,
    hand,
    study(from) {
      if (!reader === !from) { reader = from; return; }
      reader = from;
      if (from) { leg = -1; busy = false; aside = undefined; hop = spin = 0; group.position.x = home.x; group.position.z = home.z; }
      else { hand.leave(); was = undefined; left = 0; group.rotation.set(0, ahead(), 0); }
      changed();
    },
    play(instrument) {
      if (band.instrument === instrument) return;
      const was_ = playing;
      playing = !!instrument; band.hold(instrument);
      if (playing) { leg = -1; busy = false; aside = undefined; hop = spin = 0; group.position.x = home.x; group.position.z = home.z; }
      else if (was_) { was = undefined; left = 0; group.rotation.set(0, ahead(), 0); }
      changed();
    },
    note(instrument, pitch, key) {
      band.note(instrument, pitch, key);
      // A reduced-motion strike is a still pose. Put the paws there on input,
      // even when a slow renderer has not reached its next animation frame.
      if (still()) band.move(0, pal, true);
    },
    head(to) { return to.copy(group.position).setY(group.position.y + (pal?.doing === 'Sleeping' ? 0.5 : 1.02) * group.scale.y); },
    invite(who, w, s, t) {
      outfit = w; size = s; temper = t; dress();
      if (want !== who) { want = who; coming = fetch(); }
      changed(); return coming;
    },
    listen(on) {
      if (on === listening) return;
      listening = on; was = undefined; left = 0;
      if (leg >= 0) { leg = -1; group.position.x = home.x; group.position.z = home.z; }
      pal?.listen(on, still()); dress(); changed();
    },
    move(dt, mood) {
      if (!pal) return;
      night = shared.glow.value > 0.9;
      // A round that starts ends the playing: back to quiet things at once.
      if (mood === 'focus' && was !== 'focus') { busy = false; aside = undefined; hop = spin = 0; }
      hop = Math.max(0, hop - dt); spin = Math.max(0, spin - dt); if (aside && (aside.t -= dt) <= 0) aside = undefined;
      group.position.y = home.floor(group.position.x, group.position.z) + (hop ? Math.sin((((HOP - hop) % (HOP / 2)) / (HOP / 2)) * Math.PI) * 0.16 * size : 0);
      if (reader) {
        const quiet = still(), waking = pal.doing !== 'Idle';
        if (waking) pal.play('Idle', quiet ? 0 : 0.25);
        const to = Math.atan2(reader.x - group.position.x, reader.z - group.position.z);
        group.rotation.y = quiet ? to : turnTo(group.rotation.y, to, dt * 4);
        group.scale.setScalar(size);
        pal.listen(false, quiet); pal.move(quiet ? (waking ? 0.4 : 0) : dt);
        hand.move(dt, pal, quiet);
        return;
      }
      if (playing) {
        // Standing still with the instrument. Everything that moves now comes from the notes.
        const quiet = still(), waking = pal.doing !== 'Idle';
        if (waking) pal.play('Idle', quiet ? 0 : 0.25);
        const to = home.turn + (band.instrument ? FIT[band.instrument].face ?? 0 : 0);
        group.rotation.y = quiet ? to : turnTo(group.rotation.y, to, dt * 4);
        group.scale.setScalar(size);
        pal.listen(true, quiet); pal.move(quiet ? (waking ? 0.4 : 0) : dt);
        band.move(dt, pal, quiet);
        return;
      }
      if (held) {
        if (pal.doing !== held || pal.done) { pal.play(held, still() ? 0 : 0.3); if (still()) pal.move(1.1); }
        const to = eye ? Math.atan2(eye.x - group.position.x, eye.z - group.position.z) : ahead();
        group.rotation.y = still() ? to : turnTo(group.rotation.y, to, dt * 3); group.scale.setScalar(size); if (!still()) pal.move(dt); changed();
        return;
      }
      if (still()) {
        if (busy && (left -= dt) > 0) return;
        busy = false;
        // Quiet pictures: the right pose for the moment, without the movement.
        const pose: Clip = mood === 'focus' ? 'Reading' : mood === 'idle' && night && !listening ? 'Sleeping' : 'Sitting';
        if (pal.doing !== pose || was === undefined) { pal.play(pose, 0); pal.move(0.4); was = mood; group.scale.setScalar(size); changed(); }
        return;
      }
      if (mood !== was && !busy) { was = mood; if (leg >= 0) { group.position.x = home.x; group.position.z = home.z; } next(mood); }
      left -= dt;
      if (leg >= 0) {
        const [x, z] = ROUND[leg]!, c = Math.cos(home.turn), s = Math.sin(home.turn), tx = home.x + x * c + z * s, tz = home.z + z * c - x * s, dx = tx - group.position.x, dz = tz - group.position.z, d = Math.hypot(dx, dz), step = Math.min(d, dt * PACE * size);
        group.rotation.y = turnTo(group.rotation.y, Math.atan2(dx, dz), dt * 3.4);
        if (d > 0.02) { group.position.x += (dx / d) * step; group.position.z += (dz / d) * step; } else if (++leg >= ROUND.length) { leg = -1; busy = false; next(mood); }
      } else {
        if (spin) group.rotation.y += (dt / SPIN) * Math.PI * 2;
        else group.rotation.y = turnTo(group.rotation.y, aside?.at ? Math.atan2(aside.at.x - group.position.x, aside.at.z - group.position.z) : ahead() + (aside?.off ?? 0), dt * (aside ? 5 : 2.6));
        if (pal.done || left <= 0) { busy = false; was = mood; next(mood); }
      }
      pop += (1 - pop) * (1 - Math.exp(-dt * 7)); group.scale.setScalar(size * pop);
      pal.listen(listening, false); pal.move(dt);
    },
    stroke() { pal?.bliss(1.6); if (still()) { pal?.move(0.05); changed(); } },
    pose(clip, from) {
      if (clip && !held) { leg = -1; busy = false; group.position.x = home.x; group.position.z = home.z; }
      held = clip; eye = from;
      if (!clip) { was = undefined; left = 0; group.rotation.y = ahead(); changed(); }
    },
    greet() { if (!pal || still()) return; if (leg >= 0) { group.position.x = home.x; group.position.z = home.z; } leg = -1; busy = true; pal.play(was === 'focus' ? 'Waving' : Math.random() < 0.6 ? 'Waving' : 'Celebrating', 0.25); left = 9; },
    cheer() { if (!pal || still()) return; leg = -1; group.position.x = home.x; group.position.z = home.z; busy = true; pal.play('Celebrating', 0.2); left = 9; },
    act(clip) {
      if (!pal) return;
      if (leg >= 0) { group.position.x = home.x; group.position.z = home.z; }
      busy = true; leg = -1;
      if (clip === 'Stroll') { if (home.walks && !still()) { start(clip); return; } clip = 'Waving'; }
      pal.play(clip, still() ? 0 : 0.25); if (still()) pal.move(1.1);
      left = 9; changed();
    },
    react(gesture, face, from) {
      if (!pal) return;
      if (face) pal.face(face, 2.8);
      if (still()) { pal.move(0.05); changed(); return; }
      if (gesture === 'nod' || gesture === 'shake') { pal.sway(gesture, 1.3); return; }
      if (gesture === 'stare') { aside = { off: 0, at: from.clone(), t: 2.6 }; return; }
      if (gesture === 'none') return;
      settle(); aside = undefined;
      if (gesture === 'leave' && home.walks) { busy = true; start('Stroll'); return; }
      busy = true;
      if (gesture === 'turn' || gesture === 'leave') { pal.play('Sitting', 0.25); aside = { off: Math.PI * 0.85, t: 3 }; left = 3.2; return; }
      if (gesture === 'hop' || gesture === 'spin') { pal.play(gesture === 'spin' ? 'Celebrating' : 'Idle', 0.15); hop = HOP; if (gesture === 'spin') spin = SPIN; left = gesture === 'spin' ? 5 : 2.5; return; }
      const [clip, seconds] = POSES[gesture]!;
      pal.play(clip, 0.25); left = seconds;
    },
    get asleep() { return pal?.doing === 'Sleeping'; },
    face(turn) { toward = turn; if (still()) group.rotation.y = ahead(); changed(); },
    dismiss() { request++; want = undefined; pal?.leave(); pal = undefined; held = undefined; busy = false; leg = -1; was = undefined; changed(); },
    get doing() { return pal?.doing; },
    get here() { return !!pal && pal.who === want; },
  };
}
