import { describe, expect, test } from 'vitest';
import { FITS, lines, mailTo, pictureType, readTold, STEPS, TOPICS } from '../src/feedback';
import { may, type Right } from '../src/roles';

const ok = { topic: 'idea', title: 'อยากได้โหมดมืด', text: 'ตอนกลางคืนแสบตา' };

describe('what someone sends us', () => {
  test('keeps lines and faces, and nothing invisible', () => {
    expect(lines('  ก \r\n\r\n\r\n\r\nข\u0000\u202e  ค 👩‍🌾 \n', 100)).toBe('ก\n\nข ค 👩‍🌾');
    expect(lines(5, 10)).toBe(''); expect(lines('x'.repeat(50), 10)).toHaveLength(10);
  });
  test('says which part is missing', () => {
    expect(readTold(ok)).toEqual({ ...ok, email: '', about: '', score: 0, page: '' });
    expect([readTold({ ...ok, topic: 'constructor' }), readTold({ ...ok, title: 'ก' }), readTold({ ...ok, text: '\n\n' }), readTold({ ...ok, email: 'ไม่มี' })]).toEqual(['topic', 'title', 'text', 'email']);
  });
  test('drops a score, a page or details that cannot be', () => {
    expect(readTold({ ...ok, score: 6, page: 'toString', about: { a: 1 } })).toMatchObject({ score: 0, page: '', about: '' });
    expect(readTold({ ...ok, score: 5, page: 'timer', about: 'x'.repeat(9000) })).toMatchObject({ score: 5, page: 'timer', about: 'x'.repeat(FITS.about) });
  });
  test('knows an address from something that only looks like one', () => {
    expect(['a@b.co', ' name+tag@mail.example.com '].map(mailTo)).toEqual(['a@b.co', 'name+tag@mail.example.com']);
    for (const bad of ['a@b', 'a b@c.co', 'a@@b.co', '"><script>@x.co', `${'a'.repeat(130)}@b.co`, '', undefined]) expect([bad, mailTo(bad)]).toEqual([bad, '']);
  });
  test('tells pictures by their first bytes', () => {
    const b = (...x: (number | string)[]): Uint8Array => Uint8Array.from(x.flatMap((v) => (typeof v === 'string' ? [...v].map((c) => c.charCodeAt(0)) : [v])));
    expect([pictureType(b('RIFF', 1, 2, 3, 4, 'WEBPVP8 ')), pictureType(b(0xff, 0xd8, 0xff, 0xe0)), pictureType(b(0x89, 'PNG', 13, 10, 26, 10))]).toEqual(['image/webp', 'image/jpeg', 'image/png']);
    expect([pictureType(b('<svg xmlns')), pictureType(b('GIF89a')), pictureType(b('RIFF', 1, 2, 3, 4, 'WAVE')), pictureType(b())]).toEqual([undefined, undefined, undefined, undefined]);
  });
  test('fits the words of the database', () => { expect(Object.keys(TOPICS)).toHaveLength(8); expect(Object.keys(STEPS)).toEqual(['got', 'look', 'plan', 'doing', 'done', 'shut']); });
});

describe('who may do what in the office', () => {
  const all: Right[] = ['site', 'voice', 'care', 'people', 'book'], of = (role: string): Right[] => all.filter((r) => may(role, r));
  test('the one who looks after people changes nothing on the site, and the other way round', () => {
    expect([of('mod'), of('editor'), of('owner'), of(''), of('constructor')]).toEqual([['voice'], ['site', 'care', 'book'], all, [], []]);
  });
});
