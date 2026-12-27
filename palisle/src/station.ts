/* Which YouTube addresses can play inside the page. No page here. */

/** Lofi Girl's channel, so that the official station follows whatever it sends live. */
const CHANNELS: Readonly<Record<string, string>> = { '@lofigirl': 'UCSJ4gkVC6NrvII8umztf0Ow' };
const PLAYER = 'https://www.youtube-nocookie.com/embed';
const ID = /^[\w-]{11}$/, LIST = /^[\w-]{12,64}$/, CHANNEL = /^UC[\w-]{22}$/;

export function embedOf(address: string): string | undefined {
  let url: URL;
  try { url = new URL(address); } catch { return undefined; }
  if (url.protocol !== 'https:') return undefined;
  const host = url.hostname.replace(/^(www|m|music)\./, ''), parts = url.pathname.split('/').filter(Boolean), [first = '', second = ''] = parts;
  const of = (path: string, more: Record<string, string> = {}): string => `${PLAYER}/${path}?${new URLSearchParams({ ...more, enablejsapi: '1', autoplay: '1', playsinline: '1', rel: '0' })}`;
  if (host === 'youtu.be') return ID.test(first) ? of(first) : undefined;
  if (host !== 'youtube.com') return undefined;
  const video = first === 'watch' ? url.searchParams.get('v') ?? '' : first === 'live' || first === 'embed' || first === 'shorts' ? second : '';
  if (ID.test(video)) return of(video);
  const list = url.searchParams.get('list') ?? '';
  if (first === 'playlist' && LIST.test(list)) return of('videoseries', { list });
  const channel = first === 'channel' ? second : CHANNELS[first.toLowerCase()] ?? '';
  return CHANNEL.test(channel) ? of('live_stream', { channel }) : undefined;
}
