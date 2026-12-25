import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'focus-island',
    entrypoint,
    compatibilityDate: '2026-12-17',
    // Everything else is a file and never wakes the Worker.
    assets: { runWorkerFirst: ['/api/*', '/c/*'] },
    observability: { enabled: true },
    // The old address, focus-island.blurdec.workers.dev, stays open and sends people here (src/move.ts).
    domains: ['island.blurdec.homes'],
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({ id: 'fad09877-ce8b-46ff-97a2-4faf7f980d64', name: 'focus-island' }),
      // Ten tries a minute from one place to make, find or join a group.
      DOOR: bindings.rateLimit({ namespace: '4101', simple: { limit: 10, period: 60 } }),
      // From Google Cloud, APIs & Services, Credentials. It is public. While it is empty nobody can sign in.
      GOOGLE_CLIENT_ID: bindings.text<string>(''),
      GOOGLE_KEYS: bindings.text<string>('https://www.googleapis.com/oauth2/v3/certs'),
    },
  },
});
