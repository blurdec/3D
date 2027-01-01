import { expect, test, vi } from 'vitest';
import { fromKey, keyOf, playerUrl, playlistsOf, tubeOf, videosOf } from '../src/youtube';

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
test('their playlists are read page by page, and a private one becomes its videos', async () => {
  const asked: URL[] = [], answers: unknown[] = [
    { nextPageToken: 'n', items: [{ id: list, snippet: { title: 'Study' }, contentDetails: { itemCount: 3 }, status: { privacyStatus: 'private' } }, { id: 'bad', contentDetails: { itemCount: 2 } }, null] },
    { items: [{ id: `${list}2`, snippet: { title: 'Empty' }, contentDetails: { itemCount: 0 } }] },
    { items: [v, 'nope', 'zzzzzzzzzz1'].map((videoId) => ({ contentDetails: { videoId } })).concat({ contentDetails: { videoId: 'hidden00000' }, status: { privacyStatus: 'private' } } as never) },
  ];
  vi.stubGlobal('fetch', async (url: URL, o: { headers: Record<string, string> }) => { asked.push(new URL(url)); expect(o.headers.Authorization).toBe('Bearer t'); return Response.json(answers.shift()); });
  expect(await playlistsOf('t')).toEqual([{ id: list, title: 'Study', count: 3, closed: true }]);
  expect(asked[1]!.searchParams.get('pageToken')).toBe('n');
  const found = await videosOf('t', list);
  expect(found).toEqual({ video: v, rest: ['zzzzzzzzzz1'] });
  expect(new URL(playerUrl(found!, 'https://a.test')).searchParams.get('playlist')).toBe('zzzzzzzzzz1');
  vi.stubGlobal('fetch', async () => Response.json({ error: { errors: [{ reason: 'accessNotConfigured' }] } }, { status: 403 }));
  await expect(playlistsOf('t')).rejects.toThrow('403 accessNotConfigured');
  vi.unstubAllGlobals();
});
