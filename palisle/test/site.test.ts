import { afterEach, describe, expect, test } from 'vitest';
import { pins } from '../src/bulletin';
import { fair, FOR_SALE, priceOf } from '../src/economy';
import { plain, placeOf } from '../src/faults';
import { good$, stands, type GoodId } from '../src/goods';
import { empty } from '../src/save';
import { calendar, collect, current, FEST_IDS, FESTIVALS, festive, tune } from '../src/seasons';
import { after, BLANK, changes, costs, GIFTS, GRACE, HATS, live, posted, readSite, takes, type Site } from '../src/site';

const at = (y: number, m: number, d: number, h = 12): number => new Date(y, m - 1, d, h).getTime();
const notice = { id: 'aaaa', from: '2027-01-01', to: '2027-01-05', title: 'ปิดปรับปรุง', body: 'คืนวันเสาร์ ตีสองถึงตีสี่' };
const made = { id: 'xabcde', on: true, from: '2027-08-12', to: '2027-08-14', title: 'วันแม่', body: 'ดอกมะลิให้คนที่รัก', gifts: ['bouquet', 'wear_posy', 'paperlamp'], hat: 'posy', falls: 'petal' };
const site = (v: Partial<Record<keyof Site, unknown>>): Site => readSite({ ...BLANK, ...v });
afterEach(() => { live.site = BLANK; tune(BLANK); });

describe('what the office sends is checked', () => {
  test('nonsense becomes nothing', () => {
    for (const v of [null, 5, 'x', [], { notices: 5, moved: [], made: {}, prices: 'x', was: 1, off: 'login' }]) expect(readSite(v)).toEqual(BLANK);
  });
  test('a good notice stays, with its English', () => {
    const all = { ...notice, en: { title: 'Closed for a while', body: 'Saturday night, 2 to 4' }, loud: true };
    expect(site({ notices: [all] }).notices).toEqual([all]);
  });
  test('a notice needs a name, two texts and days in order', () => {
    for (const bad of [{ id: 'A!' }, { title: ' ' }, { body: '' }, { from: '2027-02-30' }, { from: '2027-01-09' }, { to: '2030-01-01' }, { from: 'soon' }]) expect([bad, site({ notices: [{ ...notice, ...bad }] }).notices]).toEqual([bad, []]);
    expect(site({ notices: [notice, notice] }).notices).toHaveLength(1);
    expect(site({ notices: Array.from({ length: 30 }, (_, i) => ({ ...notice, id: `a${1000 + i}` })) }).notices).toHaveLength(12);
  });
  test('prices only for what is sold, whole and above nothing', () => {
    expect(site({ prices: { tub: 75, hedge: 0, picket: -5, cake: 1.5, castle: 9, __proto__: 4, planter: priceOf('planter'), swing: 100_000 } }).prices).toEqual({ tub: 75 });
  });
  test('a festival gives only what festivals give', () => {
    expect(site({ made: [made] }).made).toEqual([made]);
    expect(site({ made: [{ ...made, gifts: ['townhall', 'bouquet'], falls: 'fire' }] }).made[0]).toMatchObject({ gifts: ['bouquet'] });
    for (const bad of [{ id: 'xmas2027' }, { gifts: [] }, { gifts: ['townhall'] }, { hat: 'crown' }, { to: '2027-12-30' }]) expect([bad, site({ made: [{ ...made, ...bad }] }).made]).toEqual([bad, []]);
    for (const g of GIFTS) expect(festive(g as GoodId)).toBe(true);
  });
  test('festivals of the file move only in the way they are written down', () => {
    expect(site({ moved: { christmas: { on: true, from: '12-20', to: '12-26' }, loykrathong: { dates: { 2029: ['11-18', '11-21'], 1999: ['01-01', '01-02'], 2030: ['x', '01-01'] } }, birthday: { on: false, from: '01-01', to: '01-02' }, newyear: { on: true }, nothing: { on: false } } }).moved).toEqual({
      christmas: { on: true, from: '12-20', to: '12-26' }, loykrathong: { on: true, dates: { 2029: ['11-18', '11-21'] } }, birthday: { on: false },
    });
  });
});

describe('prices', () => {
  const now = at(2027, 1, 1), old = priceOf('tub')!, next = after(BLANK, site({ prices: { tub: old + 15 } }), now);
  test('the new one counts at once, and the old one for a week', () => {
    expect(costs(next, 'tub')).toBe(old + 15); expect(next.was).toEqual({ tub: [old, now + GRACE] });
    expect([takes(next, 'tub', old + 15, now), takes(next, 'tub', old, now), takes(next, 'tub', old, now + GRACE), takes(next, 'tub', 1, now)]).toEqual([true, true, false, false]);
    expect(fair({ g: 'tub', p: old }, next, now + GRACE)).toBeUndefined(); expect(fair({ g: 'tub', p: old + 15 }, next, now + GRACE)).toBeTruthy();
    expect(costs(next, '__proto__')).toBeUndefined();
  });
  test('going back keeps both working for a while, then forgets', () => {
    const back = after(next, site({}), now + 1000);
    expect(costs(back, 'tub')).toBe(old); expect(takes(back, 'tub', old + 15, now + 2000)).toBe(true);
    expect(after(back, back, now + 2 * GRACE).was).toEqual({});
  });
  test('the shop on the page follows', () => {
    live.site = next; expect(priceOf('tub')).toBe(old + 15); expect(FOR_SALE.every((g) => priceOf(g)! > 0)).toBe(true);
  });
});

