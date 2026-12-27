import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** One browser, with a page in it for each tab. */
const kept = new Map<string, string>();
const tab = async () => { vi.resetModules(); return { ...(await import('../src/save')), ...(await import('../src/gear')) }; };
beforeEach(() => { kept.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }); });
afterEach(() => vi.unstubAllGlobals());

describe('two tabs of one island', () => {
  it('notices what another tab stored, and not what it stored itself', async () => {
    const a = await tab(), one = a.load(); a.store(one);
    const b = await tab(), two = b.load();
    expect(a.lately()).toBeUndefined(); expect(b.lately()).toBeUndefined();
    b.store({ ...two, rounds: 9 });
    expect(b.lately()).toBeUndefined(); expect(a.lately()).toBeDefined();
    expect(a.load().rounds).toBe(9); expect(a.lately()).toBeUndefined();
  });
  it('says nothing when the browser keeps nothing', async () => {
    vi.stubGlobal('localStorage', { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } });
    const a = await tab(); expect(a.store(a.load())).toBe(false); expect(a.lately()).toBeUndefined();
  });
});

describe('how much the picture may ask', () => {
  it('keeps the choice on this device, and takes the usual one for anything else', async () => {
    const a = await tab(); expect(a.level()).toBe('auto');
    a.setLevel('save'); expect((await tab()).level()).toBe('save');
    a.setLevel('auto'); expect(kept.size).toBe(0);
    kept.set(`${a.KEY}:gear`, 'toString'); expect((await tab()).level()).toBe('auto');
  });
  it('never asks more on a lower level', async () => {
    const { gearOf } = await tab(), all = (['high', 'mid', 'low'] as const).map(gearOf);
    for (let i = 1; i < all.length; i++) { const a = all[i - 1]!, b = all[i]!; expect(b.dots).toBeLessThan(a.dots); expect(b.rest).toBeGreaterThanOrEqual(a.rest); expect(b.shade).toBeGreaterThanOrEqual(a.shade); expect(b.fine).toBeLessThanOrEqual(a.fine); }
    expect(gearOf('save').rest).toBeGreaterThan(gearOf('low').rest);
  });
});
