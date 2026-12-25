/*
 * The islander's card as one SVG. The app, the public page and the saved picture all draw it from
 * here. The letters come from fonts (cardfonts.ts) and the animal from a photo (portraits.ts).
 */
import { SPECIES, STONES, type Card, type Color } from '../card';
import { rankAt } from '../island';
import { long } from '../stats';
import { esc } from './dom';
import { PHOTOS, SHADES } from './portraits';

export interface Holder { name: string; card: Card; created: number; rounds: number; streak: number; minutes: number }

export const TINTS: Record<Color, { hot: string; soft: string; paper: string; ink: string; name: string }> = {
  pink: { hot: '#ee6aa9', soft: '#ffdcec', paper: '#fff7fb', ink: '#a92765', name: 'ชมพู' },
  mint: { hot: '#3dab8b', soft: '#d3f1e5', paper: '#f7fdfa', ink: '#1d6650', name: 'เขียวมินต์' },
  sky: { hot: '#4a98da', soft: '#d8ebfb', paper: '#f7fbff', ink: '#215b92', name: 'ฟ้า' },
  lemon: { hot: '#dd9f1f', soft: '#fdeec0', paper: '#fffdf5', ink: '#765206', name: 'เหลือง' },
  lilac: { hot: '#9576de', soft: '#e9e0fc', paper: '#fcfaff', ink: '#573ca3', name: 'ม่วง' },
};
const GEMS = ['#b72c44', '#9a6ad6', '#74cdd8', '#cfe4ef', '#2ca568', '#efe2cc', '#e2285f', '#a3c63a', '#3164cc', '#f4b3cd', '#f0a434', '#31b5b0'];
export const MONTHS = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat('th-TH', { month: 'long' }).format(new Date(2026, i, 15)));
const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
const count = (n: number): string => n.toLocaleString('th-TH');

/** Little pictures made of squares. */
const pixels = (rows: string, size: number): string => rows.split('/').map((r, y) => [...r].map((c, x) => (c === '#' ? `M${x * size} ${y * size}h${size}v${size}h-${size}z` : '')).join('')).join('');
const HEART = '.##.##./#######/#######/.#####./..###../...#...', LEAF = '....##./..####./.#####./.####../##...../#......', TWINKLE = '...#.../...#.../..###../#######/..###../...#.../...#...', RING = '..##...##../.#..#.#..#./#....#....#/#.........#/#.........#/.#.......#./..#.....#../...#...#.../....#.#..../.....#.....';
const pixel = (rows: string, x: number, y: number, size: number, fill: string, more = ''): string => `<path transform="translate(${x} ${y})" d="${pixels(rows, size)}" fill="${fill}" ${more}/>`;

/** Soft and round, as if blown up with air. */
const puffyHeart = (x: number, y: number, s: number, turn: number): string => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path d="M0 26C-24 12-32-2-29-15-26-28-8-31 0-17 8-31 26-28 29-15 32-2 24 12 0 26z" fill="url(#c-puff)"/><path d="M-20-16c2-5 7-7 11-5" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".85"/></g>`;
const puffySprout = (x: number, y: number, s: number, turn: number): string => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path d="M0 24C1 12 0 4 0-4" stroke="#5aa67a" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M0 0C-26 4-34-12-32-26-14-30 2-22 0 0z" fill="url(#c-leaf)"/><path d="M0-4C-2-28 12-38 30-36 34-18 22-2 0-4z" fill="url(#c-leaf)"/><path d="M-24-20c4-1 8 0 11 2M12-27c4-3 8-4 12-3" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".8"/></g>`;

