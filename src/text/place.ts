import { lang, locale, t, type Lang } from '../i18n';
import states from '../map/states.json';

/** The 16 compass points USGS uses in "46 km SW of ...", clockwise from north. */
const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const WORDS = ['north', '', 'northeast', '', 'east', '', 'southeast', '', 'south', '', 'southwest', '', 'west', '', 'northwest', ''];

/** Countries USGS names differently from the standard list. */
const ALIASES: Record<string, string> = {
  turkey: 'TR', 'timor leste': 'TL', 'east timor': 'TL', 'burma (myanmar)': 'MM', burma: 'MM', myanmar: 'MM', mx: 'MX',
  'democratic republic of the congo': 'CD', 'republic of the congo': 'CG', macedonia: 'MK', 'czech republic': 'CZ', 'hong kong': 'HK',
};

/** English name, in small letters, to a country code or the letters of a state. */
let codes: Map<string, { country?: string; state?: keyof typeof states }> | null = null;
function knownRegions() {
  if (codes) return codes;
  codes = new Map(Object.entries(ALIASES).map(([name, country]) => [name, { country }]));
  const english = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  for (const a of letters) {
    for (const b of letters) {
      const name = english.of(a + b)?.toLowerCase().replace(' & ', ' and ');
      if (name && !codes.has(name)) codes.set(name, { country: a + b });
    }
  }
  for (const [short, names] of Object.entries(states)) {
    const state = short as keyof typeof states;
    // USGS writes most states in full and a few as two letters. Georgia is also a country.
    for (const name of [names.en.toLowerCase(), short.toLowerCase()]) if (!codes.has(name)) codes.set(name, { state });
  }
  return codes;
}

const displays = new Map<Lang, Intl.DisplayNames>();
/** The name of a country in the chosen language, from the browser's own data. */
export function countryName(code: string): string {
  let names = displays.get(lang());
  if (!names) displays.set(lang(), (names = new Intl.DisplayNames(locale(), { type: 'region' })));
  // Some languages add a second name in brackets, as in "Myanmar (Burma)". One is enough on a map.
  return (names.of(code) ?? code).replace(/\s*[(（][^)）]*[)）]$/, '');
}

function regionName(name: string): string {
  // English places are already as USGS wrote them. Only the two-letter forms are spelled out.
  const named = (text: string) => {
    const known = knownRegions().get(text.toLowerCase());
    if (known?.state) return states[known.state][lang()];
    return known?.country && (lang() !== 'en' || text.length === 2) ? countryName(known.country) : known ? text : null;
  };
  const whole = named(name);
  if (whole) return whole;
  const inner = /^(.+) region$/i.exec(name)?.[1];
  const area = inner && named(inner);
  return area ? t().region(area) : name;
}

export interface PlaceParts {
  /** The town or area, with the country in the chosen language when it is known. */
  name: string;
  /** Where the event was from there, for example "46 กม. ทางตะวันตกเฉียงใต้". */
  offset: string;
}

/** Splits a USGS place text and translates the parts that can be translated safely. Town names stay as written. */
export function placeParts(place: string): PlaceParts {
  const text = place.trim();
  if (!text) return { name: t().noPlace, offset: '' };

  const comma = text.lastIndexOf(', ');
  const region = regionName(comma === -1 ? text : text.slice(comma + 2));
  if (comma === -1 && region !== text) return { name: region, offset: '' };

  const head = comma === -1 ? text : text.slice(0, comma);
  const tail = comma === -1 ? '' : `, ${region}`;
  const measured = /^(\d+(?:\.\d+)?) km ([NSEW]{1,3}) of (.+)$/.exec(head);
  const point = measured ? POINTS.indexOf(measured[2]!) : -1;
  if (measured && point !== -1) {
    // USGS rounds to whole kilometres. A direction means nothing at 0.
    const offset = Number(measured[1]) === 0 ? '' : t().offset(t().km(measured[1]!), t().compass[point]!);
    return { name: measured[3]! + tail, offset };
  }
  const beside = /^(north|northeast|east|southeast|south|southwest|west|northwest) of (?:the )?(.+)$/i.exec(head);
  if (beside) return { name: beside[2]! + tail, offset: t().beside(t().compass[WORDS.indexOf(beside[1]!.toLowerCase())]!) };
  return { name: head + tail, offset: '' };
}

/** Both parts on one line. */
export function placeLine(place: string): string {
  const { name, offset } = placeParts(place);
  return offset ? `${name} · ${offset}` : name;
}
