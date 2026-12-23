export const MAP = {
  sea: '#cddbdf',
  land: '#f3f5f1',
  coast: '#8ea3a9',
  border: '#94a6ab',
  province: '#c3cdcc',
  grid: '#b7c9ce',
  selected: '#0f242b',
  plate: '#0b6f86',
} as const;

/** Colour as three numbers from 0 to 1, without any colour-space conversion. */
export function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export const hex = (color: readonly [number, number, number]) =>
  `#${color.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
