import { describe, expect, test } from 'vitest';
import { LOOKS, line, NAME_LONG, readCard, SPECIES } from '../src/card';
import { cardSvg, townOf, type Holder } from '../src/ui/idcard';
import { empty } from '../src/save';
import { holderOf } from '../src/ui/holder';
import { DECKS, FRAMES, PAPERS, SIZES, TALE_IDS, TALES, taleSvg, type SizeId, type Style } from '../src/ui/tales';
import { missing, tellAbout } from '../src/ui/told';

const holder: Holder = { town: 'Peachy Island', name: 'มะลิ', card: readCard({}), created: Date.UTC(2026, 11, 23), rounds: 128, streak: 12, minutes: 3260, pal: 'โมจิ', level: 4, rank: 'หมู่บ้าน', stamps: 9, code: '12345678' };

test('a line keeps whole letters and drops what cannot be seen', () => {
  expect(line('  น้ำ\n\tผึ้ง  ', 20)).toBe('น้ำ ผึ้ง');
  expect(line('ก็ก็ก็', 2)).toBe('ก็ก็');
  expect(line('a\u202eb\u200bc\u0000', 20)).toBe('abc');
  expect(line(5, 20)).toBe('');
  expect(line('ก'.repeat(99), NAME_LONG)).toHaveLength(NAME_LONG);
});
test('every animal and month draws a card', () => {
  for (const species of Object.keys(SPECIES)) for (const month of [0, 1, 12]) {
    const svg = cardSvg({ ...holder, card: readCard({ species, month, color: 'sky' }) });
    expect(svg).not.toMatch(/undefined|NaN/);
    expect(svg).toContain(SPECIES[species as keyof typeof SPECIES]);
  }
});
test('names and signatures are never markup', () => {
  const svg = cardSvg({ ...holder, name: '<script>"x"', card: readCard({ sign: '</svg><img src=x>' }) });
  expect(svg).not.toMatch(/<script>|<img|<\/svg><img/);
});

describe('every look of the card', () => {
  const draw = (look: string, more: Partial<Holder> = {}, hide: string[] = []): string => cardSvg({ ...holder, ...more, card: readCard({ look, hide, species: 'fox' }) });
  test.each(LOOKS)('%s carries the name of the island, and a new name at once', (look) => {
    expect(draw(look)).toContain('Peachy Island'); expect(draw(look)).not.toMatch(/undefined|NaN/);
    const after = draw(look, { town: 'Mochi Town' }); expect(after).toContain('Mochi Town'); expect(after).not.toContain('Peachy');
  });
  test.each(LOOKS)('%s leaves out what its owner hides', (look) => {
    const all = draw(look), less = draw(look, {}, ['time', 'stamps', 'joined', 'code']);
    expect(all.replace(/<[^>]*>/g, '')).toMatch(/1234/); expect(less.replace(/<[^>]*>/g, '')).not.toMatch(/1234|5678|54 ชม|128 รอบ|9 ดวง|ธ\.ค\. 2569/);
  });
  test('an island without a name borrows the one of its owner', () => { expect(townOf('', 'มะลิ')).toBe('เกาะของ มะลิ'); expect(townOf('Peachy Island', 'มะลิ')).toBe('Peachy Island'); });
});

describe('the pages of a story', () => {
  const now = new Date(2026, 11, 25, 12).getTime();
  let save = { ...empty(), things: { 'town:name': { v: 'Peachy Island', t: 1 } } } as unknown as ReturnType<typeof empty>;
  for (let i = 0; i < 12; i++) { const at = now - i * 86_400_000 / 2; save = { ...save, rounds: save.rounds + 1, log: [...save.log, { at, min: 25, sub: '' }].sort((a, b) => a.at - b.at) }; }
  const h = holderOf(save, { name: 'มะลิ', card: readCard({ species: 'bear' }), created: now, code: '12345678' }, now), told = tellAbout(save, h, now);
  const style = (o: Partial<Style>): Style => ({ tale: 'isle', size: 'story', tone: 'peach', paper: 'motif', frame: 'none', deck: 'loves', pose: 'smile', dressed: false, show: ['time', 'level', 'name'], text: '', ...o }), pics = { pal: 'p.webp', marks: 'm.webp', plants: 'g.webp' };
  const plain = (svg: string): string => svg.replace(/<[^>]*>/g, ' ');
  test.each(TALE_IDS)('%s is drawn in every size', (tale) => {
    if (missing(told, tale)) { expect(tale).toBe('birthday'); return; }
    for (const size of Object.keys(SIZES) as SizeId[]) {
      const svg = taleSvg(told, style({ tale, size, tone: TALES[tale][1] }), pics);
      expect(svg).toContain(`viewBox="0 0 1080 ${SIZES[size][1]}"`); expect(svg).not.toMatch(/undefined|NaN/); expect(plain(svg)).toContain('Peachy Island'); expect(plain(svg)).not.toMatch(/1234/);
    }
    const bare = plain(taleSvg(told, style({ tale, show: [] }), pics)); expect(bare).not.toContain('มะลิ'); expect(bare).not.toMatch(/\d+ (ชม\.|นาที|รอบ)/);
  });
  test('every frame, paper and set of stickers', () => {
    for (const frame of Object.keys(FRAMES)) for (const paper of Object.keys(PAPERS)) for (const deck of Object.keys(DECKS)) expect(taleSvg(told, style({ frame, paper, deck } as Partial<Style>), pics)).not.toMatch(/undefined|NaN/);
  });
  test('words of their own are never markup', () => { expect(taleSvg(told, style({ tale: 'today', text: '</svg><img src=x onerror=1>' }), pics)).not.toMatch(/<img|<\/svg><img/); });
});
