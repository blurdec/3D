import * as THREE from 'three';
import { KINDS, type Island } from '../island';
import { BRIDGE, HOUSE, ISLET, PATH, PIER } from './layout';
import { CAT } from './places';
import { phone, shared } from './shared';
import { BOX } from './terrain';

/**
 * A picture of the ground from above: red is the soft darkness under things, green is bare earth, blue
 * is lamplight. The ground reads it, which is far cheaper than working the light out.
 */
export function buildStains(): { paint(island: Island): void } {
  const W = BOX.x1 - BOX.x0, D = BOX.z1 - BOX.z0, px = phone ? 10 : 18, canvas = document.createElement('canvas');
  canvas.width = Math.round(W * px); canvas.height = Math.round(D * px);
  const c = canvas.getContext('2d')!, t = new THREE.CanvasTexture(canvas);
  t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  shared.stains.value = t; shared.stainBox.value.set(BOX.x0, BOX.z0, W, D);
  const spot = (x: number, z: number, r: number, rgb: string, a: number, core = 0.2): void => {
    const g = c.createRadialGradient(x, z, r * core, x, z, r);
    g.addColorStop(0, `rgb(${rgb} / ${a})`); g.addColorStop(1, `rgb(${rgb} / 0)`);
    c.fillStyle = g; c.fillRect(x - r, z - r, r * 2, r * 2);
  };
  const DARK = '255 0 0', EARTH = '0 255 0', LAMP = '0 0 255';
  return {
    paint({ rounds, items }) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, canvas.height);
      c.globalCompositeOperation = 'lighter'; c.setTransform(px, 0, 0, px, -BOX.x0 * px, -BOX.z0 * px);
      for (const i of items) { const { room, group } = KINDS[i.kind], big = i.size * (1 + Math.min(i.grown, 12) * 0.07); spot(i.x, i.z, room * big * (group === 'tree' ? 1.5 : 1.25), DARK, group === 'tree' ? 0.42 : 0.55); if (group === 'tree') spot(i.x, i.z, room * 0.6, EARTH, 0.55, 0); }
      spot(0, 0, 0.75, EARTH, 0.7, 0.1);
      spot(CAT.x, CAT.z, 0.42, DARK, 0.5); spot(CAT.x + 0.36, CAT.z + 0.18, 1.9, LAMP, 0.75, 0.05); // the cat and its lantern
      if (rounds >= 5) {
        PATH.forEach((p, i) => { if (i < 9 || rounds >= 10) { spot(p.x, p.z, 0.75, EARTH, 0.42); spot(p.x, p.z, 0.52, DARK, 0.4, 0.5); } });
        spot(HOUSE.x, HOUSE.z, 2.5, EARTH, 0.35, 0.5);
        c.save(); c.translate(HOUSE.x, HOUSE.z); c.rotate(-HOUSE.turn); c.filter = `blur(${px * 0.16}px)`; c.fillStyle = `rgb(${DARK} / .75)`; c.fillRect(-1.75, -1.25, 3.3, 2.6); c.restore(); c.filter = 'none';
        spot(HOUSE.x + 1.3, HOUSE.z + 1.5, 3, LAMP, 0.8, 0.05); spot(HOUSE.x - 0.4, HOUSE.z + 1.9, 2.1, LAMP, 0.45, 0.05);
      }
      if (rounds >= 10) for (const p of [BRIDGE.from, BRIDGE.to]) spot(p.x, p.z, 1.9, LAMP, 0.7, 0.05);
      if (rounds >= 20) { spot(ISLET.x + 0.2, ISLET.z - 0.4, 2, DARK, 0.7, 0.4); spot(ISLET.x, ISLET.z + 1.6, 2.2, LAMP, 0.6, 0.05); }
      if (rounds >= 55) spot(PIER.x, PIER.z, 1.8, LAMP, 0.6, 0.05);
      t.needsUpdate = true;
    },
  };
}
