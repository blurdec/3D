/*
 * The islander's card. The name on it is always the name of someone's own island. The app, the public
 * page and the saved picture all draw it from here. The letters come from fonts (cardfonts.ts), the animal from a
 * photo (portraits.ts), and tape, stamps and small drawings from craft.ts.
 */
import { LOOKS, SPECIES, STONES, type Card, type Color, type Look } from '../card';
import { long } from '../stats';
import { esc } from './dom';
import { doodle, fibres, fit, label, PLAIN, ruled, tape, wide, write, type DrawId } from './craft';
import { photoOf } from './portraits';

export { fit, wide };
export interface Holder {
  /** The name of the island, or whose island it is when it has none. */ town: string;
  name: string; card: Card; created: number; rounds: number; streak: number; minutes: number;
  /** What the companion is called. */ pal: string;
  /** The island's level, from 1, and what that is called. */ level: number; rank: string;
  /** Stamps in the passport. */ stamps: number;
  /** Both only when their owner shows them. */ handle?: string; code?: string;
}

/** The name of an island, or whose it is while it has none. */
export const townOf = (town: string, name: string): string => town || `เกาะของ ${name}`;

export const TINTS: Record<Color, { hot: string; soft: string; paper: string; ink: string; name: string }> = {
  pink: { hot: '#ee7fae', soft: '#ffdfeb', paper: '#fff8fb', ink: '#93305e', name: 'ชมพู' },
  mint: { hot: '#55b896', soft: '#d5f1e6', paper: '#f8fdfb', ink: '#1f6550', name: 'เขียวมินต์' },
  sky: { hot: '#64a8e0', soft: '#dbecfb', paper: '#f8fcff', ink: '#28598a', name: 'ฟ้า' },
  lemon: { hot: '#e8ae3a', soft: '#fdefc6', paper: '#fffdf6', ink: '#72510c', name: 'เหลือง' },
  lilac: { hot: '#a288e2', soft: '#ebe3fc', paper: '#fcfaff', ink: '#563d9c', name: 'ม่วง' },
};
export const LOOK_NAMES: Record<Look, string> = {
  resident: 'บัตรชาวเกาะ', passport: 'พาสปอร์ตเกาะ', member: 'บัตรสมาชิก', journal: 'สมุดบันทึก', collector: 'การ์ดสะสม',
  ticket: 'ตั๋วเดินทาง', polaroid: 'โพลารอยด์', postcard: 'โปสการ์ด##card', library: 'บัตรห้องสมุด', radio: 'การ์ดวิทยุเกาะ',
  garden: 'ป้ายเรือนเพาะชำ', observatory: 'บัตรหอดูดาว', workshop: 'ป้ายช่างประจำเกาะ', shore: 'บัตรชมรมชายหาด',
};
export const LOOK_COLORS: Record<Look, Color> = {
  resident: 'pink', passport: 'sky', member: 'lemon', journal: 'pink', collector: 'lilac', ticket: 'sky', polaroid: 'mint',
  postcard: 'pink', library: 'mint', radio: 'lemon', garden: 'mint', observatory: 'lilac', workshop: 'lemon', shore: 'sky',
};
const GEMS = ['#b72c44', '#9a6ad6', '#74cdd8', '#cfe4ef', '#2ca568', '#efe2cc', '#e2285f', '#a3c63a', '#3164cc', '#f4b3cd', '#f0a434', '#31b5b0'];
export const MONTHS = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat('th-TH', { month: 'long' }).format(new Date(2026, i, 15)));
const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
const count = (n: number): string => n.toLocaleString('th-TH');
const gem = (x: number, y: number, fill: string): string => `<g transform="translate(${x} ${y})" stroke="#fff" stroke-width="1.400" stroke-linejoin="round"><path d="M-11-4L-6-10H6L11-4 0 10z" fill="${fill}"/><path d="M-11-4H11M-4-4L0 10 4-4 0-10z" fill="#fff" fill-opacity=".28"/></g>`;
const PAPER = '#fff9ec';

