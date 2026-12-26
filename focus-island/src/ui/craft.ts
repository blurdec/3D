/*
 * Paper, tape, stamps and small drawings by hand, for the cards and the stories. Everything is markup for an SVG that
 * may be turned into a picture later, so nothing here uses filters or anything else a phone leaves out of such a picture.
 */
import type { Species } from '../card';
import { esc } from './dom';

/* ---- letters ---- */
export const HAND = 'Mali', PLAIN = 'Digits,Mitr';
/** Letters that take up room. Thai vowels and tone marks sit above or below others. */
export const wide = (text: string): number => [...text.replace(/\p{M}/gu, '')].reduce((n, c) => n + (/[\u0e00-\u0e7f]/.test(c) ? 0.62 : /[A-Z@W]/.test(c) ? 0.72 : /\p{Extended_Pictographic}/u.test(c) ? 1.3 : c === ' ' ? 0.28 : 0.56), 0);
export const fit = (text: string, room: number, most: number): number => Math.min(most, Math.floor((room / Math.max(1, wide(text))) * 10) / 10);
let pen: CanvasRenderingContext2D | null | undefined;
/** How wide a text is at size 1: measured where there is a page, and guessed elsewhere. */
export function run(text: string, family = HAND, weight = 600): number {
  if (pen === undefined) pen = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  if (!pen) return wide(text) * 1.08;
  pen.font = `${weight} 100px ${family.replace('Digits,', 'Fredoka,')},Mitr,sans-serif`;
  return pen.measureText(text).width / 100;
}
/** The largest size up to `most` at which the text fits into `room`. */
export const size = (text: string, room: number, most: number, family = HAND, weight = 600): number => Math.min(most, Math.floor((room / Math.max(0.5, run(text, family, weight))) * 10) / 10);
/** Names that a line never breaks in two. */
export const whole = new Set<string>();
function* wordsOf(text: string): Generator<string> {
  const names = [...whole].filter((n) => n && text.includes(n)).sort((a, b) => b.length - a.length), at = names.length ? names.map((n) => [text.indexOf(n), n] as const).sort((a, b) => a[0] - b[0])[0]! : undefined;
  const plain = at ? text.slice(0, at[0]) : text;
  for (const { segment } of new Intl.Segmenter('th', { granularity: 'word' }).segment(plain)) yield segment;
  if (at) { yield at[1]; yield* wordsOf(text.slice(at[0] + at[1].length)); }
}
/** Cut into lines between words. What does not fit into `most` lines ends in a mark. */
export function lines(text: string, room: number, px: number, most: number, family = HAND): string[] {
  const out: string[] = [];
  let line = '';
  for (const segment of wordsOf(text.replace(/\s+/g, ' ').trim())) {
    if (line && run(line + segment.trimEnd(), family) * px > room) { out.push(line.trim()); line = segment.trimStart(); } else line += segment;
  }
  if (line.trim()) out.push(line.trim());
  if (out.length <= most) return out;
  let last = out[most - 1]!; while (last && run(`${last}…`, family) * px > room) last = last.slice(0, -1);
  return [...out.slice(0, most - 1), `${last}…`];
}
/** As large as a text can be, up to `px`, without losing a word of it. */
export function snug(text: string, room: number, px: number, most: number, least = px * 0.55): { px: number; l: string[] } {
  for (let s = px; s > least; s -= 1) { const l = lines(text, room, s, 99); if (l.length <= most) return { px: s, l }; }
  return { px: least, l: lines(text, room, least, most) };
}
interface Ink { fill?: string; at?: 'start' | 'middle' | 'end'; family?: string; weight?: number; more?: string }
/** A line of text. It is made safe here. */
export const write = (x: number, y: number, px: number, text: string, { fill = 'currentColor', at = 'start', family = HAND, weight = 600, more = '' }: Ink = {}): string => `<text x="${x}" y="${y}" fill="${fill}" text-anchor="${at}" style="font:${weight} ${px}px ${family},Mitr,sans-serif" ${more}>${esc(text)}</text>`;
/** As large as fits, on one line. */
export const label = (x: number, y: number, room: number, most: number, text: string, ink: Ink = {}): string => write(x, y, size(text, room, most, ink.family, ink.weight), text, ink);
export const block = (x: number, y: number, room: number, px: number, most: number, text: string, ink: Ink = {}, gap = 1.42): string => lines(text, room, px, most, ink.family).map((l, i) => write(x, y + i * px * gap, px, l, ink)).join('');