describe('festivals', () => {
  const on = (t: number): string[] => current(t).map((f) => f.id);
  test('one that moved is on on its new days, and comes back when that is undone', () => {
    tune(site({ moved: { christmas: { on: true, from: '12-20', to: '12-26' }, loykrathong: { on: true, dates: { 2029: ['11-18', '11-21'] } } } }));
    expect(on(at(2026, 12, 15))).toEqual([]); expect(on(at(2026, 12, 25))).toEqual(['christmas']); expect(on(at(2029, 11, 20))).toEqual(['loykrathong']); expect(on(at(2027, 11, 13))).toEqual(['loykrathong']);
    tune(BLANK); expect(on(at(2026, 12, 15))).toEqual(['christmas']); expect(on(at(2029, 11, 20))).toEqual([]);
  });
  test('a new one may run over new year', () => { tune(site({ made: [{ ...made, from: '2027-12-30', to: '2028-01-02' }] })); expect([on(at(2027, 12, 29)), on(at(2028, 1, 1)), on(at(2028, 1, 2, 23))].map((x) => x.includes(made.id))).toEqual([false, true, true]); });
  test('one can be left out', () => { tune(site({ moved: { halloween: { on: false } } })); expect(on(at(2027, 10, 30))).toEqual([]); });
  test('a new one is like the others, gives its gifts, and what it gave stays when it is gone', () => {
    tune(site({ made: [made] }));
    const id = FEST_IDS.at(-1)!, f = FESTIVALS[id], t = at(2027, 8, 13);
    expect(on(t)).toEqual([made.id]); expect(on(at(2027, 8, 15))).toEqual([]); expect(f.show.every(stands)).toBe(true); expect(f.tones?.length).toBeTruthy(); expect(HATS.has(f.hat)).toBe(true);
    const save = { ...empty(), log: [{ at: t, min: 60, sub: '' }] }, got = collect(save, t)!;
    expect(got.got.map((g) => g.good)).toEqual(['bouquet', 'wear_posy']);
    tune(BLANK); expect(on(t)).toEqual([]); expect(collect({ ...save, things: got.things }, t)).toBeUndefined(); expect(calendar(t).some((c) => c.id === id)).toBe(false);
    expect(good$('bouquet').name).toBeTruthy();
  });
});

describe('notices', () => {
  test('hang in the town hall on their days', () => {
    live.site = site({ notices: [notice] });
    const said = (t: number): boolean => pins({ log: [], things: {} }, t, { fresh: false }).some((p) => p.title === notice.title);
    expect([said(at(2026, 12, 31)), said(at(2027, 1, 1)), said(at(2027, 1, 5, 23)), said(at(2027, 1, 6))]).toEqual([false, true, true, false]);
    expect(posted(live.site, '2027-01-03')).toHaveLength(1);
  });
});

test('the book says what changed, and only that', () => {
  const a = site({ notices: [notice], prices: { tub: 75 }, off: ['groups'] }), b = site({ notices: [{ ...notice, title: 'เลื่อน' }], made: [made], prices: { tub: 75, swing: 200 }, off: [] });
  expect(changes(a, a)).toEqual([]);
  expect(changes(a, b).map(([what, name]) => [what, name])).toEqual([['notice', 'เลื่อน'], ['fest', 'วันแม่'], ['price', 'swing'], ['switch', 'groups']]);
  expect(changes(a, b)[3]).toEqual(['switch', 'groups', 'off', 'on']);
});

describe('an error that is reported', () => {
  test('says nothing someone wrote', () => {
    expect(plain(`SyntaxError: Unexpected token 'อ', "อ่านบทที่ 3" is not valid JSON`)).toBe('SyntaxError: Unexpected token …, … is not valid JSON');
    expect(plain('Cannot load https://focus-island.blurdec.workers.dev/c/secret123')).toBe('Cannot load …');
    expect(plain('งานลับ x')).toBe('… x');
    expect(plain("TypeError: undefined is not an object (evaluating 'a.b')")).toBe("TypeError: undefined is not an object (evaluating 'a.b')"); expect(plain("ReferenceError: Can't find variable: x")).toBe("ReferenceError: Can't find variable: x");
  });
  test('names the place in our own files only', () => {
    expect(placeOf(`TypeError: x\n    at a (https://focus-island.blurdec.workers.dev/assets/index-_j9zYT8Q.js:12:3456)\n    at chrome-extension://abc/x.js:1:1\nb@https://x.dev/assets/world-Brr5gG3T.js?v=1:3:4`)).toBe('index-_j9zYT8Q.js:12:3456 world-Brr5gG3T.js:3:4');
  });
});
