import { describe, expect, test } from 'vitest';
import { earn } from '../src/island';
import { moveIn, pack, unpackLink } from '../src/move';
import { empty, parse, type Save } from '../src/save';
import { note } from '../src/stats';
import { get, merge, put, type Things } from '../src/things';
import { ask, behind, joined, take, type Account, type Ask, type Me, type Reply } from '../src/sync';

/* The browser's half against a small stand-in for the server that follows the same rules (test/server.test.ts checks the real one). */

const me: Me = { id: 'u', created: 1, name: 'มะลิ', card: { species: 'cat', month: 0, color: 'pink', sign: '' }, slug: null };
function store() {
  const rounds: { id: number; row: [number, number, string, number] }[] = [];
  let island: { rounds: number } | undefined, rev = 0, prefs: unknown = {}, saved = 0;
  const notes = new Map<string, { row: [string, unknown, number]; seq: number }>();
  return (q: Ask, page = 3000): Reply => {
    const b = JSON.parse(JSON.stringify(q)) as Ask;
    for (const [at, , min, sub, vague] of b.rounds ?? []) if (!rounds.some((r) => r.row[0] === at)) rounds.push({ id: rounds.length + 1, row: [at, min, sub, vague] });
    if (b.island && b.island.rounds > (island?.rounds ?? -1)) { island = b.island; rev++; }
    if (b.prefs && b.saved === saved) { prefs = b.prefs; saved++; }
    for (const [k, v, t] of b.things ?? []) if (t > (notes.get(k)?.row[2] ?? 0)) notes.set(k, { row: [k, v, t], seq: 1 + Math.max(0, ...[...notes.values()].map((n) => n.seq)) });
    const told = [...notes.values()].filter((n) => n.seq > b.seen).sort((x, y) => x.seq - y.seq).slice(0, page);
    const news = rounds.filter((r) => r.id > b.cursor).slice(0, page);
    return { user: me, rounds: news.map((r) => r.row), cursor: news.at(-1)?.id ?? b.cursor, more: news.length === page || told.length === page, things: told.map((n) => n.row), seen: told.at(-1)?.seq ?? b.seen, isle: island?.rounds ?? -1, rev, ...(island && rev !== b.rev && { island }), saved, ...(saved !== b.saved && { prefs }) };
  };
}
class Device {
  account: Account = joined(me);
  constructor(public save: Save = empty()) {}
  read(n: number, sub = ''): this { const { island } = earn(this.save); this.save = { ...this.save, ...island, log: note(this.save.log, 1.7e12 + n * 60_000, 25, sub) }; return this; }
  sync(server: ReturnType<typeof store>, page?: number): number {
    let calls = 0, more = true;
    while (more) { const q = ask(this.save, this.account), r = server(q, page); ({ save: this.save, account: this.account } = take(this.save, this.account, q, r)); more = r.more || behind(this.save, this.account); if (++calls > 30) throw new Error('never settles'); }
    this.save = parse(JSON.stringify(this.save));
    return calls;
  }
}
const subject = (id: string, name: string, tone = 0) => ({ id, name, tone });

describe('one device', () => {
  test('a guest keeps the island when making an account', () => {
    const server = store(), a = new Device().read(1).read(2).read(3), { items, seed } = a.save;
    a.save = { ...a.save, subjects: [subject('m', 'คณิต')], subject: 'm', settings: { ...a.save.settings, focus: 50 } };
    a.sync(server);
    expect(a.save).toMatchObject({ rounds: 3, seed, items, subject: 'm', settings: { focus: 50 } });
    expect(a.save.log.every((e) => e.up)).toBe(true);
    expect(behind(a.save, a.account)).toBe(false);
    const b = new Device(); b.sync(server);
    expect(b.save).toMatchObject({ rounds: 3, seed, items, subjects: [subject('m', 'คณิต')], settings: { focus: 50 } });
    expect(b.save.log.length).toBe(3);
  });
  test('settles in few calls and then has nothing to say', () => {
    const server = store(), a = new Device().read(1);
    expect(a.sync(server)).toBeLessThanOrEqual(3);
    expect(a.sync(server)).toBe(1);
    a.read(2);
    expect(behind(a.save, a.account)).toBe(true);
    expect(a.sync(server)).toBe(1);
  });
  test('a round finished while waiting for the answer is not lost', () => {
    const server = store(), a = new Device().read(1); a.sync(server); a.read(2);
    const q = ask(a.save, a.account), r = server(q); a.read(3);
    ({ save: a.save, account: a.account } = take(a.save, a.account, q, r));
    expect(a.save.rounds).toBe(3);
    expect(a.save.log.map((e) => !!e.up)).toEqual([true, true, false]);
  });
});

