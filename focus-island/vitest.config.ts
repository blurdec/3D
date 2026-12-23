import { defineConfig } from 'vitest/config';

// The server tests run the finished build, so nothing here needs the Cloudflare plugin.
export default defineConfig({ test: { include: ['test/**/*.test.ts'] } });
