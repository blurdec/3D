import { describe, expect, it } from 'vitest';
import { empty, parse } from '../src/save';
import { blend, BLENDS, flip, keepBlend, LAYERS, playing, sources } from '../src/sound';
import { daysOf } from '../src/stats';

const SILENT = { on: [], loud: Object.fromEntries(LAYERS.map((l) => [l, 0.6])), beat: 'beta', song: { on: true, loud: 0.45 }, slides: { all: 1, music: 1, nature: 1, game: 1, pet: 1, bell: 1 }, hush: false, fond: [], last: [], kept: [] };
const USUAL = { up: false, auto: false, awake: true, nudge: false, solo: false, once: 45, deep: false };

describe('reading the save', () => {
  it('starts empty when there is nothing, or nonsense', () => {
    for (const raw of [null, '', '{', '[]', '7', 'null', '{"timer":5,"settings":"x"}']) {
      expect(parse(raw).settings).toEqual({ focus: 25, short: 5, long: 15, muted: false, sound: SILENT, ...USUAL });
      expect(parse(raw).timer.status).toBe('idle');
    }
  });
  it('keeps what was stored', () => {
    const s = { ...empty(), task: 'อ่านหนังสือ', settings: { focus: 50, short: 10, long: 20, muted: true, sound: SILENT, ...USUAL, auto: true } };
    expect(parse(JSON.stringify(s))).toEqual(s);
  });
  it('pulls minutes back into range', () => {
    const s = parse(JSON.stringify({ settings: { focus: 0, short: 999, long: 'x' } }));
    expect(s.settings).toEqual({ focus: 1, short: 60, long: 15, muted: false, sound: SILENT, ...USUAL });
  });
  it('drops a timer that cannot be right', () => {
    const s = parse(JSON.stringify({ timer: { phase: 'focus', status: 'running', length: null, endsAt: 'soon' } }));
    expect(s.timer.status).toBe('idle');
  });
});

