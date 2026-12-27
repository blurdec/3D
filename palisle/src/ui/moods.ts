import { MOODS } from '../diary';

/* Five small faces, best first. Each has a colour and a shape of its own, so they can be told apart without either. */
const BODY = ['#fbd66f', '#a9dcbf', '#a9d0ef', '#cdbef0', '#f4b6c2'], LINE = '#5d4a4a';
const eye = (x: number, y = 17): string => `<ellipse cx="${x}" cy="${y}" rx="1.700" ry="2.100" fill="${LINE}"/><circle cx="${x + 0.6}" cy="${y - 0.8}" r=".6" fill="#fff"/>`;
const LOOKS = [
  `<path d="M9.500 17.500q2.300-3.300 4.600 0M21.900 17.500q2.300-3.300 4.600 0" /><path d="M13.500 21q4.500 6 9 0z" fill="#e8717f" stroke-width="1.400"/>`,
  `${eye(12)}${eye(24)}<path d="M14.300 21.500q3.700 3.200 7.400 0"/>`,
  `${eye(12)}${eye(24)}<path d="M15 22.300h6"/>`,
  `<path d="M9.700 17q2.300 2.400 4.600 0M21.700 17q2.300 2.400 4.600 0"/><path d="M16 23q2-1.800 4 0"/>`,
  `${eye(12.5, 17.5)}${eye(23.5, 17.5)}<path d="M9.800 13.300l3.600-1M26.200 13.300l-3.600-1"/><path d="M14.200 23q1.300-1.700 2.600 0t2.600 0t2.600 0"/>`,
];
const SHAPE = ['M18 4.500c8 0 13.500 5 13.500 13S26 31 18 31 4.500 25.500 4.500 17.500 10 4.500 18 4.500z', 'M18 5.500c9 0 14 5.500 14 13S27 30.500 18 30.500 4 26 4 18.500 9 5.500 18 5.500z', 'M18 7c8.500 0 14.500 4.500 14.500 12S27 30.500 18 30.500 3.500 26.500 3.500 19 9.500 7 18 7z', 'M18 9c9 0 15 4.500 15 11.500S28 31 18 31 3 27.500 3 20.500 9 9 18 9z', 'M18 8c7 0 11.500 3.500 13 10s2.500 12.500-13 12.500S3.500 24.500 5 18 11 8 18 8z'];
/** The face for a mood, 1–5. */
export const face = (mood: number): string => `<svg class="mood" viewBox="0 0 36 36" aria-hidden="true"><path d="${SHAPE[mood - 1]}" fill="${BODY[mood - 1]}" stroke="none"/><ellipse cx="8.800" cy="21.500" rx="2.200" ry="1.400" fill="#f08b8b" opacity=".45" stroke="none"/><ellipse cx="27.200" cy="21.500" rx="2.200" ry="1.400" fill="#f08b8b" opacity=".45" stroke="none"/><g fill="none" stroke="${LINE}" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${LOOKS[mood - 1]}</g></svg>`;
export const moodRow = (on: number): string => `<div class="moods" role="group" aria-label="วันนี้รู้สึกยังไง">${MOODS.map((m, i) => `<button type="button" data-k="md-${i}" data-mood="${i + 1}" aria-pressed="${on === i + 1}">${face(i + 1)}<span>${m}</span></button>`).join('')}</div>`;
