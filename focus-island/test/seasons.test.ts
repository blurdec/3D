import { readdirSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { festoon, whyNot, type Placed } from '../src/build';
import { isCloth } from '../src/clothes';
import { priceOf } from '../src/economy';
import { good$, GOODS, isGood, stands, type GoodId } from '../src/goods';
import { owned, purse } from '../src/purse';
import { empty, type Save } from '../src/save';
import config from '../src/seasons.json';
import { calendar, collect, coming, current, daysLeft, decorate, decorates, FEST_IDS, FESTIVALS, festive, gotten, greet, greeted, oddsFor, path } from '../src/seasons';
import { put, type Things } from '../src/things';
import { airAt, isKind, keepSky, kindAt, skyOf, usual } from '../src/weather';
import { stageAt } from '../src/world/layout';

const at = (y: number, m: number, d: number, h = 12): number => new Date(y, m - 1, d, h).getTime();
const read = (...rounds: [at: number, min: number][]): Save => ({ ...empty(), log: rounds.map(([t, min]) => ({ at: t, min, sub: '' })) as Save['log'] });

describe('the file of festivals', () => {
  test('names only things that exist, are for sale all year, and have a shape', () => {
    const files = new Set(readdirSync(new URL('../src/assets/3d/festive', import.meta.url)));
    for (const id of FEST_IDS) {
      const f = FESTIVALS[id];
      expect(f.name && f.say).toBeTruthy(); expect(isCloth(f.hat)).toBe(true); expect(f.gifts).toContain(`wear_${f.hat}`);
      expect(f.gifts.length).toBeLessThanOrEqual(config.steps.length);
      for (const g of [...f.gifts, ...f.show]) { expect(isGood(g)).toBe(true); expect(festive(g)).toBe(true); expect(priceOf(g)).toBeGreaterThan(0); }
      for (const g of f.show) expect(stands(g)).toBe(true);
      expect(!f.falls || !!f.tones?.length).toBe(true);
    }
    const feast = (Object.keys(GOODS) as GoodId[]).filter((g) => good$(g).shelf === 'feast');
    expect(files.size).toBe(feast.length + 1);
    for (const g of feast) { expect(files).toContain(`fe_${g}.glb`); expect(FEST_IDS.some((id) => FESTIVALS[id].gifts.includes(g))).toBe(true); }
    expect([...config.steps].sort((a, b) => a - b)).toEqual(config.steps);
  });
  test('every month has odds that leave room for sunshine', () => {
    const all = [...config.weather.months, ...FEST_IDS.flatMap((id) => (FESTIVALS[id].weather ? [FESTIVALS[id].weather!] : []))];
    expect(config.weather.months).toHaveLength(12);
    for (const o of all) { expect(o).toHaveLength(3); expect(Math.min(...o)).toBeGreaterThanOrEqual(0); expect(o.reduce((a, b) => a! + b!, 0)).toBeLessThanOrEqual(80); }
  });
});

describe('when a festival is on', () => {
  const on = (t: number, born?: string): string[] => current(t, born).map((f) => f.id);
  test('from its first morning to its last evening', () => {
    expect(on(at(2026, 12, 9, 23))).toEqual([]);
    expect(on(at(2026, 12, 10, 0))).toEqual(['christmas']);
    expect(on(at(2026, 12, 30, 23))).toEqual(['christmas']);
    expect(on(at(2026, 12, 31, 0))).toEqual(['newyear']);
  });
  test('new year goes on into the next year, and is still the same one', () => {
    const [a] = current(at(2026, 12, 31)), [b] = current(at(2027, 1, 7, 23));
    expect(a).toEqual(b); expect(a!.year).toBe(2026); expect(on(at(2027, 1, 8, 0))).toEqual([]);
    expect([daysLeft(a!, at(2026, 12, 31)), daysLeft(a!, at(2027, 1, 7, 23))]).toEqual([8, 1]);
  });
  test('one that follows the moon is on only in years whose day is written down', () => {
    expect(on(at(2026, 11, 24))).toEqual(['loykrathong']); expect(on(at(2027, 11, 13))).toEqual(['loykrathong']); expect(on(at(2027, 11, 14))).toEqual(['loykrathong']);
    expect(on(at(2035, 11, 15))).toEqual([]);
  });
  test('a birthday lasts a week and comes first', () => {
    expect(on(at(2026, 12, 20), '12-20')).toEqual(['birthday', 'christmas']); expect(on(at(2026, 12, 26, 23), '12-20')).toEqual(['birthday', 'christmas']); expect(on(at(2026, 12, 27), '12-20')).toEqual(['christmas']);
    expect(on(at(2027, 1, 2), '12-28')).toEqual(['birthday', 'newyear']);
    expect(on(at(2027, 2, 28), '02-29')).toEqual(['birthday']); expect(on(at(2028, 2, 29), '02-29')).toEqual(['birthday']);
  });
  test('the next ones come in order', () => {
    expect(coming(at(2026, 12, 25), undefined, 3).map((f) => f.id)).toEqual(['newyear', 'valentine', 'spring']);
    const all = calendar(at(2026, 6, 1)); for (let i = 1; i < all.length; i++) expect(all[i]!.from).toBeGreaterThanOrEqual(all[i - 1]!.from);
  });
});

describe('what a festival gives', () => {
  const [xmas] = current(at(2026, 12, 25));
  test('only minutes inside it count', () => {
    const s = read([at(2026, 12, 9), 200], [at(2026, 12, 11), 25], [at(2026, 12, 12), 30], [at(2027, 1, 2), 90]), p = path(xmas!, s);
    expect(p.minutes).toBe(55); expect(p.gifts.map((g) => g.at !== undefined)).toEqual([true, false, false, false, false]); expect(p.gifts[0]!.at).toBe(at(2026, 12, 11));
  });
  test('each gift is written down once, belongs to someone, and costs nothing', () => {
    const s = read([at(2026, 12, 11), 25], [at(2026, 12, 12), 40]), now = at(2026, 12, 12, 13), one = collect(s, now)!;
    expect(one.got.map((g) => g.good)).toEqual(['candycane', 'wear_santa']);
    const after = { ...s, things: one.things };
    expect(collect(after, now)).toBeUndefined();
    expect([owned(one.things).get('candycane'), owned(one.things).get('wear_santa'), owned(one.things).get('xmastree')]).toEqual([1, 1, undefined]);
    expect(purse(after, now).left).toBe(purse(s, now).left);
    expect(path(xmas!, { ...after, log: [] }).gifts.filter((g) => g.at)).toHaveLength(2);
  });
  test('next year brings another one', () => {
    const s = read([at(2026, 12, 11), 25], [at(2027, 12, 11), 25]), a = collect(s, at(2026, 12, 12))!, b = collect({ ...s, things: a.things }, at(2027, 12, 12))!;
    expect(owned(b.things).get('candycane')).toBe(2); expect(gotten(b.things).map((g) => g.year)).toEqual([2026, 2027]);
  });
  test('rounds that arrive late still count for two months, and nothing before the first day', () => {
    const s = read([at(2026, 12, 11), 25]);
    expect(collect(s, at(2027, 1, 20))?.got).toHaveLength(1); expect(collect(s, at(2027, 4, 20))).toBeUndefined(); expect(collect(s, at(2026, 12, 1))).toBeUndefined();
  });
  test('nothing else can be claimed as a gift', () => {
    let t: Things = {}; for (const n of ['got:christmas2026:castle', 'got:christmas2026:townhall', 'got:christmas2026:wear_crown', 'got:x:xmastree']) t = put(t, n, { at: 5 }, 9);
    t = put(t, 'got:christmas2026:xmastree', 'yes', 9);
    expect(gotten(t)).toEqual([]);
  });
});

describe('what it puts on the island', () => {
  test('stands on free ground, for every festival and every size of the land', () => {
    for (const id of FEST_IDS) for (const rounds of [0, 45, 300]) {
      const scene = { stage: stageAt(rounds), items: [], placed: [] as Placed[] }, all = festoon(FESTIVALS[id].show, scene);
      expect(all).toHaveLength(FESTIVALS[id].show.length);
      all.forEach((p, i) => expect(whyNot(p.g, p, { ...scene, placed: all.filter((_, k) => k !== i) })).toBeUndefined());
    }
  });
  test('gives way to what someone put there', () => {
    const free = festoon(['xmastree'], { stage: 0, items: [], placed: [] })[0]!, mine: Placed = { id: 'a', g: 'cake', x: free.x, z: free.z, r: 0 }, moved = festoon(['xmastree'], { stage: 0, items: [], placed: [mine] })[0]!;
    expect([moved.x, moved.z]).not.toEqual([free.x, free.z]);
  });
  test('can be turned off, and says hello once', () => {
    expect(decorates({})).toBe(true); const off = decorate({}, false, 5); expect(decorates(off)).toBe(false); expect(decorates(decorate(off, true, 6))).toBe(true);
    const [f] = current(at(2026, 12, 25)); expect(greeted({}, f!)).toBe(false); expect(greeted(greet({}, f!, 5), f!)).toBe(true);
  });
});

describe('the weather', () => {
  test('is the same whenever anyone looks, and lasts for its hours', () => {
    const t = at(2026, 7, 3, 9); expect(kindAt(t)).toBe(kindAt(t + 2.9 * 3_600_000)); expect(airAt(t + 3_600_000)).toEqual(airAt(t + 3_600_000));
  });
  test('comes about as often as the file says', () => {
    for (const month of [1, 7, 12]) {
      const seen = { sunny: 0, cloudy: 0, rainy: 0, snowy: 0 }; let n = 0;
      for (let y = 2020; y < 2060; y++) for (let d = 1; d <= 28; d++) for (let h = 0; h < 24; h += 3) { seen[kindAt(at(y, month, d, h))]++; n++; }
      const [c, r, s] = usual(month - 1);
      expect(Math.abs((seen.cloudy / n) * 100 - c!)).toBeLessThan(3); expect(Math.abs((seen.rainy / n) * 100 - r!)).toBeLessThan(3); expect(Math.abs((seen.snowy / n) * 100 - s!)).toBeLessThan(3);
    }
  });
  test('never jumps, and a rainbow follows rain', () => {
    let last = airAt(at(2026, 8, 1, 0)), most = 0, bow = 0;
    for (let i = 1; i < 60 * 24 * 14; i++) { const a = airAt(at(2026, 8, 1, 0) + i * 60_000); most = Math.max(most, Math.abs(a.cloud - last.cloud), Math.abs(a.rain - last.rain), Math.abs(a.bow - last.bow)); if (a.bow > 0.5) { bow++; expect(a.rain).toBeLessThan(0.6); } last = a; }
    expect(most).toBeLessThan(0.15); expect(bow).toBeGreaterThan(0);
  });
  test('a festival has odds of its own, and someone may keep one sky', () => {
    expect(oddsFor()(at(2026, 12, 25))).toEqual(FESTIVALS.christmas.weather); expect(oddsFor()(at(2026, 6, 5))).toBeUndefined();
    expect(airAt(0, undefined, 'snowy').snow).toBe(1);
    const kept = keepSky({}, 'rainy', 5); expect([skyOf({}), skyOf(kept), skyOf(keepSky(kept, undefined, 6)), isKind('storm')]).toEqual([undefined, 'rainy', undefined, false]);
  });
});
