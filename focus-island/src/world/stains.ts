import * as THREE from 'three';
import type { Decor } from '../decor';
import { good$, type GoodId } from '../goods';
import { KINDS } from '../island';
import { GRAND, isle, BRIDGE, fromTown, HOUSE, ISLET, LANES, LANTERNS, LOTS, PATH, PIER, PLOTS, SPECIAL, SQUARE, partsAt } from './here';
import { CAT, grown, plotsOf } from './layout';
import { phone, shared } from './shared';
import { BOX } from './terrain';

/** How far each of these lights the ground around it. */
const LIT: Partial<Record<GoodId, number>> = { starlamp: 2.1, moonlamp: 2.2, garland: 2, jars: 1.7, toro: 1.7, glowcaps: 1.8, campfire: 2.6, studydesk: 1.5, tent: 1.6 };

/**
 * A picture of the ground from above: red is the soft darkness under things, green is bare earth
 * and, at full strength, a cobbled lane, blue is lamplight. The ground reads it, which is far cheaper than working the light out.
 */
export function buildStains(): { paint(rounds: number, land: number, decor: Decor): void; again(): void } {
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
    again() { t.needsUpdate = true; },
    paint(rounds, land, { items, placed, town }) {
      const stage = grown(land);
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, canvas.height);
      c.globalCompositeOperation = 'lighter'; c.setTransform(px, 0, 0, px, -BOX.x0 * px, -BOX.z0 * px);
      for (const i of items) if (i.size > 0) { const { room, group } = KINDS[i.kind], big = i.size * (1 + Math.min(i.grown, 12) * 0.07); spot(i.x, i.z, room * big * (group === 'tree' ? 1.5 : 1.25), DARK, group === 'tree' ? 0.42 : 0.55); }
      for (const o of placed) { const { size: [w, d], flat } = good$(o.g), lit = LIT[o.g]; if (!flat) spot(o.x, o.z, Math.hypot(w, d) * 0.62, DARK, 0.6, 0.3); if (lit) spot(o.x, o.z, lit, LAMP, 0.75, 0.04); }
      spot(0, 0, 1.5, DARK, 0.45); spot(CAT.x, CAT.z, 1.15, DARK, 0.75, 0.55); spot(CAT.x + 0.75, CAT.z - 0.35, 2.6, LAMP, 0.85, 0.05); // the tree, and the rug with its lantern
      if (rounds >= 5) {
        PATH.forEach((p, i) => { if (i < 9 || rounds >= 10) { spot(p.x, p.z, 0.55, DARK, 0.4, 0.5); } });
        spot(HOUSE.x, HOUSE.z, 2.7, DARK, 0.75, 0.62);
        spot(HOUSE.x + 1.3, HOUSE.z + 1.5, 3, LAMP, 0.8, 0.05); spot(HOUSE.x - 0.4, HOUSE.z + 1.9, 2.1, LAMP, 0.45, 0.05);
      }
      if (rounds >= 10) for (const p of [BRIDGE.from, BRIDGE.to]) spot(p.x, p.z, 1.9, LAMP, 0.7, 0.05);
      if (rounds >= (isle ? 15 : 20)) { spot(ISLET.x + 0.2, ISLET.z - 0.4, 2, DARK, 0.7, 0.4); spot(ISLET.x, ISLET.z + 1.6, 2.2, LAMP, 0.6, 0.05); }
      if (stage) {
        // Lanes with soft edges, worn earth and shade around houses, lanterns.
        c.lineCap = c.lineJoin = 'round';
        for (const [extra, a] of [[0.55, 0.3], [0.1, 1]] as const) { c.filter = `blur(${px * (extra > 0.3 ? 0.2 : 0.05)}px)`; c.beginPath(); for (const l of LANES) if (l.stage <= stage) { l.points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...fromTown(p.u, p.v))); } c.lineWidth = 1.05 + extra; c.strokeStyle = `rgb(${EARTH} / ${a})`; c.stroke(); }
        c.filter = 'none';
        for (const b of town) { const l = LOTS[b.at]!, face = l.turn + (b.look.r ?? 0) * (Math.PI / 4), [x, z] = fromTown(l.u, l.v); spot(x, z, l.nook ? 1.3 : 2.1, DARK, l.nook ? 0.3 : 0.8, 0.45); if (!l.nook) { const [fx, fz] = fromTown(l.u + Math.sin(face) * 1.5, l.v + Math.cos(face) * 1.5); spot(fx, fz, 1.7, LAMP, 0.55, 0.05); } }
        { const [x, z] = fromTown(SQUARE.u, SQUARE.v); spot(x, z, SQUARE.r + 0.25, EARTH, 1, 0.88); spot(x, z, 1.35, DARK, 0.7, 0.6); }
        for (const l of LANTERNS) if (l.stage <= stage) spot(...fromTown(l.u, l.v), 2.1, LAMP, 0.75, 0.03);
        if (partsAt(rounds)) { const [x, z] = fromTown(GRAND.u, GRAND.v); if (isle) spot(x, z, 5.4, DARK, 0.55, 0.3); else spot(x, z, 6.2, EARTH, 1, 0.9); spot(x, z, 5, LAMP, 0.5, 0.2); }
        for (const [name, at] of isle ? ([['balloon', 90], ['wheel', 115], ['stars', 165]] as const) : ([['clock', 70], ['library', 85], ['windmill', 120], ['watermill', 150]] as const)) if (rounds >= at) { const s = SPECIAL[name]!, [x, z] = fromTown(s.u, s.v); spot(x, z, s.r * 0.95, DARK, 0.8, 0.45); spot(x, z, s.r * 1.5, LAMP, 0.5, 0.3); }
      }
      PLOTS.forEach(({ id, mark }, i) => { if (!(plotsOf(land) >> i & 1)) return; spot(mark.x, mark.z, mark.r * 1.25, DARK, 0.7, 0.5); if (id !== 'meadow') spot(mark.x, mark.z + 0.9, 3.1, LAMP, 0.9, 0.05); });
      if (isle || rounds >= 55) spot(PIER.x, PIER.z, 1.8, LAMP, 0.6, 0.05);
      t.needsUpdate = true;
    },
  };
}
