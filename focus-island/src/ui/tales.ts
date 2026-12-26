/*
 * Twelve pages to share, like pages out of a scrapbook: paper, tape, photos and stickers, with the animal and the island
 * of whoever shares them. One drawing serves the screen and the saved picture, in three heights. No picture is fetched
 * and nothing is kept here; studio.ts brings both.
 */
import type { Pose } from '../card';
import { long, depth, type Dated } from '../stats';
import type { Unlock } from '../island';
import { esc } from './dom';
import { doodle, fibres, islet, label, lace, LOVES, dice, polaroid, postmark, ruled, run, sheet, size, snug, sprinkle, tape, TONES, wavy, whole, write, type DrawId, type Rule, type Tone, type ToneId } from './craft';
import { cardArt, HIGH, WIDE, type Holder } from './idcard';

export const TALES = {
  isle: ['เกาะเล็กๆ ของฉัน', 'peach', 'smile'], pal: ['แนะนำเพื่อนคู่ใจ', 'pink', 'wave'], today: ['โฟกัสของวันนี้', 'butter', 'read'], week: ['ไดอารี่ประจำสัปดาห์', 'mint', 'wave'],
  month: ['สรุปเดือน##tale', 'lilac', 'cheer'], passport: ['พาสปอร์ตเกาะ', 'sky', 'smile'], postcard: ['โปสการ์ดจากเกาะ', 'cream', 'wave'], stamp: ['ได้ตราใหม่', 'butter', 'cheer'],
  growth: ['เกาะของฉันโตขึ้น', 'mint', 'smile'], study: ['มาอ่านด้วยกัน', 'night', 'write'], birthday: ['วันเกิดเพื่อนคู่ใจ', 'pink', 'cheer'], season: ['ความทรงจำตามฤดู', 'sky', 'snack'],
} as const satisfies Record<string, readonly [name: string, tone: ToneId, pose: Pose]>;
export type TaleId = keyof typeof TALES;
export const TALE_IDS = Object.keys(TALES) as TaleId[];
export const SIZES = { story: ['Story', 1920], post: ['โพสต์', 1350], square: ['จัตุรัส', 1080] } as const satisfies Record<string, readonly [string, number]>;
export type SizeId = keyof typeof SIZES;
export const FRAMES = { none: 'ไม่มีกรอบ', tape: 'เทป', lace: 'ลูกไม้', stitch: 'ปักด้าย' } as const;
export type FrameId = keyof typeof FRAMES;
export const PAPERS: Record<Rule | 'motif' | 'sky', string> = { motif: 'ลายของเพื่อน', grid: 'ตาราง', dots: 'จุด', lines: 'เส้น', plain: 'เรียบ', sky: 'ท้องฟ้า' };
export type PaperId = keyof typeof PAPERS;
export const DECKS = { loves: 'ของโปรด', garden: 'สวน', sky: 'ฟ้า##deck', sweet: 'หวานๆ', none: 'ไม่ติด' } as const;
export type DeckId = keyof typeof DECKS;
export const SHOWS = { time: 'เวลาและจำนวนรอบ', level: 'ระดับเกาะ', name: 'ชื่อของฉัน', code: 'รหัสเพื่อน' } as const;
export type ShowId = keyof typeof SHOWS;
export interface Style { tale: TaleId; size: SizeId; tone: ToneId; paper: PaperId; frame: FrameId; deck: DeckId; pose: Pose; /** In the clothes it wears on the island. */ dressed: boolean; show: readonly ShowId[]; text: string }

/** What there is to tell. All of it was counted from the save. */
export interface Told {
  h: Holder; temper: string; bond: string; together: number;
  day: Date; today: { minutes: number; rounds: number; goal: number; subjects: readonly string[] };
  week: readonly Dated[]; month: { title: string; days: readonly Dated[]; blank: number; minutes: number; rounds: number; read: number; best: string };
  stamp?: { art: string; name: string; say: string; on: string } | undefined;
  grown: readonly { at: number; name: string; on: string }[]; next?: (Unlock & { togo: number }) | undefined;
  born?: { today: boolean; day: string } | undefined; season: { name: string; falls: DrawId };
  /** What grew today, as markup. */ garden(plants: string): string;
}
/** The pictures, as addresses on a page and as data inside a file. */
export interface Pictures { pal: string; isle?: string | undefined; marks: string; plants: string }

