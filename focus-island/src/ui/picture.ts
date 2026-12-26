/* Pictures to keep or send, with their own fonts and photos inside: the card, a page of the scrapbook, and what the months and years are drawn with. */
import { cardArt, HIGH, WIDE, type Holder } from './idcard';
import { fontCss, inline } from './cardfonts';
import type { Species } from '../card';
import { photoOf, SHADES } from './portraits';
import { SIZES, taleArt, type Pictures, type Style, type Told } from './tales';

const W = 1080;
export const TALL = 1920;
export const open = (css: string, h: number): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}"><style>${css}text{font-family:Digits,Mitr,sans-serif;font-weight:500}</style>`;
const cloud = (x: number, y: number, s: number): string => `<path transform="translate(${x} ${y}) scale(${s})" d="M-150 40a46 46 0 0 1 6-92 74 74 0 0 1 134-34 60 60 0 0 1 96 34 48 48 0 0 1 60 92z" fill="#fff" opacity=".82"/>`;
/** Sky in the animal's colours, a few clouds and a hill to stand on. */
export const place = (who: Species): string => `<defs><linearGradient id="p-air" x2="0" y2="1"><stop stop-color="${SHADES[who][1]}"/><stop offset=".72" stop-color="${SHADES[who][0]}"/></linearGradient></defs><rect width="${W}" height="${TALL}" fill="url(#p-air)"/>
${cloud(150, 180, 0.9)}${cloud(960, 130, 0.72)}${cloud(40, 690, 0.6)}${cloud(1030, 800, 0.8)}`;
export const HILL = '<path d="M0 1700C260 1590 760 1590 1080 1690V1920H0z" fill="#bfe3a0"/>', FRONT = '<path d="M0 1765c300-70 700-50 1080 30v125H0z" fill="#aad68b"/>';
export const words = (x: number, y: number, size: number, text: string, more = ''): string => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="#4a3f3a" ${more}>${text}</text>`;
export const brand = (y: number, fill: string): string => `<text x="540" y="${y}" text-anchor="middle" fill="${fill}" style="font:600 44px Mali,Mitr,sans-serif">by Focus Island</text>`;

export async function paint(svg: string, h: number, W = 1080): Promise<Blob> {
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

/** The card by itself, three times as large as it is drawn, with clear corners. */
export async function cardPicture(h: Holder, shot?: string): Promise<Blob> {
  const [css, photo] = await Promise.all([fontCss(), shot ?? inline(photoOf(h.card.species, h.card.pose))]);
  return paint(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDE * 3}" height="${HIGH * 3}" viewBox="0 0 ${WIDE} ${HIGH}"><style>${css}</style>${cardArt(h, photo)}</svg>`, HIGH * 3, WIDE * 3);
}
/** A page of the scrapbook. */
export async function talePicture(t: Told, s: Style, art: Pictures): Promise<Blob> {
  const data = async (url: string): Promise<string> => (url.startsWith('data:') ? url : inline(url)), [css, pal, marks, plants, isle] = await Promise.all([fontCss(), data(art.pal), data(art.marks), data(art.plants), art.isle && data(art.isle)]), h = SIZES[s.size][1];
  return paint(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}"><style>${css}</style>${taleArt(t, s, { pal, marks, plants, isle })}</svg>`, h);
}
