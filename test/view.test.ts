import { describe, expect, it } from 'vitest';
import { toUnit } from '../src/geo';
import { borderPoints, covers, cruise, fitDistance, dotScale, flatRing, flightAt, flightSeconds, insideFrame, isFacing, nearestLon, pickDot, spring, windowAround } from '../src/globe/view';

describe('spring', () => {
  const run = (hz: number, seconds: number) => {
    let s = { value: 0, velocity: 0 };
    for (let i = 0; i < hz * seconds; i++) s = spring(s, 100, 5, 1 / hz);
    return s.value;
  };
  it('settles on the target without passing it', () => {
    let s = { value: 0, velocity: 0 };
    for (let i = 0; i < 240; i++) {
      s = spring(s, 100, 5, 1 / 60);
      expect(s.value).toBeLessThanOrEqual(100.0001);
    }
    expect(s.value).toBeCloseTo(100, 1);
  });
  it('moves the same at 30, 60 and 120 frames a second', () => {
    expect(run(30, 0.5)).toBeCloseTo(run(120, 0.5), 4);
    expect(run(60, 0.5)).toBeCloseTo(run(120, 0.5), 4);
  });
});

describe('nearestLon', () => {
  it('turns the short way round', () => {
    expect(nearestLon(170, -170)).toBe(190);
    expect(nearestLon(-170, 170)).toBe(-190);
    expect(nearestLon(10, 40)).toBe(40);
    expect(nearestLon(730, 5)).toBe(725);
  });
});

describe('fitDistance', () => {
  it('keeps the whole globe inside a wide or a narrow frame', () => {
    for (const [w, h] of [[880, 800], [375, 360], [300, 700]] as const) {
      const distance = fitDistance(30, w, h, 0.9);
      const halfAngle = Math.asin(1 / distance);
      const radiusPx = (Math.tan(halfAngle) / Math.tan((15 * Math.PI) / 180)) * (h / 2);
      expect(radiusPx).toBeCloseTo((Math.min(w, h) / 2) * 0.9, 3);
    }
  });
});

describe('isFacing', () => {
  it('sees the near side and not the far side or beyond the horizon', () => {
    const camera = toUnit(100, 10);
    expect(isFacing(toUnit(100, 10), camera, 4)).toBe(true);
    expect(isFacing(toUnit(-80, -10), camera, 4)).toBe(false);
    expect(isFacing(toUnit(185, 10), camera, 4)).toBe(false);
  });
  it('can also leave out points close to the horizon, for labels', () => {
    const camera = toUnit(100, 10);
    expect(isFacing(toUnit(170, 10), camera, 4)).toBe(true);
    expect(isFacing(toUnit(170, 10), camera, 4, 0.2)).toBe(false);
  });
});

describe('pickDot', () => {
  const dots = [
    { x: 100, y: 100, radius: 20 },
    { x: 105, y: 100, radius: 3 },
    { x: 200, y: 100, radius: 3 },
  ];
  it('takes the small dot lying on top of a large one', () => expect(pickDot(dots, 106, 100, 10)).toBe(1));
  it('takes the large dot where nothing covers it', () => expect(pickDot(dots, 88, 100, 10)).toBe(0));
  it('accepts a near miss', () => expect(pickDot(dots, 209, 100, 10)).toBe(2));
  it('ignores empty sea', () => expect(pickDot(dots, 150, 180, 10)).toBe(-1));
});

describe('insideFrame', () => {
  it('keeps a label inside the frame', () => {
    expect(insideFrame(20, 300, 900)).toBe(158);
    expect(insideFrame(890, 300, 900)).toBe(742);
    expect(insideFrame(450, 300, 900)).toBe(450);
  });
  it('keeps clear of a panel on the left', () => expect(insideFrame(430, 300, 1360, 416)).toBe(574));
  it('centres a label wider than the frame', () => expect(insideFrame(20, 400, 375)).toBe(187.5));
});

describe('borderPoints', () => {
  it('splits a long edge so it follows the globe', () => {
    const line = borderPoints([[-120, 49], [-95, 49]], 2);
    expect(line.length).toBeGreaterThan(20);
    expect(line.every(([, lat]) => lat === 49)).toBe(true);
    expect(line[0]).toEqual([-120, 49]);
  });
  it('drops the artificial cut at the edge of the flat map', () => {
    expect(borderPoints([[180, 65], [180, 69]], 2)).toEqual([]);
    expect(borderPoints([[-180, -84], [-180, -89.9]], 2)).toEqual([]);
    expect(borderPoints([[-180, -89.999], [180, -89.999]], 2)).toEqual([]);
  });
  it('crosses the date line the short way instead of going round the world', () => {
    const line = borderPoints([[179.5, -16], [-179.5, -16.2]], 2);
    expect(line).toHaveLength(2);
    const [a, b] = line.map(([lon, lat]) => toUnit(lon, lat));
    expect(Math.hypot(a![0] - b![0], a![1] - b![1], a![2] - b![2])).toBeLessThan(0.03);
  });
});

