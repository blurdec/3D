/* A square code of a link, for a camera to read. The middle is left open for a face, which the code can do without. */
import { encode } from 'uqr';
import { esc } from './dom';

/** `size` × `size`, with its corner at 0. `photo` goes into the middle. */
export function qrArt(link: string, size: number, ink: string, photo?: { src: string; back: string }): string {
  const { data, size: n } = encode(link, { ecc: 'H', border: 0 }), u = size / n, hole = photo ? Math.floor(n * 0.22) | 1 : 0, a = (n - hole) / 2, eye = (x: number, y: number): boolean => (x < 7 || x >= n - 7) && y < 7 || (x < 7 && y >= n - 7);
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!data[y]![x] || eye(x, y) || (hole && x >= a - 0.5 && x < a + hole + 0.5 && y >= a - 0.5 && y < a + hole + 0.5)) continue;
    // Squares that touch are drawn as one bar, so no hairline shows between them.
    let w = 1; while (x + w < n && data[y]![x + w] && !eye(x + w, y) && !(hole && x + w >= a - 0.5 && x + w < a + hole + 0.5 && y >= a - 0.5 && y < a + hole + 0.5)) w++;
    d += `M${x + 0.3} ${y + 0.04}h${w - 0.6}a.3 .3 0 0 1 .3 .3v.4a.3 .3 0 0 1-.3 .3h-${w - 0.6}a.3 .3 0 0 1-.3-.3v-.4a.3 .3 0 0 1 .3-.3z`; x += w - 1;
  }
  const corner = ([x, y]: readonly [number, number]): string => `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.500" fill="none" stroke="${ink}" stroke-width="1"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".9" fill="${ink}"/>`;
  return `<g transform="scale(${u})">${([[0, 0], [n - 7, 0], [0, n - 7]] as const).map(corner).join('')}<path d="${d}" fill="${ink}"/>${photo ? `<clipPath id="qr-face"><circle cx="${n / 2}" cy="${n / 2}" r="${hole / 2 - 0.35}"/></clipPath><circle cx="${n / 2}" cy="${n / 2}" r="${hole / 2 - 0.35}" fill="${photo.back}"/><image href="${esc(photo.src)}" x="${n / 2 - hole / 2}" y="${n / 2 - hole / 2 + 0.3}" width="${hole}" height="${hole}" preserveAspectRatio="xMidYMin slice" clip-path="url(#qr-face)"/>` : ''}</g>`;
}
