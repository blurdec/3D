/* Takes the pictures the promo set is made of, with the game's own engine and models: `npx vite --port 5390`, then `node art/promo/shoot.mjs <set>`. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright');
const out = process.env.OUT ?? new URL('./raw/', import.meta.url).pathname; mkdirSync(out, { recursive: true });

async function open(setup) {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 700 } });
  p.on('pageerror', (e) => console.error(e.message));
  await p.goto('http://localhost:5390/art/promo/studio.html'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 }); await p.evaluate((s) => studio.setup(s), setup);
  return { b, p, act: (l) => p.evaluate((l) => studio.act(l), l), put: (l, goods = []) => p.evaluate(async ([l, g]) => { await studio.learn(g); studio.put(l); }, [l, goods]), alone: (on) => p.evaluate((on) => studio.alone(on), on),
    shot: async (n, s) => { const u = await p.evaluate((s) => studio.shoot(s), s); writeFileSync(`${out}${n}.png`, Buffer.from(u.split(',')[1], 'base64')); console.log(n); } };
}
const rad = Math.PI / 180;
/** A camera that looks at `to` from `up` degrees above and `round` degrees to the side. */
const eye = (to, up, round, far) => [to[0] + Math.sin(round * rad) * Math.cos(up * rad) * far, to[1] + Math.sin(up * rad) * far, to[2] + Math.cos(round * rad) * Math.cos(up * rad) * far];

