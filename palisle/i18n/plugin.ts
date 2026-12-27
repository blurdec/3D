import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { isThai, said } from './thai.ts';

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url)), TONGUE = at('../src/tongue.ts');
/** Puts English into the page itself, once it has been read and before the app starts. */
const turn = `self.enPage=function(){var E=self.EN,w=document.createTreeWalker(document.documentElement,5),n;while(n=w.nextNode()){if(n.nodeType===3){let t=n.data.trim();if(t&&E[t])n.data=n.data.replace(t,()=>E[t])}else for(const a of n.attributes)if(E[a.value])a.value=E[a.value]}}`;
const list = (): string => `self.EN=${JSON.stringify(JSON.parse(readFileSync(at('./en.json'), 'utf8')))};document.documentElement.lang='en';${turn}`;
/** Runs in the head. The list has to be there before the app, and only document.write makes the page wait for it. */
const ask = (src: string): string => `(function(l,q,k){try{k=(/^(island\\.blurdec\\.homes|focus-island\\.blurdec\\.workers\\.dev)$/.test(location.hostname)?'focus-island':'palisle')+'-lang';q=new URLSearchParams(location.search).get('lang');if(q==='en'||q==='th')localStorage.setItem(k,q);l=q||localStorage.getItem(k)}catch(e){}if(l==='en')document.write('<script src="${src}"><\\/script>')})()`;

/** Has the Thai in the code said in the language of the page, but for the office, which is Thai only. `everywhere` is for tests, which have no client. */
export function tongues(everywhere = false): Plugin {
  let name = '/en.js';
  return {
    name: 'tongues', enforce: 'pre',
    applyToEnvironment: (e) => everywhere || e.name === 'client',
    configResolved(c) { if (c.command === 'build') name = `/assets/en-${createHash('sha256').update(list()).digest('base64url').slice(0, 8)}.js`; },
    buildStart() { if (name !== '/en.js') this.emitFile({ type: 'asset', fileName: name.slice(1), source: list() }); },
    configureServer(s) { s.middlewares.use('/en.js', (_, res) => { res.setHeader('content-type', 'text/javascript'); res.end(list()); }); },
    transform(code, id) {
      const [file = ''] = id.split('?');
      if (!file.endsWith('.ts') || !file.includes('/src/') || file.includes('/node_modules/') || file === TONGUE || file.endsWith('/src/office.ts') || !(isThai(code) || code.includes('th-TH'))) return;
      const out = said(code, file); if (!out.keys.length) return;
      return { code: `import { __say } from ${JSON.stringify(TONGUE)}; ${out.code}`, map: null };
    },
    transformIndexHtml: { order: 'post', handler: (_, { path }) => (/shell|office/.test(path) ? undefined : [
      { tag: 'script', children: ask(name), injectTo: 'head-prepend' },
      { tag: 'script', children: 'self.enPage&&enPage()', injectTo: 'body' },
    ]) },
  };
}
