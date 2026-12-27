import { describe, expect, test, vi } from 'vitest';
import { readPut } from '../src/build';
import { DYES, good$, GOODS, stands, type GoodId } from '../src/goods';
import { buy, owned } from '../src/purse';
import { parse, type Save } from '../src/save';
import { deal, offer } from '../src/ui/tryon';

// The shop itself wants a page.
vi.mock('../src/ui/shop', () => ({ shells: String }));

const rich = (minutes: number): Save => parse(JSON.stringify({ seed: 1, rounds: 1, log: [{ at: 1e12, min: minutes, sub: '' }] }));

describe('trying something before it is bought', () => {
  test('showing the offer writes nothing, and says what is missing', () => {
    const save = rich(5), was = JSON.stringify(save);
    expect(offer(save, 'piano', false)).toContain('ยังไม่ได้ซื้อ');
    expect(deal(save, 'piano', false)).toContain('ขาดอีก'); expect(deal(save, 'piano', false)).not.toContain('data-do="sure"');
    expect(JSON.stringify(save)).toBe(was); expect(owned(save.things).has('piano')).toBe(false);
    expect(buy(save, 'piano', 2e12)).toBeUndefined();
  });
  test('it is asked once more before shells are spent', () => {
    const save = rich(1000);
    expect(deal(save, 'tub', false)).toContain('data-do="sure"'); expect(deal(save, 'tub', false)).not.toContain('data-do="pay"');
    expect(deal(save, 'tub', true)).toContain('data-do="pay"');
  });
});
test('everything that stands on the island can be put down in every colour', () => {
  for (const g of (Object.keys(GOODS) as GoodId[]).filter(stands)) for (const c of Object.keys(DYES)) expect(readPut('a', { g, x: 1, z: 1, r: 0, c })?.c, good$(g).name).toBe(c);
});
