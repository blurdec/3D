import { feedFor, PERIOD_DAYS, type Filter, type MinMag, type Period } from './filter';
import { parseEvent, parseFeed, type Feed, type Quake } from './quake';

const ROOT = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/';
export const FEED_ROOT = `${ROOT}summary/`;

/** USGS rebuilds every summary feed once a minute. */
const FEED_UPDATE_MS = 60_000;
const TIMEOUT_MS = 25_000;

/** How often the page asks again. The 30-day feeds are large, so they wait longer. */
export const REFRESH_MS: Record<Period, number> = { day: 90_000, week: 180_000, month: 600_000 };

export type FailReason = 'network' | 'server' | 'format';
export class FeedError extends Error {
  constructor(readonly reason: FailReason, options?: ErrorOptions) {
    super(`Could not load the USGS feed (${reason})`, options);
  }
}

interface Saved {
  filter: Filter;
  at: number;
  feed: Feed;
}

interface Tools {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  now: () => number;
}

export class QuakeSource {
  private readonly store = new Map<string, Saved>();
  private readonly pending = new Map<string, Promise<Feed>>();

  constructor(private readonly tools: Tools = { fetch: (url, init) => fetch(url, init), now: () => Date.now() }) {}

  /** Loads the feed for a filter. Within a minute of the last answer it reuses that answer. */
  load(filter: Filter): Promise<Feed> {
    const name = feedFor(filter);
    const saved = this.store.get(name);
    if (saved && this.tools.now() - saved.at < FEED_UPDATE_MS) return Promise.resolve(saved.feed);

    let request = this.pending.get(name);
    if (!request) {
      request = this.request(`${FEED_ROOT}${name}.geojson`, parseFeed)
        .then((feed) => {
          this.store.set(name, { filter: { ...filter }, at: this.tools.now(), feed });
          return feed;
        })
        .finally(() => this.pending.delete(name));
      this.pending.set(name, request);
    }
    return request;
  }

  /** The newest data already in memory that covers this filter, or null. */
  saved(filter: Filter): Feed | null {
    let best: Feed | null = null;
    for (const entry of this.store.values()) {
      const covers =
        PERIOD_DAYS[entry.filter.period] >= PERIOD_DAYS[filter.period] &&
        feedFloor(entry.filter.minMag) <= feedFloor(filter.minMag);
      if (covers && (!best || entry.feed.generated > best.generated)) best = entry.feed;
    }
    return best;
  }

  /** One event, also when it is older than any feed. */
  event(id: string): Promise<Quake> {
    return this.request(`${ROOT}detail/${encodeURIComponent(id)}.geojson`, parseEvent);
  }

  private async request<T>(url: string, parse: (raw: unknown) => T): Promise<T> {
    let response: Response;
    try {
      response = await this.tools.fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (cause) {
      throw new FeedError('network', { cause });
    }
    if (!response.ok) throw new FeedError('server');
    try {
      return parse(await response.json());
    } catch (cause) {
      // The timeout can also strike while the body is still arriving.
      const timedOut = cause instanceof DOMException && cause.name === 'TimeoutError';
      throw new FeedError(timedOut ? 'network' : 'format', { cause });
    }
  }
}

/** The 6+ filter reads the 4.5+ feed, so both hold the same events. */
const feedFloor = (minMag: MinMag) => Math.min(minMag, 4.5);
