/* The owner of the site does not want arrows anywhere in it. What goes on or back says so in words, and what opens has a plus or three dots. */
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${d}/${f.name}`) : `${d}/${f.name}`));
const all = [...['src', 'web', 'help', 'i18n', 'worker'].flatMap(files), 'play.html', 'card.html', 'office.html', 'shell.html', 'public/i/icons.svg'].filter((f) => /\.(ts|json|html|css|svg)$/.test(f));
/** Comments may have them. */
const bare = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/ .*$/gm, '').replace(/<!--[\s\S]*?-->/g, '');
test('there are no arrows on the site', () => {
  for (const f of all) {
    const s = bare(readFileSync(f, 'utf8'));
    expect([f, s.match(/.{0,30}[\u2190-\u21ff\u2794-\u27be\u27f0-\u27ff\u2b00-\u2b0d\u2039\u203a\u25b2-\u25c5\u276e\u276f\u00ab\u00bb].{0,20}/)?.[0]]).toEqual([f, undefined]);
    // The old line icons, and a corner turned by 45 degrees that looks like one.
    expect([f, s.match(/i-(left|right|undo|redo)"|icon\('(left|right|undo|redo)'\)|border-width: 0 [\d.]+px [\d.]+px 0; rotate/)?.[0]]).toEqual([f, undefined]);
  }
});
test('no icon is a triangle, and no list draws the arrow of the browser', () => {
  for (const f of ['play.html', 'public/i/icons.svg']) expect([f, /id="i-play"[^>]*>(.*?)<\/symbol>/.exec(readFileSync(f, 'utf8'))?.[1]?.includes('<path')]).toEqual([f, false]);
  for (const f of ['src/styles.css', 'web/site.css']) expect([f, /(^|[\s,])select \{ appearance: none/m.test(readFileSync(f, 'utf8'))]).toEqual([f, true]);
});