export const WIDE = 640, HIGH = 400;
type Fact = readonly [label: string, value: string];
/** Everything the card may say, in the order of how much it matters. What its owner hides is not here at all. */
function facts(h: Holder): Record<'name' | 'pal' | 'level' | 'time' | 'rounds' | 'stamps' | 'joined' | 'code' | 'streak', Fact | undefined> {
  const off = new Set(h.card.hide);
  return {
    name: ['ชื่อ', h.name], pal: ['คู่หู', `${h.pal} · ${SPECIES[h.card.species]}`], level: ['ระดับเกาะ', `${h.level} · ${h.rank}`],
    time: off.has('time') ? undefined : ['โฟกัสรวม', long(h.minutes)], rounds: off.has('time') ? undefined : ['สะสม', h.rounds === 1 ? '1 รอบ' : `${count(h.rounds)} รอบ`], streak: off.has('time') || h.streak < 2 ? undefined : ['ต่อเนื่อง', `${count(h.streak)} วัน`],
    stamps: off.has('stamps') ? undefined : ['ตราที่ได้', `${count(h.stamps)} ดวง`], joined: off.has('joined') ? undefined : ['อยู่เกาะตั้งแต่', DATE.format(h.created)],
    code: off.has('code') || !(h.handle || h.code) ? undefined : [h.handle ? 'ชื่อผู้ใช้' : 'รหัสเพื่อน', h.handle ? `@${h.handle}` : `${h.code!.slice(0, 4)}-${h.code!.slice(4)}`],
  };
}
const some = (...all: (Fact | undefined)[]): Fact[] => all.filter((f): f is Fact => !!f);

type Tint = (typeof TINTS)[Color];
interface Sheet { h: Holder; photo: string; t: Tint; f: ReturnType<typeof facts>; id: string }

const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const rule = (x: number, y: number, end: number, ink: string, dash = false): string =>
  `<path d="M${x} ${y}H${end}" fill="none" stroke="${ink}" stroke-width="1.5"${dash ? ' stroke-dasharray="2 4"' : ''}/>`;
const small = (x: number, y: number, text: string, fill: string, end = false): string =>
  write(x, y, 15, text, { fill, family: PLAIN, weight: 500, at: end ? 'end' : 'start' });
const heading = (x: number, y: number, w: number, title: string, fill: string): string =>
  label(x, y, w, 30, title, { fill, family: PLAIN, weight: 500 });
const town = (s: Sheet, x: number, y: number, w: number, px = 41): string =>
  label(x, y, w, px, s.h.town, { fill: s.t.ink, weight: 700 });
const brand = (s: Sheet, x: number, y: number): string => small(x, y, 'Palisle', s.t.ink, true);
const paper = (s: Sheet): string => rect(0, 0, 640, 400, PAPER) + fibres(640, 400, s.t.ink, 115, 28);
const band = (s: Sheet, title: string, mark: DrawId): string =>
  rect(0, 0, 640, 66, s.t.soft) + heading(28, 45, 490, title, s.t.ink) +
  doodle(mark, 593, 33, 1.18, s.t.ink, -8) + rule(0, 66, 640, s.t.ink);

/** A framed photo with the existing companion pose, printed against a single spot colour. */
function portrait(s: Sheet, x: number, y: number, w: number, h: number, background = s.t.soft): string {
  const { photo, id, t } = s;
  return `<g transform="translate(${x} ${y})"><clipPath id="${id}-photo"><rect width="${w}" height="${h}" rx="3"/></clipPath>
<g clip-path="url(#${id}-photo)">${rect(0, 0, w, h, background, 3)}
<circle cx="${w * .64}" cy="${h * .46}" r="${w * .43}" fill="${PAPER}" opacity=".85"/>
${ruled('dots', 0, 0, w, h, 11, t.ink)}
<image href="${esc(photo)}" x="${w * .045}" y="0" width="${w * .91}" height="${h * .99}" preserveAspectRatio="xMidYMax meet"/></g>
<rect width="${w}" height="${h}" rx="3" fill="none" stroke="${t.ink}" stroke-width="2"/></g>`;
}

