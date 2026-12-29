import { describe, expect, it } from 'vitest';
import news from '../help/news.json';
import { BELL_IDS, bringBack, clearAll, firstTime, isCleared, offBells, readAll, readOne, rings, turnBell, unread, type Sources } from '../src/bell';
import { readUpdate, type Update } from '../src/road';
import { put, type Things } from '../src/things';

const at = (day: string, hour = 10): number => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).getTime(), now = at('2026-12-26', 15), DAY = 86_400_000;
// Only what had come out by the test's own clock, so that writing newer news does not change what these expect.
const updates = news.flatMap((u): Update[] => { const r = readUpdate(u); return r && r.day <= '2026-12-26' ? [r] : []; });
const rounds = (n: number, last = at('2026-12-25', 20)) => Array.from({ length: n }, (_, i) => ({ at: last - (n - 1 - i) * 3 * 36e5, min: 25, sub: '' }));
const from = (more: Partial<Omit<Sources, 'save'>> = {}, things: Things = {}, n = 6): Sources => ({ save: { rounds: n, log: rounds(n), things }, updates, notices: [], answers: 0, ideas: [], asks: [], mail: 0, notes: 0, english: false, ...more });
const fresh = (s: Sources, t = now): string[] => rings(s, t).filter((r) => unread(s.save.things, r)).map((r) => r.id);

