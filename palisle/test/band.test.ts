/* The companion's paws while playing: they go on from where they are, however fast the notes come. */
import * as THREE from 'three';
import { expect, test, vi } from 'vitest';
vi.mock('../src/world/shapes', () => ({ shapesOf: () => new Promise(() => {}) }));
vi.mock('../src/world/toy', () => ({ toyMaterial: () => null }));
vi.mock('../src/world/goods', () => ({ dyeOf: () => '#ffffff' }));
const { buildBand, offItsStand } = await import('../src/world/band');
import type { Pal, Side } from '../src/world/pals';
import { INSTRUMENTS } from '../src/studio';

test('a paw never jumps between frames, and still lands on what sounded', () => {
  for (const instrument of INSTRUMENTS) {
    const group = new THREE.Group(), band = buildBand(group, () => {}), last: Partial<Record<Side, THREE.Vector3>> = {};
    let most = 0;
    // A paw that goes exactly where it is told.
    const pal = { paw: (_: Side, to: THREE.Vector3) => to.set(0, .5, .2), lean: () => {}, face: () => {}, reach: (side: Side, to: THREE.Vector3) => { if (last[side]) most = Math.max(most, to.distanceTo(last[side]!)); last[side] = to.clone(); return to.clone(); } } as unknown as Pal;
    band.hold(instrument);
    for (let frame = 0; frame < 240; frame++) {
      if (frame < 180 && frame % 7 === 0) band.note(instrument, instrument === 'drums' ? 36 + (frame % 4) : 60 + (frame % 12), frame % 12);
      group.position.set(0, 0, 0);
      band.move(1 / 60, pal, false);
    }
    // A kit is a metre wide and a strike takes under four frames, so this is the fastest honest step.
    expect(most, instrument).toBeLessThan(.3);
    expect(Object.values(band.struck).some((s) => s.miss < .01), instrument).toBe(true);
  }
});

test('a held guitar leaves its floor stand behind', () => {
  const low = new THREE.BoxGeometry(.1, .1, .1).translate(0, .05, 0), high = new THREE.BoxGeometry(.1, .4, .1).translate(.5, .3, 0);
  const both = new THREE.BufferGeometry();
  both.setAttribute('position', new THREE.Float32BufferAttribute([...low.toNonIndexed().getAttribute('position').array, ...high.toNonIndexed().getAttribute('position').array], 3));
  const kept = offItsStand(both);
  expect(kept.index!.count).toBe(36);
  expect(Math.min(...Array.from(kept.index!.array, (i) => kept.getAttribute('position').getY(i)))).toBeCloseTo(.1);
});
