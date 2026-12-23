import { defineConfig } from 'vite';

export default defineConfig({
  // 5188 belongs to meet-the-deep, 5290 and 5291 to the globe.
  server: { port: 5390, strictPort: true },
  preview: { port: 5391, strictPort: true },
  build: { chunkSizeWarningLimit: 800 },
});
