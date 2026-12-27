import type { Kind } from '../weather';

/* Small weather pictures for print: filled, in two or three inks. */
const CLOUD = 'M9 24a6 6 0 0 1-.4-12A8 8 0 0 1 24 10.500 6.800 6.800 0 0 1 24.500 24z', PICTURES: Record<Kind, string> = {
  sunny: '<circle cx="16" cy="16" r="6.500" fill="#f5bf4b"/><path d="M16 3.500v3M16 25.500v3M3.500 16h3M25.500 16h3M7.200 7.200l2.100 2.100M22.700 22.700l2.100 2.100M24.800 7.200l-2.100 2.100M9.300 22.700l-2.100 2.100" stroke="#f5bf4b" stroke-width="2.600"/>',
  cloudy: `<circle cx="21" cy="10" r="5.500" fill="#f5bf4b"/><path d="${CLOUD}" fill="#b9cfe2" transform="translate(-1.500 3)"/>`,
  rainy: `<path d="${CLOUD}" fill="#9db9d6" transform="translate(0 -3)"/><path d="M10 24l-1.500 4M16.500 24L15 28M23 24l-1.500 4" stroke="#4f8fc7" stroke-width="2.400"/>`,
  snowy: `<path d="${CLOUD}" fill="#c3d3e6" transform="translate(0 -3)"/><g fill="#7ba6cf"><circle cx="10" cy="26" r="1.900"/><circle cx="16.500" cy="28" r="1.900"/><circle cx="23" cy="26" r="1.900"/></g>`,
};
export const skyShot = (kind: Kind): string => `<svg class="skyshot" viewBox="0 0 32 32" fill="none" stroke="none" stroke-linecap="round" aria-hidden="true">${PICTURES[kind]}</svg>`;