describe('two devices', () => {
  test('rounds done apart add up, and both end with the same island', () => {
    const server = store(), a = new Device().read(1).read(2); a.sync(server);
    const b = new Device(); b.sync(server);
    a.read(10).read(11); b.read(12);
    a.sync(server); b.sync(server); a.sync(server);
    expect([a.save.rounds, b.save.rounds]).toEqual([5, 5]);
    expect(a.save.items).toEqual(b.save.items);
    expect(a.save.log).toEqual(b.save.log);
  });
  test('a guest island joins an account that is in use without losing a round', () => {
    const server = store(), a = new Device(); for (let i = 0; i < 8; i++) a.read(i); a.sync(server);
    const guest = new Device().read(100).read(101).read(102), { items } = a.save;
    guest.sync(server);
    expect(guest.save.rounds).toBe(11);
    expect(guest.save.seed).toBe(a.save.seed);
    expect(guest.save.items.slice(0, items.length).map(({ kind, x, z }) => ({ kind, x, z }))).toEqual(items.map(({ kind, x, z }) => ({ kind, x, z })));
  });
  test('the same subject made twice becomes one, and its rounds follow', () => {
    const server = store(), a = new Device(); a.save = { ...a.save, subjects: [subject('m', 'คณิต', 2)] }; a.read(1, 'm').sync(server);
    const guest = new Device(); guest.save = { ...guest.save, subjects: [subject('x', 'คณิต'), subject('y', 'ชีวะ')], subject: 'x', settings: { ...guest.save.settings, focus: 90 } };
    guest.read(5, 'x').read(6, 'y').sync(server);
    expect(guest.save.subjects).toEqual([subject('m', 'คณิต', 2), subject('y', 'ชีวะ')]);
    expect(guest.save.log.map((e) => e.sub)).toEqual(['m', 'm', 'y']);
    expect(guest.save).toMatchObject({ subject: 'm', settings: { focus: 25 } });
  });
  test('changes to different settings are both kept', () => {
    const server = store(), a = new Device(); a.save = { ...a.save, subjects: [subject('m', 'คณิต'), subject('e', 'อังกฤษ')] }; a.sync(server);
    const b = new Device(); b.sync(server);
    a.save = { ...a.save, settings: { ...a.save.settings, focus: 40 }, subjects: [subject('m', 'คณิต 2'), subject('e', 'อังกฤษ')] };
    b.save = { ...b.save, settings: { ...b.save.settings, long: 20 }, subjects: [subject('m', 'คณิต'), { ...subject('e', 'อังกฤษ'), gone: true }, subject('p', 'ฟิสิกส์')] };
    a.sync(server); b.sync(server); a.sync(server);
    for (const d of [a, b]) {
      expect(d.save.settings).toMatchObject({ focus: 40, long: 20 });
      expect(d.save.subjects).toEqual([subject('m', 'คณิต 2'), { ...subject('e', 'อังกฤษ'), gone: true }, subject('p', 'ฟิสิกส์')]);
    }
  });
  test('a long history arrives in parts', () => {
    const server = store(), a = new Device(); for (let i = 0; i < 25; i++) a.read(i); a.sync(server);
    const b = new Device(); b.sync(server, 10);
    expect([b.save.log.length, b.save.rounds]).toEqual([25, 25]);
  });
});

describe('small things', () => {
  const keep = (d: Device, name: string, v: unknown, now: number): Device => { d.save = { ...d.save, things: put(d.save.things, name, v, now) }; return d; };
  const values = (t: Things): Record<string, unknown> => Object.fromEntries(Object.entries(t).map(([k, x]) => [k, x.v]));
  test('the newer of two values stays on both devices', () => {
    const server = store(), a = keep(new Device(), 'goal:day', 60, 10); a.sync(server);
    const b = new Device(); b.sync(server);
    expect(get(b.save.things, 'goal:day')).toBe(60);
    keep(a, 'goal:day', 90, 20); keep(b, 'goal:day', 120, 30); keep(b, 'read:x', true, 31);
    a.sync(server); b.sync(server); a.sync(server);
    for (const d of [a, b]) expect(values(d.save.things)).toEqual({ 'goal:day': 120, 'read:x': true });
    expect(behind(a.save, a.account)).toBe(false);
  });
  test('many arrive in parts, and taking one away reaches the other device', () => {
    const server = store(), a = new Device(); for (let i = 0; i < 25; i++) keep(a, `x:${i}`, i, 10 + i); a.sync(server);
    const b = new Device(); b.sync(server, 10);
    expect(Object.keys(b.save.things).length).toBe(25);
    keep(b, 'x:3', null, 99); b.sync(server); a.sync(server);
    expect(get(a.save.things, 'x:3')).toBeUndefined();
  });
  test('one that changes while the answer is on its way is sent again', () => {
    const server = store(), a = keep(new Device(), 'goal:day', 60, 10); a.sync(server); keep(a, 'goal:day', 70, 20);
    const q = ask(a.save, a.account), r = server(q); keep(a, 'goal:day', 80, 21);
    ({ save: a.save, account: a.account } = take(a.save, a.account, q, r));
    expect(get(a.save.things, 'goal:day')).toBe(80); expect(behind(a.save, a.account)).toBe(true);
    a.sync(server); const b = new Device(); b.sync(server);
    expect(merge(a.save.things, b.save.things)).toEqual(a.save.things); expect(get(b.save.things, 'goal:day')).toBe(80);
  });
  test('a server from before them changes nothing', () => {
    const a = keep(new Device().read(1), 'goal:day', 60, 10); a.sync(store());
    const q = ask(a.save, a.account), { things: _, seen: __, ...old } = store()(q);
    expect(take(a.save, a.account, q, old).save.things).toEqual(a.save.things);
  });
});