const SETS = {
  /** 01: everyone around the island. */
  async hero(big = 2) {
    const s = await open({ rounds: 36 }), D = 3.4, X = 4, Z = -2, at = (who, clip, t, x, z, turn, size) => ({ who, clip, t, x: X + x, y: -D, z: Z + z, turn, size }), low = (n, x, z, size, more = {}) => ({ n, x: X + x, y: -D, z: Z + z, size, ...more });
    await s.act([at('cat', 'Reading', 2, -28.5, 11, 26, 18), at('bear', 'Drinking', 2, -20, -21, 14, 17.5), at('dog', 'Waving', 0.9, 0, -28.5, 0, 17.5), at('fox', 'Waving', 0.9, 19.5, -22, -14, 17), at('rabbit', 'Sitting', 2, 29, 9, -24, 17), at('panda', 'Sleeping', 2, 17.5, 31.5, -10, 15.5)]);
    await s.put([low('mat', 17.5, 31, 10.5, { turn: -10 }), low('tulips', 32.5, 27, 12, { dye: '#ffb3c6', turn: 40 })]);
    const to = [X + 0.6, 3.5, Z];
    await s.shot('hero', { from: eye(to, 24, 0, 300), to, fov: 10.7, w: 1220 * big, h: 860 * big, base: { x: X, z: Z, r: 22.8, deep: D }, floor: -D, cover: { x: X, y: 0, z: Z, r: 48 } });
    return s;
  },
  /** 04: the same island as it grows. */
  async isle(rounds) {
    const s = await open({ rounds: +rounds }), town = rounds >= 40, b = town ? { x: -10, z: -29, r: 54.5, deep: 7 } : { x: 0, z: -0.4, r: 16.6, deep: 2.4 }, k = b.r / 22.8, to = [b.x, 0, b.z];
    await s.shot(`isle-${rounds}`, { from: eye(to, town ? 32 : 28, town ? 16 : -8, 300 * k), to, fov: 9.4, w: 2000, h: 1500, base: b, floor: -b.deep, cover: { ...b, y: 0, r: b.r + 3 } });
    return s;
  },
  /** One animal at a time. */
  async pals(which) {
    const L = { 1: [['cat-read', 'cat', 'Reading', 2, 8], ['dog-tilt', 'dog', 'Special', 1.4, 0], ['rabbit-tea', 'rabbit', 'Drinking', 2, -6], ['cat-desk', 'cat', 'Studying', 2, 14], ['rabbit-hop', 'rabbit', 'Celebrating', 0.9, 10]], 2: [['bear-snack', 'bear', 'Snacking', 2, 6], ['fox-desk', 'fox', 'Studying', 2, -8], ['panda-sleep', 'panda', 'Sleeping', 2, 0], ['dog-wave', 'dog', 'Waving', 0.9, 8], ['panda-roll', 'panda', 'Celebrating', 0.9, 0]],
      3: [['bear-trip', 'bear', 'Waving', 0.9, 14, { back: { id: 'backpack', c: 'mint' }, head: { id: 'straw', c: 'blue' } }], ['fox-wave', 'fox', 'Waving', 0.9, -14], ['cat-cheer', 'cat', 'Celebrating', 0.9, -8], ['rabbit-trip', 'rabbit', 'Walking', 0.5, 32, { back: { id: 'backpack', c: 'butter' } }], ['bear-read', 'bear', 'Reading', 2, -12]] }[which];
    const s = await open({ rounds: 0 });
    for (const [n, who, clip, t, turn, wear] of L) {
      await s.act([{ who, clip, t, x: 0, z: 0, turn, ...(wear && { wear }) }]); await s.alone(true);
      await s.shot(n, { from: eye([0, 0.86, 0], 9, 0, 14), to: [0, 0.86, 0], fov: 8.8, w: 1300, h: 1300, floor: 0, cover: { x: 0, y: 0.8, z: 0, r: 1.7 } }); await s.alone(false);
    }
    return s;
  },
  /** Three from the beach, side by side. */
  async shore() {
    const s = await open({ rounds: 0 });
    await s.act([]); await s.put([{ n: 'sea_star', x: -0.78, size: 1, turn: 12, tip: -14 }, { n: 'sea_scallop', x: 0, z: 0.12, size: 1.08, turn: 4, tip: -10 }, { n: 'sea_conch', x: 0.82, z: 0.05, size: 0.95, turn: -14 }]); await s.alone(true);
    await s.shot('shore', { from: eye([0, 0.3, 0], 18, 0, 14), to: [0, 0.3, 0], fov: 5.4, w: 1400, h: 600, floor: 0, cover: { x: 0, y: 0.3, z: 0, r: 1.8 } });
    return s;
  },
  /** Small things to decorate with. */
  async bits() {
    const s = await open({ rounds: 0 }), goods = ['balloons', 'bookcase', 'signpost', 'mailbox', 'globe'];
    await s.act([]); await s.put([], goods);
    for (const [n, size, up = 12, turn = 20, dye] of [['cloud_a', 0.36, 4, 0], ['cloud_b', 0.55, 4, 0], ['balloon', 0.5, 4, 10], ['sea_scallop', 2, 10, 6], ['sea_star', 2.1, 10, -8], ['sea_conch', 2.2, 12, -14], ['tulips', 2.6, 14, 20, '#ffb3c6'], ['tulips', 2.6, 14, 60, '#ffd97a'], ['daisy', 1.8, 30, 0, '#ffffff'], ['trumpet', 0.68, 10, 20, '#fbb9ca'], ['raintree', 0.6, 10, 20, '#a5d98a'], ['pine', 0.68, 10, 20, '#86cdb0'], ['bookcase', 1, 10, 24], ['signpost', 1.05, 10, 12], ['mailbox', 1.15, 10, 24], ['balloons', 0.8, 6, 0], ['globe', 1.3, 10, 20]]) {
      await s.put([{ n, size, turn, dye }], goods); await s.alone(true); const name = `${n}${dye === '#ffd97a' ? '-lemon' : ''}`, mid = [0, n.startsWith('cloud') ? 0.2 : 0.75, 0];
      await s.shot(name, { from: eye(mid, up, 0, 14), to: mid, fov: 8.4, w: 700, h: 700, cover: { x: 0, y: 0.8, z: 0, r: 1.7 } }); await s.alone(false);
    }
    return s;
  },
};
const [set, ...args] = process.argv.slice(2), s = await SETS[set](...args); await s.b.close();
