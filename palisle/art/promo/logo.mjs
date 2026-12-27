/* Draws img/logo-line.svg and img/logo.svg: `node art/promo/logo.mjs`. The letters are Fredoka Bold as outlines, but for the P, a clock with ears, and the E. */
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('./img/', import.meta.url), { I, S, L, A } = JSON.parse(readFileSync(new URL('letters.json', here), 'utf8'));
const plain = (d) => (w) => `<path d="${d}" stroke-width="${w}"/>`;
/** Lines as thick as the letters, which grow with the outline. */
const E = (w) => `<path d="M130 82V600M130 600H497M130 341H440M130 82H497" fill="none" stroke-width="${180 + w}" stroke-linecap="round"/>`;
const P = (w) => `<path d="M118 82V430" fill="none" stroke-width="${184 + w}" stroke-linecap="round"/><circle cx="318" cy="428" r="205" fill="none" stroke-width="${160 + w}"/><path d="M118 640L98 770Q100 800 130 785L262 712ZM518 640L538 770Q536 800 506 785L374 712Z" stroke-width="${30 + w}"/>`;
// Letter, width, lean, drop, colour.
const word = [[P, 610, -4, 6, '#ffb93f'], [plain(A), 640, 3, 0, '#f985a4'], [plain(L), 510, -2, 8, '#5dc79b'], [plain(I), 235, 3, -2, '#5aa9e8'], [plain(S), 545, -3, 6, '#f985a4'], [plain(L), 510, 2, 0, '#ffb93f'], [E, 600, -3, 6, '#5dc79b']];
const NAVY = '#34487f';
function logo(k, gap, around) {
  let x = around; const put = word.map(([draw, w, lean, drop, tone]) => { const at = `translate(${x.toFixed(1)} ${(around + 800 * k + drop * k * 8).toFixed(1)}) rotate(${lean} ${(w * k / 2).toFixed(1)} ${(-345 * k).toFixed(1)}) scale(${k} ${-k})`; x += w * k + gap; return { draw, at, tone }; });
  const layer = (w, fixed) => put.map(({ draw, at, tone }) => `<g transform="${at}" fill="${fixed ?? tone}" stroke="${fixed ?? tone}" stroke-linejoin="round">${draw(w)}</g>`).join('');
  const first = put[0].at, face = (c, more = '') => `<g transform="${first}"><circle cx="318" cy="428" r="140" fill="${c}"/>${more}</g>`;
  const W = Math.round(x - gap + around), H = Math.round(around * 2 + 960 * k), out = 250;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Palisle"><g transform="translate(0 ${(50 * k).toFixed(1)})">${layer(out, NAVY)}</g>${layer(out, NAVY)}${face(NAVY)}${layer(out / 2, '#fff')}${face('#fff')}${layer(6)}${face('#fff', `<path d="M318 500V424L364 398" fill="none" stroke="${NAVY}" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>`)}</svg>\n`;
}
writeFileSync(new URL('logo-line.svg', here), logo(0.12, 9, 20)); writeFileSync(new URL('logo.svg', here), logo(0.23, 17, 38));