describe('flatRing', () => {
  it('leaves an ordinary outline alone', () => {
    const ring = [[10, 10], [20, 10], [20, 20], [10, 10]] as const;
    expect(flatRing(ring)).toEqual(ring);
  });
  it('keeps an outline across the date line in one piece', () => {
    const lons = flatRing([[178, 65], [-178, 65], [-178, 68], [178, 68], [178, 65]]).map(([lon]) => lon);
    expect(Math.max(...lons) - Math.min(...lons)).toBe(4);
  });
  it('closes an outline that goes round the south pole along the bottom of the map', () => {
    const ring = flatRing([[-120, -70], [0, -72], [120, -68], [-120, -70]]);
    expect(ring.slice(-2)).toEqual([[240, -90], [-120, -90]]);
  });
});

describe('flightAt', () => {
  const from = { lon: 100, lat: 10, level: -1 };
  const to = { lon: 190, lat: 40, level: -0.7 };
  const speed = (t: number) => (flightAt(from, to, t + 0.001).lon - flightAt(from, to, t).lon) / 0.001;
  it('starts and ends exactly on the two views', () => {
    expect(flightAt(from, to, 0)).toEqual(from);
    expect(flightAt(from, to, 1)).toEqual(to);
  });
  it('sets off and lands gently', () => {
    expect(speed(0)).toBeLessThan(1);
    expect(speed(0.998)).toBeLessThan(1);
    expect(speed(0.5)).toBeGreaterThan(100);
  });
  it('rises in the middle of a long trip and stays low on a short one', () => {
    expect(flightAt(from, to, 0.5).level).toBeGreaterThan(-0.5);
    expect(flightAt(from, { ...from, lon: 101 }, 0.5).level).toBeLessThan(-0.95);
  });
  it('never backs away further than the whole globe', () => {
    const wide = { lon: 0, lat: 0, level: 0 };
    expect(flightAt(wide, { ...wide, lon: 170 }, 0.5).level).toBeLessThanOrEqual(0);
  });
  it('takes longer for a longer trip, within reason', () => {
    expect(flightSeconds(from, to)).toBeGreaterThan(flightSeconds(from, { ...from, lon: 101 }));
    expect(flightSeconds({ lon: 0, lat: -80, level: 0 }, { lon: 180, lat: 80, level: 0 })).toBeLessThan(2.6);
  });
});

it('draws smaller dots on a smaller globe', () => {
  expect(dotScale(360)).toBe(1);
  expect(dotScale(165)).toBeLessThan(0.75);
  expect(dotScale(40)).toBeGreaterThanOrEqual(0.6);
});

describe('cruise', () => {
  it('runs from start to end at a steady speed, with soft ends', () => {
    expect(cruise(0)).toBe(0);
    expect(cruise(1)).toBeCloseTo(1, 9);
    expect(cruise(0.5)).toBeCloseTo(0.5, 9);
    const speed = (t: number) => (cruise(t + 1e-4) - cruise(t)) / 1e-4;
    expect(speed(0)).toBeLessThan(0.05);
    expect(speed(0.3)).toBeCloseTo(speed(0.7), 3);
    expect(speed(0.5)).toBeLessThan(1.3);
  });
});

describe('a long trip between two close views', () => {
  it('rises until both places are in sight, so the ground does not rush past', () => {
    const from = { lon: 140, lat: 36, level: -3 };
    const to = { lon: 290, lat: -20, level: -3 };
    expect(flightAt(from, to, 0.5).level).toBeGreaterThan(-0.4);
  });
  it('takes longer when it also has to come much closer', () => {
    const from = { lon: 100, lat: 13, level: 0 };
    expect(flightSeconds(from, { ...from, level: -3 })).toBeGreaterThan(flightSeconds(from, { ...from, level: -1 }));
  });
});

describe('detailed part of the map', () => {
  it('is wider in degrees towards the poles, where meridians come together', () => {
    const equator = windowAround(100, 0, 10, 10, 1);
    const north = windowAround(100, 60, 10, 10, 1);
    expect(equator.width).toBeCloseTo(10, 0);
    expect(north.width).toBeGreaterThan(19);
    expect(north.height).toBeCloseTo(10, 6);
  });
  it('stays on the map', () => {
    const top = windowAround(0, 84, 30, 30, 1);
    expect(top.south + top.height).toBeLessThanOrEqual(90);
    expect(top.width).toBeLessThanOrEqual(360);
  });
  it('covers a smaller view inside it, also across 180 degrees', () => {
    const big = windowAround(179, 0, 20, 20, 1);
    expect(covers(big, windowAround(-178, 2, 8, 8, 1))).toBe(true);
    expect(covers(big, windowAround(-168, 2, 8, 8, 1))).toBe(false);
    expect(covers(big, windowAround(179, 9, 8, 8, 1))).toBe(false);
  });
});
