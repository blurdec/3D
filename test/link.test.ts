import { describe, expect, it } from 'vitest';
import { readLink, writeLink } from '../src/link';

const plain = { period: 'week', minMag: 2.5, view: 'world', event: null, lang: null } as const;

describe('the address of the page', () => {
  it('means the usual view when it is empty', () => expect(readLink('')).toEqual(plain));
  it('stays empty for the usual view', () => expect(writeLink(plain)).toBe(''));
  it('comes back the same after a round trip', () => {
    const state = { period: 'month', minMag: 4.5, view: 'near', event: 'us7000u727', lang: 'ja' } as const;
    expect(readLink(writeLink(state))).toEqual(state);
  });
  it('keeps "every size", which is 0', () => expect(readLink(writeLink({ ...plain, minMag: 0 })).minMag).toBe(0));
  it('ignores values it does not know', () => {
    expect(readLink('?period=year&min=3&view=moon&lang=xx&event=../../etc')).toEqual(plain);
    expect(readLink('?event=<script>')).toEqual(plain);
  });
});
