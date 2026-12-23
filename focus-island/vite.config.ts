import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [cloudflare()],
  // 5188 belongs to meet-the-deep, 5290 and 5291 to the globe.
  server: { port: 5390, strictPort: true },
  preview: { port: 5391, strictPort: true },
  // The app, and the public page of a shared card, which has no 3D in it.
  environments: { client: { build: { chunkSizeWarningLimit: 800, rollupOptions: { input: { index: 'index.html', card: 'card.html' } } } } },
});