const W = 1080, NARROW = new Intl.DateTimeFormat('th-TH', { weekday: 'short' }), YEAR = new Intl.DateTimeFormat('th-TH', { month: 'short', year: 'numeric' });
/** Hours and minutes, short enough for a narrow place. */
const clock = (m: number): string => `${Math.floor(m / 60)}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const num = (n: number): string => Math.round(n).toLocaleString('th-TH');
/** Where a page may put what matters: a phone covers the top and the foot of a story with its own buttons. */
const area = (h: number): { y: number; h: number } => (h === 1920 ? { y: 250, h: 1330 } : { y: 60, h: h - 176 });

interface Page { t: Told; s: Style; c: Tone; art: Pictures; h: number; y: number; k: number; mid: number; has(x: ShowId): boolean }
/** The animal, standing with its feet on `y`. */
const pal = (p: Page, x: number, y: number, w: number, turn = 0): string => `<image href="${p.art.pal}" x="${x - w / 2}" y="${y - w}" width="${w}" height="${w}" preserveAspectRatio="xMidYMax meet"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}/>`;
/** The island: a picture of the real one, or a drawing where there is no 3D. */
const isle = (p: Page, w: number, h: number): string => (p.art.isle ? `<image href="${p.art.isle}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>` : `<svg width="${w}" height="${h}" viewBox="0 0 200 130" preserveAspectRatio="xMidYMid slice">${islet(p.c)}</svg>`);
const title = (p: Page, y: number, text: string, most = 92, x = 540, room = 880): string => label(x, y, room, most, text, { fill: p.c.on, at: 'middle', weight: 700 });
const small = (p: Page, y: number, text: string, px = 38, x = 540, room = 860): string => label(x, y, room, px, text, { fill: p.c.on, at: 'middle', more: 'opacity=".82"' });
/** A paper tag with a few words on it, hung at `x`. */
const tag = (x: number, y: number, text: string, c: string, ink: string, turn = 0, room = 420, px = 36): string => { const s = size(text, room - 76, px), w = run(text) * s + 76; return `<g transform="translate(${x} ${y}) rotate(${turn})"><rect x="${-w / 2 + 3}" y="-31" width="${w}" height="70" rx="20" fill="${ink}" opacity=".13"/><rect x="${-w / 2}" y="-35" width="${w}" height="70" rx="20" fill="${c}"/><rect x="${-w / 2 + 7}" y="-28" width="${w - 14}" height="56" rx="14" fill="none" stroke="#fff" stroke-width="2.500" stroke-dasharray="8 7" opacity=".85"/>${write(0, s * 0.35, s, text, { fill: ink, at: 'middle' })}</g>`; };
/** Tags side by side, over as many rows as they need. */
function tags(p: Page, y: number, list: readonly string[], room = 900, x = 540): string {
  const rows: string[][] = [[]], colors = [p.c.b, p.c.c, '#fff']; let used = 0;
  for (const t of list) { const w = Math.min(420, run(t) * 36 + 76) + 22; if (used + w > room && rows.at(-1)!.length) { rows.push([]); used = 0; } rows.at(-1)!.push(t); used += w; }
  let i = 0;
  return rows.map((r, j) => { const ws = r.map((t) => Math.min(420, run(t) * 36 + 76)), all = ws.reduce((a, b) => a + b + 22, -22); let at = x - all / 2; return r.map((t, n) => { const m = tag(at + ws[n]! / 2, y + j * 88, t, colors[i % 3]!, p.c.ink, (i % 2 ? 1 : -1) * 1.4, 420); at += ws[n]! + 22; i++; return m; }).join(''); }).join('');
}
/** A note in their own words, or what the page says by itself. */
const note = (p: Page, x: number, y: number, w: number, text: string, turn = 0, most = 3): string => {
  const say = p.s.text || text; if (!say) return '';
  const one = size(say, w - 90, 40), { px, l } = one >= 31 ? { px: one, l: [say] } : snug(say, w - 96, 38, most), h = l.length * px * 1.42 + 62;
  return `<g transform="translate(${x} ${y}) rotate(${turn}) translate(${-w / 2} ${-h / 2})">${sheet(0, 0, w, h, '#fffdf4', 10, p.c.ink)}${ruled('lines', 24, 14, w - 48, h - 10, px * 1.42, p.c.a)}${tape(w / 2, 2, 120, 32, -3, p.c.b, 'dots')}${l.map((s, i) => write(w / 2, 66 + i * px * 1.42, px, s, { fill: '#594a42', at: 'middle' })).join('')}</g>`;
};
/** What someone lets others see, as short tags. */
const facts = (p: Page): string[] => { const { h } = p.t; return [...(p.has('level') ? [`ระดับ ${h.level} · ${h.rank}`] : []), ...(p.has('time') ? [`โฟกัสรวม ${long(h.minutes)}`, `${num(h.rounds)} รอบ`] : []), ...(p.has('code') && h.code ? [`รหัสเพื่อน ${h.code.slice(0, 4)}-${h.code.slice(4)}`] : [])]; };
const by = (p: Page, text: string): string => (p.has('name') && !text.includes(p.t.h.name) ? `${text} · ${p.t.h.name}` : text);

