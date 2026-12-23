import { describe, expect, it } from 'vitest';
import sample from './fixtures/usgs-sample.json';
import { FEED_ROOT, FeedError, QuakeSource, REFRESH_MS } from '../src/data/source';

const week = { period: 'week', minMag: 0 } as const;

/** Answers like the USGS server and records what was asked. */
function server(answer: () => Response | Promise<Response> = () => Response.json(sample)) {
  const asked: string[] = [];
  const state = { now: 1_000_000, answer };
  const source = new QuakeSource({
    fetch: async (url) => { asked.push(String(url)); return state.answer(); },
    now: () => state.now,
  });
  return { asked, state, source };
}

describe('QuakeSource', () => {
  it('asks USGS for the feed that fits the filter', async () => {
    const { source, asked } = server();
    const result = await source.load(week);
    expect(asked).toEqual([`${FEED_ROOT}all_week.geojson`]);
    expect(result.quakes).toHaveLength(6);
    expect(result.generated).toBe(sample.metadata.generated);
  });

  it('never asks for the same feed twice within a minute', async () => {
    const { source, asked, state } = server();
    await source.load(week);
    state.now += 59_000;
    await source.load(week);
    expect(asked).toHaveLength(1);
    state.now += 2_000;
    await source.load(week);
    expect(asked).toHaveLength(2);
  });

  it('shares one request between two callers', async () => {
    const { source, asked } = server();
    await Promise.all([source.load(week), source.load(week)]);
    expect(asked).toHaveLength(1);
  });

  it.each([
    ['offline', () => Promise.reject(new TypeError('Failed to fetch')), 'network'],
    ['server error', () => new Response('', { status: 503 }), 'server'],
    ['a page that is not JSON', () => new Response('<html>'), 'format'],
    ['JSON that is not a feed', () => Response.json({ hello: 1 }), 'format'],
  ] as const)('reports the reason when it fails: %s', async (_name, answer, reason) => {
    const { source } = server(answer);
    const error = await source.load(week).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FeedError);
    expect((error as FeedError).reason).toBe(reason);
  });

  it('can try again right after a failure', async () => {
    const { source, state, asked } = server(() => new Response('', { status: 500 }));
    await source.load(week).catch(() => {});
    state.answer = () => Response.json(sample);
    expect((await source.load(week)).quakes).toHaveLength(6);
    expect(asked).toHaveLength(2);
  });

  it('keeps the last good data available after a refresh fails', async () => {
    const { source, state } = server();
    await source.load(week);
    state.now += 120_000;
    state.answer = () => new Response('', { status: 500 });
    await source.load(week).catch(() => {});
    expect(source.saved(week)?.generated).toBe(sample.metadata.generated);
  });

  it('can answer a narrower filter from a wider feed it already has', async () => {
    const { source } = server();
    await source.load(week);
    expect(source.saved({ period: 'day', minMag: 4.5 })).not.toBeNull();
    expect(source.saved({ period: 'month', minMag: 4.5 })).toBeNull();
  });
});

it('refreshes no more often than USGS updates the feeds', () => {
  for (const ms of Object.values(REFRESH_MS)) expect(ms).toBeGreaterThanOrEqual(60_000);
});

describe('one event from a link', () => {
  const event = sample.features.find((f) => f.id === 'us7000u727')!;
  it('asks USGS for that event only', async () => {
    const { source, asked } = server(() => Response.json(event));
    expect((await source.event('us7000u727')).place).toBe('East of Hokkaido, Japan');
    expect(asked).toEqual(['https://earthquake.usgs.gov/earthquakes/feed/v1.0/detail/us7000u727.geojson']);
  });
  it('fails plainly when USGS does not know it', async () => {
    const { source } = server(() => new Response('', { status: 404 }));
    await expect(source.event('nope1234')).rejects.toBeInstanceOf(FeedError);
  });
});
