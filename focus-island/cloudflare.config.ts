import { bindings, exports, defineConfig, triggers } from 'cf/config';
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'focus-island',
    entrypoint,
    exports: { RoomLive: exports.durableObject({ storage: 'sqlite' }) },
    compatibilityDate: '2026-12-17',
    // Files are served without waking the Worker. It writes the public pages, for which there are no files, and keeps the empty shell they are written into to itself.
    assets: { runWorkerFirst: ['/api/*', '/c/*', '/shell', '/shell.html'] },
    observability: { enabled: true },
    // Tells people that their round is over when the page is closed (worker/push.ts).
    triggers: [triggers.scheduled({ schedule: '* * * * *' })],
    // The old address, focus-island.blurdec.workers.dev, stays open and sends people here (src/move.ts).
    // Without this line a deploy closes it, and islands begun there without an account could not be fetched any more.
    domains: ['island.blurdec.homes'],
    workersDev: true,
    previewUrls: false,
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({ id: 'fad09877-ce8b-46ff-97a2-4faf7f980d64', name: 'focus-island' }),
      // Ten tries a minute from one place to make, find or join a group.
      DOOR: bindings.rateLimit({ namespace: '4101', simple: { limit: 10, period: 60 } }),
      // Every call from one place in a minute. High, because a school or a phone network shares one address among many people.
      CROWD: bindings.rateLimit({ namespace: '4102', simple: { limit: 600, period: 60 } }),
      // From Google Cloud, Google Auth Platform, Clients. It is public, and only works on https://island.blurdec.homes.
      // While it is empty nobody can sign in.
      GOOGLE_CLIENT_ID: bindings.text<string>('855821522917-0v0i2hah6gh7okjs9s0t0mbtc83n9grl.apps.googleusercontent.com'),
      GOOGLE_KEYS: bindings.text<string>('https://www.googleapis.com/oauth2/v3/certs'),
      // Chrome and Android, Safari and iPhone, Firefox, Edge.
      PUSH_TO: bindings.text<string>('https://fcm.googleapis.com https://web.push.apple.com https://updates.push.services.mozilla.com *.notify.windows.com'),
    },
  },
});
