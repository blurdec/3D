import { defineConfig } from 'vite';

// Link previews need full addresses. Vercel gives the live domain at build time.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = host ? `https://${host}` : 'http://localhost:5188';

export default defineConfig({
  server: { port: 5188, strictPort: true },
  build: { chunkSizeWarningLimit: 900 },
  plugins: [{ name: 'site-address', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE%', site) } }],
});
