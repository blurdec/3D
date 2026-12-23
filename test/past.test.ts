import { afterEach, describe, expect, it } from 'vitest';
import { LANGS, setLang } from '../src/i18n';
import { PAST, PAST_FROM, pastNote, quakeName, shakingInThailand } from '../src/past';
import { PAST_TEXTS } from '../src/i18n/past';
import { thaiDistance } from '../src/near';
import { peak } from '../src/shaking';

afterEach(() => setLang('th'));
const find = (id: string) => PAST.find((q) => q.id === id)!;

describe('past earthquakes', () => {
  it('run from the newest to the oldest, as USGS recorded them', () => {
    expect(PAST.length).toBe(8);
    expect(PAST.map((q) => q.time)).toEqual(PAST.map((q) => q.time).sort((a, b) => b - a));
    expect(PAST[0]).toMatchObject({ id: 'us7000pn9s', mag: 7.7, depth: 10, reviewed: true });
    expect(PAST_FROM).toBeGreaterThan(Date.UTC(2026, 11, 1));
  });

  it.each(LANGS.map(({ code }) => code))('have a name and a line of their own in %s', (code) => {
    setLang(code);
    expect(Object.keys(PAST_TEXTS).sort()).toEqual(PAST.map((q) => q.id).sort());
    expect(new Set(PAST.map((q) => quakeName(q).name)).size).toBe(PAST.length);
    for (const quake of PAST) {
      expect(quakeName(quake).offset).toBe('');
      expect(pastNote(quake)!.length).toBeGreaterThan(10);
    }
  });

  it('leave the names of all other events as they are', () => {
    const other = { ...PAST[0]!, id: 'us7000u727', place: '46 km SW of Kushiro, Japan' };
    expect(quakeName(other)).toEqual({ name: 'Kushiro, ญี่ปุ่น', offset: '46 กม. ทางตะวันตกเฉียงใต้' });
    expect(pastNote(other)).toBeNull();
  });

  // What USGS writes about each event: felt III to V in Thailand in 2004, VI at Mae Sai in 2011.
  it('shook Thailand about as strongly as people there reported', () => {
    expect(shakingInThailand(find('usb000qack'))).toBe(peak(find('usb000qack')));
    const sumatra = shakingInThailand(find('official20041226005853450_30'));
    expect(sumatra).toBeGreaterThan(3);
    expect(sumatra).toBeLessThan(5.5);
    const tachileik = shakingInThailand(find('usp000hyfx'));
    expect(tachileik).toBeGreaterThan(5.5);
    expect(tachileik).toBeLessThan(7.6);
  });

  it('are all close enough for Thailand to feel them', () => {
    for (const quake of PAST) {
      expect(thaiDistance(quake)).toBeLessThan(1000);
      expect(shakingInThailand(quake)).toBeGreaterThan(3);
    }
  });
});