/* ---- colours ---- */
export interface Tone { name: string; /** The page. */ bg: string; deep: string; /** Words on a white sheet. */ ink: string; /** Words on the page itself. */ on: string; /** Tapes and small things. */ a: string; b: string; c: string }
const tone = (name: string, bg: string, deep: string, ink: string, a: string, b: string, c: string, on = ink): Tone => ({ name, bg, deep, ink, on, a, b, c });
export const TONES = {
  peach: tone('พีช', '#ffeadb', '#ffd3b8', '#6b4637', '#f7a283', '#ffd98a', '#a8dcc4'),
  pink: tone('ชมพูนม', '#ffe6ee', '#fbc9d9', '#713e57', '#f28fb1', '#ffd6a5', '#b4d9f4'),
  butter: tone('เนย', '#fff2cc', '#fbdf93', '#654b20', '#f3b83f', '#f7a9b8', '#9ed9c0'),
  mint: tone('มินต์', '#def3e9', '#b5e2ce', '#285848', '#62bd9b', '#ffd98a', '#f7b3c4'),
  sky: tone('ฟ้าใส', '#dff0fd', '#b8dcf5', '#2d5070', '#76b3e4', '#ffd6a5', '#f7b3c4'),
  lilac: tone('ไลแลค', '#eee7fd', '#d5c6f7', '#4b3c72', '#a78fe2', '#ffd98a', '#a8dcc4'),
  cream: tone('ครีม', '#faf2e2', '#ecdcbf', '#5b483a', '#dd9a73', '#a6ce9d', '#f0b3b3'),
  night: tone('กลางคืน', '#38447a', '#2b3563', '#3b4271', '#8f9be0', '#ffdf8e', '#f3a9c4', '#fff3d6'),
} as const;
export type ToneId = keyof typeof TONES;
export const TONE_IDS = Object.keys(TONES) as ToneId[];
/** The page each animal is at home on. */
export const HOME: Record<Species, ToneId> = { cat: 'peach', dog: 'sky', rabbit: 'pink', bear: 'butter', fox: 'mint', panda: 'lilac' };

