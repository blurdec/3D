import { defineConfig } from 'vite';

export default defineConfig({
  // 5188 belongs to ocean-descent.
  server: { port: 5290, strictPort: true },
  preview: { port: 5291, strictPort: true },
  build: { chunkSizeWarningLimit: 700 },
});
