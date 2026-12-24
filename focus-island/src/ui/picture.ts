/* The card as a picture to keep or send: 1080 × 1350, with its own fonts inside. */
import { cardArt, HIGH, WIDE, type Holder } from './idcard';
import { fontCss, inline } from './cardfonts';
import { PHOTOS } from './portraits';

const W = 1080, H = 1350;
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

export async function picture(h: Holder): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([scene(h, ...await Promise.all([fontCss(), inline(PHOTOS[h.card.species])]))], { type: 'image/svg+xml' })), img = new Image(W, H);
  try {
    img.src = url; await img.decode();
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!; c.width = W; c.height = H;
    // Browsers call an SVG ready before the fonts inside it are, and leave those words out. Draw until two in a row match.
    let last: Uint32Array | undefined, still = 0;
    for (let i = 0; i < 20 && still < 2; i++) {
      g.drawImage(img, 0, 0);
      const now = new Uint32Array(g.getImageData(0, 0, W, H).data.buffer), was = last;
      still = was && now.every((v, k) => v === was[k]) ? still + 1 : 0; last = now;
      await new Promise((r) => { setTimeout(r, 120); });
    }
    return await new Promise((done, fail) => { c.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/png'); });
  } finally { URL.revokeObjectURL(url); }
}
