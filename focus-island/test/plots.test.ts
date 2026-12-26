import { describe, expect, test } from 'vitest';
import { nearest, whyNot } from '../src/build';
import { collection } from '../src/collection';
import { decorator } from '../src/decor';
import { FOR_SALE, priceOf } from '../src/economy';
import { payment } from '../src/friends';
import { good$, stands } from '../src/goods';
import { earn, type Island } from '../src/island';
import { bitOf, goodOf, landFor, plotOf, PLOTS, plotsIn, withPlot } from '../src/plots';
import { empty, parse } from '../src/save';
import { put, type Things } from '../src/things';
import { height, inland, landOf, plan, plotsOf } from '../src/world/layout';
import { sown } from '../src/world/sown';

const buy = (...ids: (typeof PLOTS)[number]['id'][]): Things => ids.reduce<Things>((t, id, i) => put(t, `buy:${id}${i}`, { g: goodOf(id), p: priceOf(goodOf(id))! }, 100 + i), {});
const grow = (rounds: number, seed = 7): Island => { let i: Island = { seed, rounds: 0, items: [] }; while (i.rounds < rounds) i = earn(i).island; return i; };

describe('land from the shop', () => {
  test('every plot is sold once, is no thing to put down, and cannot be given away', () => {
    for (const { id, name } of PLOTS) {
      const g = goodOf(id);
      expect(good$(g).name).toBe(name); expect(plotOf(g)?.id).toBe(id);
      expect(FOR_SALE).toContain(g); expect(priceOf(g)).toBeGreaterThan(500);
      expect(stands(g)).toBe(false); expect(payment(g)).toBeUndefined();
    }
    expect(plotOf('theme_sea')).toBeUndefined();
  });
  test('belongs to whoever has the receipt, and all of it to the dream island', () => {
    expect(plotsIn({})).toBe(0); expect(plotsIn(buy('meadow'))).toBe(bitOf('meadow')); expect(plotsIn(buy('beach', 'isle'))).toBe(bitOf('beach') | bitOf('isle')); expect(plotsIn({}, true)).toBe(7);
    expect(landFor(200, {})).toBe(landOf(0, 200)); expect(plotsOf(landFor(200, buy('isle')))).toBe(bitOf('isle'));
    expect(withPlot(landOf(0, 200), 'beach')).toBe(landOf(0, 200, bitOf('beach')));
  });
  test('things may stand there only once it is bought, and not in its large thing', () => {
    PLOTS.forEach((p, i) => {
      const sea = { land: landOf(0, 60), items: [], placed: [] }, mine = { ...sea, land: landOf(0, 60, 1 << i) }, at = nearest({ x: p.x, z: p.z, r: 0 }, (q) => !whyNot('tub', q, mine))!;
      expect(Math.hypot(at.x - p.x, at.z - p.z)).toBeLessThan(2.5);
      if (inland(sea.land, at.x, at.z) < 0) expect(whyNot('tub', at, sea)).toBeTruthy();
      expect(whyNot('tub', { x: p.mark.x, z: p.mark.z, r: 0 }, mine)).toMatch(p.mark.name);
      expect(inland(mine.land, p.mark.x, p.mark.z)).toBeGreaterThan(1); expect(height(mine.land, p.mark.x, p.mark.z)).toBeGreaterThan(0.2);
    });
  });
  test('what stands there is hidden while the land is not, and comes back with it', () => {
    const { items, seed, rounds } = grow(12), p = PLOTS[2]!, here = put({}, 'put:tub0', { g: 'tub', x: p.x, z: p.z, r: 0 }, 5), save = { ...empty(), items, seed, rounds };
    const have = put(here, 'buy:t', { g: 'tub', p: 1 }, 4);
    expect(decorator()({ ...save, things: have }).placed.length).toBe(0);
    expect(decorator()({ ...save, things: { ...have, ...buy('isle') } }).placed.length).toBe(1);
  });
  test('nothing that rounds bring ever lands on a plot', () => {
    const { items } = grow(130);
    for (const it of items) for (const p of PLOTS) if (it.size) expect(inland(landOf(0, 130), it.x, it.z), p.id).toBeGreaterThan(0);
  });
  test('its flowers and shells lie on dry ground, away from the large thing', () => {
    PLOTS.forEach((p, i) => {
      const all = [...sown(i).values()].flat(), land = landOf(0, 0, 1 << i);
      expect(all.length).toBeGreaterThan(60);
      for (const b of all) { expect(inland(land, b.x, b.z)).toBeGreaterThan(0.25); expect(Math.hypot(b.x - p.mark.x, b.z - p.mark.z)).toBeGreaterThan(p.mark.r); }
      expect(sown(i).get('palm')?.length ?? sown(i).get('trumpet')?.length).toBeGreaterThan(0);
    });
    const { STONES } = plan(0);
    expect(STONES.length).toBeGreaterThan(2);
    STONES.slice(1).forEach((s, i) => expect(Math.hypot(s.x - STONES[i]!.x, s.z - STONES[i]!.z)).toBeLessThan(1.3));
  });
  test('the collection knows them, and a saved island keeps them', () => {
    const save = { ...empty(), things: buy('beach') }, page = collection(save, Date.now(), undefined).filter((p) => p.good && plotOf(p.good));
    expect(page.map((p) => p.have)).toEqual([true, false, false]);
    expect(plotsIn(parse(JSON.stringify(save)).things)).toBe(1);
  });
});
