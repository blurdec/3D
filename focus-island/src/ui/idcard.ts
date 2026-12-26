/*
 * The islander's card, in eight papers. The name on it is always the name of someone's own island. The app, the public
 * page and the saved picture all draw it from here. The letters come from fonts (cardfonts.ts), the animal from a
 * photo (portraits.ts), and tape, stamps and small drawings from craft.ts.
 */
import { LOOKS, SPECIES, STONES, type Card, type Color, type Look } from '../card';
import { long } from '../stats';
import { esc } from './dom';
import { block, doodle, fibres, fit, HAND, HOME, islet, label, lace, LOVES, PLAIN, polaroid, postmark, ruled, run, sheet, size, sprinkle, tape, TONES, wavy, waves, wide, write, type DrawId } from './craft';
import { photoOf, SHADES } from './portraits';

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
export const LOOK_NAMES: Record<Look, string> = { resident: 'บัตรชาวเกาะ', passport: 'พาสปอร์ตเกาะ', member: 'บัตรสมาชิก', journal: 'สมุดบันทึก', collector: 'การ์ดสะสม', ticket: 'ตั๋วเดินทาง', polaroid: 'โพลารอยด์', postcard: 'โปสการ์ด##card' };
const GEMS = ['#b72c44', '#9a6ad6', '#74cdd8', '#cfe4ef', '#2ca568', '#efe2cc', '#e2285f', '#a3c63a', '#3164cc', '#f4b3cd', '#f0a434', '#31b5b0'];
export const MONTHS = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat('th-TH', { month: 'long' }).format(new Date(2026, i, 15)));
const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }), SHORT = new Intl.DateTimeFormat('th-TH', { month: 'short', year: '2-digit' });
const count = (n: number): string => n.toLocaleString('th-TH');
const gem = (x: number, y: number, fill: string): string => `<g transform="translate(${x} ${y})" stroke="#fff" stroke-width="1.400" stroke-linejoin="round"><path d="M-11-4L-6-10H6L11-4 0 10z" fill="${fill}"/><path d="M-11-4H11M-4-4L0 10 4-4 0-10z" fill="#fff" fill-opacity=".28"/></g>`;
const BRAND = 'by Focus Island';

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

interface Sheet { h: Holder; photo: string; t: (typeof TINTS)[Color]; f: ReturnType<typeof facts>; love: (typeof LOVES)[Card['species']]; id: string }
/** A label with its value below, and the next one beside or below it. */
const grid = (list: readonly Fact[], x: number, y: number, w: number, cols: number, row: number, ink: string, most = 21): string => list.map(([k, v], i) => {
  const cw = w / cols, at = x + (i % cols) * cw, top = y + Math.floor(i / cols) * row;
  return `${write(at, top, 12.5, k, { fill: ink, family: PLAIN, weight: 400, more: 'opacity=".82"' })}${label(at, top + most + 1, cw - 12, most, v, { fill: ink, family: PLAIN, weight: 500 })}`;
}).join('');
/** The animal in its own colours, with its favourite things behind it. */
const portrait = ({ h, photo, id }: Sheet, w: number, k: number, busy = true): string => { const who = h.card.species, [light, deep] = SHADES[who]; return `<radialGradient id="${id}-shade" cy=".42" r=".75"><stop stop-color="${light}"/><stop offset="1" stop-color="${deep}"/></radialGradient><rect width="${w}" height="${k}" fill="url(#${id}-shade)"/>${busy ? sprinkle(who, w, k, 0.62, 0.55, 54) : ''}<image href="${photo}" x="${w * 0.04}" y="${k * 0.05}" width="${w * 0.92}" height="${k * 0.97}" preserveAspectRatio="xMidYMax meet"/>`; };
const row = (ids: readonly (readonly [DrawId, string])[], x: number, y: number, step: number, n: number, s: number, tint?: string): string => Array.from({ length: n }, (_, i) => doodle(ids[i % ids.length]![0], x + i * step, y, s, tint ?? ids[i % ids.length]![1], i % 2 ? 9 : -9)).join('');