/** Field names sit over ruled values, so Thai descenders and long names have room. */
function fields(list: readonly Fact[], x: number, y: number, width: number, col: number, gap: number, t: Tint): string {
  const w = width / col;
  return list.map(([key, value], i) => {
    const left = x + (i % col) * w, base = y + Math.floor(i / col) * gap;
    return small(left, base, key, t.ink) +
      label(left, base + 23, w - 14, 20, value, { fill: t.ink, family: PLAIN, weight: 400 }) +
      rule(left, base + 28, left + w - 12, t.hot, true);
  }).join('');
}
const signature = (s: Sheet, x: number, y: number, w: number): string =>
  label(x, y, w, 24, s.h.card.sign || s.h.name, { fill: s.t.ink, weight: 600 }) + rule(x, y + 6, x + w, s.t.hot, true);
const seal = (s: Sheet, x: number, y: number, mark: DrawId): string =>
  `<g transform="translate(${x} ${y}) rotate(-12)" fill="none" stroke="${s.t.ink}" opacity=".82"><circle r="25" stroke-width="1.7"/><circle r="20" stroke-width="1.2" stroke-dasharray="2 3"/>${doodle(mark, 0, 0, .72, s.t.ink)}</g>`;

const DRAWN: Record<Look, (s: Sheet) => string> = {
  resident(s) {
    const { h, t, f } = s, month = h.card.month;
    return paper(s) + band(s, 'Islander ID', 'paw') + portrait(s, 28, 94, 178, 238) +
      town(s, 226, 129, 379) +
      fields(some(f.name, f.pal, f.level, f.time ?? f.joined, f.stamps, f.code ?? (f.time ? f.joined : undefined)), 227, 160, 390, 2, 51, t) +
      signature(s, 228, 334, 192) +
      (month ? gem(451, 325, GEMS[month - 1]!) + label(467, 331, 130, 16, STONES[month - 1]!, { fill: t.ink, family: PLAIN }) : seal(s, 568, 324, 'shell')) +
      rect(0, 364, 640, 36, t.soft) + rule(0, 364, 640, t.ink) + brand(s, 609, 388);
  },
  passport(s) {
    const { h, t, f } = s;
    return rect(0, 0, 640, 400, t.ink) + rect(12, 12, 616, 376, PAPER, 13) +
      rect(12, 12, 297, 376, t.soft, 13) +
      `<path d="M309 12V388" stroke="${t.ink}" stroke-width="2" stroke-dasharray="3 5"/>` +
      heading(31, 57, 263, 'Island passport', t.ink) + portrait(s, 31, 77, 238, 230) +
      seal(s, 254, 300, 'paw') + label(31, 352, 251, 22, h.pal, { fill: t.ink }) +
      town(s, 332, 65, 263, 34) +
      fields(some(f.name, f.pal, f.level, f.joined, f.time, f.rounds, f.stamps, f.code), 332, 102, 282, 2, 61, t) +
      rule(331, 348, 601, t.ink) + brand(s, 601, 372);
  },
  member(s) {
    const { h, t, f } = s;
    const progress = h.card.hide.includes('time') ? undefined : h.rounds ? ((h.rounds - 1) % 10) + 1 : 0;
    return paper(s) + band(s, 'Island Club', 'flower') + portrait(s, 28, 92, 139, 159) +
      town(s, 190, 126, 420) + fields(some(f.name, f.pal, f.code ?? f.level, f.rounds ?? f.joined), 190, 155, 429, 2, 50, t) +
      rule(28, 271, 612, t.ink) +
      (progress === undefined ? waves(s, 45, 302, 543) : Array.from({ length: 10 }, (_, i) => {
        const x = 54 + i * 59, active = i < progress;
        return `<circle cx="${x}" cy="319" r="19" fill="${active ? t.soft : PAPER}" stroke="${t.ink}" stroke-width="1.4"${active ? '' : ' stroke-dasharray="3 3"'}/>${active ? doodle('paw', x, 319, .86, t.ink, i % 2 ? 14 : -8) : ''}`;
      }).join('')) + brand(s, 612, 374);
  },
  journal(s) {
    const { t, f } = s;
    return paper(s) + rect(0, 0, 57, 400, t.soft) +
      `<path d="M57 0V400" stroke="${t.hot}" stroke-width="2"/>` +
      Array.from({ length: 7 }, (_, i) => `<circle cx="25" cy="${39 + i * 54}" r="6" fill="${t.ink}" opacity=".65"/><path d="M0 ${39 + i * 54}h24" stroke="${PAPER}" stroke-width="4"/>`).join('') +
      small(81, 40, 'Island notebook', t.ink) + town(s, 81, 91, 520) + rule(81, 110, 611, t.ink) +
      fields(some(f.name, f.pal, f.level, f.time, f.rounds, f.joined, f.stamps, f.code), 81, 147, 320, 2, 52, t) +
      portrait(s, 427, 146, 165, 165, '#eee4c3') + tape(511, 146, 78, 22, -7, t.soft, 'checks') +
      signature(s, 83, 368, 165) + doodle('leaf', 445, 329, 1, t.ink, -19) + brand(s, 611, 368);
  },
  collector(s) {
    const { h, t, f } = s;
    return rect(0, 0, 640, 400, t.hot) + rect(13, 13, 614, 374, PAPER, 16) +
      portrait(s, 31, 31, 253, 329) + seal(s, 254, 335, 'star') +
      small(307, 52, 'Palisle field collection', t.ink) + rule(307, 64, 601, t.ink) +
      label(307, 113, 292, 43, h.pal, { fill: t.ink, weight: 700 }) + town(s, 307, 150, 296, 27) +
      fields(some(f.name, f.level, f.time, f.rounds, f.stamps, f.code ?? f.joined), 307, 184, 302, 2, 57, t) +
      Array.from({ length: Math.min(5, Math.max(0, h.level)) }, (_, i) => doodle('star', 318 + i * 24, 349, .52, t.ink)).join('') + brand(s, 601, 356);
  },
  ticket(s) {
    const { t, f } = s;
    return rect(0, 0, 640, 400, t.soft) +
      `<path d="M40 38H440a14 14 0 0 0 28 0H601q15 0 15 15v294q0 15-15 15H468a14 14 0 0 0-28 0H40q-16 0-16-15V53q0-15 16-15z" fill="${PAPER}" stroke="${t.ink}" stroke-width="2"/><path d="M454 61V339" stroke="${t.ink}" stroke-width="1.5" stroke-dasharray="5 6"/>` +
      heading(48, 89, 392, 'Island ferry', t.ink) + rule(48, 104, 432, t.ink) + town(s, 48, 157, 382) +
      fields(some(f.name, f.pal, f.joined, f.level, f.time, f.code ?? f.rounds), 48, 192, 389, 2, 48, t) +
      portrait(s, 474, 73, 121, 187) + seal(s, 533, 291, 'shell') + brand(s, 595, 336);
  },
  polaroid(s) {
    const { h, t, f } = s;
    return rect(0, 0, 640, 400, t.soft) + ruled('grid', 0, 0, 640, 400, 24, t.hot) +
      `<g transform="rotate(-4 172 200)">${rect(32, 32, 280, 337, PAPER, 4)}${portrait(s, 48, 48, 248, 255, '#e8ebd0')}
${label(172, 340, 240, 28, h.pal, { fill: t.ink, at: 'middle' })}${tape(170, 34, 110, 26, -2, '#e7bd72', 'plain')}</g>` +
      rect(345, 49, 266, 304, PAPER, 4) + small(364, 86, 'Palisle photo album', t.ink) + town(s, 364, 135, 227, 34) +
      fields(some(f.name, f.level, f.time, f.joined, f.stamps, f.code), 364, 171, 236, 2, 47, t) + brand(s, 591, 334);
  },
  postcard(s) {
    const { t, f } = s;
    return paper(s) +
      Array.from({ length: 16 }, (_, i) => `<path d="M${i * 42 - 8} 0h20l-8 10h-20zM${i * 42 - 8} 390h20l-8 10h-20z" fill="${i % 2 ? t.hot : '#7ca4b3'}"/>`).join('') +
      portrait(s, 30, 40, 258, 222, '#d6e9e6') + town(s, 30, 308, 259, 36) + signature(s, 30, 351, 185) +
      `<path d="M310 40V361" stroke="${t.ink}" stroke-width="1.5"/>` +
      small(332, 77, 'Postcard from Palisle', t.ink) + seal(s, 577, 81, 'paw') +
      fields(some(f.name, f.pal, f.level, f.time, f.joined, f.code), 332, 138, 282, 2, 64, t) + brand(s, 609, 367);
  },
  library(s) {
    const { t, f } = s;
    return paper(s) + rect(20, 20, 600, 360, t.soft, 9) + rect(31, 31, 578, 338, PAPER, 5) +
      heading(49, 74, 465, 'Palisle Library', t.ink) +
      `<path d="M533 49q15-8 28 1 13-9 28-1v30q-15-7-28 1-13-8-28-1zM561 50v30" fill="none" stroke="${t.ink}" stroke-width="2"/>` +
      rule(49, 91, 591, t.ink) + portrait(s, 430, 110, 158, 209, '#dce9db') + town(s, 49, 145, 365) +
      fields(some(f.name, f.pal, f.time, f.rounds, f.joined, f.code), 49, 181, 370, 2, 51, t) +
      seal(s, 436, 324, 'star') + signature(s, 49, 345, 202) + brand(s, 591, 347);
  },
  radio(s) {
    const { t, f } = s;
    return paper(s) + band(s, 'Island Radio', 'spark') + rect(28, 92, 230, 254, t.soft, 14) +
      `<circle cx="143" cy="214" r="98" fill="${t.ink}"/><circle cx="143" cy="214" r="92" fill="none" stroke="${t.hot}" stroke-dasharray="1 3" stroke-width="4"/>` +
      portrait(s, 86, 156, 114, 113, '#ebd09d') +
      [104, 124, 144, 164, 184].map((x, i) => rect(x, 321 - (i % 3) * 7, 10, 9 + (i % 3) * 7, t.ink, 2)).join('') +
      town(s, 280, 136, 326, 37) + fields(some(f.name, f.pal, f.level, f.time, f.joined, f.code), 280, 171, 337, 2, 51, t) +
      rule(280, 332, 607, t.ink) + brand(s, 607, 364);
  },
  garden(s) {
    const { t, f } = s;
    return paper(s) + rect(0, 0, 255, 400, t.soft) + ruled('lines', 17, 26, 220, 345, 21, t.hot) +
      portrait(s, 41, 89, 173, 210, '#e9e7ba') + doodle('leaf', 40, 86, 1.65, t.ink, -40) + doodle('flower', 218, 295, 1.28, t.hot, 10) +
      heading(278, 61, 325, 'Island Nursery', t.ink) + rule(279, 77, 611, t.ink) + town(s, 278, 130, 325, 37) +
      fields(some(f.name, f.pal, f.level, f.stamps, f.joined, f.code), 279, 168, 340, 2, 58, t) +
      signature(s, 279, 354, 175) + brand(s, 606, 362);
  },
  observatory(s) {
    const { t, f } = s;
    return rect(0, 0, 640, 400, '#282c46') + rect(251, 13, 375, 374, PAPER, 12) +
      doodle('moon', 68, 62, 2.3, '#f6ddaa', -30) + doodle('star', 182, 58, .65, '#f6ddaa') + doodle('spark', 188, 327, 1.1, t.hot) +
      `<path d="M24 269Q80 355 197 303M24 280Q83 367 204 311" fill="none" stroke="${t.hot}" stroke-width="1.4"/>` +
      portrait(s, 42, 104, 168, 191, t.soft) + heading(274, 64, 330, 'Island Observatory', t.ink) + rule(274, 80, 601, t.ink) +
      town(s, 274, 132, 329, 37) + fields(some(f.name, f.pal, f.level, f.time, f.stamps, f.code ?? f.joined), 274, 172, 343, 2, 57, t) +
      seal(s, 306, 344, 'moon') + brand(s, 601, 357);
  },
  workshop(s) {
    const { t, f } = s;
    return rect(0, 0, 640, 400, t.soft) + ruled('grid', 0, 0, 640, 400, 18, t.hot) +
      rect(20, 22, 598, 354, PAPER, 8) + rect(20, 22, 598, 61, t.hot, 8) +
      heading(40, 63, 545, 'Island Workshop', '#302b2d') +
      town(s, 41, 136, 347, 38) + fields(some(f.name, f.pal, f.level, f.rounds, f.joined, f.code), 41, 176, 361, 2, 48, t) +
      portrait(s, 415, 109, 175, 205, '#e9dccd') + tape(500, 109, 91, 22, 4, t.soft, 'stripes') +
      signature(s, 41, 348, 205) + brand(s, 593, 350);
  },
  shore(s) {
    const { t, f } = s;
    return paper(s) + rect(0, 0, 640, 66, '#d9eae8') + heading(27, 43, 518, 'Shore Club', t.ink) + doodle('shell', 586, 33, 1.35, t.ink, 9) +
      rule(0, 66, 640, t.ink) + town(s, 29, 123, 363, 38) +
      fields(some(f.name, f.pal, f.level, f.joined, f.stamps, f.code), 30, 159, 370, 2, 53, t) +
      portrait(s, 420, 93, 190, 226, '#d3e3e5') + seal(s, 421, 311, 'shell') +
      waves(s, 30, 337, 328) + brand(s, 610, 370);
  },
};