/** A shield with an island on it, under everything on the right. */
const crest = (ink: string): string => {
  const twig = Array.from({ length: 6 }, (_, i) => { const a = 0.35 + i * 0.36, x = -Math.sin(a) * 88, y = Math.cos(a) * 84 - 4; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="12" ry="5.5" transform="rotate(${(a * 57.3 + 60).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }).join('');
  return `<g transform="translate(536 212)" fill="${ink}" opacity=".13"><path fill-rule="evenodd" d="M0-84c18 12 38 16 58 14 4 52-8 96-58 122C-50 26-62-18-58-70-38-68-18-72 0-84zM0-70c-15 9-30 12-46 12-1 42 9 74 46 96C37 16 47-16 46-58 30-58 15-61 0-70z"/>
<path d="M-30 14c8-10 52-10 60 0-6 10-54 10-60 0zM-3 8c-1-18 0-28 4-40l5 1c-4 12-5 22-4 39zM2-32c-10-12-24-10-30 0 10-3 18-2 26 3-10 0-17 6-18 15 8-7 14-10 21-12 2 8 6 13 13 16 2-10-2-16-8-18 8-1 15 2 21 9 1-12-10-20-25-13z"/>
${twig}<g transform="scale(-1 1)">${twig}</g></g>`;
};
const gem = (x: number, y: number, fill: string): string => `<g transform="translate(${x} ${y})" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"><path d="M-11-4L-6-10H6L11-4 0 10z" fill="${fill}"/><path d="M-11-4H11M-4-4L0 10 4-4 0-10z" fill="#fff" fill-opacity=".28"/></g>`;

/** Letters that take up room. Thai vowels and tone marks sit above or below others. */
export const wide = (text: string): number => [...text.replace(/\p{M}/gu, '')].reduce((n, c) => n + (/[\u0e00-\u0e7f]/.test(c) ? 0.62 : /[A-Z@W]/.test(c) ? 0.72 : /\p{Extended_Pictographic}/u.test(c) ? 1.3 : c === ' ' ? 0.28 : 0.56), 0);
export const fit = (text: string, room: number, most: number): number => Math.min(most, Math.floor((room / Math.max(1, wide(text))) * 10) / 10);

export const WIDE = 640, HIGH = 400;
/** What is inside the card's <svg>, 640 × 400. A picture made from it cannot fetch the photo, so it brings its own. */
export function cardArt(h: Holder, photo = PHOTOS[h.card.species]): string {
  const { card } = h, t = TINTS[card.color], sign = card.sign || h.name;
  const label = (x: number, y: number, text: string): string => `<text x="${x}" y="${y}" class="c-label">${text}</text>`, value = (x: number, y: number, text: string, size = 25): string => `<text x="${x}" y="${y}" class="c-value" font-size="${size}">${text}</text>`;
  const stone = card.month ? `${gem(403, 221, GEMS[card.month - 1]!)}${value(422, 230, `${STONES[card.month - 1]} <tspan font-size="17">${MONTHS[card.month - 1]}</tspan>`)}` : value(392, 230, 'ความลับ');
  return `<defs>
<linearGradient id="c-back-${card.color}" x2="0" y2="1"><stop stop-color="${t.hot}"/><stop offset=".19" stop-color="${t.hot}"/><stop offset=".29" stop-color="${t.soft}"/><stop offset=".66" stop-color="${t.paper}"/><stop offset="1" stop-color="${t.soft}"/></linearGradient>
<radialGradient id="c-puff" cx=".36" cy=".28" r=".85"><stop stop-color="#ffe3ee"/><stop offset=".45" stop-color="#ff9fc4"/><stop offset="1" stop-color="#e2609a"/></radialGradient>
<radialGradient id="c-leaf" cx=".36" cy=".25" r=".95"><stop stop-color="#d9f6c9"/><stop offset=".5" stop-color="#93d58d"/><stop offset="1" stop-color="#4fa377"/></radialGradient>
<radialGradient id="c-shade-${card.species}" cy=".4" r=".72"><stop stop-color="${SHADES[card.species][0]}"/><stop offset="1" stop-color="${SHADES[card.species][1]}"/></radialGradient>
<clipPath id="c-card"><rect width="640" height="400" rx="26"/></clipPath><clipPath id="c-photo"><rect x="42" y="110" width="184" height="208" rx="3"/></clipPath></defs>
<g class="ic" clip-path="url(#c-card)" style="--i:${t.ink};--h:${t.hot}"><rect width="640" height="400" fill="url(#c-back-${card.color})"/>
${crest(t.ink)}
<text x="34" y="66" class="c-word">FOCUS ISLAND</text>
${pixel(TWINKLE, 322, 22, 2, '#fff', 'opacity=".85"')}${pixel(LEAF, 352, 23, 2, '#fff', 'opacity=".85"')}${pixel(TWINKLE, 382, 22, 2, '#fff', 'opacity=".85"')}
<text x="608" y="37" class="c-date">ออกบัตร ${DATE.format(h.created)}</text>
<text x="608" y="68" class="c-title">ISLANDER ID CARD</text>
${pixel(RING, 8, 292, 3.2, t.hot, 'opacity=".5"')}${pixel(HEART, 240, 116, 2.4, t.hot, 'opacity=".45"')}
<g transform="rotate(-1.5 134 214)"><rect x="35" y="104" width="200" height="222" rx="5" fill="${t.ink}" opacity=".18" transform="translate(3 4)"/><rect x="34" y="102" width="200" height="224" rx="5" fill="#fff"/>
<g clip-path="url(#c-photo)"><rect x="42" y="110" width="184" height="208" fill="url(#c-shade-${card.species})"/><image href="${photo}" x="33" y="103" width="202" height="229" preserveAspectRatio="xMidYMid slice"/><path d="M42 110h184v3H42z" fill="#000" opacity=".12"/></g></g>
${puffyHeart(44, 116, 0.82, -16)}${puffySprout(232, 306, 0.72, 10)}
${label(262, 124, 'ชื่อ')}${value(262, 166, esc(h.name), fit(h.name, 344, 33))}
${label(262, 199, 'ชนิด')}${value(262, 230, SPECIES[card.species])}${label(392, 199, 'อัญมณีเดือนเกิด')}${stone}
${label(262, 260, 'สะสม')}${value(262, 288, `${count(h.rounds)} <tspan font-size="17">${h.rounds === 1 ? 'รอบ##1' : 'รอบ##n'}</tspan>`)}${label(392, 260, 'ต่อเนื่อง')}${value(392, 288, `${count(h.streak)} <tspan font-size="17">${h.streak === 1 ? 'วัน##1' : 'วัน##n'}</tspan>`)}${label(500, 260, 'โฟกัส')}${value(500, 288, h.minutes < 60 ? `${count(h.minutes)} <tspan font-size="17">นาที</tspan>` : `${count(Math.floor(h.minutes / 60))} <tspan font-size="17">ชม.</tspan>`)}
${label(262, 332, 'ลายเซ็น')}<path d="M326 338H608" stroke="${t.hot}" stroke-width="1.6"/><text x="467" y="332" class="c-sign" font-size="${fit(sign, 260, 26)}">${esc(sign)}</text>
<rect y="354" width="640" height="30" fill="#fff" opacity=".78"/><text x="320" y="375" class="c-strip">${rankAt(h.rounds)} · อ่านทีละนิด เกาะโตทีละหน่อย</text>
${[[34, HEART], [68, LEAF], [102, TWINKLE], [524, TWINKLE], [558, LEAF], [592, HEART]].map(([x, p]) => pixel(p as string, x as number, 363, 2, t.hot)).join('')}
</g>
<style>.ic text{fill:var(--i);font-family:Digits,Mitr,sans-serif;font-weight:500}.ic .c-label{font-size:14px;font-weight:400;opacity:.86}.ic .c-word{font:700 37px "Pixelify Sans",monospace;fill:#fff}.ic .c-title{font-size:23px;text-anchor:end;fill:#fff;letter-spacing:.6px}.ic .c-date{font-size:14px;font-weight:400;text-anchor:end;fill:#fff}.ic .c-sign{font-weight:400;text-anchor:middle;fill:var(--h)}.ic .c-strip{font-size:15px;text-anchor:middle}</style>`;
}
export const cardSvg = (h: Holder): string => `<svg class="idcard" viewBox="0 0 ${WIDE} ${HIGH}" role="img" aria-label="บัตรชาวเกาะของ ${esc(h.name)} ${SPECIES[h.card.species]} สะสม ${count(h.rounds)} รอบ ต่อเนื่อง ${count(h.streak)} วัน โฟกัสรวม ${long(h.minutes)}">${cardArt(h)}</svg>`;
