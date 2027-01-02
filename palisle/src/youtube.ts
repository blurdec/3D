/** What a pasted YouTube link points at. Only ids are kept: the address to open is always written by us. */
export interface Tube { video?: string; list?: string; /** The videos after the first, for a list only its owner can open. */ rest?: string[] }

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
  for (const [k, v] of Object.entries({ autoplay: '1', playsinline: '1', rel: '0', enablejsapi: '1', origin, ...(t.list && { list: t.list }), ...(t.rest?.length && { playlist: t.rest.join(',') }) })) url.searchParams.set(k, v);
  return url.href;
}

export const YOUTUBE_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';
export interface Mine { id: string; title: string; count: number; /** Only its owner can open it, and the player does not know who that is. */ closed: boolean }

async function* pages(what: string, search: Record<string, string>, token: string): AsyncGenerator<unknown> {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${what}`);
  url.search = new URLSearchParams({ maxResults: '50', ...search }).toString();
  for (let page = 0; page < 4; page++) {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) {
      const said = await response.json().catch(() => null) as { error?: { errors?: { reason?: string }[] } } | null;
      throw new Error(`youtube response ${response.status} ${said?.error?.errors?.[0]?.reason ?? ''}`.trim());
    }
    const data = await response.json() as { items?: unknown[]; nextPageToken?: string };
    if (Array.isArray(data.items)) yield* data.items;
    if (!data.nextPageToken) return;
    url.searchParams.set('pageToken', data.nextPageToken);
  }
}
/** The playlists of whoever gave leave, at most 200. */
export async function playlistsOf(token: string): Promise<Mine[]> {
  const found: Mine[] = [];
  for await (const item of pages('playlists', { part: 'snippet,contentDetails,status', mine: 'true', fields: 'nextPageToken,items(id,snippet/title,contentDetails/itemCount,status/privacyStatus)' }, token)) {
    const p = item as { id?: unknown; snippet?: { title?: unknown }; contentDetails?: { itemCount?: unknown }; status?: { privacyStatus?: unknown } } | null, count = Number(p?.contentDetails?.itemCount);
    if (typeof p?.id === 'string' && LIST.test(p.id) && count > 0) found.push({ id: p.id, title: typeof p.snippet?.title === 'string' ? p.snippet.title.slice(0, 120) : '', count, closed: p.status?.privacyStatus === 'private' });
  }
  return found;
}
export async function videosOf(token: string, list: string): Promise<Tube | undefined> {
  const ids: string[] = [];
  for await (const item of pages('playlistItems', { part: 'contentDetails,status', playlistId: list, fields: 'nextPageToken,items(contentDetails/videoId,status/privacyStatus)' }, token)) {
    const v = item as { contentDetails?: { videoId?: unknown }; status?: { privacyStatus?: unknown } } | null, id = v?.contentDetails?.videoId;
    if (typeof id === 'string' && VIDEO.test(id) && v?.status?.privacyStatus !== 'private') ids.push(id);
  }
  const [video, ...rest] = ids;
  return video ? { video, rest } : undefined;
}