const DRAWN: Record<TaleId, (p: Page) => string> = {
  /* The whole island on one large photo, and who lives there. */
  isle(p) {
    const { t, y, k, c } = p, list = facts(p), rows = list.length ? (list.length > 2 ? 2 : 1) : 0, ph = Math.min(760, k - 330 - rows * 88 - 76), pw = 830, top = y + 208;
    return `${title(p, y + 88, t.h.town, 104)}${wavy(540 - 170, y + 118, 340, c.a, 7)}${small(p, y + 168, by(p, TALES.isle[0]))}
${polaroid(560, top + ph / 2 + 44, pw, ph, 1.5, 't-isle', isle(p, pw, ph), 0.1)}${tape(250, top + 22, 190, 52, -32, c.b, 'stripes')}${tape(900, top + 26, 170, 48, 26, c.c, 'dots')}
${pal(p, 210, top + ph + 150, 380, -3)}${note(p, 690, top + ph + 104, 560, `บ้านหลังเล็กของ${t.h.pal}กับฉัน`, -1.5, 2)}${tags(p, y + k - rows * 88 + 44, list)}`;
  },
  /* A page about the companion, as in a friendship book. */
  pal(p) {
    const { t, y, k, c } = p, r = Math.min(300, (k - 550) / 2), cy = y + 214 + r, love = LOVES[t.h.card.species], rows: [string, string][] = [['ชื่อ', t.h.pal], ['นิสัย', t.temper], ['เราเป็น', t.bond], ...(p.has('time') && t.together ? [['อยู่ด้วยกันมา', long(t.together)] as [string, string]] : [])], yy = cy + r + 72;
    return `${title(p, y + 82, `นี่คือ${t.h.pal}`, 90)}${small(p, y + 140, by(p, t.h.town))}
${lace(540 - r - 30, cy - r - 30, r * 2 + 60, r * 2 + 60, 30, c.b)}<clipPath id="t-pal"><circle cx="540" cy="${cy}" r="${r}"/></clipPath><circle cx="540" cy="${cy}" r="${r + 14}" fill="#fff"/><circle cx="540" cy="${cy}" r="${r}" fill="${c.deep}"/><g clip-path="url(#t-pal)"><g transform="translate(${540 - r} ${cy - r})">${sprinkle(t.h.card.species, r * 2, r * 2, 1.4, 0.7, 150)}</g></g>${pal(p, 540, cy + r + 24, r * 1.86)}
${doodle(love[0]![0], 150, cy - r * 0.3, 3, love[0]![1], -16)}${doodle(love[2]![0], 930, cy - r * 0.42, 3, love[2]![1], 14)}${doodle('heart', 170, cy + r * 0.6, 2.1, c.a, -10)}${doodle('heart', 906, cy + r * 0.52, 1.6, c.a, 16)}
${sheet(120, yy, 840, k - (yy - y) - 8, '#fffdf6', 26, c.ink)}${rows.map(([a, b], i) => { const s = (k - (yy - y) - 8 - (p.s.text ? 74 : 0)) / rows.length, at = yy + s * (i + 0.5) + 12; return `${doodle('heart', 172, at - 12, 1, c.a, -8)}${write(200, at, 36, a, { fill: c.ink, more: 'opacity=".75"' })}${label(918, at, 440, 46, b, { fill: c.ink, at: 'end', weight: 700 })}${i ? `<path d="M156 ${yy + s * i}H924" stroke="${c.a}" stroke-width="3" stroke-dasharray="2 12" stroke-linecap="round" opacity=".7"/>` : ''}`; }).join('')}${p.s.text ? label(540, y + k - 36, 760, 38, p.s.text, { fill: c.a, at: 'middle' }) : ''}`;
  },
  /* A page of a planner: what was done today and what grew from it. */
  today(p) {
    const { t, y, k, c } = p, { minutes, rounds, goal, subjects } = t.today, part = goal ? Math.min(1, minutes / goal) : 0, gh = Math.min(520, k - 560), top = y + 26, some = rounds > 0;
    const list = [some ? p.has('time') ? `ตั้งใจไป ${long(minutes)} (${rounds} รอบ)` : 'ตั้งใจอ่านแล้ว' : 'วันนี้พักก่อน ค่อยเริ่มใหม่ก็ได้', ...(some && subjects.length ? [`เรื่องที่อ่าน ${subjects.slice(0, 2).join(' กับ ')}`] : []), ...(some ? [`ปลูกของใหม่บนเกาะ ${rounds} ชิ้น`] : []), ...(part >= 1 ? ['ถึงเป้าของวันแล้ว'] : [])], lh = 74;
    return `${sheet(90, top, 900, k - 30, '#fffdf6', 24, c.ink)}${ruled('grid', 90, top + 150, 900, k - 184, 50, c.deep)}<path d="M90 ${top + 24}a24 24 0 0 1 24-24H966a24 24 0 0 1 24 24V${top + 150}H90z" fill="${c.b}"/>${Array.from({ length: 9 }, (_, i) => `<circle cx="${156 + i * 96}" cy="${top + 22}" r="11" fill="${c.bg}"/><path d="M${156 + i * 96} ${top - 20}v40" stroke="#cbbfb2" stroke-width="10" stroke-linecap="round"/>`).join('')}
${label(140, top + 112, 560, 58, TALES.today[0], { fill: c.ink, weight: 700 })}${label(942, top + 106, 260, 32, new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }).format(t.day), { fill: c.ink, at: 'end' })}
${list.map((l, i) => `<rect x="146" y="${top + 192 + i * lh}" width="44" height="44" rx="12" fill="#fff" stroke="${c.a}" stroke-width="5"/>${some ? `<path d="M154 ${top + 212 + i * lh}l12 14 26-32" stroke="${c.a}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` : ''}${label(214, top + 230 + i * lh, 700, 44, l, { fill: c.ink })}`).join('')}
${some ? t.garden(p.art.plants).replace('<svg class="garden"', `<svg x="330" y="${top + k - gh - 116}" width="640" height="${gh}" preserveAspectRatio="xMidYMax meet" overflow="visible"`) : polaroid(560, top + 300 + (k - 520) / 2, 720, k - 600, 2, 't-rest', isle(p, 720, k - 600), 0.06)}${pal(p, 250, top + k - 64, Math.min(420, gh * 0.86), -2)}${some ? '' : tape(560, top + 316, 190, 48, 4, c.c, 'dots')}
${p.s.text ? note(p, 660, top + k - gh - 120, 520, '', 2, 2) : ''}${label(944, top + k - 58, 420, 30, by(p, t.h.town), { fill: c.ink, at: 'end', more: 'opacity=".8"' })}`;
  },
  /* Seven flowers, each as tall as its day was long. */
  week(p) {
    const { t, y, k, c } = p, top = y + 200, gh = k - 420, most = Math.max(60, ...t.week.map((d) => d.minutes)), sum = t.week.reduce((n, d) => n + d.minutes, 0), read = t.week.filter((d) => d.rounds).length, blooms: [DrawId, string][] = [['flower', '#f7a3b8'], ['flower', '#f8b76b'], ['heart', '#f28fb1'], ['flower', '#a78fe2'], ['star', '#f7c948'], ['flower', '#76b3e4'], ['flower', '#ef8f7a']], ground = top + gh - 120;
    return `${title(p, y + 84, TALES.week[0], 86)}${small(p, y + 144, `${new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }).format(t.week[0]!.date)} – ${new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }).format(t.week[6]!.date)} · ${t.h.town}`, 36)}
<clipPath id="t-week"><rect x="80" y="${top}" width="920" height="${gh}" rx="30"/></clipPath>${sheet(80, top, 920, gh, '#fffdf6', 30, c.ink)}<g clip-path="url(#t-week)">${ruled('dots', 80, top, 920, gh, 46, c.deep)}<path d="M80 ${ground}c200-34 330 16 460 0s300-30 460 4V${top + gh}H80z" fill="#c6e6a6"/><path d="M80 ${ground + 46}c220-26 380 22 520 2s280-12 400 6V${top + gh}H80z" fill="#aed98c"/></g>
${t.week.map((d, i) => { const x = 158 + i * 127, hi = d.minutes ? 90 + (d.minutes / most) * (gh - 380) : 0, yy = ground + 6 - hi, s = d.minutes ? 2.5 + (d.minutes / most) * 1.5 : 0; return `${d.minutes ? `<path d="M${x} ${ground + 14}q${i % 2 ? 14 : -14} ${-hi / 2} 0 ${-hi}" stroke="#7fbf73" stroke-width="10" stroke-linecap="round" fill="none"/>${doodle('leaf', x + (i % 2 ? 18 : -18), ground - hi * 0.36, 1.2, '#8fca80', i % 2 ? 10 : -86)}${doodle(blooms[i]![0], x, yy, s, blooms[i]![1], i * 13)}${p.has('time') ? write(x, yy - 60 - s * 5, 28, clock(d.minutes), { fill: c.ink, at: 'middle' }) : ''}` : `<ellipse cx="${x}" cy="${ground + 10}" rx="30" ry="12" fill="#d9b48f"/><path d="M${x} ${ground + 6}q-3-18-14-22M${x} ${ground + 2}q4-16 14-18" stroke="#7fbf73" stroke-width="7" stroke-linecap="round" fill="none"/>`}${write(x, top + gh - 36, 34, NARROW.format(d.date), { fill: '#3f5c33', at: 'middle' })}`; }).join('')}
${tape(200, top + 4, 170, 46, -8, c.a, 'checks')}${tape(884, top + 6, 170, 46, 7, c.b, 'stripes')}${pal(p, 190, y + k + 6, 260)}${note(p, 660, y + k - 100, 620, sum ? p.has('time') ? `อ่าน ${read} วัน รวม ${long(sum)}` : `สัปดาห์นี้มีดอกไม้บาน ${read} ดอก` : 'สัปดาห์นี้พักให้หายเหนื่อย', 1.2, 2)}`;
  },
  /* A page of a calendar with paws on the days that counted. */
  month(p) {
    const { t, y, k, c } = p, { month: m } = t, rows = Math.ceil((m.blank + m.days.length) / 7), top = y + 180, gh = k - 440, cw = 122, ch = (gh - 104) / rows, x0 = 540 - cw * 3.5;
    const list = [...(p.has('time') ? [`รวม ${long(m.minutes)}`] : []), `อ่าน ${num(m.read)} วัน`, ...(m.best ? [`วันที่ดีที่สุด ${m.best}`] : [])];
    return `${title(p, y + 90, m.title, 96)}${small(p, y + 146, by(p, t.h.town))}
${sheet(80, top, 920, gh, '#fffdf6', 26, c.ink)}<path d="M80 ${top + 26}a26 26 0 0 1 26-26H974a26 26 0 0 1 26 26V${top + 78}H80z" fill="${c.b}"/>${Array.from({ length: 7 }, (_, i) => write(x0 + (i + 0.5) * cw, top + 54, 32, NARROW.format(new Date(2026, 1, 1 + i, 12)), { fill: c.ink, at: 'middle' })).join('')}
${m.days.map((d, i) => { const n = i + m.blank, x = x0 + ((n % 7) + 0.5) * cw, yy = top + 92 + (Math.floor(n / 7) + 0.5) * ch, v = depth(d.minutes), s = Math.min(cw, ch) / 40; return `${v ? doodle('paw', x, yy + ch * 0.08, s * (0.62 + v * 0.12), [c.deep, c.c, c.b, c.a, c.a][v]!, (i % 3) * 8 - 8, `opacity="${v === 1 ? 0.75 : 1}"`) : ''}${write(x - cw * 0.34, yy - ch * 0.24, 26, String(d.date.getDate()), { fill: '#8a7a6f' })}`; }).join('')}
${tape(540, top - 4, 210, 46, -2, c.c, 'dots')}${pal(p, 186, y + k + 4, 280)}${p.s.text ? note(p, 660, y + k - 116, 620, '', 1, 2) : tags(p, y + k - (list.length > 2 ? 158 : 110), list, 680, 660)}`;
  },
  /* The passport, open on a desk, with stamps of the island around it. */
  passport(p) {
    const { t, y, k, c } = p, ph = Math.max(170, Math.min(470, k - 860)), cs = Math.min(1.5, (k - ph - 226) / HIGH), cy = y + 190 + ph + 40, h: Holder = { ...t.h, card: { ...t.h.card, look: 'passport', hide: (['time', 'stamps', 'joined', 'code'] as const).filter((x) => t.h.card.hide.includes(x) || (x === 'time' && !p.has('time')) || (x === 'code' && !p.has('code'))) }, ...(!p.has('name') && { name: t.h.pal }) };
    return `${title(p, y + 86, t.h.town, 96)}${small(p, y + 140, 'Island Passport')}
${polaroid(330, y + 190 + ph / 2, Math.min(480, ph * 1.5), ph, -4, 't-pass', isle(p, Math.min(480, ph * 1.5), ph), 0.12)}${tape(330, y + 168, 170, 46, -6, c.b, 'stripes')}${pal(p, 790, cy + 34, Math.min(440, ph + 60), 2)}${postmark(960, y + 236, 84, 12, c.a, 't-mark', 'Focus Island Resident', [YEAR.format(t.h.created || t.day)])}
<g transform="translate(540 ${cy + (HIGH * cs) / 2 - 26}) rotate(-1.500) scale(${cs}) translate(${-WIDE / 2} ${-HIGH / 2})"><rect x="6" y="10" width="${WIDE}" height="${HIGH}" rx="26" fill="${c.ink}" opacity=".18"/>${cardArt(h, p.art.pal)}</g>${p.s.text ? label(540, y + k - 6, 860, 38, p.s.text, { fill: c.on, at: 'middle' }) : ''}`;
  },
  /* A postcard one could send, with the island all over the front. */
  postcard(p) {
    const { t, y, k, c } = p, ph = k * (k > 1000 ? 0.56 : 0.5), bh = k - ph - 40, say = snug(p.s.text || `วันนี้ที่เกาะอากาศดี ${t.h.pal}ฝากบอกว่าคิดถึง แวะมาเล่นกันบ้างนะ`, 440, 52, Math.max(3, Math.floor((bh - 130) / 62)), 30), from = [p.has('name') ? `จาก ${t.h.name}` : `จาก ${t.h.pal}`, p.has('level') ? t.h.rank : '', p.has('code') && t.h.code ? `${t.h.code.slice(0, 4)}-${t.h.code.slice(4)}` : ''].filter(Boolean), gap = Math.min(62, (bh - 270) / from.length), by1 = y + ph + 40, love = LOVES[t.h.card.species];
    return `<g transform="rotate(-1.500 540 ${y + ph / 2})">${sheet(80, y, 920, ph, '#fffefa', 20, c.ink)}<clipPath id="t-front"><rect x="106" y="${y + 26}" width="868" height="${ph - 52}" rx="10"/></clipPath><g clip-path="url(#t-front)"><g transform="translate(106 ${y + 26})">${isle(p, 868, ph - 52)}</g><path d="M106 ${y + ph - 200}c200-50 560-60 868-10V${y + ph}H106z" fill="${c.a}" opacity=".9"/></g>
${label(540, y + ph - 112, 780, 44, 'สวัสดีจาก', { fill: '#fff', at: 'middle' })}${label(540, y + ph - 46, 780, 72, t.h.town, { fill: '#fff', at: 'middle', weight: 700 })}</g>
<g transform="rotate(1.200 540 ${by1 + bh / 2})">${sheet(80, by1, 920, bh, '#fffcf2', 20, c.ink)}${Array.from({ length: 10 }, (_, i) => `<path d="M${96 + i * 92} ${by1}h46l-26 18h-46zM${96 + i * 92} ${by1 + bh - 18}h46l-26 18h-46z" fill="${i % 2 ? c.a : c.c}"/>`).join('')}
<path d="M600 ${by1 + 50}V${by1 + bh - 50}" stroke="${c.a}" stroke-width="3" stroke-dasharray="3 12" stroke-linecap="round"/>${say.l.map((s, i) => write(130, by1 + 62 + say.px + i * say.px * 1.42, say.px, s, { fill: '#594a42' })).join('')}
<g transform="translate(824 ${by1 + 40})">${lace(0, 0, 140, 160, 9, c.b, false)}<rect x="16" y="16" width="108" height="128" rx="4" fill="${c.deep}"/><svg x="16" y="16" width="108" height="128"><image href="${p.art.pal}" x="4" y="14" width="100" height="116" preserveAspectRatio="xMidYMax meet"/></svg></g>${postmark(790, by1 + 128, 66, -12, c.ink, 't-mark', 'Focus Island Resident', [YEAR.format(t.day)])}
${from.map((l, i) => `${label(640, by1 + 252 + i * gap, 316, 36, l, { fill: '#594a42' })}<path d="M640 ${by1 + 266 + i * gap}H956" stroke="${c.a}" stroke-width="3" opacity=".6"/>`).join('')}${doodle(love[1]![0], 150, by1 + bh - 66, 1.5, love[1]![1], -12)}</g>`;
  },
  /* The newest stamp of the passport, as a medal. */
  stamp(p) {
    const { t, y, k, c } = p, st = t.stamp, r = Math.min(260, (k - 560) / 2), cy = y + 220 + r;
    return `${Array.from({ length: 16 }, (_, i) => `<path d="M540 ${cy}L${540 + Math.cos((i / 16) * 6.283) * 1100} ${cy + Math.sin((i / 16) * 6.283) * 1100}L${540 + Math.cos(((i + 0.5) / 16) * 6.283) * 1100} ${cy + Math.sin(((i + 0.5) / 16) * 6.283) * 1100}z" fill="#fff" opacity=".28"/>`).join('')}
${title(p, y + 82, TALES.stamp[0], 92)}${small(p, y + 140, by(p, t.h.town))}<path d="M${540 - 90} ${cy + r - 20}l-60 190 74-34 44 66 40-180zM${540 + 90} ${cy + r - 20}l60 190-74-34-44 66-40-180z" fill="${c.a}"/>${lace(540 - r - 26, cy - r - 26, r * 2 + 52, r * 2 + 52, 28, c.b)}<circle cx="540" cy="${cy}" r="${r + 6}" fill="#fffdf6"/>${st ? `<svg x="${540 - r * 0.82}" y="${cy - r * 0.82}" width="${r * 1.64}" height="${r * 1.64}" viewBox="0 0 120 120">${st.art}</svg>` : doodle('star', 540, cy, r / 22, c.a)}
${doodle('spark', 170, cy - r * 0.5, 2.4, c.a)}${doodle('spark', 918, cy - r * 0.3, 3, '#fff')}${doodle('star', 880, cy + r * 0.6, 1.8, c.b, 12)}
${sheet(120, y + k - 270, 840, 262, '#fffdf6', 28, c.ink)}${pal(p, 262, y + k - 6, 330, -2)}${label(690, y + k - 178, 500, 58, st?.name ?? '', { fill: c.ink, at: 'middle', weight: 700 })}${(() => { const { px, l } = snug(p.s.text || (st?.say ?? ''), 500, 34, 2); return l.map((s, i) => write(690, y + k - 122 + i * px * 1.4, px, s, { fill: c.ink, at: 'middle' })).join(''); })()}${label(690, y + k - 30, 480, 28, st?.on ?? '', { fill: c.ink, at: 'middle', more: 'opacity=".7"' })}`;
  },
  /* A path past everything that was built so far. */
  growth(p) {
    const { t, y, k, c } = p, some = t.grown.slice(-(k > 1100 ? 4 : 3)), ph = Math.min(400, k > 1100 ? k * 0.27 : k * 0.23), top = y + 170 + ph + 84, gh = k - (top - y) - (t.next ? 118 : 30), n = some.length + 0, step = gh / Math.max(1, n), at = (i: number): [number, number] => [i % 2 ? 720 : 360, top + (i + 0.5) * step];
    return `${title(p, y + 86, TALES.growth[0], 88)}${small(p, y + 142, by(p, `${t.h.town}${p.has('level') ? ` · ${t.h.rank}` : ''}`))}
${polaroid(540, y + 170 + ph / 2 + 24, 760, ph, -1.2, 't-grow', isle(p, 760, ph), 0.04)}${tape(200, y + 196, 170, 46, -30, c.a, 'dots')}${tape(884, y + 196, 160, 46, 28, c.b, 'stripes')}
${n > 1 ? `<path d="M${at(0)[0]} ${at(0)[1]}${some.slice(1).map((_, i) => { const [x0, y0] = at(i), [x1, y1] = at(i + 1); return `C${x0} ${y0 + step * 0.7} ${x1} ${y1 - step * 0.7} ${x1} ${y1}`; }).join('')}" stroke="#fff" stroke-width="${k > 1100 ? 34 : 22}" stroke-linecap="round" fill="none"/><path d="M${at(0)[0]} ${at(0)[1]}${some.slice(1).map((_, i) => { const [x0, y0] = at(i), [x1, y1] = at(i + 1); return `C${x0} ${y0 + step * 0.7} ${x1} ${y1 - step * 0.7} ${x1} ${y1}`; }).join('')}" stroke="${c.a}" stroke-width="7" stroke-dasharray="2 24" stroke-linecap="round" fill="none"/>` : ''}
${some.map((g, i) => { const [x, yy] = at(i), r = Math.min(74, step * 0.46), left = i % 2 === 0; return `<circle cx="${x}" cy="${yy}" r="${r + 8}" fill="${c.ink}" opacity=".1"/><circle cx="${x}" cy="${yy}" r="${r + 4}" fill="#fffdf6"/><svg x="${x - r * 0.88}" y="${yy - r * 0.88}" width="${r * 1.76}" height="${r * 1.76}" viewBox="${(g.at % 5) * 192} ${Math.floor(g.at / 5) * 192} 192 192"><image href="${p.art.marks}" width="960" height="768"/></svg>${label(left ? x + r + 26 : x - r - 26, yy + 4, left ? 330 : 300, 42, g.name, { fill: c.on, at: left ? 'start' : 'end', weight: 700 })}${label(left ? x + r + 26 : x - r - 26, yy + 40, 300, 28, g.on, { fill: c.on, at: left ? 'start' : 'end', more: 'opacity=".75"' })}`; }).join('')}
${pal(p, n % 2 ? 860 : 210, y + k - (t.next ? 100 : 0), Math.min(270, step * 1.7))}${n ? '' : note(p, 600, top + gh / 2, 620, 'เกาะเพิ่งเริ่มต้น อีกไม่นานจะมีบ้านหลังแรก', 1)}${p.s.text ? tag(540, y + k - 44, p.s.text, c.b, c.ink, -1, 900, 38) : t.next ? tag(540, y + k - 44, p.has('time') ? `อีก ${t.next.togo} รอบจะได้${t.next.name}` : `ต่อไปคือ${t.next.name}`, c.b, c.ink, -1, 900, 38) : ''}`;
  },
  /* A desk by the window, and a place left free. */
  study(p) {
    const { t, y, k, c } = p, wh = Math.min(720, k - 570), top = y + 170, floor = top + wh + 250, say = p.s.text || `${t.h.pal}จองที่ข้างๆ ไว้ให้แล้ว`;
    return `${title(p, y + 86, TALES.study[0], 96)}${small(p, y + 142, by(p, t.h.town))}
${sheet(170, top, 740, wh, '#fffaf0', 40, '#1d2446')}<clipPath id="t-win"><rect x="200" y="${top + 30}" width="680" height="${wh - 60}" rx="22"/></clipPath><g clip-path="url(#t-win)"><g transform="translate(200 ${top + 30})">${isle(p, 680, wh - 60)}</g></g><path d="M540 ${top + 30}v${wh - 60}M200 ${top + wh * 0.5}h680" stroke="#fffaf0" stroke-width="22"/><rect x="140" y="${top + wh - 8}" width="800" height="40" rx="20" fill="#fff0d8"/>
<path d="M150 ${top - 14}h780c0 60-40 96-96 100-60-4-96-26-98-60-4 34-52 60-98 60s-94-26-98-60c-4 34-52 60-98 60s-94-26-98-60c-4 34-52 60-98 60-60-4-96-40-96-100z" fill="${c.c}"/><path d="M150 ${top - 14}h780v18H150z" fill="${c.a}"/>
<ellipse cx="540" cy="${floor + 6}" rx="430" ry="46" fill="#000" opacity=".12"/>${pal(p, 420, floor, Math.min(560, wh + 40))}<g transform="translate(790 ${floor - 132})"><rect x="-86" y="60" width="172" height="58" rx="26" fill="${c.c}"/><path d="M-60 112v24M60 112v24" stroke="#c99b72" stroke-width="16" stroke-linecap="round"/>${doodle('heart', 0, 88, 1.2, '#fff')}</g>
<g transform="translate(762 ${floor - 262})"><path d="M-160-70h320a40 40 0 0 1 40 40v66a40 40 0 0 1-40 40H-60l-66 50 12-50h-46a40 40 0 0 1-40-40v-66a40 40 0 0 1 40-40z" fill="#fffdf6"/>${(() => { const { px, l } = snug(say, 340, 36, p.s.text ? 3 : 2); return l.map((s, i) => write(0, 14 + (i - (l.length - 1) / 2) * px * 1.32, px, s, { fill: c.ink, at: 'middle' })).join(''); })()}</g>
${tags(p, floor + (k > 1000 ? 98 : 84), [...(p.has('code') && t.h.code ? [`รหัสเพื่อน ${t.h.code.slice(0, 4)}-${t.h.code.slice(4)}`] : []), ...(p.has('time') && t.today.minutes ? [`วันนี้อ่านไปแล้ว ${long(t.today.minutes)}`] : []), ...(p.has('level') ? [`ระดับ ${t.h.level} · ${t.h.rank}`] : [])].slice(0, k > 1000 ? 3 : 2))}`;
  },
  /* A party: bunting, a cake and whoever's day it is. */
  birthday(p) {
    const { t, y, k, c } = p, flags = [c.a, c.b, c.c, '#fff'], pw = Math.min(720, k - 560), floor = y + 250 + pw;
    return `<path d="M-20 ${y - 6}Q540 ${y + 130} 1100 ${y - 6}" stroke="${c.ink}" stroke-width="5" fill="none" opacity=".5"/>${Array.from({ length: 13 }, (_, i) => { const u = (i + 0.5) / 13, x = -20 + 1120 * u, yy = y - 6 + 136 * 2 * u * (1 - u); return `<path d="M${x - 34} ${yy}h68l-34 66z" fill="${flags[i % 4]}" transform="rotate(${(u - 0.5) * -26} ${x} ${yy})"/>`; }).join('')}
${title(p, y + 186, t.born?.today ? 'สุขสันต์วันเกิด' : 'วันเกิดของเรา', 92)}${title(p, y + 268, t.h.pal, 72)}
<ellipse cx="540" cy="${floor + 34}" rx="400" ry="60" fill="#fff" opacity=".75"/>${pal(p, 430, floor + 46, pw)}<g transform="translate(784 ${floor - 62}) scale(1.150)"><rect x="-130" y="20" width="260" height="92" rx="24" fill="${c.b}"/><path d="M-130 54c22 26 44 26 65 0 22 26 44 26 65 0 22 26 44 26 65 0 22 26 44 26 65 0V38a24 24 0 0 0-24-24h-212a24 24 0 0 0-24 24z" fill="#fffaf2"/><rect x="-86" y="-52" width="172" height="70" rx="20" fill="${c.a}"/><path d="M-86-26c18 22 34 22 57 0 20 22 38 22 58 0 20 22 38 22 57 0v-8a20 20 0 0 0-20-20H-66a20 20 0 0 0-20 20z" fill="#fffaf2"/>${[-44, 0, 44].map((x, i) => `<path d="M${x}-54v-40" stroke="${flags[(i + 1) % 3]}" stroke-width="11" stroke-linecap="round"/><path d="M${x}-126c14 14 10 26 0 26s-14-12 0-26z" fill="#ffb938"/>`).join('')}<rect x="-154" y="108" width="308" height="18" rx="9" fill="#fff"/></g>
${doodle('heart', 176, floor - pw * 0.72, 2.6, c.a, -14)}${doodle('star', 912, floor - pw * 0.6, 2.4, c.b, 12)}${note(p, 540, y + k - 110, 760, `${t.born?.day ? `${t.born.day} · ` : ''}ขอบคุณที่อยู่ข้างกันบน ${t.h.town}`, -1.2, 2)}`;
  },
  /* The island in the season it is, with whatever falls from the sky. */
  season(p) {
    const { t, y, k, c } = p, r = dice(7), ph = Math.min(620, k - 480), pw = 760, tints = [c.a, c.b, c.c, '#fff'], bits = Array.from({ length: 26 }, (_, i) => doodle(t.season.falls, Math.round(r() * W), Math.round(r() * p.h), 0.9 + r() * 1.3, tints[i % 4]!, Math.round(r() * 90 - 45), 'opacity=".9"')).join('');
    return `${bits}${title(p, y + 90, t.season.name, 92)}${small(p, y + 146, `${YEAR.format(t.day)} · ${t.h.town}`)}
<g opacity=".95">${polaroid(480, y + 214 + ph / 2, pw * 0.94, ph * 0.94, -6, 't-under', `<rect width="${pw}" height="${ph}" fill="${c.deep}"/>`, 0.1)}</g>${polaroid(552, y + 210 + ph / 2, pw, ph, 2, 't-season', isle(p, pw, ph), 0.12)}${tape(560, y + 192, 200, 50, 3, c.b, 'checks')}${postmark(880, y + 190 + ph, 92, -14, c.a, 't-mark', 'Focus Island', [YEAR.format(t.day)])}
${pal(p, 220, y + k + 6, 370, -3)}${note(p, 690, y + k - 116, 580, `${t.h.pal}กับฉันเก็บวันนี้ไว้`, 1.6, 2)}`;
  },
};