/* ---- small drawings, each about 30 across around its middle ---- */
const g = (x: number, y: number, s: number, turn: number, inside: string, more = ''): string => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})" ${more}>${inside}</g>`;
type Doodle = (c: string, line?: string) => string;
export const DRAW = {
  heart: (c) => `<path d="M0 13C-14 4-17-3-14-9-11-15-3-14 0-7 3-14 11-15 14-9 17-3 14 4 0 13z" fill="${c}"/><path d="M-9-7c1-2 3-3 5-2" stroke="#fff" stroke-width="2.200" stroke-linecap="round" fill="none" opacity=".8"/>`,
  star: (c) => `<path d="M0-15C2-9 4-6 6-5c3 1 6 1 9 1-3 4-5 6-6 8 0 3 1 6 2 9C7 12 3 10 0 10s-7 2-11 3c1-3 2-6 2-9-1-2-3-4-6-8 3 0 6 0 9-1 2-1 4-4 6-10z" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`,
  spark: (c) => `<path d="M0-15C1-4 4-1 15 0 4 1 1 4 0 15-1 4-4 1-15 0-4-1-1-4 0-15z" fill="${c}"/>`,
  flower: (c) => `${Array.from({ length: 5 }, (_, i) => `<ellipse cx="0" cy="-8.500" rx="6" ry="7.500" fill="${c}" transform="rotate(${i * 72})"/>`).join('')}<circle r="4.600" fill="#ffd971"/>`,
  paw: (c) => `<ellipse cx="0" cy="5" rx="8.500" ry="7" fill="${c}"/><ellipse cx="-10.500" cy="-3" rx="3.500" ry="4.600" fill="${c}" transform="rotate(-24 -10.500 -3)"/><ellipse cx="-4" cy="-9" rx="3.600" ry="4.900" fill="${c}"/><ellipse cx="4" cy="-9" rx="3.600" ry="4.900" fill="${c}"/><ellipse cx="10.500" cy="-3" rx="3.500" ry="4.600" fill="${c}" transform="rotate(24 10.500 -3)"/>`,
  leaf: (c, l = '#fff') => `<path d="M-13 11C-15-4-5-14 14-13 14 5 4 14-9 9z" fill="${c}"/><path d="M-14 14C-6 4 0-1 7-6" stroke="${l}" stroke-width="1.800" stroke-linecap="round" fill="none" opacity=".75"/>`,
  cloud: (c) => `<path d="M-13 8a6 6 0 0 1 1-12 9 9 0 0 1 16-4 7 7 0 0 1 9 6 5.500 5.500 0 0 1 0 10z" fill="${c}"/>`,
  shell: (c, l = '#fff') => `<path d="M-13 1C-12-12 12-12 13 1 9 8 5 11 3 13h-6c-2-2-6-5-10-12z" fill="${c}"/><path d="M0 11V-7M-2 11L-8-4M2 11L8-4" stroke="${l}" stroke-width="1.600" stroke-linecap="round" opacity=".7"/>`,
  moon: (c) => `<path d="M6 12A13 13 0 1 1-1-13 10.500 10.500 0 0 0 6 12z" fill="${c}"/>`,
  sun: (c) => `<circle r="7.500" fill="${c}"/><g stroke="${c}" stroke-width="2.800" stroke-linecap="round">${Array.from({ length: 8 }, (_, i) => `<path d="M0-11.500V-14.500" transform="rotate(${i * 45})"/>`).join('')}</g>`,
  drop: (c) => `<path d="M0-13C5-5 8-1 8 4A8 8 0 0 1-8 4C-8-1-5-5 0-13z" fill="${c}"/>`,
  flake: (c) => `<g stroke="${c}" stroke-width="2.400" stroke-linecap="round" fill="none">${[0, 60, 120].map((a) => `<path d="M0-13V13M-3.500-10L0-7l3.500-3M-3.500 10L0 7l3.500 3" transform="rotate(${a})"/>`).join('')}</g>`,
  petal: (c) => `<path d="M0 12C-10 5-9-6-4-12L0-8l4-4C9-6 10 5 0 12z" fill="${c}"/>`,
  fish: (c, l = '#fff') => `<path d="M-13 0C-8-9 4-9 9-1l6-5v12L9 1C4 9-8 9-13 0z" fill="${c}"/><circle cx="-7" cy="-1.500" r="1.500" fill="${l}"/>`,
  yarn: (c, l = '#fff') => `<circle r="11" fill="${c}"/><path d="M-9-5C-3-4 5 1 8 7M-10 2c5 0 10 4 12 8M-3-10C3-7 9-2 10 3M8 8c4 3 7 3 8 1" stroke="${l}" stroke-width="1.600" stroke-linecap="round" fill="none" opacity=".75"/>`,
  bone: (c) => `<path d="M-8-4.500C-7-9-13-10-13.500-5.500-18-5-17 .8-12.800 0-13 4.500-7.500 5.500-7 2.500L7-1.500C8 3 13.500 2 13-1.500 17.500-1.500 17.500-7.500 13.500-7 13-11.500 7-11 7.500-6.500z" fill="${c}"/>`,
  ball: (c, l = '#fff') => `<circle r="11" fill="${c}"/><path d="M-9.500-5.500C-3-3-3 5-9 6.500M9.500-5.500C3-3 3 5 9 6.500" stroke="${l}" stroke-width="2" fill="none" opacity=".8"/>`,
  carrot: (c) => `<path d="M-13 13C-11 2-5-7 3-8 9-6 9 0 6 4 1 9-6 12-13 13z" fill="${c}"/><path d="M5-7C5-13 9-15 12-15M6-6C11-9 15-8 16-5M5-6L13-13" stroke="#8bc48a" stroke-width="3" stroke-linecap="round" fill="none"/>`,
  clover: (c) => `${[0, 90, 180, 270].map((a) => `<path d="M0 0C-9-4-9-13-3-13-1-13 0-11 0-10 0-11 1-13 3-13 9-13 9-4 0 0z" fill="${c}" transform="rotate(${a + 45})"/>`).join('')}<path d="M0 0C1 6 3 11 7 15" stroke="${c}" stroke-width="2.200" fill="none" stroke-linecap="round"/>`,
  honey: (c) => `<path d="M-10-5h20c3 6 2 14-2 18H-8c-4-4-5-12-2-18z" fill="${c}"/><rect x="-11" y="-11" width="22" height="6.500" rx="3" fill="#fff3d0"/><path d="M-9-4c1 6 4 6 5 2 1 7 5 7 6 1 1 3 5 4 7-3z" fill="#fff3d0" opacity=".85"/>`,
  bee: (c) => `<ellipse cx="-3" cy="-7" rx="4.500" ry="6" fill="#fff" opacity=".9" transform="rotate(-24 -3 -7)"/><ellipse cx="4" cy="-7" rx="4.500" ry="6" fill="#fff" opacity=".9" transform="rotate(24 4 -7)"/><ellipse rx="11" ry="7.500" cy="2" fill="${c}"/><path d="M-3-5v14M3-5v14" stroke="#7a5a35" stroke-width="2.600"/><circle cx="-8" cy="1" r="1.200" fill="#5b4433"/>`,
  acorn: (c) => `<path d="M-9-2C-9 7-3 12 0 14 3 12 9 7 9-2z" fill="${c}"/><path d="M-11-2C-11-9 11-9 11-2 6 1-6 1-11-2zM0-8v-5" fill="#a98260" stroke="#a98260" stroke-width="2.400" stroke-linecap="round"/>`,
  mushroom: (c) => `<path d="M-4.500 0h9l1.500 11c-3 3-9 3-12 0z" fill="#fff4e2"/><path d="M-13 1C-13-15 13-15 13 1 6 4-6 4-13 1z" fill="${c}"/><circle cx="-5" cy="-5" r="2.200" fill="#fff"/><circle cx="4" cy="-7" r="1.800" fill="#fff"/><circle cx="7" cy="-1.500" r="1.500" fill="#fff"/>`,
  bamboo: (c) => `<path d="M-3 14V3M-3 0V-13" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M0-4C5-12 11-12 15-11 12-4 6-1 0-4zM0 6C5 0 10-1 14 1 11 7 5 9 0 6z" fill="${c}"/>`,
  bubble: (c) => `<circle r="11" fill="none" stroke="${c}" stroke-width="2.200"/><path d="M-6-4c1-2 3-3 5-3" stroke="${c}" stroke-width="2.200" stroke-linecap="round" fill="none"/>`,
  cake: (c) => `<rect x="-12" y="-1" width="24" height="13" rx="4" fill="${c}"/><path d="M-12 3c3 4 5 4 8 0 3 4 5 4 8 0 3 4 5 4 8 0V1a4 4 0 0 0-4-4H-8a4 4 0 0 0-4 4z" fill="#fff7ec"/><path d="M0-4v-6" stroke="#f28fb1" stroke-width="2.600" stroke-linecap="round"/><path d="M0-15c2.500 2.500 2 5 0 5s-2.500-2.500 0-5z" fill="#ffc04d"/>`,
} satisfies Record<string, Doodle>;
export type DrawId = keyof typeof DRAW;
export const doodle = (id: DrawId, x: number, y: number, s: number, c: string, turn = 0, more = ''): string => g(x, y, s, turn, (DRAW[id] as Doodle)(c), more);
/** What each animal has on its paper, and in which colours. */
export const LOVES: Record<Species, readonly (readonly [DrawId, string])[]> = {
  cat: [['fish', '#8fc4e8'], ['paw', '#f7b48f'], ['yarn', '#f29ab0']], dog: [['bone', '#f6d9a8'], ['paw', '#d9a47c'], ['ball', '#8fc4e8']], rabbit: [['carrot', '#f8a566'], ['clover', '#9bd3a4'], ['heart', '#f7a3b8']],
  bear: [['honey', '#f7bf52'], ['bee', '#fbd05f'], ['flower', '#f9b3a8']], fox: [['leaf', '#ef9d62'], ['acorn', '#d8a06a'], ['mushroom', '#f08a7c']], panda: [['bamboo', '#93cc9f'], ['cloud', '#cdbdf3'], ['star', '#fbd676']],
};
/** The same row of numbers every time, so a picture looks the same each time it is drawn. */
export function dice(seed: number): () => number { let n = seed * 7919 + 13; return () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; }