describe('the notification box', () => {
  it('lists what waits first, then the newest, and every one has a name of its own', () => {
    const all = rings(from({ answers: 2, asks: [{ name: 'ปอ' }], mail: 1, notes: 3, ideas: [{ id: 'abcdefabcdef', title: 'อยากได้แคปิบารา', step: 'doing' } as Sources['ideas'][number]], notices: [{ id: 'n1', from: '2026-12-26', to: '2026-12-28', title: 'ปิดปรับปรุง', body: 'คืนนี้' }] }), now), waits = all.filter((r) => r.at === undefined);
    expect(all.slice(0, waits.length)).toEqual(waits); expect(waits.map((r) => r.kind)).toEqual(['reply', 'reply', 'friend', 'friend', 'friend']);
    const days = all.slice(waits.length).map((r) => r.at!); expect(days).toEqual([...days].sort((a, b) => b - a));
    expect(new Set(all.map((r) => r.id)).size).toBe(all.length); expect(all.some((r) => r.id === 'isle:house')).toBe(true);
    expect(all.find((r) => r.kind === 'friend')?.title).toBe('ปอ อยากเป็นเพื่อนด้วย');
  });
  it('never counts a focus round as new, and leaves out what is old or still ahead', () => {
    const s = from({}, {}, 6); expect(fresh(s).filter((id) => id.startsWith('round'))).toEqual([]); expect(rings(s, now).some((r) => r.kind === 'round')).toBe(true);
    expect(rings(s, now + 70 * DAY).map((r) => r.id)).toEqual([]);
    expect(rings(from({ updates: [{ ...updates[0]!, day: '2026-12-27' }] }), now).some((r) => r.kind === 'news')).toBe(false);
  });
  it('remembers one, and everything', () => {
    const s = from({ mail: 2 }), one = readOne(s.save.things, `news:${updates[0]!.id}`, now); expect(fresh(s)).toContain(`news:${updates[0]!.id}`);
    expect(fresh(from({ mail: 2 }, one))).toEqual(fresh(s).filter((id) => id !== `news:${updates[0]!.id}`));
    const all = readAll(s.save.things, rings(s, now), now); expect(fresh(from({ mail: 2 }, all))).toEqual([]);
    // One more letter is news again, and so is an update that comes later the same day.
    expect(fresh(from({ mail: 3 }, all))).toEqual(['mail:3']);
    expect(fresh(from({ updates: [...updates, { ...updates[0]!, id: 'later' }] }, all))).toEqual(['news:later']);
    expect(fresh(from({ mail: 2 }, all), now + 2 * DAY)).toEqual([]);
  });
  it('can be emptied, still hears what is new, and gives everything back', () => {
    const s = from({ mail: 2, asks: [{ name: 'ปอ' }], answers: 1 }), before = rings(s, now), t = clearAll(s.save.things, before, now), after = (more = {}, at = now) => rings(from({ mail: 2, asks: [{ name: 'ปอ' }], answers: 1, ...more }, t), at).map((r) => r.id);
    expect(before.length).toBeGreaterThan(8); expect(isCleared(t)).toBe(true); expect(after()).toEqual([]); expect(after({}, now + 2 * DAY)).toEqual([]);
    expect(after({ mail: 3 })).toEqual(['mail:3']); expect(after({ updates: [...updates, { ...updates[0]!, id: 'later' }] })).toEqual(['news:later']);
    // A round after it was emptied is there again. Emptying it twice keeps the first lot away.
    const round = { ...s.save, things: t, log: [...s.save.log, { at: now + 6e4, min: 25, sub: '' }] }; expect(rings({ ...s, save: round }, now + 6e4).map((r) => r.id)).toEqual(['round:2026-12-26']);
    const twice = clearAll(t, rings(from({ mail: 3 }, t), now), now + 1); expect(rings(from({ mail: 2 }, twice), now + 1)).toEqual([]);
    const back = bringBack(t, now + 1); expect(isCleared(back)).toBe(false); const again = from({ mail: 2, asks: [{ name: 'ปอ' }], answers: 1 }, back); expect(rings(again, now).map((r) => r.id)).toEqual(before.map((r) => r.id)); expect(fresh(again)).toEqual([]);
  });
  it('keeps the welcome present until it is taken, and only asks a guest once', () => {
    let t: Things = {}; for (const k of BELL_IDS) t = turnBell(t, k, false, now);
    const ids = (hello: 'take' | 'join' | undefined, things: Things) => rings(from({ hello }, things), now).map((r) => r.id);
    expect(ids('take', t)).toEqual(['hello:take']); expect(ids(undefined, {})).not.toContain('hello:take');
    const all = clearAll({}, rings(from({ hello: 'take' }), now), now); expect(ids('take', all)).toEqual(['hello:take']);
    const guest = clearAll({}, rings(from({ hello: 'join' }), now), now); expect(ids('join', guest)).toEqual([]); expect(ids('take', guest)).toEqual(['hello:take']);
  });
  it('leaves out the kinds someone turned off, and brings them back', () => {
    let t: Things = {}; for (const k of BELL_IDS) t = turnBell(t, k, false, now);
    expect(rings(from({ mail: 1, answers: 1 }, t), now)).toEqual([]); expect(offBells(t).size).toBe(BELL_IDS.length);
    t = turnBell(t, 'friend', true, now); expect(rings(from({ mail: 1, answers: 1 }, t), now).map((r) => r.id)).toEqual(['mail:1']);
    expect([...offBells(put({}, 'bell:off', ['friend', 'nonsense', 4], now))]).toEqual(['friend']);
  });
  it('begins empty on a new island, and an old one hears only what came after its last round', () => {
    const young = from({}, {}, 0), first = firstTime(young.save, rings(young, now), now)!; expect(fresh(from({}, first, 0))).toEqual([]);
    const old = from(), t = firstTime(old.save, rings(old, now), now)!; expect(fresh(from({}, t)).every((id) => id.startsWith('news:'))).toBe(true); expect(fresh(from({}, t)).length).toBeGreaterThan(0);
    expect(firstTime({ ...old.save, things: t }, [], now)).toBeUndefined();
  });
  it('speaks the language of the page', () => {
    const say = (english: boolean): string[] => rings(from({ english }), now).filter((r) => r.kind === 'news').map((r) => r.title);
    expect(say(true)).toEqual(expect.arrayContaining([updates[0]!.en!.title])); expect(say(false)).toEqual(expect.arrayContaining([updates[0]!.th.title]));
  });
});
