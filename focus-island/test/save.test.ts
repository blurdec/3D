import { describe, expect, it } from 'vitest';
import { empty, parse } from '../src/save';

describe('reading the save', () => {
  it('starts empty when there is nothing, or nonsense', () => {
    for (const raw of [null, '', '{', '[]', '7', 'null', '{"timer":5,"settings":"x"}']) {
      expect(parse(raw).settings).toEqual({ focus: 25, short: 5, long: 15, muted: false });
      expect(parse(raw).timer.status).toBe('idle');
    }
  });
  it('keeps what was stored', () => {
    const s = { ...empty(), task: 'อ่านหนังสือ', settings: { focus: 50, short: 10, long: 20, muted: true } };
    expect(parse(JSON.stringify(s))).toEqual(s);
  });
  it('pulls minutes back into range', () => {
    const s = parse(JSON.stringify({ settings: { focus: 0, short: 999, long: 'x' } }));
    expect(s.settings).toEqual({ focus: 1, short: 60, long: 15, muted: false });
  });
  it('drops a timer that cannot be right', () => {
    const s = parse(JSON.stringify({ timer: { phase: 'focus', status: 'running', length: null, endsAt: 'soon' } }));
    expect(s.timer.status).toBe('idle');
  });
});