const DRAWN: Record<Look, (s: Sheet) => string> = {
  /* A plastic card with a scalloped band. */
  resident(s) {
    const { h, t, f, love } = s, { card } = h, sign = card.sign || h.name;
    const scallops = `<path d="M0 0H640V92${'a20 20 0 0 1-40 0'.repeat(16)}z" fill="${t.hot}"/>`;
    return `<rect width="640" height="400" fill="${t.paper}"/>${sprinkle(card.species, 640, 400, 0.8, 0.16, 92)}${scallops}
${label(34, 66, 400, 46, h.town, { fill: '#fff', weight: 700 })}${write(606, 40, 14, 'Focus Island Resident', { fill: '#fff', at: 'end', family: PLAIN, weight: 500 })}${write(606, 64, 19, 'ISLANDER ID', { fill: '#fff', at: 'end', family: PLAIN, weight: 500 })}
${polaroid(134, 226, 176, 196, -2.5, `${s.id}-p`, portrait(s, 176, 196), 0.06)}${tape(134, 124, 92, 24, -5, love[2]![1], 'dots')}
${label(262, 152, 340, 28, h.name, { fill: t.ink, weight: 700 })}
${grid(some(f.pal, f.level, f.time, f.rounds, f.stamps, f.code ?? f.joined), 262, 182, 356, 2, 48, t.ink)}
<path d="M262 344H470" stroke="${t.hot}" stroke-width="1.600" stroke-dasharray="2 5" stroke-linecap="round"/>${label(366, 338, 196, 26, sign, { fill: t.hot, at: 'middle', weight: 600 })}
${card.month ? `${gem(502, 334, GEMS[card.month - 1]!)}${label(520, 340, 100, 15, STONES[card.month - 1]!, { fill: t.ink, family: PLAIN, weight: 400 })}` : row(love, 508, 332, 38, 3, 0.9)}
<rect y="366" width="640" height="34" fill="${t.soft}"/>${row(love, 40, 383, 28, 5, 0.52, t.hot)}${write(606, 388, 13, BRAND, { fill: t.ink, at: 'end', weight: 600 })}`;
  },
  /* A small book, open at the first page. */
  passport(s) {
    const { h, t, f, love, id } = s, who = h.card.species, code = `${who.toUpperCase()}<<${String(h.level).padStart(2, '0')}<<${new Date(h.created).toISOString().slice(0, 10).replace(/-/g, '')}`;
    return `<rect width="640" height="400" fill="${t.hot}"/><rect x="12" y="12" width="616" height="376" rx="20" fill="${t.paper}"/>${fibres(640, 400, t.ink, 40)}
<path d="M12 32a20 20 0 0 1 20-20H320V388H32a20 20 0 0 1-20-20z" fill="${t.soft}"/>${sprinkle(who, 320, 400, 0.8, 0.3, 88)}<path d="M320 12V388" stroke="${t.ink}" stroke-width="2" stroke-dasharray="7 7" opacity=".35"/><path d="M300 12h20v376h-20z" fill="${t.ink}" opacity=".06"/>
${label(166, 62, 270, 40, h.town, { fill: t.ink, at: 'middle', weight: 700 })}${write(166, 84, 14, 'ISLAND PASSPORT', { fill: t.ink, at: 'middle', family: PLAIN, weight: 500, more: 'letter-spacing="2" opacity=".75"' })}
${polaroid(166, 222, 178, 202, 0, `${id}-p`, portrait(s, 178, 202), 0)}${postmark(258, 316, 44, 16, t.hot, `${id}-m`, 'Focus Island Resident', [SHORT.format(h.created)])}
${label(344, 62, 268, 31, h.name, { fill: t.ink, weight: 700 })}${wavy(344, 78, 128, love[0]![1], 4)}
${grid(some(f.pal, f.level, f.time, f.rounds, f.stamps, f.joined, f.code), 344, 106, 276, 2, 54, t.ink, 20)}
${doodle('spark', 604, 40, 0.8, t.hot)}<rect x="30" y="348" width="272" height="28" rx="8" fill="#fff" opacity=".75"/>${label(166, 367, 254, 14, `${code}<<<<`, { fill: t.ink, at: 'middle', family: PLAIN, weight: 400, more: 'letter-spacing="1"' })}${write(610, 374, 13, BRAND, { fill: t.ink, at: 'end' })}`;
  },
  /* A card to collect paws on: the round now, out of ten. */
  member(s) {
    const { h, t, f, love, id } = s, done = h.card.hide.includes('time') ? 0 : ((h.rounds - 1) % 10) + (h.rounds ? 1 : 0);
    return `<rect width="640" height="400" fill="${t.soft}"/>${sprinkle(h.card.species, 640, 400, 1.1, 0.34, 104)}${sheet(24, 24, 592, 352, t.paper, 26, t.ink)}<rect x="34" y="34" width="572" height="332" rx="19" fill="none" stroke="${t.hot}" stroke-width="2" stroke-dasharray="1 8" stroke-linecap="round"/>
<clipPath id="${id}-c"><circle cx="132" cy="140" r="80"/></clipPath>${lace(56, 64, 152, 152, 13, love[1]![1])}<g clip-path="url(#${id}-c)"><g transform="translate(52 60)">${portrait(s, 160, 168, false)}</g></g><circle cx="132" cy="140" r="80" fill="none" stroke="#fff" stroke-width="7"/>
${write(238, 78, 14, 'ISLAND MEMBERSHIP', { fill: t.hot, family: PLAIN, weight: 500, more: 'letter-spacing="2"' })}${label(238, 122, 350, 44, h.town, { fill: t.ink, weight: 700 })}${wavy(240, 138, 184, t.hot, 4)}
${grid(some(f.name, f.pal, f.level, f.time ?? f.joined), 238, 168, 360, 2, 46, t.ink, 19)}
${h.card.hide.includes('time') ? row(love, 82, 298, 53, 10, 1.15) : Array.from({ length: 10 }, (_, i) => `<circle cx="${82 + i * 53}" cy="294" r="22" fill="${i < done ? t.soft : '#fff'}" stroke="${t.hot}" stroke-width="2" ${i < done ? '' : 'stroke-dasharray="4 5" opacity=".6"'}/>${i < done ? doodle('paw', 82 + i * 53, 294, 1.05, t.hot, i % 2 ? 10 : -10) : ''}`).join('')}
${label(60, 350, 410, 14, some(f.rounds, f.stamps, f.joined, f.code).map(([k, v]) => `${k} ${v}`).join(' · '), { fill: t.ink, family: PLAIN, weight: 400 })}${write(584, 350, 13, BRAND, { fill: t.ink, at: 'end' })}`;
  },
  /* A page out of a ring binder, with a photo taped on. */
  journal(s) {
    const { h, t, f, love, id } = s, list = some(f.name, f.pal, f.level, f.time, f.rounds, f.stamps, f.joined, f.code);
    return `<rect width="640" height="400" fill="${t.hot}" opacity=".85"/><rect width="640" height="400" fill="#fff" opacity=".25"/>${sheet(22, 18, 600, 364, '#fffdf6', 16, t.ink)}${ruled('lines', 74, 96, 536, 270, 34, t.hot)}<path d="M74 18V382" stroke="#f3a3b1" stroke-width="2" opacity=".7"/>
${Array.from({ length: 9 }, (_, i) => `<circle cx="46" cy="${46 + i * 38.5}" r="8" fill="${t.hot}" opacity=".85"/><path d="M12 ${46 + i * 38.5}h30" stroke="#c9c2bb" stroke-width="5" stroke-linecap="round"/>`).join('')}
${label(92, 74, 330, 42, h.town, { fill: t.ink, weight: 700 })}${wavy(94, 88, Math.min(300, size(h.town, 330, 42, HAND, 700) * run(h.town, HAND, 700)), love[2]![1], 5)}
${list.map(([k, v], i) => `${doodle((['heart', 'star', 'flower', 'leaf', 'paw', 'spark', 'shell', 'sun'] as const)[i]!, 102, 119 + i * 34, 0.5, love[i % 3]![1])}${write(118, 125 + i * 34, 16, k, { fill: t.ink, more: 'opacity=".72"' })}${label(118 + Math.max(82, run(k) * 16 + 12), 125 + i * 34, 238 - Math.max(0, run(k) * 16 - 70), 20, v, { fill: t.ink })}`).join('')}
${polaroid(520, 196, 150, 168, 5, `${id}-p`, portrait(s, 150, 168), 0.24)}${label(512, 316, 142, 21, h.pal, { fill: t.ink, at: 'middle', more: 'transform="rotate(5 512 316)"' })}${tape(526, 98, 96, 25, 2, love[0]![1], 'stripes')}${doodle('flower', 440, 330, 1.3, love[2]![1], 10)}${doodle('heart', 446, 122, 0.8, t.hot, -14)}
${write(606, 368, 13, BRAND, { fill: t.ink, at: 'end' })}`;
  },
  /* A card out of a small packet, with a shiny edge. */
  collector(s) {
    const { h, t, f, love, id } = s, stars = Math.min(6, h.level);
    return `<linearGradient id="${id}-holo" x2="1" y2="1"><stop stop-color="#ffd9e6"/><stop offset=".25" stop-color="#fff0c4"/><stop offset=".5" stop-color="#cdf3e3"/><stop offset=".75" stop-color="#cfe5ff"/><stop offset="1" stop-color="#e9d8ff"/></linearGradient><rect width="640" height="400" fill="url(#${id}-holo)"/>${row([['spark', '#fff']], 30, 12, 58, 11, 0.4)}${row([['spark', '#fff']], 30, 388, 58, 11, 0.4)}
<rect x="22" y="22" width="596" height="356" rx="20" fill="${t.paper}"/><rect x="30" y="30" width="580" height="340" rx="14" fill="none" stroke="${t.hot}" stroke-width="3"/>
<clipPath id="${id}-p"><rect x="44" y="44" width="262" height="312" rx="10"/></clipPath><g clip-path="url(#${id}-p)"><g transform="translate(44 44)">${portrait(s, 262, 312)}</g></g><rect x="44" y="44" width="262" height="312" rx="10" fill="none" stroke="${t.hot}" stroke-width="3"/>
<g transform="translate(175 340)">${lace(-98, -21, 196, 40, 9, '#fff')}<rect x="-98" y="-21" width="196" height="40" rx="6" fill="#fff"/>${label(0, 7, 180, 24, h.pal, { fill: t.ink, at: 'middle', weight: 700 })}</g>
${write(328, 66, 13, 'ANIMAL COLLECTOR', { fill: t.hot, family: PLAIN, weight: 500, more: 'letter-spacing="2"' })}${label(328, 108, 266, 40, h.town, { fill: t.ink, weight: 700 })}
${Array.from({ length: 6 }, (_, i) => doodle('star', 340 + i * 30, 132, 0.72, i < stars ? '#f9c74f' : '#ebe4da')).join('')}
${some(f.name, f.level, f.time, f.rounds, f.stamps ?? f.joined).map(([k, v], i) => `<rect x="326" y="${154 + i * 37}" width="270" height="31" rx="10" fill="${i % 2 ? '#fff' : t.soft}"/>${write(338, 174 + i * 37, 13, k, { fill: t.ink, family: PLAIN, weight: 400, more: 'opacity=".85"' })}${label(586, 175.5 + i * 37, 160, 18, v, { fill: t.ink, at: 'end', family: PLAIN, weight: 500 })}`).join('')}
${f.code ? label(328, 358, 160, 14, f.code[1], { fill: t.ink, family: PLAIN, weight: 400 }) : row(love, 340, 354, 26, 4, 0.6)}${write(596, 358, 13, BRAND, { fill: t.ink, at: 'end' })}`;
  },
  /* A boarding pass with a stub to tear off. */
  ticket(s) {
    const { h, t, f, love, id } = s, r = [3, 1, 2, 1, 4, 2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 4, 1, 2, 3, 1, 2, 1, 1, 3];
    let x = 0; const bars = r.map((w, i) => { const b = i % 2 ? '' : `M${x} 0h${w * 2.6}v34h${-w * 2.6}z`; x += w * 2.6; return b; }).join('');
    return `<rect width="640" height="400" fill="${t.soft}"/>${sprinkle(h.card.species, 640, 400, 1, 0.4, 100)}
<path d="M44 40H420a16 16 0 0 0 32 0H596a18 18 0 0 1 18 18V342a18 18 0 0 1-18 18H452a16 16 0 0 0-32 0H44a18 18 0 0 1-18-18V58A18 18 0 0 1 44 40z" fill="${t.ink}" opacity=".13" transform="translate(3 6)"/><path d="M44 40H420a16 16 0 0 0 32 0H596a18 18 0 0 1 18 18V342a18 18 0 0 1-18 18H452a16 16 0 0 0-32 0H44a18 18 0 0 1-18-18V58A18 18 0 0 1 44 40z" fill="#fffdf8"/><path d="M26 92V58A18 18 0 0 1 44 40H420a16 16 0 0 0 32 0H596a18 18 0 0 1 18 18V92z" fill="${t.hot}"/><path d="M436 66V334" stroke="${t.hot}" stroke-width="3" stroke-dasharray="1 10" stroke-linecap="round"/>
${write(48, 75, 21, 'ISLAND TICKET', { fill: '#fff', family: PLAIN, weight: 500, more: 'letter-spacing="2"' })}${row(love, 296, 67, 32, 4, 0.72, '#fff')}${label(533, 75, 140, 19, h.pal, { fill: '#fff', at: 'middle', weight: 700 })}
${write(48, 118, 13, 'จาก วันที่วุ่นวาย ถึง', { fill: t.ink, family: PLAIN, weight: 400 })}${label(48, 160, 368, 42, h.town, { fill: t.ink, weight: 700 })}
<path d="M50 182H392" stroke="${t.hot}" stroke-width="2.500" stroke-dasharray="7 8" stroke-linecap="round" opacity=".7"/>${doodle('cloud', 222, 181, 1.1, love[1]![1])}${doodle('heart', 408, 181, 0.7, t.hot)}
${grid(some(f.name, f.pal, f.joined, f.level, f.time, f.rounds), 48, 214, 384, 3, 52, t.ink, 18)}<g transform="translate(48 306)"><path d="${bars}" fill="${t.ink}" opacity=".8"/></g>${label(414, 330, 190, 14, f.code ? f.code[1] : some(f.stamps).map(([k, v]) => `${k} ${v}`).join(''), { fill: t.ink, at: 'end', family: PLAIN, weight: 400 })}
<clipPath id="${id}-p"><rect x="462" y="106" width="134" height="172" rx="14"/></clipPath><g clip-path="url(#${id}-p)"><g transform="translate(462 106)">${portrait(s, 134, 172)}</g></g>${label(529, 306, 140, 17, h.town, { fill: t.ink, at: 'middle' })}${write(529, 332, 12.5, BRAND, { fill: t.ink, at: 'middle' })}`;
  },
  /* An instant photo among small things on a desk. */
  polaroid(s) {
    const { h, t, f, love, id } = s, c = TONES[HOME[h.card.species]], list = some(f.pal, f.level, f.time, f.stamps, f.joined, f.code), gap = list.length > 5 ? 34 : 38;
    return `<rect width="640" height="400" fill="${t.soft}"/>${ruled('grid', 0, 0, 641, 401, 26, t.hot)}${fibres(640, 400, t.ink, 40, 9)}
${doodle(love[0]![0], 40, 50, 1.5, love[0]![1], -18)}${doodle(love[2]![0], 318, 48, 1.4, love[2]![1], 14)}${doodle(love[1]![0], 326, 346, 1.4, love[1]![1], 20)}${doodle('spark', 40, 352, 1, '#fff')}
${polaroid(180, 178, 232, 236, -4, `${id}-p`, portrait(s, 232, 236), 0.28)}${label(196, 350, 236, 34, h.town, { fill: '#4d413c', at: 'middle', weight: 700, more: 'transform="rotate(-4 196 350)"' })}${tape(170, 50, 124, 30, -7, love[2]![1], 'checks')}
<g transform="rotate(1.500 480 200)">${sheet(362, 56, 246, 290, '#fffdf6', 6, t.ink)}${ruled('dots', 366, 62, 240, 270, 20, t.hot)}${tape(486, 56, 86, 24, 3, c.a, 'dots')}
${label(382, 106, 206, 30, h.name, { fill: t.ink, weight: 700 })}${wavy(384, 120, 110, t.hot, 4)}${list.map(([k, v], i) => `${doodle('heart', 390, 144 + i * gap, 0.42, t.hot, -10)}${write(402, 142 + i * gap, 12.5, k, { fill: t.ink, more: 'opacity=".72"' })}${label(402, (gap < 38 ? 158 : 162) + i * gap, 186, gap < 38 ? 17 : 19, v, { fill: t.ink })}`).join('')}</g>
${write(608, 382, 13, BRAND, { fill: t.ink, at: 'end' })}`;
  },
  /* The back of a postcard that came from the island. */
  postcard(s) {
    const { h, t, f, love, id } = s, c = TONES[HOME[h.card.species]], edge = Array.from({ length: 27 }, (_, i) => `<path d="M${i * 48 - 20} 0h22l-14 14h-22zM${i * 48 - 20} 386h22l-14 14h-22z" fill="${i % 2 ? t.hot : love[0]![1]}"/>`).join('');
    return `<clipPath id="${id}-e"><rect width="640" height="400"/></clipPath><rect width="640" height="400" fill="#fffcf3"/>${fibres(640, 400, t.ink, 60)}<g clip-path="url(#${id}-e)">${edge}</g>
<clipPath id="${id}-s"><rect x="30" y="34" width="288" height="188" rx="8"/></clipPath><g clip-path="url(#${id}-s)"><svg x="30" y="34" width="288" height="188" viewBox="0 0 200 130" preserveAspectRatio="xMidYMid slice">${islet(c)}</svg><image href="${s.photo}" x="38" y="84" width="140" height="140" preserveAspectRatio="xMidYMax meet"/></g>${tape(56, 38, 80, 22, -28, love[1]![1], 'stripes')}${tape(296, 214, 80, 22, -28, love[2]![1], 'dots')}
<path d="M338 40V360" stroke="${t.hot}" stroke-width="2" opacity=".5"/>
${label(30, 268, 288, 38, h.town, { fill: t.ink, weight: 700 })}${block(30, 298, 286, 17, 2, 'อ่านทีละนิด เกาะโตทีละหน่อย', { fill: t.ink, more: 'opacity=".85"' })}${f.code ? label(30, 356, 200, 15, f.code[1], { fill: t.ink, family: PLAIN, weight: 400 }) : row(love, 44, 346, 32, 5, 0.8)}
<g transform="translate(514 30)">${lace(4, 4, 88, 104, 5, love[0]![1], false)}<clipPath id="${id}-t"><rect x="14" y="14" width="68" height="84" rx="3"/></clipPath><g clip-path="url(#${id}-t)"><g transform="translate(14 14)">${portrait(s, 68, 84, false)}</g></g></g>${postmark(484, 92, 42, -14, t.ink, `${id}-m`, 'Focus Island Resident', [SHORT.format(h.created)])}${waves(360, 78, 78, t.ink, 2.2)}
${some(f.name, f.pal, f.level, f.time ?? f.joined, f.stamps).map(([k, v], i) => `${write(356, 182 + i * 38, 14, k, { fill: t.ink, more: 'opacity=".72"' })}${label(610, 182 + i * 38, 160, 20, v, { fill: t.ink, at: 'end' })}<path d="M356 ${189 + i * 38}H610" stroke="${t.hot}" stroke-width="1.500" opacity=".6"/>`).join('')}${write(610, 368, 13, BRAND, { fill: t.ink, at: 'end' })}`;
  },
};
/** What is inside the card's <svg>, 640 × 400. A picture made from it cannot fetch the photo, so it brings its own. */
export function cardArt(h: Holder, photo = photoOf(h.card.species, h.card.pose)): string {
  const look = LOOKS.includes(h.card.look) ? h.card.look : 'resident', id = `c-${look}-${h.card.species}`;
  return `<clipPath id="${id}-card"><rect width="640" height="400" rx="26"/></clipPath><g clip-path="url(#${id}-card)">${DRAWN[look]({ h, photo, t: TINTS[h.card.color], f: facts(h), love: LOVES[h.card.species], id })}</g>`;
}
export const cardSvg = (h: Holder, photo?: string): string => `<svg class="idcard" viewBox="0 0 ${WIDE} ${HIGH}" role="img" aria-label="${esc(`${LOOK_NAMES[h.card.look]}ของ ${h.name} จาก ${h.town} ${Object.values(facts(h)).flatMap((f) => (f && f[0] !== 'ชื่อ' ? [`${f[0]} ${f[1]}`] : [])).join(' ')}`)}">${cardArt(h, photo)}</svg>`;
