import { describe, expect, it } from 'vitest';
import { empty, parse } from '../src/save';
import { sources } from '../src/sound';

const SILENT = { on: [], loud: { beat: 0.6, waves: 0.6, rain: 0.6, forest: 0.6, fire: 0.6, music: 0.6 }, beat: 'beta' };

describe('reading the save', () => {
  it('starts empty when there is nothing, or nonsense', () => {
    for (const raw of [null, '', '{', '[]', '7', 'null', '{"timer":5,"settings":"x"}']) {
      expect(parse(raw).settings).toEqual({ focus: 25, short: 5, long: 15, muted: false, sound: SILENT });
      expect(parse(raw).timer.status).toBe('idle');
    }
  });
  it('keeps what was stored', () => {
    const s = { ...empty(), task: 'อ่านหนังสือ', settings: { focus: 50, short: 10, long: 20, muted: true, sound: SILENT } };
    expect(parse(JSON.stringify(s))).toEqual(s);
  });
  it('pulls minutes back into range', () => {
    const s = parse(JSON.stringify({ settings: { focus: 0, short: 999, long: 'x' } }));
    expect(s.settings).toEqual({ focus: 1, short: 60, long: 15, muted: false, sound: SILENT });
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
});
