/** What a pasted YouTube link points at. Only ids are kept: the address to open is always written by us. */
export interface Tube { video?: string; list?: string }

const HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'];
const VIDEO = /^[\w-]{11}$/, LIST = /^[\w-]{12,64}$/;

export function tubeOf(link: string): Tube | undefined {
  let url: URL;
  const text = link.trim();
  try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return undefined; }
  const host = url.hostname.toLowerCase(), [, first = '', second = ''] = url.pathname.split('/');
  if (host !== 'youtu.be' && !HOSTS.includes(host)) return undefined;
  const video = host === 'youtu.be' ? first : ['live', 'shorts', 'embed', 'v'].includes(first) ? second : url.searchParams.get('v') ?? '';
  const list = url.searchParams.get('list') ?? '';
  // "Watch later", the liked videos and the mixes made for one person play only on YouTube itself.
  const found = { ...(VIDEO.test(video) && { video }), ...(LIST.test(list) && !list.startsWith('RD') && { list }) };
  return found.video || found.list ? found : undefined;
}
export const keyOf = (t: Tube): string => `${t.video ?? ''}.${t.list ?? ''}`;
export const fromKey = (key: string): Tube | undefined => {
  const [video = '', list = ''] = key.split('.');
  const found = { ...(VIDEO.test(video) && { video }), ...(LIST.test(list) && { list }) };
  return found.video || found.list ? found : undefined;
};

export const PLAYER = 'https://www.youtube-nocookie.com';
export function playerUrl(t: Tube, origin: string): string {
  const url = new URL(`${PLAYER}/embed/${t.video ?? 'videoseries'}`);
  for (const [k, v] of Object.entries({ autoplay: '1', playsinline: '1', rel: '0', enablejsapi: '1', origin, ...(t.list && { list: t.list }) })) url.searchParams.set(k, v);
  return url.href;
}