function waves(s: Sheet, x: number, y: number, w: number): string {
  const step = w / 16;
  const wave = `M${x} ${y}${`q${step / 2} -5 ${step} 0t${step} 0`.repeat(8)}`;
  return `<path d="${wave}" fill="none" stroke="${s.t.hot}" stroke-width="2"/><path d="${wave}" transform="translate(0 9)" fill="none" stroke="${s.t.ink}" stroke-width="1.4"/>`;
}
/** What is inside the card's <svg>, 640 × 400. A picture made from it cannot fetch the photo, so it brings its own. */
export function cardArt(h: Holder, photo = photoOf(h.card.species, h.card.pose)): string {
  const look = LOOKS.includes(h.card.look) ? h.card.look : 'resident', id = `c-${look}-${h.card.species}`;
  return `<clipPath id="${id}-card"><rect width="640" height="400" rx="26"/></clipPath><g clip-path="url(#${id}-card)">${DRAWN[look]({ h, photo, t: TINTS[h.card.color], f: facts(h), id })}</g>`;
}
export const cardSvg = (h: Holder, photo?: string): string => `<svg class="idcard" viewBox="0 0 ${WIDE} ${HIGH}" role="img" aria-label="${esc(`${LOOK_NAMES[h.card.look]}ของ ${h.name} จาก ${h.town} ${Object.values(facts(h)).flatMap((f) => (f && f[0] !== 'ชื่อ' ? [`${f[0]} ${f[1]}`] : [])).join(' ')}`)}">${cardArt(h, photo)}</svg>`;