describe('a guest who joins an island that is in use', () => {
  test('keeps its name, goals and rounds, and adds their own', () => {
    const server = store(), a = new Device().read(1).read(2);
    a.save = { ...a.save, things: put(put(a.save.things, 'town:name', 'Peachy Island', 10), 'tour', 'done', 10) }; a.sync(server);
    const b = new Device().read(9);
    b.save = { ...b.save, things: put(put(put(b.save.things, 'town:name', 'เกาะลอง', 99), 'goal:day', 60, 99), 'plant:x', 1, 99) }; b.sync(server); a.sync(server);
    for (const d of [a, b]) {
      expect(d.save.things['town:name']!.v).toBe('Peachy Island');
      expect(d.save.things['goal:day']!.v).toBe(60); expect(d.save.things['plant:x']!.v).toBe(1);
      expect(d.save.rounds).toBe(3); expect(d.save.log.length).toBe(3);
    }
    // And it can be named anew afterwards.
    b.save = { ...b.save, things: put(b.save.things, 'town:name', 'Mochi Isle', 120) }; b.sync(server); a.sync(server);
    expect(a.save.things['town:name']!.v).toBe('Mochi Isle');
  });
  test('finds the companion of the account, and keeps who was there before', () => {
    const server = store(), a = new Device().read(1);
    a.save = { ...a.save, pals: { since: [[1.7e12 + 90_000, 'fox']], names: { fox: 'ส้ม' }, wears: {} } }; a.sync(server);
    const b = new Device(); b.sync(server); a.sync(server);
    for (const d of [a, b]) { expect(d.save.pals.since).toEqual([[1.7e12 + 90_000, 'fox']]); expect(d.save.pals.names.fox).toBe('ส้ม'); }
    // A guest with a companion of their own keeps the time spent with both.
    const c = new Device(); c.save = { ...c.save, pals: { since: [[1.8e12, 'panda']], names: {}, wears: {} } }; c.sync(server); a.sync(server);
    expect(a.save.pals.since.map(([, who]) => who)).toEqual(['fox', 'panda']);
  });
  test('brings the name along when the account has none', () => {
    const server = store(), a = new Device().read(1); a.sync(server);
    const b = new Device(); b.save = { ...b.save, things: put(b.save.things, 'town:name', 'เกาะลอง', 99) }; b.sync(server); a.sync(server);
    expect(a.save.things['town:name']!.v).toBe('เกาะลอง');
  });
});

describe('an island that moves in from the old address', () => {
  /** What the old address sends along. */
  const link = async (save: Save): Promise<Save> => (await unpackLink(await pack(save, {}, 'first')))!.save;
  const old = new Device({ ...empty(), subjects: [{ id: 's1', name: 'ชีววิทยา', tone: 2 }], things: put({}, 'goal:day', 100, 5) }).read(4, 's1').read(9);

  test('goes on to the account that signed in with an empty one', async () => {
    const server = store(), here = new Device(), later = new Device();
    here.sync(server);
    here.save = moveIn(here.save, await link(old.save));
    expect(behind(here.save, here.account)).toBe(true);
    here.sync(server); later.sync(server);
    for (const { save } of [here, later]) {
      expect(save.rounds).toBe(2); expect(save.items).toEqual(old.save.items); expect(save.log.map((e) => e.at)).toEqual(old.save.log.map((e) => e.at));
      expect(save.subjects.map((x) => x.name)).toEqual(['ชีววิทยา']); expect(get(save.things, 'goal:day')).toBe(100);
    }
    expect(behind(here.save, here.account)).toBe(false);
  });
  test('adds its rounds to an account that has some', async () => {
    const server = store(), here = new Device().read(20), later = new Device();
    here.sync(server);
    here.save = moveIn(here.save, await link(old.save));
    here.sync(server); later.sync(server);
    for (const { save } of [here, later]) { expect(save.log).toHaveLength(3); expect(save.rounds).toBe(3); }
  });
});
