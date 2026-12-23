import * as THREE from 'three';
import { KINDS, type Island } from '../island';
import { BRIDGE, castleAt, fromTown, HOUSE, ISLET, LANES, LOTS, PATH, PIER, SPECIAL, townAt } from './layout';
import { CAT } from './places';
import { phone, shared } from './shared';
import { BOX } from './terrain';
import { LANTERNS } from './village';

/**
 * A picture of the ground from above: red is the soft darkness under things, green is bare earth
 * and, at full strength, a cobbled lane, blue is lamplight. The ground reads it, which is far cheaper than working the light out.
 */
export function buildStains(): { paint(island: Island, stage: number): void } {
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
    paint({ rounds, items }, stage) {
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
      if (stage) {
        // Lanes with soft edges, worn earth and shade around houses, lanterns.
        c.lineCap = c.lineJoin = 'round';
        for (const [extra, a] of [[0.55, 0.3], [0.1, 1]] as const) { c.filter = `blur(${px * (extra > 0.3 ? 0.2 : 0.05)}px)`; c.beginPath(); for (const l of LANES) if (l.stage <= stage) { l.points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...fromTown(p.u, p.v))); } c.lineWidth = 1.05 + extra; c.strokeStyle = `rgb(${EARTH} / ${a})`; c.stroke(); }
        c.filter = 'none';
        for (const b of townAt(rounds)) { const l = LOTS[b.lot]!, [x, z] = fromTown(l.u, l.v); spot(x, z, l.nook ? 1.3 : 2.1, DARK, l.nook ? 0.3 : 0.8, 0.45); if (!l.nook) { const [fx, fz] = fromTown(l.u + Math.sin(l.turn) * 1.5, l.v + Math.cos(l.turn) * 1.5); spot(x, z, 2, EARTH, 0.4, 0.6); spot(fx, fz, 1.7, LAMP, 0.55, 0.05); } }
        for (const l of LANTERNS) if (l.stage <= stage) spot(...fromTown(l.u, l.v), 2.1, LAMP, 0.75, 0.03);
        if (castleAt(rounds)) { const [x, z] = fromTown(SPECIAL.castle.u, SPECIAL.castle.v); spot(x, z, 6.4, EARTH, 0.5, 0.75); spot(x, z, 5, LAMP, 0.5, 0.2); }
        for (const [name, at] of [['clock', 70], ['library', 85], ['windmill', 120], ['watermill', 150]] as const) if (rounds >= at) { const s = SPECIAL[name], [x, z] = fromTown(s.u, s.v); spot(x, z, s.r * 0.95, DARK, 0.8, 0.45); spot(x, z, s.r * 1.5, LAMP, 0.5, 0.3); }
      }
      if (rounds >= 55) spot(PIER.x, PIER.z, 1.8, LAMP, 0.6, 0.05);
      t.needsUpdate = true;
    },
  };
}