/** Small drawings of one animal's favourite things, spread evenly over a sheet. */
export function sprinkle(who: Species, w: number, h: number, s: number, opacity: number, step = 118): string {
  const r = dice(who.length + 3), loves = LOVES[who], out: string[] = [];
  for (let row = 0, y = step * 0.4; y < h + step * 0.4; y += step * 0.86, row++) for (let x = (row % 2 ? step : step * 0.45) * 0.9, i = 0; x < w + step * 0.3; x += step, i++) { const [id, c] = loves[(i + row * 2) % loves.length]!; out.push(doodle(id, +(x + (r() - 0.5) * 12).toFixed(1), +(y + (r() - 0.5) * 12).toFixed(1), s, c, Math.round((r() - 0.5) * 50))); }
  return `<g opacity="${opacity}">${out.join('')}</g>`;
}
/** The fibres in paper, so a plain colour does not look like a screen. */
export function fibres(w: number, h: number, c: string, n = 90, seed = 5): string {
  const r = dice(seed), one = (): string => { const x = r() * w, y = r() * h, a = r() * 6.28, l = 6 + r() * 20; return `M${x.toFixed(0)} ${y.toFixed(0)}q${(Math.cos(a) * l * 0.5 + r() * 6).toFixed(0)} ${(Math.sin(a) * l * 0.5).toFixed(0)} ${(Math.cos(a) * l).toFixed(0)} ${(Math.sin(a) * l).toFixed(0)}`; };
  return `<path d="${Array.from({ length: n }, one).join('')}" stroke="${c}" stroke-width="1.600" stroke-linecap="round" fill="none" opacity=".13"/><path d="${Array.from({ length: n }, () => `M${(r() * w).toFixed(0)} ${(r() * h).toFixed(0)}h.1`).join('')}" stroke="${c}" stroke-width="3" stroke-linecap="round" opacity=".12"/>`;
}
export type Rule = 'plain' | 'grid' | 'dots' | 'lines';
/** Printed lines or dots, as in a notebook. */
export const ruled = (kind: Rule, x: number, y: number, w: number, h: number, step: number, c: string): string => {
  if (kind === 'plain') return '';
  if (kind === 'dots') return `<path d="${Array.from({ length: Math.floor(h / step) }, (_, j) => Array.from({ length: Math.floor(w / step) }, (_, i) => `M${x + (i + 0.5) * step} ${y + (j + 0.5) * step}h.1`).join('')).join('')}" stroke="${c}" stroke-width="${step * 0.11}" stroke-linecap="round" opacity=".5"/>`;
  return `<path d="${Array.from({ length: Math.floor((h - 1) / step) }, (_, j) => `M${x} ${y + (j + 1) * step}h${w}`).join('')}${kind === 'grid' ? Array.from({ length: Math.floor((w - 1) / step) }, (_, i) => `M${x + (i + 1) * step} ${y}v${h}`).join('') : ''}" stroke="${c}" stroke-width="${Math.max(1, step * 0.035)}" opacity=".45"/>`;
};
/** A sheet of paper lying on another. */
export const sheet = (x: number, y: number, w: number, h: number, fill = '#fffdf7', r = 14, shade = '#5b4a3f'): string => `<rect x="${x + w * 0.006}" y="${y + Math.min(10, h * 0.02) + 2}" width="${w}" height="${h}" rx="${r}" fill="${shade}" opacity=".14"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
/** The edge of a doily or a stamp: half circles all around. `out` for lace, otherwise bitten off. */
export function lace(x: number, y: number, w: number, h: number, r: number, fill: string, out = true): string {
  const nx = Math.max(2, Math.round(w / (r * 2))), ny = Math.max(2, Math.round(h / (r * 2))), ax = w / nx / 2, ay = h / ny / 2, s = out ? 1 : 0;
  return `<path d="M${x} ${y}${`a${ax} ${ax} 0 0 ${s} ${ax * 2} 0`.repeat(nx)}${`a${ay} ${ay} 0 0 ${s} 0 ${ay * 2}`.repeat(ny)}${`a${ax} ${ax} 0 0 ${s} ${-ax * 2} 0`.repeat(nx)}${`a${ay} ${ay} 0 0 ${s} 0 ${-ay * 2}`.repeat(ny)}z" fill="${fill}"/>`;
}
/** Paper tape with torn ends, laid across a corner or an edge. */
export function tape(x: number, y: number, w: number, h: number, turn: number, c: string, kind: 'plain' | 'stripes' | 'dots' | 'checks' = 'stripes'): string {
  const teeth = 5, side = (from: number, to: number, x0: number, dir: number): string => Array.from({ length: teeth * 2 }, (_, i) => `L${(x0 + (i % 2 ? 0 : dir * h * 0.09)).toFixed(1)} ${(from + ((to - from) * (i + 1)) / (teeth * 2)).toFixed(1)}`).join('');
  const shape = `M${-w / 2} ${-h / 2}L${w / 2} ${-h / 2}${side(-h / 2, h / 2, w / 2, 1)}L${-w / 2} ${h / 2}${side(h / 2, -h / 2, -w / 2, -1)}z`;
  const marks = kind === 'stripes' ? `<path d="${Array.from({ length: Math.floor(w / (h * 0.5)) }, (_, i) => `M${(-w / 2 + (i + 0.35) * h * 0.5).toFixed(1)} ${h / 2}l${(h * 0.4).toFixed(1)} ${-h}h${(h * 0.17).toFixed(1)}l${(-h * 0.4).toFixed(1)} ${h}z`).join('')}" fill="#fff" opacity=".5"/>`
    : kind === 'dots' ? `<path d="${Array.from({ length: Math.floor(w / (h * 0.42)) }, (_, i) => `M${(-w / 2 + (i + 0.5) * h * 0.42).toFixed(1)} ${(i % 2 ? h * 0.2 : -h * 0.2).toFixed(1)}h.1`).join('')}" stroke="#fff" stroke-width="${h * 0.17}" stroke-linecap="round" opacity=".7"/>`
      : kind === 'checks' ? `<path d="${Array.from({ length: Math.floor(w / (h / 3)) }, (_, i) => `M${(-w / 2 + i * (h / 3)).toFixed(1)} ${(i % 2 ? -h / 6 : -h / 2).toFixed(1)}h${(h / 3).toFixed(1)}v${(h / 3).toFixed(1)}h${(-h / 3).toFixed(1)}z${i % 2 ? '' : `m0 ${((h / 3) * 2).toFixed(1)}h${(h / 3).toFixed(1)}v${(h / 3).toFixed(1)}h${(-h / 3).toFixed(1)}z`}`).join('')}" fill="#fff" opacity=".45"/>` : '';
  return `<g transform="translate(${x} ${y}) rotate(${turn})" opacity=".88"><path d="${shape}" fill="${c}"/>${marks}</g>`;
}
/** A line under words, drawn by hand. */
export const wavy = (x: number, y: number, w: number, c: string, thick = 5): string => { const n = Math.max(2, Math.round(w / 46)), s = w / n; return `<path d="M${x} ${y}${Array.from({ length: n }, (_, i) => `q${s / 2} ${i % 2 ? 9 : -9} ${s} 0`).join('')}" stroke="${c}" stroke-width="${thick}" stroke-linecap="round" fill="none"/>`; };
/** A photo with a thick white edge. `inside` is drawn in a box of w × h. */
export const polaroid = (x: number, y: number, w: number, h: number, turn: number, id: string, inside: string, foot = 0.2, paper = '#fffefa'): string => { const e = w * 0.05; return `<g transform="translate(${x} ${y}) rotate(${turn})"><g transform="translate(${-w / 2 - e} ${-h / 2 - e})">${sheet(0, 0, w + e * 2, h + e * 2 + w * foot, paper, w * 0.018)}<clipPath id="${id}"><rect x="${e}" y="${e}" width="${w}" height="${h}" rx="${w * 0.01}"/></clipPath><g clip-path="url(#${id})"><g transform="translate(${e} ${e})">${inside}</g></g></g></g>`; };
/** A round mark from a post office, with words around its edge. */
export const postmark = (x: number, y: number, r: number, turn: number, c: string, id: string, around: string, middle: readonly string[]): string => {
  const px = Math.min(r * 0.24, (r * 4.4) / Math.max(4, run(around)));
  return `<g transform="translate(${x} ${y}) rotate(${turn})" opacity=".78"><circle r="${r}" fill="none" stroke="${c}" stroke-width="${r * 0.045}"/><circle r="${r * 0.62}" fill="none" stroke="${c}" stroke-width="${r * 0.03}"/><path id="${id}" d="M0 ${r * 0.74}a${r * 0.74} ${r * 0.74} 0 1 1 0 ${-r * 1.48}a${r * 0.74} ${r * 0.74} 0 1 1 0 ${r * 1.48}" fill="none"/><text fill="${c}" style="font:600 ${px}px ${HAND},Mitr,sans-serif"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(around)}</textPath></text>
