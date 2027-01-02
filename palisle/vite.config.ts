import { milestones } from './src/scenery';
import { cloudflare } from '@cloudflare/vite-plugin';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { tongues } from './i18n/plugin.ts';
import { ROBOTS } from './src/bots.ts';

const models = ['eng', 'tha'].map((code) => {
  const file = code + '.traineddata.gz';
  return { file, bytes: readFileSync(new URL(`./node_modules/@tesseract.js-data/${code}/4.0.0_best_int/${file}`, import.meta.url)) };
});
const modelRoot = '/assets/ocr-' + createHash('sha256').update(Buffer.concat(models.map((m) => m.bytes))).digest('hex').slice(0, 12);
const ocrModels = (): Plugin => ({
  name: 'local-ocr-models', applyToEnvironment: (env) => env.name === 'client',
  generateBundle() {
    for (const { file, bytes } of models) this.emitFile({ type: 'asset', fileName: modelRoot.slice(1) + '/' + file, source: bytes });
    const notices = ['tesseract.js/LICENSE.md', 'tesseract.js-core/LICENSE', 'tesseract.js/dist/worker.min.js.LICENSE.txt'];
    const source = notices.map((file) => file + '\n\n' + readFileSync(new URL('./node_modules/' + file, import.meta.url), 'utf8')).join('\n\n');
    this.emitFile({ type: 'asset', fileName: modelRoot.slice(1) + '/LICENSES.txt', source });
  },
  configureServer(server) {
    for (const { file, bytes } of models) server.middlewares.use(modelRoot + '/' + file, (_, res) => {
      res.setHeader('Content-Type', 'application/gzip'); res.end(bytes);
    });
  },
});

/** Writes /sw.js, with the names of the files it may keep. */
const worker = (): Plugin => ({
  name: 'offline-worker', apply: 'build', applyToEnvironment: (e) => e.name === 'client',
  generateBundle: { order: 'post', handler(_, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith('assets/') && !f.endsWith('.map') && !f.includes('-big-')).map((f) => `/${f}`).sort();
    files.push(...milestones.map((n) => `/i/grow-${n}-640.webp`));
    files.push(...['bear', 'cat', 'dog', 'fox', 'panda', 'rabbit'].map((pal) => `/i/${pal}-read.webp`));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8').replace('self.__ASSETS__', JSON.stringify(files)) });
  } },
});

/** Writes /robots.txt from the list the Worker uses too. */
const robots = (): Plugin => ({
  name: 'robots', apply: 'build', applyToEnvironment: (e) => e.name === 'client',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'robots.txt', source: ROBOTS }); },
});

/** Writes into every page what it may load and run, so a script that slips in from elsewhere does nothing. Only Google's sign-in and YouTube's player are let in, and only on the island's own page. */
const policy = (calendar: boolean): Plugin => ({
  name: 'page-policy', apply: 'build', enforce: 'post',
  transformIndexHtml: { order: 'post', handler(html, { path, bundle }) {
    const island = path === '/play.html', own = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]!).digest('base64')}'`);
    const rules = {
      'media-src': island ? ["'self'", 'blob:'] : ["'self'"],
      'default-src': ["'self'"], 'script-src': ["'self'", "'wasm-unsafe-eval'", ...own, ...(island ? ['https://accounts.google.com/gsi/client'] : [])],
      'style-src': ["'self'", "'unsafe-inline'", ...(island ? ['https://accounts.google.com/gsi/style'] : [])], 'img-src': ["'self'", 'data:', 'blob:'], 'font-src': ["'self'", 'data:'], 'worker-src': ["'self'", 'blob:'],
      // The old address looks whether the new one answers before it sends anyone there.
      'connect-src': ["'self'", 'data:', 'blob:', ...(island ? ['https://accounts.google.com/gsi/', 'https://palisle.blurdec.homes', ...(calendar ? ['https://www.googleapis.com/calendar/v3/', 'https://www.googleapis.com/youtube/v3/'] : [])] : [])],
      'frame-src': island ? ['https://accounts.google.com/gsi/', 'https://www.youtube-nocookie.com'] : ["'none'"], 'object-src': ["'none'"], 'base-uri': ["'none'"], 'form-action': ["'self'"],
    };
    // After the line with the letters used, which has to come early, and before the first script.
    const [charset] = /<meta charset="utf-8">/i.exec(html) ?? []; if (!charset) throw new Error(`${path} does not say its charset`);
    const meta = `${charset}\n<meta http-equiv="Content-Security-Policy" content="${Object.entries(rules).map(([k, v]) => `${k} ${v.join(' ')}`).join('; ')}">`;
    // The public pages are words first, so the Thai letters come with the page and the lines do not wrap twice.
    const early = path === '/shell.html' ? Object.keys(bundle ?? {}).filter((f) => /mitr-thai-(400|500)-normal.*\.woff2$/.test(f)).map((f) => `\n<link rel="preload" href="/${f}" as="font" type="font/woff2" crossorigin>`).join('') : '';
    return html.replace(charset, '').replace(/<head>/i, (head) => `${head}\n${meta}${early}`);
  } },
});

/** The day and the commit this was built from, so a report can say which version it is about. */
const built = (() => { try { return `${new Date().toISOString().slice(0, 10)} ${execSync('git rev-parse --short HEAD', { cwd: import.meta.dirname }).toString().trim()}`; } catch { return 'unknown'; } })();

export default defineConfig(({ mode }) => ({
  define: { __BUILT__: JSON.stringify(built), __OCR_MODELS__: JSON.stringify(modelRoot) },
  plugins: [tongues(), cloudflare(), ocrModels(), worker(), robots(), policy(!!loadEnv(mode, import.meta.dirname, 'VITE_').VITE_GOOGLE_CALENDAR_CLIENT_ID)],
  // 5188 belongs to meet-the-deep, 5290 and 5291 to the globe.
  server: { port: 5390, strictPort: true },
  preview: { port: 5391, strictPort: true },
  // The app, the public page of a shared card, which has no 3D in it, the pages about privacy, terms and rules in both languages, the one that says whether the site works, and the office.
  environments: { client: { build: { chunkSizeWarningLimit: 800, /* Small pictures written into the code would all have to arrive before the timer does. Only the tiny blurred islands may, for they are what shows until the sharp one comes. */ assetsInlineLimit: (file) => (file.endsWith('.webp') ? file.includes('/first/blur/') : undefined), rollupOptions: { input: { play: 'play.html', shell: 'shell.html', card: 'card.html', office: 'office.html', status: 'status.html' } } } } },
}));
