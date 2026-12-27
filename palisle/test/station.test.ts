import { describe, expect, it } from 'vitest';
import { embedOf } from '../src/station';

const path = (u: string): string => new URL(u).pathname;
describe('stations that play in the page', () => {
  it('plays the official station from its channel, on the no-cookie player', () => {
    const src = embedOf('https://youtube.com/@lofigirl')!;
    expect(new URL(src).origin).toBe('https://www.youtube-nocookie.com');
    expect(path(src)).toBe('/embed/live_stream');
    expect(new URL(src).searchParams.get('channel')).toMatch(/^UC[\w-]{22}$/);
    expect(new URL(src).searchParams.get('enablejsapi')).toBe('1');
  });
  it('reads videos, live streams and lists', () => {
    for (const u of ['https://youtu.be/abcdefghijk', 'https://www.youtube.com/watch?v=abcdefghijk&t=4', 'https://m.youtube.com/live/abcdefghijk']) expect(path(embedOf(u)!)).toBe('/embed/abcdefghijk');
    expect(path(embedOf('https://youtube.com/playlist?list=PL0123456789abcd')!)).toBe('/embed/videoseries');
  });
  it('leaves everything else to be opened as a link', () => {
    for (const u of ['http://youtu.be/abcdefghijk', 'https://youtube.com.evil.test/watch?v=abcdefghijk', 'https://example.com/radio.mp3', 'https://youtube.com/@someoneelse', 'https://youtube.com/watch?v=../../x', 'nonsense']) expect(embedOf(u)).toBeUndefined();
  });
});