describe('sounds', () => {
  const read = (sound: unknown) => parse(JSON.stringify({ settings: { sound } })).settings.sound;
  it('keeps the chosen ones and drops what does not exist', () => {
    expect(read({ on: ['rain', 'drums', 'beat'], loud: { rain: 0.3, beat: 9 }, beat: 'gamma' })).toMatchObject({ on: ['beat', 'rain'], loud: { rain: 0.3, beat: 1, waves: 0.6 }, beat: 'gamma' });
    expect(read({ on: 'rain', loud: 4, beat: 'toString' })).toEqual(SILENT);
  });
  it('plays the tone in focus only', () => {
    const s = read({ on: ['beat', 'forest'], beat: 'alpha' });
    expect(sources(s, true)).toEqual({ alpha: 0.6, forest: 0.6 });
    expect(sources(s, false)).toEqual({ forest: 0.6 });
  });
  it('plays the song from the start, until it is turned off or the page is left', () => {
    const idle = { running: false, focus: true, trying: false, away: false }, s = read({ on: ['rain'] });
    expect(playing(s, idle)).toEqual({ song: 0.45 });
    expect(playing(s, { ...idle, away: true })).toEqual({});
    expect(playing(read({ song: { on: false, loud: 0.3 } }), idle)).toEqual({});
    const focus = playing(s, { ...idle, running: true, away: true });
    expect(Object.keys(focus)).toEqual(['rain', 'song']);
    expect(focus.song).toBeLessThan(0.45);
  });
  it('never plays two pieces of music at once', () => {
    const s = read({ on: ['music'] });
    expect(playing(s, { running: true, focus: true, trying: false, away: false })).toEqual({ music: 0.6 });
    expect(playing(s, { running: false, focus: true, trying: false, away: false })).toEqual({ song: 0.45 });
  });
  const now = { running: true, focus: true, trying: false, away: false };
  it('keeps ambient sources with personal music outside a focus round', () => {
    const sound = read({ on: ['rain', 'music'], loud: { rain: 0.3 } });
    const idle = { running: false, focus: false, trying: false, away: false };
    expect(playing(sound, { ...idle, personal: true })).toEqual({ rain: 0.3 });
    expect(playing(sound, { ...idle, personal: true, alone: 'waves' })).toEqual({ waves: 0.6 });
    expect(playing({ ...sound, hush: true }, { ...idle, personal: true })).toEqual({});
  });
  it('keeps a manually selected island loop when its window closes', () => {
    const sound = read({ on: ['music'], loud: { music: 0.4 } });
    const idle = { running: false, focus: false, trying: false, away: false, islandRadio: 'music' } as const;
    expect(playing(sound, idle)).toEqual({ music: 0.4 });
    expect(playing(sound, { ...idle, islandLevel: 0.5 })).toEqual({ music: 0.2 });
    expect(playing(sound, { ...idle, islandLevel: 0 })).toEqual({});
  });
  it('turns every kind down by its own slider and by the one for everything, and all of it off', () => {
    const s = read({ on: ['waves', 'music'], slides: { all: 0.5, nature: 0.5 } }), quiet = read({ on: ['waves'], hush: true });
    expect(playing(s, now)).toEqual({ waves: 0.15, music: 0.3 });
    expect(playing(quiet, { ...now, rain: 1, alone: 'fire' })).toEqual({});
  });
  it('plays one sound by itself while it is tried', () => {
    expect(playing(read({ on: ['waves', 'fire'] }), { ...now, running: false, alone: 'river' })).toEqual({ river: 0.6 });
  });
  it('lets the island rain only where no other rain was chosen', () => {
    expect(playing(read({}), { ...now, rain: 1 })).toHaveProperty('drizzle');
    for (const l of ['rain', 'window', 'garden', 'far']) expect(playing(read({ on: [l] }), { ...now, rain: 1 })).not.toHaveProperty('drizzle');
  });
  it('takes a whole mix, remembers what was played, and keeps a mix of one\'s own', () => {
    const s = blend(read({}), BLENDS.rainy);
    expect(s.on).toEqual(['rain', 'window', 'fire']); expect(s.loud.window).toBe(0.3); expect(s.song.on).toBe(true);
    const t = flip(flip(s, 'fire'), 'cafe'); expect(t.on).toEqual(['rain', 'window', 'cafe']); expect(t.last[0]).toBe('cafe'); expect(new Set(t.last).size).toBe(t.last.length);
    const kept = read(keepBlend(t, 'ของฉัน')); expect(kept.kept).toEqual([{ name: 'ของฉัน', on: ['rain', 'window', 'cafe'], loud: { rain: 0.6, window: 0.3, cafe: 0.6 } }]);
    const silent = blend(kept, BLENDS.silent, true); expect(playing(silent, now)).toEqual({}); expect(silent.kept).toHaveLength(1);
    expect(read({ kept: [{ name: ' ', on: ['rain'] }, { name: 'x', on: ['nothing'] }, 7], fond: ['rain', 'drums'], last: ['fire', 'fire', 'x'] })).toMatchObject({ kept: [], fond: ['rain'], last: ['fire'] });
  });
});

describe('rounds and subjects', () => {
  const read = (v: object) => parse(JSON.stringify(v));
  it('turns the day totals of an older save into rounds, and loses no minutes', () => {
    const s = read({ days: { '2026-12-22': { minutes: 80, rounds: 3 }, '2026-12-23': { minutes: 25, rounds: 1 }, junk: 4 } });
    expect(s.log.map((e) => [e.min, e.vague])).toEqual([[28, true], [26, true], [26, true], [25, true]]);
    expect(daysOf(s.log)).toEqual({ '2026-12-22': { minutes: 80, rounds: 3 }, '2026-12-23': { minutes: 25, rounds: 1 } });
  });
  it('reads rounds in order, once each, and prefers them to totals', () => {
    const s = read({ days: { '2026-12-22': { minutes: 80, rounds: 3 } }, log: [{ at: 2e12, min: 25, sub: 'a' }, { at: 1e12, min: 9e9, sub: 5 }, { at: 2e12, min: 25, sub: 'a' }, { at: 'x' }, null] });
    expect(s.log).toEqual([{ at: 1e12, min: 1440, sub: '' }, { at: 2e12, min: 25, sub: 'a' }]);
  });
  it('drops subjects without a name or with a used id, and forgets a choice that is gone', () => {
    const s = read({ subjects: [{ id: 'a', name: ' คณิต ', tone: 99 }, { id: 'a', name: 'ซ้ำ' }, { id: 'b', name: '  ' }, { id: 'c', name: 'เก่า', tone: 1, gone: true }], subject: 'c' });
    expect(s.subjects).toEqual([{ id: 'a', name: 'คณิต', tone: 7 }, { id: 'c', name: 'เก่า', tone: 1, gone: true }]);
    expect(s.subject).toBe('');
  });
});
