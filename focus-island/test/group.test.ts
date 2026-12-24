import { describe, expect, test } from 'vitest';
import { ago, came, codeOf, doingNow, minutesOn, pretty, ranked, seated, ticking, type Mate } from '../src/group';

const now = Date.UTC(2026, 11, 24, 5), day = '2026-12-24', MIN = 60_000;
const mate = (id: string, more: Partial<Mate> = {}): Mate => ({ id, name: id, species: 'cat', doing: 'off', since: 0, until: 0, seen: now, days: {}, ...more });

describe('codes', () => {
  test('are read however they were typed', () => {
    expect(codeOf(' ab2d-ef3h ')).toBe('AB2DEF3H');
    expect(pretty('AB2DEF3H')).toBe('AB2D-EF3H');
    for (const bad of ['', 'AB2D', 'AB2DEF3HJ', 'AB2DEF0H', 'AB2DEFIH']) expect(codeOf(bad)).toBe('');
  });
});
describe('minutes', () => {
  const busy = mate('a', { doing: 'focus', since: now - 10 * MIN, until: now + 15 * MIN, days: { [day]: 50, '2026-12-23': 20 } });
  test('count the round that is running, on today only', () => {
    expect(minutesOn(busy, day, day, now)).toBe(60);
    expect(minutesOn(busy, '2026-12-23', day, now)).toBe(20);
  });
  test('stop when the round is over, even if its page was closed', () => {
    expect(minutesOn(busy, day, day, now + 3 * 60 * MIN)).toBe(75);
    expect(doingNow(busy, now + 3 * 60 * MIN)).toBe('off');
    expect(minutesOn(mate('r', { doing: 'rest', since: now - 5 * MIN, until: now + MIN }), day, day, now)).toBe(0);
  });
  test('rank by time, and share a place when equal', () => {
    const days = ['2026-12-23', day], list = ranked([mate('x'), busy, mate('y', { days: { [day]: 80 } }), mate('z', { days: { [day]: 100 } })], days, now);
    expect(list.map((p) => [p.mate.id, p.minutes, p.place])).toEqual([['z', 100, 1], ['a', 80, 2], ['y', 80, 2], ['x', 0, 0]]);
  });
  test('whoever is reading sits in front', () => {
    const rest = mate('r', { doing: 'rest', since: now, until: now + MIN });
    expect(seated([mate('x', { days: { [day]: 300 } }), rest, busy], day, now).map((m) => m.id)).toEqual(['a', 'r', 'x']);
  });
});
test('small words', () => {
  expect([came(0, 60), came(59, 60), came(60, 60)]).toEqual([0, 1, 2]);
  expect([ticking(0), ticking(62 + 5 / 60), ticking(600)]).toEqual(['0:00:00', '1:02:05', '10:00:00']);
  expect([ago(now, now), ago(now - 5 * MIN, now), ago(now - 125 * MIN, now), ago(now - 3 * 1440 * MIN, now)]).toEqual(['เมื่อกี้', '5 นาทีที่แล้ว', '2 ชม.ที่แล้ว', '3 วันที่แล้ว']);
});