${middle.map((m, i) => label(0, (i - (middle.length - 1) / 2) * r * 0.36 + r * 0.1, r * 1.02, r * 0.3, m, { fill: c, at: 'middle' })).join('')}</g>`;
};
/** Waves of the post office next to its mark. */
export const waves = (x: number, y: number, w: number, c: string, thick = 2.5): string => `<g opacity=".6">${[0, 1, 2, 3].map((i) => wavy(x, y + i * thick * 4.6, w, c, thick)).join('')}</g>`;

/** The little island everyone starts with, drawn: sea, sand, grass, a house, a tree. In a box of 200 × 130. */
export const islet = (c: Tone): string => `<rect width="200" height="130" fill="#d5edf9"/><circle cx="160" cy="28" r="12" fill="#ffe08c"/>${doodle('cloud', 44, 26, 1.1, '#fff')}${doodle('cloud', 112, 18, 0.8, '#fff')}<path d="M0 84q12-5 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0V130H0z" fill="#a6d9ec"/><path d="M0 100q12-5 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0V130H0z" fill="#8ecbe4"/>
<ellipse cx="102" cy="93" rx="70" ry="17" fill="#f8e6bd"/><path d="M42 90C46 68 78 60 104 60s56 9 58 30c-12 9-108 9-120 0z" fill="#b7dd95"/><path d="M118 74h26v-17h-26z" fill="#fffaf0"/><path d="M113 58l18-17 18 17z" fill="${c.a}"/><rect x="127" y="63" width="8" height="11" rx="3" fill="#c99b72"/><path d="M74 76V58" stroke="#b98f68" stroke-width="5" stroke-linecap="round"/><circle cx="74" cy="48" r="15" fill="#8fcf97"/><circle cx="63" cy="55" r="9" fill="#9fd9a3"/><circle cx="86" cy="54" r="9" fill="#84c78e"/>${doodle('flower', 98, 80, 0.36, '#f7a9b8')}${doodle('flower', 58, 82, 0.32, '#fff')}${doodle('flower', 108, 72, 0.3, '#ffd6a5')}`;
