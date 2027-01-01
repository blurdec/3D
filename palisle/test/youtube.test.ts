import { expect, test } from 'vitest';
import { fromKey, keyOf, playerUrl, tubeOf } from '../src/youtube';

const v = 'abcDEF12_-9', list = 'PLabcdefghijklmnop_-1';
test('every kind of YouTube link is understood', () => {
  for (const link of [`https://www.youtube.com/watch?v=${v}`, `https://youtu.be/${v}?si=abc`, `youtube.com/live/${v}?feature=share`, `https://m.youtube.com/shorts/${v}`, ` https://music.youtube.com/watch?v=${v}&si=x `, `https://www.youtube.com/watch?v=${v}&list=RD${v}`])
    expect([link, tubeOf(link)]).toEqual([link, { video: v }]);
  expect(tubeOf(`https://youtube.com/playlist?list=${list}`)).toEqual({ list });
  expect(tubeOf(`https://youtu.be/${v}?list=${list}`)).toEqual({ video: v, list });
});
test('anything else is turned away', () => {
  for (const link of ['', 'lofi', 'https://youtube.com/@lofigirl', `https://youtube.com.evil.test/watch?v=${v}`, `https://evil.test/watch?v=${v}`, `javascript:alert(1)//youtu.be/${v}`, 'https://youtu.be/abc"><script>', 'https://youtube.com/playlist?list=WL'])
    expect([link, tubeOf(link)]).toEqual([link, undefined]);
});
test('a saved link comes back, and opens only the player of YouTube', () => {
  for (const t of [{ video: v }, { list }, { video: v, list }]) expect(fromKey(keyOf(t))).toEqual(t);
  expect(fromKey('../evil.x')).toBeUndefined();
  const url = new URL(playerUrl({ list }, 'https://palisle.blurdec.homes'));
  expect([url.origin, url.pathname, url.searchParams.get('list'), url.searchParams.get('origin')]).toEqual(['https://www.youtube-nocookie.com', '/embed/videoseries', list, 'https://palisle.blurdec.homes']);
});
