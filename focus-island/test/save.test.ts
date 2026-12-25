import { describe, expect, it } from 'vitest';
import { empty, parse } from '../src/save';
import { playing, sources } from '../src/sound';
import { daysOf } from '../src/stats';

const SILENT = { on: [], loud: { beat: 0.6, waves: 0.6, rain: 0.6, forest: 0.6, fire: 0.6, music: 0.6 }, beat: 'beta', song: { on: true, loud: 0.45 } };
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
  it('plays the tone in focus only, and birds or crickets by the hour', () => {
    const s = read({ on: ['beat', 'forest'], beat: 'alpha' });
    expect(sources(s, true, 'day')).toEqual({ alpha: 0.6, birds: 0.6 });
    expect(sources(s, false, 'night')).toEqual({ night: 0.6 });
  });
  it('plays the song from the start, until it is turned off or the page is left', () => {
    const idle = { running: false, focus: true, trying: false, away: false, part: 'day' as const }, s = read({ on: ['rain'] });
    expect(playing(s, idle)).toEqual({ song: 0.45 });
    expect(playing(s, { ...idle, away: true })).toEqual({});
    expect(playing(read({ song: { on: false, loud: 0.3 } }), idle)).toEqual({});
    const focus = playing(s, { ...idle, running: true, away: true });
    expect(Object.keys(focus)).toEqual(['rain', 'song']);
    expect(focus.song).toBeLessThan(0.45);
  });
  it('never plays two pieces of music at once', () => {
    const s = read({ on: ['music'] });
    expect(playing(s, { running: true, focus: true, trying: false, away: false, part: 'day' })).toEqual({ music: 0.6 });
    expect(playing(s, { running: false, focus: true, trying: false, away: false, part: 'day' })).toEqual({ song: 0.45 });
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
