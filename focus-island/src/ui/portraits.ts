/* The animals on the cards, drawn here from simple shapes. Each fills 200 × 226 and wears Mali's scarf. */
import type { Species } from '../card';

const LINE = '#6a4a56', PINK = '#f7a8b8', INK = '#43313c';
type Fill = string;
const path = (d: string, fill: Fill = 'none', more = ''): string => `<path d="${d}" fill="${fill}" ${more}/>`;
const oval = (x: number, y: number, rx: number, ry: number, fill: Fill, more = 'stroke="none"'): string => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
/** The same thing on both sides. */
const both = (one: string): string => `${one}<g transform="matrix(-1 0 0 1 200 0)">${one}</g>`;

const HEAD = 'M100 52C143 52 168 79 168 113 168 146 140 166 100 166S32 146 32 113C32 79 57 52 100 52z';
const nose = (y: number, fill = '#e2788f'): string => `${path(`M94 ${y}h12c1 0 2 1 1 2.500l-5 5a3 3 0 0 1-4 0l-5-5c-1-1.500 0-2.500 1-2.500z`, fill, 'stroke="none"')}${path(`M100 ${y + 7}v4c0 5-9 7-12 2M100 ${y + 11}c0 5 9 7 12 2`, 'none', 'stroke-width="3"')}`;
const EYES = both(`${oval(70, 114, 8.500, 11, INK)}${oval(67, 110, 3.200, 3.800, '#fff')}${oval(73, 119, 1.700, 2, '#fff')}`);
const BLUSH = both(oval(53, 133, 10, 6, PINK, 'stroke="none" opacity=".75"'));

interface Look { fur: string; arm?: string; behind: string; face: string; muzzle?: string }
const LOOKS: Record<Species, Look> = {
  cat: {
    fur: '#fff3df', behind: both(`${path('M40 92L42 34C43 29 48 28 52 31L88 60z', '#fff3df')}${path('M51 76l1-26 18 15z', PINK, 'stroke="none"')}`) + path('M160 92L158 34C157 29 152 28 148 31L112 60z', '#f0ac68') + path('M149 76l-1-26-18 15z', PINK, 'stroke="none"'),
    face: `<g clip-path="url(#pt-head)">${path('M112 44c6 26 24 44 64 46V40z', '#f0ac68', 'stroke="none"')}</g>${both(path('M44 122l-22-5M44 131l-22 3', 'none', 'stroke-width="2.6"'))}`,
  },
  dog: {
    fur: '#f8e2c0', behind: '',
    face: `<g clip-path="url(#pt-head)">${path('M150 88c-24-4-34 14-30 34s26 20 50 6z', '#c58b5c', 'stroke="none" opacity=".55"')}</g>${both(path('M58 60C34 50 18 70 17 100c-1 26 6 44 18 45 14 1 17-22 19-44z', '#b67f55'))}`,
    muzzle: `${oval(100, 143, 25, 18, '#fffaf0')}${path('M95 150c0 12 10 12 10 0z', '#f08ca0', 'stroke-width="2.6"')}`,
  },
  rabbit: {
    fur: '#fffafb', behind: `${path('M54 70C34 40 32 6 48 5s30 28 34 56z', '#fffafb')}${path('M58 58C46 36 45 16 51 16s16 22 20 40z', PINK, 'stroke="none"')}${path('M118 60c2-26 12-50 28-52 8-1 14 6 22 14s14 18 8 24-16 0-22-2c-2 8-6 18-12 26z', '#fffafb')}${path('M128 56c2-18 8-34 18-37 5 0 8 4 12 8-10 0-16 12-22 30z', PINK, 'stroke="none"')}`,
    face: path('M96 56c-4-6-2-12 4-14 0 5 4 6 8 5-1 5-4 8-8 9z', '#fffafb', 'stroke-width="3"'), muzzle: path('M96 150h8v7h-8zM100 150v7', '#fff', 'stroke-width="2.4"'),
  },
  bear: {
    fur: '#cf9b6e', behind: both(`<circle cx="50" cy="60" r="22" fill="#cf9b6e"/><circle cx="50" cy="60" r="11" fill="#f2cfa8" stroke="none"/>`),
    face: '', muzzle: oval(100, 143, 28, 19, '#fbe9d0'),
  },
  fox: {
    fur: '#f29455', behind: both(`${path('M36 96L30 26C30 20 36 18 41 22L90 58z', '#f29455')}${path('M33.500 48L30.500 27C30 20 36 18 41 22L56 34z', '#5e4148', 'stroke="none"')}${path('M46 74l-3-25 25 17z', '#fff0e2', 'stroke="none"')}`),
    face: `<g clip-path="url(#pt-head)">${both(path('M28 112c22-2 44 8 56 26 6 9 12 14 20 14v18H20z', '#fff8f0', 'stroke="none"'))}</g>`,
  },
  panda: {
    fur: '#fffdfa', arm: '#575060', behind: both('<circle cx="48" cy="60" r="21" fill="#575060"/>'),
    face: both(path('M80 98c-10-8-26-2-30 14s4 26 14 22 26-28 16-36z', '#575060', 'stroke="none"')), muzzle: '',
  },
};

export function portrait(kind: Species): string {
  const { fur, arm = fur, behind, face, muzzle = '' } = LOOKS[kind], dark = kind === 'panda';
  const eyes = dark ? both(`${oval(69, 113, 7.500, 9.500, '#241c26')}${oval(66, 109, 3.200, 3.800, '#fff')}${oval(72, 117, 1.700, 2, '#fff')}`) : EYES;
  return `<g stroke="${LINE}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><clipPath id="pt-head"><path d="${HEAD}"/></clipPath>
${path('M58 232c-2-40 8-76 42-76s44 36 42 76z', fur)}${behind}${path(HEAD, fur)}${face}${path(HEAD)}${kind === 'dog' ? both(path('M58 60C34 50 18 70 17 100c-1 26 6 44 18 45 14 1 17-22 19-44z', '#b67f55')) : ''}
${muzzle}${eyes}${BLUSH}${nose(kind === 'bear' || kind === 'dog' ? 131 : 129, kind === 'bear' || dark || kind === 'dog' || kind === 'fox' ? INK : undefined)}
${path('M62 162c20 12 56 12 76 0 6 5 6 13 0 17-22 11-54 11-76 0-6-4-6-12 0-17z', '#8fd0b6')}${path('M120 180l16-3 4 22-15 4z', '#8fd0b6')}
${path('M100 206C88 196 66 194 44 198v34h112v-34c-22-4-44-2-56 8z', '#fffdf6')}${path('M44 198l-7 2v32h7M156 198l7 2v32h-7', '#7fb3dc')}${path('M100 206v26M56 208c12-1 22 0 32 4M56 218c12-1 22 0 32 4M144 208c-12-1-22 0-32 4M144 218c-12-1-22 0-32 4', 'none', 'stroke-width="2.4" opacity=".45"')}
${both(oval(50, 206, 13, 11, arm, ''))}</g>`;
}
