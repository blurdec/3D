/* Pictures to keep or send, with their own fonts inside: the card (1080 × 1350), and the card or a day as a story (1080 × 1920). */
import { cardArt, HIGH, WIDE, type Holder } from './idcard';
import { fontCss, inline } from './cardfonts';
import type { Species } from '../card';
import { esc } from './dom';
import { PHOTOS, SHADES } from './portraits';

const W = 1080, H = 1350;
export const TALL = 1920;
const star = (x: number, y: number, r: number, fill = '#fff'): string => `<path transform="translate(${x} ${y})" d="M0 ${-r}C${r * 0.12} ${-r * 0.3} ${r * 0.3} ${-r * 0.12} ${r} 0 ${r * 0.3} ${r * 0.12} ${r * 0.12} ${r * 0.3} 0 ${r} ${-r * 0.12} ${r * 0.3} ${-r * 0.3} ${r * 0.12} ${-r} 0 ${-r * 0.3} ${-r * 0.12} ${-r * 0.12} ${-r * 0.3} 0 ${-r}z" fill="${fill}"/>`;

function scene(h: Holder, css: string, photo: string): string {
  const s = 930 / WIDE;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><style>${css}</style>
<defs><linearGradient id="p-sky" x2="0" y2="1"><stop stop-color="#d3e9fd"/><stop offset="1" stop-color="#9fd0fb"/></linearGradient><radialGradient id="p-sun"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".62" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity=".28"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#p-sky)"/>
<g fill="url(#p-sun)"><circle cx="560" cy="250" r="118"/>${Array.from({ length: 12 }, (_, i) => `<rect x="548" y="78" width="24" height="${i % 2 ? 30 : 42}" rx="12" transform="rotate(${i * 30} 560 250)"/>`).join('')}</g>
<g fill="#fff"><path d="M0 1130c130-46 250-40 380-6s280 40 420 0 220-30 280-8v234H0z" opacity=".22"/><path d="M0 1210c160-40 300-20 460 6s330 20 620-22v156H0z" opacity=".26"/></g>
${star(250, 200, 26)}${star(170, 262, 18)}${star(868, 196, 20)}${star(946, 262, 26)}${star(884, 330, 16)}${star(150, 1072, 26)}${star(902, 1066, 18)}
<g transform="translate(540 690) rotate(-4) scale(${s}) translate(${-WIDE / 2} ${-HIGH / 2})"><rect x="6" y="12" width="${WIDE}" height="${HIGH}" rx="26" fill="#3c77ad" opacity=".26"/>${cardArt(h, photo)}</g>
<g transform="rotate(-4 540 1160)" fill="#fff" style="font:700 62px 'Pixelify Sans',monospace"><text x="120" y="1150">READ A LITTLE,</text><text x="372" y="1222">GROW AN ISLAND</text></g></svg>`;
}

export const open = (css: string, h: number): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}"><style>${css}text{font-family:Digits,Mitr,sans-serif;font-weight:500}</style>`;
const cloud = (x: number, y: number, s: number): string => `<path transform="translate(${x} ${y}) scale(${s})" d="M-150 40a46 46 0 0 1 6-92 74 74 0 0 1 134-34 60 60 0 0 1 96 34 48 48 0 0 1 60 92z" fill="#fff" opacity=".82"/>`;
/** Sky in the animal's colours, a few clouds and a hill to stand on. */
export const place = (who: Species): string => `<defs><linearGradient id="p-air" x2="0" y2="1"><stop stop-color="${SHADES[who][1]}"/><stop offset=".72" stop-color="${SHADES[who][0]}"/></linearGradient></defs><rect width="${W}" height="${TALL}" fill="url(#p-air)"/>
${cloud(150, 180, 0.9)}${cloud(960, 130, 0.72)}${cloud(40, 690, 0.6)}${cloud(1030, 800, 0.8)}`;
export const HILL = '<path d="M0 1700C260 1590 760 1590 1080 1690V1920H0z" fill="#bfe3a0"/>', FRONT = '<path d="M0 1765c300-70 700-50 1080 30v125H0z" fill="#aad68b"/>';
export const words = (x: number, y: number, size: number, text: string, more = ''): string => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="#4a3f3a" ${more}>${text}</text>`;
export const brand = (y: number, fill: string): string => `<text x="540" y="${y}" text-anchor="middle" fill="${fill}" style="font:700 64px 'Pixelify Sans',monospace">FOCUS ISLAND</text>`;

function cardStory(h: Holder, css: string, photo: string): string {
  const who = h.card.species;
  return `${open(css, TALL)}${place(who)}${HILL}${FRONT}${brand(330, '#4a3f3a')}
<image href="${photo}" x="180" y="400" width="720" height="814"/>
<g transform="translate(540 1360) rotate(-3) scale(${960 / WIDE}) translate(${-WIDE / 2} ${-HIGH / 2})"><rect x="6" y="12" width="${WIDE}" height="${HIGH}" rx="26" fill="#5b4a3f" opacity=".2"/>${cardArt(h, photo)}</g></svg>`;
}

export interface DayStory { who: Species; name: string; date: string; time: string; facts: readonly string[]; /** The garden's own markup, for a picture of the plants. */ garden: (plants: string) => string }
function dayStory(d: DayStory, css: string, photo: string, plants: string): string {
  const garden = d.garden(plants).replace('<svg class="garden"', '<svg x="60" y="560" width="960" height="800" preserveAspectRatio="xMidYMax meet" overflow="visible"');
  return `${open(css, TALL)}${place(d.who)}${HILL}${brand(290, '#4a3f3a')}
${words(540, 390, 42, esc(d.date), 'opacity=".78" font-weight="400"')}${words(540, 520, 116, d.time)}
${garden}
<g transform="translate(70 1270)"><image href="${photo}" width="470" height="531"/></g>${FRONT}
<g transform="translate(560 1420)">${d.facts.map((f, i) => `<rect y="${i * 104}" width="450" height="84" rx="42" fill="#fffdf7"/><text x="42" y="${i * 104 + 55}" font-size="38" fill="#4a3f3a">${esc(f)}</text>`).join('')}</g></svg>`;
}

export async function paint(svg: string, h: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), img = new Image(W, h);
  try {
    img.src = url; await img.decode();
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!; c.width = W; c.height = h;
    // Browsers call an SVG ready before the fonts inside it are, and leave those words out. Draw until two in a row match.
    let last: Uint32Array | undefined, still = 0;
    for (let i = 0; i < 20 && still < 2; i++) {
      g.drawImage(img, 0, 0);
      const now = new Uint32Array(g.getImageData(0, 0, W, h).data.buffer), was = last;
      still = was && now.every((v, k) => v === was[k]) ? still + 1 : 0; last = now;
      await new Promise((r) => { setTimeout(r, 120); });
    }
    return await new Promise((done, fail) => { c.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/png'); });
  } finally { URL.revokeObjectURL(url); }
}

/** The card, for a post or, taller and with its animal behind it, for a story. */
export async function picture(h: Holder, story = false): Promise<Blob> {
  const [css, photo] = await Promise.all([fontCss(), inline(PHOTOS[h.card.species])]);
  return story ? paint(cardStory(h, css, photo), TALL) : paint(scene(h, css, photo), H);
}
/** One day as a story: how long, what grew, and who was there. */
export async function dayPicture(d: DayStory, plants: string): Promise<Blob> {
  const [css, photo, own] = await Promise.all([fontCss(), inline(PHOTOS[d.who]), inline(plants)]);
  return paint(dayStory(d, css, photo, own), TALL);
}
