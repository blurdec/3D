/** Line icons on a 24 by 24 grid. */
const ICONS = {
  world: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.400 5.900 12 3.500z"/>',
  near: '<path d="M12 20.500s6.500-5.400 6.500-10.500a6.500 6.500 0 0 0-13 0c0 5.100 6.500 10.500 6.500 10.500z"/><circle cx="12" cy="10" r="2.300"/>',
  strong: '<path d="M3 12.500h3.600l2.200-7 4 13.500 2.900-9 1.500 2.500H21"/>',
  felt: '<circle cx="9.500" cy="8" r="3.300"/><path d="M3.500 19c.4-3.400 2.800-5.400 6-5.400s5.600 2 6 5.400M15.800 5.100a3.300 3.300 0 0 1 0 5.800M17.600 14.200c1.700.8 2.700 2.400 2.900 4.800"/>',
  past: '<path d="M4.300 9.200A8.300 8.300 0 1 1 3.700 12.600M4 4.800v4.500h4.500M12 7.800v4.600l3 1.900"/>',
  plates: '<path d="M12.800 3.500l-2.300 4 3.200 3.200-3.400 3.600 2 6.200M3.500 9.500l3.600 1.800 3.400-1M20.500 14.200l-4.200-.6-4.200 1.300"/>',
  language: '<path d="M3.500 6h9M8 3.800V6M10.800 6c-.7 3.500-3 6.200-6.800 7.900M5.800 8.800c1.100 2.300 2.900 4 5.400 5"/><path d="M12 20.200l4.200-10 4.200 10M13.500 16.900h5.400"/>',
  share: '<path d="M12 14.500V3.800M8.300 7.200 12 3.500l3.700 3.700M7.500 10.500H6a1.500 1.500 0 0 0-1.500 1.500v7A1.500 1.500 0 0 0 6 20.500h12a1.500 1.500 0 0 0 1.500-1.500v-7a1.500 1.500 0 0 0-1.500-1.500h-1.500"/>',
  info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11.300v4.900M12 7.900v.1"/>',
  close: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>',
  plus: '<path d="M12 5.500v13M5.500 12h13"/>',
  minus: '<path d="M5.500 12h13"/>',
  pin: '<path d="M12 20.500s6.500-5.400 6.500-10.500a6.500 6.500 0 0 0-13 0c0 5.100 6.500 10.500 6.500 10.500z"/><circle cx="12" cy="10" r="2.300"/>',
  play: '<path d="M8.500 5.800v12.400L18.500 12z" fill="currentColor" stroke-linejoin="round"/>',
  stop: '<rect x="7.500" y="7.500" width="9" height="9" rx="1.200" fill="currentColor"/>',
  check: '<path d="M5.500 12.500l4.200 4.200 8.800-9.200"/>',
} as const;
export type IconName = keyof typeof ICONS;

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  // Only the fixed drawings above are ever put in here.
  svg.innerHTML = ICONS[name];
  return svg;
}
