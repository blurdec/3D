import { defineConfig } from 'vitest/config';
import { tongues } from './i18n/plugin.ts';

// The server tests run the finished build, so nothing here needs the Cloudflare plugin.
export default defineConfig({ plugins: [tongues(true)], test: { include: ['test/**/*.test.ts'] } });
