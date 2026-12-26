import { STAMP_IDS, stamp$, type Page, type StampId } from '../stamps';

/* The stamps as ink: one colour, a frame of its own, and a small picture. Drawn 120 wide. */
export const INKED: Record<Page, string> = { hours: '#a3425c', days: '#2f7a63', island: '#3f6cab', habits: '#7a54a8', books: '#a8622a' };
const ring = (n: number, r: number, dent: number): string => { const p = Array.from({ length: n * 2 }, (_, i) => { const a = (i / n) * Math.PI, q = i % 2 ? r - dent : r; return `${(60 + Math.sin(a) * q).toFixed(1)} ${(60 - Math.cos(a) * q).toFixed(1)}`; }); return `M${p.join('L')}z`; };
/** Six frames, so no page has two alike. */
const FRAMES = [
  '<circle cx="60" cy="60" r="54"/><circle cx="60" cy="60" r="47" stroke-width="1.500"/>',
  '<rect x="9" y="14" width="102" height="92" rx="14"/><rect x="16" y="21" width="88" height="78" rx="9" stroke-width="1.500"/>',
  `<path d="${ring(22, 56, 5)}"/><circle cx="60" cy="60" r="45" stroke-width="1.500"/>`,
  '<ellipse cx="60" cy="60" rx="56" ry="45"/><ellipse cx="60" cy="60" rx="49" ry="38" stroke-width="1.500"/>',
  '<path d="M60 5l47 27v56l-47 27-47-27V32z"/><path d="M60 14l39 22.500v47L60 106 21 83.500v-47z" stroke-width="1.500"/>',
  '<path d="M12 16q48 12 96 0v48q-2 32-48 48Q14 96 12 64z"/><path d="M19.500 24.500q40.500 8.500 81 0v39q-2 26-40.500 40-38.500-14-40.500-40z" stroke-width="1.500"/>',
];
const star = (x: number, y: number, r: number): string => { const p = Array.from({ length: 10 }, (_, i) => { const a = (i / 5) * Math.PI, q = i % 2 ? r * 0.45 : r; return `${(x + Math.sin(a) * q).toFixed(1)} ${(y - Math.cos(a) * q).toFixed(1)}`; }); return `<path d="M${p.join('L')}z" fill="currentColor"/>`; };
const big = (n: string): string => `<text x="60" y="66" font-size="${n.length > 3 ? 27 : 34}" text-anchor="middle" stroke="none" fill="currentColor">${n}</text>`;
/** The picture in the middle, about 44 wide around 60, 55. Lines unless it says otherwise. */
const ART: Record<StampId, string> = {
  h10: `${big('10')}<path d="M51 76h18"/>`, h50: `${big('50')}<path d="M48 76h24"/>`, h100: `${big('100')}${star(60, 29, 6)}`, h250: `${big('250')}${star(51, 29, 5)}${star(69, 29, 5)}`, h500: `${big('500')}${star(45, 31, 5)}${star(60, 27, 6)}${star(75, 31, 5)}`, h1000: `${big('1000')}<path d="M44 34l5-9 11 7 11-7 5 9z"/>`,
  first: '<path d="M60 76V52M60 58c-3-12-12-15-20-14 1 9 9 16 20 14zM60 52c2-13 12-17 21-15 0 10-9 17-21 15zM46 76h28"/>',
  d7: `<path d="M40 36h40v36H40zM40 46h40M49 31v9M71 31v9"/><text x="60" y="66" font-size="17" text-anchor="middle" stroke="none" fill="currentColor">7</text>`,
  d30: '<path d="M74 66A21 21 0 1 1 58 33a17 17 0 0 0 16 33z"/><path d="M76 36v8M72 40h8"/>',
  d100: '<circle cx="60" cy="54" r="11"/><path d="M60 34v-5M60 79v-5M40 54h-5M85 54h-5M46 40l-3.500-3.500M77.500 71.500L74 68M74 40l3.500-3.500M42.500 71.500L46 68"/>',
  d200: '<path d="M60 78V56M60 34c-13 0-21 8-21 15 0 6 5 9 11 9h20c6 0 11-3 11-9 0-7-8-15-21-15zM60 66l8-6"/>',
  d365: '<path d="M45 76h30M48 76c0-9 24-9 24 0M60 69V44M60 44c-9-13-19-9-21-2 7 0 12 2 21 2zM60 44c9-13 19-9 21-2-7 0-12 2-21 2zM60 44c-2-9 3-14 8-15 1 7-3 12-8 15z"/>',
  village: '<path d="M37 74V55l12-11 12 11v19zM61 74V50l11-10 11 10v24M45 74v-9h8v9M68 60h8"/>',
  castle: '<path d="M38 76V46h8v6h7V38h14v14h7v-6h8v30zM53 38l7-11 7 11M55 76v-9a5 5 0 0 1 10 0v9"/>',
  harvest: '<path d="M39 56h42l-5 20H44zM45 56c0-24 30-24 30 0M60 50c-7-3-7-12 0-14 7 2 7 11 0 14z"/>',
  hybrid: '<circle cx="60" cy="50" r="5.500"/><path d="M60 44.500c-6-12 6-12 0 0zM65.300 48.500c10-8 13.500 3.500 0 0zM63.200 54.500c10.500 7 1 14.500 0 0zM56.800 54.500c-10.500 7-1 14.500 0 0zM54.700 48.500c-10-8-13.500 3.500 0 0zM60 60v17M60 72c4-6 9-7 13-6"/>',
  oven: '<path d="M43 58h34l-4 18H47zM40 58c-3-9 5-12 8-9 1-9 11-13 16-6 6-5 13 0 11 6 7 0 7 9 3 9zM53 64v7M60 64v7M67 64v7"/>',
  decor: '<path d="M41 62h38v6H41zM45 68v9M75 68v9M41 46h38v9H41zM45 55v7M75 55v7"/>',
  six: `${[[46, 45], [60, 39], [74, 45]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.600" fill="currentColor"/>`).join('')}<path d="M60 50c-8 0-15 8-15 14.500 0 8 9 6.500 15 6.500s15 1.500 15-6.500C75 58 68 50 60 50z" fill="currentColor"/>`,
  family: '<path d="M60 76C41 63 38 53 40 46c2.500-8.500 14-10 20-1 6-9 17.500-7.500 20 1 2 7-1 17-20 30z"/><path d="M53 55h.1M67 55h.1M55 61q5 4 10 0"/>',
  dawn: '<path d="M37 70h46M44 70a16 16 0 0 1 32 0M60 46v-8M43 53l-5-5M77 53l5-5M45 77h30"/>',
  trio: '<path d="M42 41h36v9H42zM45 50h36v9H45zM40 59h36v9H40zM49 41v9M52 50v9M47 59v9M40 74h40"/>',
  goal: '<circle cx="58" cy="56" r="19"/><circle cx="58" cy="56" r="10"/><path d="M58 56l21-21M73 34l1 7 7 1"/>',
  weeks: '<path d="M46 78V36M46 38c10-6 17 6 30 0v22c-13 6-20-6-30 0"/>',
  job: '<path d="M43 40h34v34H43zM51 57l7 7 13-14"/>',
  jobs: '<path d="M45 38h30v40H45zM53 34h14v8H53zM51 52l3 3 5-6M51 65l3 3 5-6M64 53h6M64 66h6"/>',
  book: '<path d="M60 45c-6-5-14-6-22-5v31c8-1 16 0 22 5 6-5 14-6 22-5V40c-8-1-16 0-22 5zM60 45v31"/>',
  shelf: '<path d="M38 76h44M42 76V46h8v30M50 76V40h7v36M57 76V48h8v28M66 75.500l5-29 8 1.500-5 28"/>',
  diary: '<path d="M44 36h30a4 4 0 0 1 4 4v36H48a4 4 0 0 1-4-4zM51 36v40"/><path d="M64.500 62c-8-5-7-13-1-12l1 1 1-1c6-1 7 7-1 12z"/>',
  diaries: '<path d="M44 78c3-22 14-38 33-43-1 17-9 28-24 29M44 78l15-24"/>',
};
/** Never all quite straight, and always the same way. */
const lean = (id: StampId): number => [-7, 4, -3, 6, -5, 8, 3, -8][STAMP_IDS.indexOf(id) % 8]!;
const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
/** A stamp with its date, or only its frame in dashes while it is not earned. */
export function stampSvg(id: StampId, at?: number): string {
  const { page } = stamp$(id), i = STAMP_IDS.indexOf(id) % 6;
  return `<svg class="stamp${at === undefined ? ' blank' : ''}" viewBox="0 0 120 120" aria-hidden="true" style="--ink:${INKED[page]};--lean:${lean(id)}deg"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${FRAMES[i]}<g transform="translate(0 ${(at === undefined ? 5 : -2) + (i === 5 ? 4 : 0)})">${ART[id]}</g>${at === undefined ? '' : `<text x="60" y="${i === 5 ? 93 : 90}" font-size="11.500" text-anchor="middle" stroke="none" fill="currentColor">${DATE.format(at)}</text>`}</g></svg>`;
}
/** The same inside another picture, where no stylesheet reaches: its lines only, in a box of 120 × 120. */
export const stampArt = (id: StampId): string => `<g transform="rotate(${lean(id)} 60 60)" fill="none" stroke="${INKED[stamp$(id).page]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${FRAMES[STAMP_IDS.indexOf(id) % 6]}<g transform="translate(0 ${5 + (STAMP_IDS.indexOf(id) % 6 === 5 ? 4 : 0)})">${ART[id]}</g></g>`;