/** Loose stickers around the edge, where nothing else is. */
function deck(p: Page): string {
  const { s, c, h, t } = p, sets: Record<DeckId, readonly (readonly [DrawId, string])[]> = { loves: LOVES[t.h.card.species], garden: [['flower', '#f7a3b8'], ['leaf', '#8fca80'], ['clover', '#9bd3a4']], sky: [['cloud', '#fff'], ['star', '#ffd76a'], ['moon', '#b9a8ef']], sweet: [['heart', '#f7a3b8'], ['cake', '#f9c6a5'], ['spark', '#fff']], none: [] }, set = sets[s.deck];
  if (!set.length) return '';
  // Larger ones in the parts of a story that a phone covers anyway.
  const spots: [number, number, number, number][] = h === 1920 ? [[120, 130, 3.6, -14], [330, 200, 1.8, 10], [946, 150, 3.2, 14], [760, 90, 1.7, -8], [130, 1770, 3.4, 12], [360, 1850, 2, -10], [900, 1790, 3.6, -12], [690, 1848, 1.8, 8]] : [[52, 62, 1.7, -14], [1026, 70, 1.6, 12], [44, h - 150, 1.6, 10], [1036, h - 160, 1.7, -10]];
  return spots.map(([x, y, k, turn], i) => { const [id, tint] = set[i % set.length]!; return `<g transform="translate(${x} ${y}) rotate(${turn})"><g transform="scale(${k})">${doodle(id, 0, 0, 1.22, c.ink, 0, 'opacity=".07"')}${doodle(id, 0, 0, 1, tint)}</g></g>`; }).join('');
}
function edge(p: Page): string {
  const { s, c, h } = p;
  if (s.frame === 'tape') return `${tape(70, 60, 260, 54, -42, c.a, 'stripes')}${tape(W - 70, 60, 260, 54, 42, c.b, 'dots')}${tape(70, h - 60, 260, 54, 42, c.c, 'checks')}${tape(W - 70, h - 60, 260, 54, -42, c.a, 'stripes')}`;
  if (s.frame === 'stitch') return `<rect x="24" y="24" width="${W - 48}" height="${h - 48}" rx="44" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="24 16" stroke-linecap="round"/>`;
  if (s.frame === 'lace') { const n = 24, r = W / n / 2, m = Math.round(h / (r * 2)), q = h / m / 2; return `<g fill="#fffdf8">${Array.from({ length: n }, (_, i) => `<circle cx="${(i * 2 + 1) * r}" cy="6" r="${r}"/><circle cx="${(i * 2 + 1) * r}" cy="${h - 6}" r="${r}"/>`).join('')}${Array.from({ length: m }, (_, i) => `<circle cx="6" cy="${(i * 2 + 1) * q}" r="${q}"/><circle cx="${W - 6}" cy="${(i * 2 + 1) * q}" r="${q}"/>`).join('')}</g><g fill="${c.deep}">${Array.from({ length: n }, (_, i) => `<circle cx="${(i * 2 + 1) * r}" cy="10" r="5"/><circle cx="${(i * 2 + 1) * r}" cy="${h - 10}" r="5"/>`).join('')}</g>`; }
  return '';
}
/** Everything inside the <svg> of one page. */
export function taleArt(t: Told, s: Style, art: Pictures): string {
  const c = TONES[s.tone], h = SIZES[s.size][1], a = area(h), p: Page = { t, s, c, art, h, y: a.y, k: a.h, mid: a.y + a.h / 2, has: (x) => s.show.includes(x) }, foot = a.y + a.h + (h === 1920 ? 66 : 62);
  whole.clear(); for (const n of [t.h.pal, t.h.town, t.h.name]) whole.add(n);
  const paper = s.paper === 'motif' ? sprinkle(t.h.card.species, W, h, 2.2, 0.34, 236) : s.paper === 'sky' ? `<rect width="${W}" height="${h}" fill="#fff" opacity=".28"/>${[[140, 0.1, 4.4], [930, 0.07, 3.4], [990, 0.42, 3.2], [60, 0.55, 3], [900, 0.86, 4.6], [200, 0.93, 3.6]].map(([x, y, k]) => doodle('cloud', x!, y! * h, k!, '#fff', 0, 'opacity=".85"')).join('')}` : ruled(s.paper, 0, 0, W + 1, h + 1, s.paper === 'dots' ? 50 : 60, c.deep);
  return `<rect width="${W}" height="${h}" fill="${c.bg}"/>${paper}${fibres(W, h, c.on, 120)}${edge(p)}${deck(p)}${DRAWN[s.tale](p)}
<g opacity=".86">${label(540, foot, 860, 28, `${t.h.town} · by Focus Island · island.blurdec.homes`, { fill: c.on, at: 'middle' })}</g>`;
}
export const taleSvg = (t: Told, s: Style, art: Pictures): string => `<svg class="storypage" viewBox="0 0 ${W} ${SIZES[s.size][1]}" role="img" aria-label="${esc(`${TALES[s.tale][0]} ${t.h.town} ${t.h.pal}`)}">${taleArt(t, s, art)}</svg>`;
