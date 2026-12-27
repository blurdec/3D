import { describe, expect, it } from 'vitest';
import { pins } from '../src/bulletin';
import { ahead, bury, JAR, jars, reach, ripe, toss, unseal, waiting } from '../src/capsule';
import { earn, UNLOCKS } from '../src/island';
import { issue, monday, weeksOf } from '../src/news';
import { before, endOf, stops, thingsAt } from '../src/past';
import { cozyOf, settleIn, shut } from '../src/rooms';
import { empty, type Save } from '../src/save';
import { put } from '../src/things';

const at = (month: number, day: number, h = 10): number => new Date(2026, month - 1, day, h).getTime();
/** An island whose rounds ended at these moments. */
function lived(ends: readonly number[], min = 25, more: Partial<Save> = {}): Save {
  let s: Save = { ...empty(), seed: 7 };
  for (const t of ends) { const { island } = earn(s); s = { ...s, ...island, log: [...s.log, { at: t, min, sub: '' }] }; }
  return { ...s, ...more };
}

describe('newspaper', () => {
  const ends = [at(6, 1), at(6, 1, 11), at(6, 2), at(6, 3), at(6, 4), at(6, 5), at(6, 16), at(6, 24)], s = lived(ends); // 1 June 2026 is a Monday
  it('comes out on the Monday after a week that had a round', () => {
    expect(weeksOf(s, at(6, 7))).toEqual([]);
    expect(weeksOf(s, at(6, 8, 0)).map((d) => d.getDate())).toEqual([1]);
    expect(weeksOf(s, at(6, 25)).map((d) => d.getDate())).toEqual([1, 15]);
    expect(monday(at(6, 7, 23)).getDate()).toBe(1);
  });
  it('counts only its own week', () => {
    const one = issue(s, 1, at(6, 25))!;
    expect([one.minutes, one.rounds, one.days.length, one.from.getDate(), one.to.getDate()]).toEqual([150, 6, 7, 1, 7]);
    expect(one.grew.reduce((n, [, k]) => n + k, 0)).toBe(6);
    expect(issue(s, 2, at(6, 25))!.rounds).toBe(1);
    expect(issue(s, 3, at(6, 25))).toBeUndefined();
  });
  it('leads with what was opened that week', () => {
    const one = issue(s, 1, at(6, 25))!;
    expect(one.lead).toMatchObject({ art: 'mark:house' });
    expect(one.also.some((x) => x.art.startsWith('mark:') && x.title === one.lead.title)).toBe(false);
    expect(issue(s, 2, at(6, 25))!.also.every((x) => !x.art.startsWith('mark:'))).toBe(true);
  });
  it('an old issue says the same later on', () => {
    const more = lived([...ends, at(7, 6), at(7, 7)]);
    expect(issue(more, 1, at(8, 20))).toEqual(issue(s, 1, at(6, 25)));
  });
  it('a quiet week still has a front page', () => {
    const q = issue(lived([at(6, 1)]), 1, at(6, 9))!;
    expect(q.lead.title.length).toBeGreaterThan(5); expect(q.quote.length).toBeGreaterThan(5);
  });
  it('knows about a purchase, and about rounds from before the times were kept', () => {
    const t = put(s.things, 'buy:x', { g: 'swing', p: 60 }, at(6, 3));
    const one = issue({ ...s, things: t }, 1, at(6, 25))!;
    expect([one.lead, ...one.also].some((x) => x.art === 'good:swing')).toBe(true);
    expect(issue({ ...s, rounds: s.rounds + 30 }, 1, at(6, 25))!.lead.art).not.toBe('mark:house');
  });
});

describe('time capsule', () => {
  const now = at(6, 10);
  it('stays shut until its day, and opens then', () => {
    const t = bury({}, 'a', '  ถึงเราในอนาคต ', '2026-07-01', now)!;
    expect(jars(t)).toEqual([{ id: 'a', text: 'ถึงเราในอนาคต', at: now, to: '2026-07-01' }]);
    expect(unseal(t, 'a', at(6, 30, 23))).toBeUndefined(); expect(waiting(t, at(6, 30, 23))).toEqual([]);
    expect(waiting(t, at(7, 1, 0)).length).toBe(1);
    const open = unseal(t, 'a', at(7, 1, 0))!;
    expect(jars(open)[0]!.seen).toBe(at(7, 1, 0)); expect(waiting(open, at(7, 2))).toEqual([]);
    expect(unseal(open, 'a', at(7, 3))).toBe(open);
    expect(jars(toss(open, 'a', at(7, 4)))).toEqual([]);
  });
  it('refuses today, the past, a day that is too far, and nothing at all', () => {
    for (const [text, to] of [['x', '2026-06-10'], ['x', '2026-06-01'], ['x', '2037-01-01'], ['   ', '2026-07-01'], ['x', 'soon']] as const) expect(bury({}, 'a', text, to, now)).toBeUndefined();
    expect(reach(now)).toEqual(['2026-06-11', '2036-06-10']);
  });
  it('some months ahead never skips a short month', () => {
    expect(ahead(at(1, 31), 1)).toBe('2026-02-28'); expect(ahead(at(12, 15), 3)).toBe('2027-03-15'); expect(ahead(now, 12)).toBe('2027-06-10');
  });
  it('a long note still fits, and there is a limit', () => {
    let t = bury({}, 'a', '😀'.repeat(900), '2026-07-01', now)!;
    expect(jars(t)[0]!.text.length).toBeLessThanOrEqual(JAR.text);
    expect(bury({}, 'b', '"\\\n'.repeat(800), '2026-07-01', now)).toBeDefined();
    for (let i = 0; i < JAR.count - 1; i++) t = bury(t, `n${i}`, 'x', '2026-07-01', now)!;
    expect(bury(t, 'over', 'x', '2026-07-01', now)).toBeUndefined();
  });
  it('one that is damaged is left out', () => { expect(jars(put(put({}, 'jar:x', { m: 5 }, 1), 'jar:y', 'no', 1))).toEqual([]); expect(ripe({ id: 'a', text: '', at: 0, to: '2026-06-10' }, now)).toBe(true); });
});

