/** Shared bounds for saved performances, the keyboard, and the room wire. */
export const INSTRUMENTS = ['piano', 'guitar', 'ukulele', 'drums', 'kalimba', 'xylophone'] as const;
export type Instrument = typeof INSTRUMENTS[number];
export const isInstrument = (value: unknown): value is Instrument => INSTRUMENTS.some(id => id === value);
export const isNote = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 36 && n <= 96;
/** Keep every chord tone at the top of the keyboard by moving any overflowing tone down an octave. */
export function keyboardNotes(root: number, chord: '' | 'major' | 'minor'): number[] {
  const offsets = chord ? [0, chord === 'major' ? 4 : 3, 7] : [0];
  return offsets.map((offset) => {
    const pitch = root + offset;
    return pitch > 96 ? pitch - 12 : pitch;
  });
}

export const STUDIO_LIMIT = { takes: 8, strikes: 120, ms: 90_000, chord: 3 } as const;
export interface Strike { ms: number; instrument: Instrument; notes: number[] }
export interface Take { name: string; strikes: Strike[] }
export interface RoomNote { instrument: Instrument; notes: number[] }

export function roomNote(value: unknown): RoomNote | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { instrument, notes } = value as Partial<RoomNote>;
  if (!isInstrument(instrument) || !Array.isArray(notes) || notes.length < 1 || notes.length > STUDIO_LIMIT.chord || !notes.every(isNote)) return undefined;
  return { instrument, notes: [...new Set(notes)] };
}

export function readTake(value: unknown): Take | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { name, strikes } = value as Partial<Take>;
  if (typeof name !== 'string' || !name.trim() || name.length > 36 || !Array.isArray(strikes) || !strikes.length || strikes.length > STUDIO_LIMIT.strikes) return undefined;
  const events: Strike[] = [];
  for (const strike of strikes) {
    const note = roomNote(strike), ms = strike?.ms;
    if (!note || !Number.isInteger(ms) || ms < (events.at(-1)?.ms ?? 0) || ms > STUDIO_LIMIT.ms) return undefined;
    events.push({ ...note, ms });
  }
  return { name: name.trim(), strikes: events };
}

/** Stored in a single normal Things value. The compact rows leave room for the name and strike limits. */
export function packTake(take: Take): unknown {
  return [take.name, ...take.strikes.map(e => [e.ms, INSTRUMENTS.indexOf(e.instrument), ...e.notes])];
}
export function unpackTake(value: unknown): Take | undefined {
  if (!Array.isArray(value) || value.length > STUDIO_LIMIT.strikes + 1) return undefined;
  const [name, ...events] = value;
  return readTake({ name, strikes: events.map(e => Array.isArray(e) ? { ms: e[0], instrument: INSTRUMENTS[e[1]], notes: e.slice(2) } : undefined) });
}
