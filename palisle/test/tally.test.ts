import { describe, expect, test } from 'vitest';
import { answered, dayState, overall, PARTS, readIncident, stateOf, type Found, type Health, type Part } from '../src/health';
import { arrive, NOBODY, readCounts, readSaid, share, sums, waitOf, weekOf } from '../src/tally';

describe('counting without knowing who', () => {
  test('a new browser is new once, and counts once for its day, week and month', () => {
    const a = arrive(NOBODY, '2026-12-30', false); expect(a.say).toEqual(['day', 'week', 'month', 'new']);
    expect(arrive(a.said, '2026-12-30', true).say).toEqual([]);
    const b = arrive(a.said, '2026-12-31', true); expect(b.say).toEqual(['day']);
    // The same week, but another month.
    const c = arrive(b.said, '2027-01-01', true); expect(c.say).toEqual(['day', 'month']);
    expect(arrive(c.said, '2027-01-04', true).say).toEqual(['day', 'week']);
  });
  test('whoever was here before we counted is not new', () => expect(arrive(NOBODY, '2026-12-30', true).say).toEqual(['day', 'week', 'month']));
  test('weeks begin on Monday', () => expect(['2026-12-28', '2027-01-03', '2027-01-04'].map(weekOf)).toEqual(['2026-12-28', '2026-12-28', '2027-01-04']));
  test('only known names and sensible numbers are taken', () => {
    expect(readCounts({ day: 1, 'round:min': 5000, 'use:shop': 9, 'use:secret': 1, constructor: 1, week: 0, month: 1.5, new: '1' })).toEqual([['day', 1], ['round:min', 720], ['use:shop', 1]]);
    for (const v of [null, [], 'x', 5]) expect(readCounts(v)).toEqual([]);
    expect(readSaid({ day: 5, names: ['day', 'x', 3] })).toEqual({ ...NOBODY, names: ['day'] });
  });
  test('how long loading took', () => expect([0.5, 2, 5, 60].map(waitOf)).toEqual(['quick', 'fair', 'slow', 'long']));
  test('the office adds up its days', () => {
    const s = sums([{ day: '2026-11-30', name: 'month', n: 9 }, { day: '2026-12-01', name: 'month', n: 2 }, { day: '2026-12-01', name: 'day', n: 2 }, { day: '2026-12-01', name: 'new', n: 1 }, { day: '2026-12-02', name: 'day', n: 3 }, { day: '2026-12-02', name: 'use:shop', n: 2 }, { day: '2020-01-01', name: 'day', n: 99 }], ['2026-11-30', '2026-12-01', '2026-12-02']);
    expect(s).toMatchObject({ today: 3, month: 2, visits: 5, fresh: 1, back: 4, uses: [['shop', 2]] });
    expect([share(1, 3), share(5, 4), share(1, 0)]).toEqual([33, 100, undefined]);
  });
});

describe('whether the site works', () => {
  const now = Date.UTC(2026, 11, 26, 12), h = (last: Partial<Record<Part, Found>> = {}, more: Partial<Health> = {}): Health => ({ now, off: [], incidents: [], parts: (Object.keys(PARTS) as Part[]).map((part) => ({ part, at: now - 60_000, last: last[part] ?? 'ok', days: [] })), ...more });
  test('is only fine when every part answered lately', () => {
    expect(overall(h())).toBe('ok'); expect(overall(h({ data: 'slow' }))).toBe('slow'); expect(overall(h({ data: 'slow', bell: 'bad' }))).toBe('bad');
    expect(overall(h({}, { parts: [] }))).toBe('unknown'); expect(overall({ ...h(), now: now + 3_600_000 })).toBe('unknown');
  });
  test('something closed on purpose is no trouble, and something we wrote about is', () => {
    const closed = h({ login: 'bad' }, { off: ['login'] }); expect(stateOf(closed, 'login')).toBe('off'); expect(overall(closed)).toBe('ok');
    const i = { id: 'a', title: 'x', body: 'y', part: '' as const, began: now }; expect(overall(h({}, { incidents: [i] }))).toBe('bad'); expect(overall(h({}, { incidents: [{ ...i, ended: now }] }))).toBe('ok');
  });
  test('days and shares are never made nicer than they were', () => {
    const d = (ok: number, slow: number, bad: number) => ({ day: '', ok, slow, bad });
    expect([undefined, d(0, 0, 0), d(288, 0, 0), d(287, 0, 1), d(200, 80, 0), d(100, 0, 20)].map(dayState)).toEqual(['unknown', 'unknown', 'ok', 'slow', 'slow', 'bad']);
    expect(answered([d(99_999, 0, 1)])).toBe(99.99); expect(answered([])).toBeUndefined();
  });
  test('an incident needs words and times in order', () => {
    const good = { title: 'ล่ม', body: 'กำลังแก้', part: 'data', began: now - 1000 };
    expect(readIncident(good, now)).toEqual(good); expect(readIncident({ ...good, part: 'x' }, now)?.part).toBe('');
    for (const bad of [{ title: '' }, { began: 'x' }, { ended: now - 5000 }, { began: now + 3_600_000 }]) expect(readIncident({ ...good, ...bad }, now)).toBeUndefined();
  });
});

test('counts, for each day, how many started the clock and how far they got', () => {
  expect(readCounts({ focus: 5 })).toEqual([['focus', 1]]);
  const s = sums([{ day: '2026-12-01', name: 'day', n: 9 }, { day: '2026-12-01', name: 'focus', n: 4 }, { day: '2026-12-01', name: 'round:done', n: 6 }, { day: '2026-12-01', name: 'round:min', n: 150 }], ['2026-11-30', '2026-12-01']);
  expect(s.days).toEqual([{ day: '2026-11-30', n: 0, fresh: 0, focus: 0, done: 0, min: 0 }, { day: '2026-12-01', n: 9, fresh: 0, focus: 4, done: 6, min: 150 }]);
  expect(s.focused).toBe(4);
});