describe('the island as it was', () => {
  const ends = Array.from({ length: 45 }, (_, i) => at(5, 1) + i * 86_400_000), s = lived(ends);
  it('has what it had after that round', () => {
    const p = before(s, 20);
    expect([p.rounds, p.items.length, p.log.length]).toEqual([20, 20, 20]);
    expect(p.items).toEqual(s.items.slice(0, 20)); expect(before(s, 45)).toBe(s); expect(before(s, 0).items).toEqual([]);
    expect(endOf(s, 20)).toBe(ends[19]);
  });
  it('does not have what came later', () => {
    const t = put(put(s.things, 'buy:a', { g: 'swing', p: 1 }, ends[10]! + 5), 'buy:b', { g: 'swing', p: 1 }, ends[30]!);
    expect(Object.keys(before({ ...s, things: t }, 20).things)).toEqual(['buy:a']); expect(Object.keys(thingsAt(t, ends[44]!))).toEqual(['buy:a', 'buy:b']);
  });
  it('works with rounds that have no date', () => { const old = { ...s, rounds: 45, log: s.log.slice(30) }; expect(before(old, 20).log).toEqual([]); expect(before(old, 40).log.length).toBe(10); expect(endOf(old, 20)).toBeUndefined(); });
  it('stops at everything that was opened, from the start to today', () => {
    const all = stops(260); expect(all[0]).toBe(0); expect(all.at(-1)).toBe(260);
    for (const u of UNLOCKS) expect(all).toContain(u.at);
    expect(all).toEqual([...new Set(all)].sort((a, b) => a - b)); expect(stops(0)).toEqual([0]);
  });
});

describe('the secret island', () => {
  it('comes out of the mist after fifty hours, however long the rounds were', () => {
    const few = lived([at(5, 1)], 60), many = lived(Array.from({ length: 50 }, (_, i) => at(5, 1) + i * 86_400_000), 60);
    expect(shut(few, { room: 'secret' })).toEqual({ hours: 49 }); expect(shut(many, { room: 'secret' })).toBeUndefined();
    expect(cozyOf({ ...many, things: settleIn({}, { room: 'secret' }, 5) })).toEqual({ room: 'secret' });
    expect(cozyOf({ ...few, things: settleIn({}, { room: 'secret' }, 5) })).toBeUndefined();
  });
});

describe('the board in the town hall', () => {
  const day = (m: number, d: number): string => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const quiet = { fresh: false, notices: [] };
  it('says only what is true on an ordinary day: the weather', () => {
    const board = pins(empty(), at(6, 24), quiet).filter((p) => !p.body.startsWith('เริ่ม'));
    expect(board).toHaveLength(1);
    expect(board[0]!.sky).toBeDefined();
    expect(board[0]!.opens).toBeUndefined();
  });
  it('points at the paper, a capsule that is due and the next exam', () => {
    let things = put(empty().things, 'jar:a', { m: 'สวัสดี', at: at(5, 1), to: day(6, 20) }, at(5, 1));
    things = put(things, 'jar:b', { m: 'ยังไม่ถึงเวลา', at: at(5, 1), to: day(9, 1) }, at(5, 1));
    things = put(things, 'exam:old', { n: 'สอบเก่า', d: day(6, 1) }, at(5, 1));
    things = put(things, 'exam:next', { n: 'สอบชีวะ', d: day(6, 29) }, at(5, 1));
    const board = pins({ ...empty(), things }, at(6, 24), { ...quiet, fresh: true });
    expect(board.map((p) => p.opens).filter(Boolean)).toEqual(['paper', 'capsule', 'plan']);
    expect(board.find((p) => p.opens === 'capsule')!.body).toContain('1 ใบ');
    expect(board.find((p) => p.opens === 'plan')!.title).toBe('สอบชีวะ');
  });
  it('puts an announcement up on its first day and takes it down after its last', () => {
    const notices = [{ from: day(6, 10), to: day(6, 12), title: 'ทดสอบ', body: 'ประกาศ' }];
    const up = (d: number, h = 10): boolean => pins(empty(), at(6, d, h), { fresh: false, notices }).some((p) => p.title === 'ทดสอบ');
    expect([up(9, 23), up(10, 0), up(12, 23), up(13, 0)]).toEqual([false, true, true, false]);
  });
});
