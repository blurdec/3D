import { cloudflare } from '@cloudflare/vite-plugin';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { tongues } from './i18n/plugin.ts';

/** Writes /sw.js, with the names of the files it may keep. */
const worker = (): Plugin => ({
  name: 'offline-worker', apply: 'build', applyToEnvironment: (e) => e.name === 'client',
  generateBundle: { order: 'post', handler(_, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith('assets/') && !f.endsWith('.map')).map((f) => `/${f}`).sort();
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8').replace('self.__ASSETS__', JSON.stringify(files)) });
  } },
});

export default defineConfig({
  plugins: [tongues(), cloudflare(), worker()],
  // 5188 belongs to meet-the-deep, 5290 and 5291 to the globe.
  server: { port: 5390, strictPort: true },
  preview: { port: 5391, strictPort: true },
  // The app, the public page of a shared card, which has no 3D in it, the privacy page in both languages, and the office.
  environments: { client: { build: { chunkSizeWarningLimit: 800, rollupOptions: { input: { index: 'index.html', card: 'card.html', privacy: 'privacy.html', 'privacy-en': 'privacy-en.html', office: 'office.html' } } } } },
});
