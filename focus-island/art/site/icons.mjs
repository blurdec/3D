/* The app's line icons as one file for the public pages: node art/site/icons.mjs */
import { readFileSync, writeFileSync } from 'node:fs';
const at = (p) => new URL(`../../${p}`, import.meta.url);
writeFileSync(at('public/i/icons.svg'), `<svg xmlns="http://www.w3.org/2000/svg">${[...readFileSync(at('play.html'), 'utf8').matchAll(/<symbol [\s\S]*?<\/symbol>/g)].map(([s]) => s).join('')}</svg>\n`);
