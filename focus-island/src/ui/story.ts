/* A month or a year as a few tall pictures. The same drawing is shown on the page and saved to a phone. */
import type { Species } from '../card';
import type { Kind } from '../island';
import { FOLK, nameOfPal, type Pals } from '../pal';
import type { Recap } from '../recap';
import type { Entry, Subject } from '../save';
import { dayKey, depth, long } from '../stats';
import { fontCss, inline } from './cardfonts';
import { FULL, gardenView } from './charts';
import { esc } from './dom';
import { fit, wide } from './idcard';
import { brand, FRONT, HILL, open, paint, place, TALL, words } from './picture';
import { PHOTOS } from './portraits';
import { GAP } from '../tongue';

export interface Told { recap: Recap; who: Species; pals: Pals; town: string; subjects: readonly Subject[]; log: readonly Entry[]; kindOf: (e: Entry) => Kind; /** The picture of all plants. */ plants: string }
/** Draws a page with fonts and pictures that are given to it. */
type Page = (css: string, photo: (k: Species) => string, plants: string) => string;

/** The subject colours of styles.css, which a saved picture cannot read. */
const TONES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'], NONE = '#b3aba0', DEPTH = ['#f3ece2', '#fbd3dc', '#f3a9ba', '#dd7892', '#a8405f'];
const INK = '#4a3f3a', num = (n: number): string => Math.round(n).toLocaleString('th-TH'), fmt = (o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat('th-TH', o);
const MONTH = fmt({ month: 'long', year: 'numeric' }), YEAR = fmt({ year: 'numeric' }), SHORT = fmt({ month: 'short' }), NARROW = fmt({ weekday: 'narrow' });
const DATE = fmt({ day: 'numeric', month: 'short' }), DATE_YEAR = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
export const titleOf = (r: Recap): string => {
  if (r.span === 'week') return `${DATE.format(r.from)} – ${DATE_YEAR.format(r.to)}`;
  if (r.span === 'month') return MONTH.format(r.from);
  if (r.span === 'semester') return `${SHORT.format(r.from)} – ${MONTH.format(r.to)}`;
  return `ปี ${YEAR.format(r.from).replace(/\D+/g, '')}`;
};
const SPAN_LABEL: Record<Recap['span'], string> = { week: 'สรุปสัปดาห์', month: 'สรุปเดือน', semester: 'สรุปครึ่งปี', year: 'สรุปทั้งปี' };
const SPAN_BEFORE: Record<Recap['span'], string> = { week: 'สัปดาห์ก่อน', month: 'เดือนก่อน', semester: 'ครึ่งปีก่อน', year: 'ปีก่อน' };
/** Cut to what fits, with a mark that something is missing. */
const cut = (text: string, room: number, size: number): string => { if (wide(text) * size <= room) return text; let t = [...text]; while (t.length && wide(t.join('')) * size > room - size * 0.6) t = t.slice(0, -1); return `${t.join('')}…`; };
const card = (y: number, h: number): string => `<rect x="80" y="${y}" width="920" height="${h}" rx="56" fill="#fffdf7"/>`;
const pill = (y: number, text: string): string => { const size = 42, w = Math.min(900, wide(text) * size + 100); return `<rect x="${540 - w / 2}" y="${y}" width="${w}" height="88" rx="44" fill="#fffdf7"/>${words(540, y + 58, Math.min(size, fit(text, w - 60, size)), esc(text))}`; };
const small = (y: number, text: string, size = 46): string => words(540, y, size, esc(text), 'opacity=".82" font-weight="400"');

function calendar(r: Recap): string {
  const blank = r.from.getDay(), c = 117, x0 = 540 - c * 3.5, y0 = 790;
  return `${card(680, 150 + Math.ceil((blank + r.days.length) / 7) * c)}${Array.from({ length: 7 }, (_, i) => `<text x="${x0 + (i + 0.5) * c}" y="${y0 - 32}" font-size="32" text-anchor="middle" fill="#8a7d74">${NARROW.format(new Date(2026, 1, 1 + i, 12))}</text>`).join('')}${r.days.map((d, i) => { const k = i + blank, x = x0 + (k % 7) * c, y = y0 + Math.floor(k / 7) * c, v = depth(d.minutes); return `<rect x="${x + 6}" y="${y + 6}" width="${c - 12}" height="${c - 12}" rx="26" fill="${DEPTH[v]}"/><text x="${x + c / 2}" y="${y + c / 2 + 13}" font-size="36" text-anchor="middle" fill="${v === 4 ? '#fff' : v ? '#33202a' : '#a1958a'}">${d.date.getDate()}</text>`; }).join('')}`;
}
function poster(r: Recap): string {
  const c = 32, months = Array.from({ length: 12 }, (_, m) => r.days.filter((d) => d.date.getMonth() === m)).filter((d) => d.length), today = dayKey(Date.now());
  return `${card(660, Math.ceil(months.length / 3) * 236 + 66)}${months.map((days, m) => { const x = 128 + (m % 3) * 286, y = 742 + Math.floor(m / 3) * 236, blank = days[0]!.date.getDay(); return `<text x="${x + 2}" y="${y - 14}" font-size="32" fill="${INK}">${SHORT.format(days[0]!.date)}</text>${days.map((d) => { const k = d.date.getDate() - days[0]!.date.getDate() + blank; return `<rect x="${x + (k % 7) * c}" y="${y + Math.floor(k / 7) * c}" width="${c - 5}" height="${c - 5}" rx="8" fill="${DEPTH[depth(d.minutes)]}"${dayKey(d.date.getTime()) > today ? ' opacity=".45"' : ''}/>`; }).join('')}`; }).join('')}`;
}
/** What sits in the sky at the part of the day most was read. */
const SKY: Record<string, string> = {
  เช้า: '<circle r="62" fill="#ffd977"/><path d="M-120 62a120 60 0 0 1 240 0z" fill="#fff" opacity=".9"/>', บ่าย: `<circle r="66" fill="#ffc94d"/><g stroke="#ffc94d" stroke-width="16" stroke-linecap="round">${Array.from({ length: 8 }, (_, i) => `<path d="M0-92V-112" transform="rotate(${i * 45})"/>`).join('')}</g>`,
  เย็น: '<path d="M-84 40a84 84 0 0 1 168 0z" fill="#ff9d76"/><path d="M-118 40H118M-78 72H78" stroke="#ff9d76" stroke-width="14" stroke-linecap="round"/>', ดึก: '<path d="M44 52A74 74 0 1 1-6-74 60 60 0 0 0 44 52z" fill="#8f86dc"/><circle cx="62" cy="-44" r="8" fill="#ffd977"/><circle cx="88" cy="2" r="6" fill="#ffd977"/>',
};

/** Only the pages that have something to say. */
export function pages(t: Told): Page[] {
  const { recap: r, who, pals, town, subjects } = t, one = r.span === 'month' || r.span === 'week', name = nameOfPal(pals, who), out: Page[] = [], sheet = (css: string, inside: string): string => `${open(css, TALL)}${place(who)}${HILL}${inside}</svg>`;
  // Rounds without a subject come last: they are not one thing.
  const by = [...r.subjects.filter((x) => x.sub), ...r.subjects.filter((x) => !x.sub)], top1 = by[0]?.sub ? by[0] : undefined;
  const look = (id: string): [string, string] => { const s = subjects.find((x) => x.id === id); return s ? [s.name, TONES[s.tone] ?? NONE] : ['ไม่ระบุวิชา', NONE]; };
  out.push((css, photo) => sheet(css, `${brand(250, INK)}${small(400, SPAN_LABEL[r.span], 54)}${words(540, 530, fit(titleOf(r), 900, 118), titleOf(r))}<image href="${photo(who)}" x="150" y="900" width="780" height="882"/>${FRONT}${pill(1766, `${town} กับ${name}`)}`));
  out.push((css) => sheet(css, `${small(300, 'ตั้งใจไปทั้งหมด')}${words(540, 470, fit(long(r.minutes), 900, 148), long(r.minutes))}${small(570, `${num(r.rounds)} รอบ ใน ${num(r.read)} วัน`, 50)}${one ? calendar(r) : poster(r)}${FRONT}${pill(1740, r.more >= 1 ? `มากกว่า${SPAN_BEFORE[r.span]} ${long(r.more)}` : `รอบละราว ${long(r.usual)}`)}`));
  if (top1) out.push((css, photo) => {
    const list = by.slice(0, 6), rest = by.slice(6).reduce((n, x) => n + x.minutes, 0), rows = [...list.map((x) => [...look(x.sub), x.minutes] as const), ...(rest ? [['วิชาอื่นๆ', NONE, rest] as const] : [])], most = Math.max(...rows.map((x) => x[2])), high = rows.length * 150 + 70, few = rows.length < 5, top = few ? 640 : Math.max(620, 1040 - high / 2);
    return sheet(css, `${small(300, 'ใช้เวลากับ')}${words(540, 460, fit(rows[0]![0], 900, 120), esc(rows[0]![0]))}${small(550, 'มากที่สุด')}${card(top, high)}${rows.map(([n, c, m], i) => { const y = top + 92 + i * 150; return `<text x="140" y="${y}" font-size="42" fill="${INK}">${esc(cut(n, 480, 42))}</text><text x="940" y="${y}" font-size="38" text-anchor="end" fill="#6f625a" font-weight="400">${long(m)}</text><rect x="140" y="${y + 24}" width="800" height="34" rx="17" fill="#f3ece2"/><rect x="140" y="${y + 24}" width="${Math.max(34, (m / most) * 800)}" height="34" rx="17" fill="${c}"/>`; }).join('')}${few ? `<image href="${photo(who)}" x="${540 - (1800 - top - high) * 0.38}" y="${top + high + 40}" width="${(1800 - top - high) * 0.76}" height="${(1800 - top - high) * 0.86}"/>` : ''}${FRONT}`);
  });
  if (r.best) out.push((css, photo) => {
    const mates = r.pals.slice(0, 3), w = 270;
    return sheet(css, `${small(290, 'วันที่ตั้งใจที่สุด')}${words(540, 430, fit(FULL.format(r.best!.date), 900, 92), FULL.format(r.best!.date))}${words(540, 540, 70, long(r.best!.minutes), 'fill-opacity=".9"')}
${r.hours ? `${card(640, 330)}<g transform="translate(270 806)">${SKY[r.hours]}</g><text x="440" y="790" font-size="40" fill="#6f625a" font-weight="400">ส่วนใหญ่อ่านตอน</text><text x="440" y="876" font-size="84" fill="${INK}">${r.hours}</text>` : ''}
${small(1090, 'เพื่อนที่อยู่ด้วย')}${mates.map(([k, m], i) => { const x = 540 + (i - (mates.length - 1) / 2) * (w + 30); return `<circle cx="${x}" cy="${1290}" r="${w / 2}" fill="#fffdf7"/><svg x="${x - w / 2}" y="${1290 - w / 2}" width="${w}" height="${w}" viewBox="0 0 200 200"><defs><clipPath id="p-face${i}"><circle cx="100" cy="100" r="100"/></clipPath></defs><image href="${photo(k)}" x="5" y="8" width="190" height="215" clip-path="url(#p-face${i})"/></svg>${words(x, 1490, fit(nameOfPal(pals, k), w, 44), esc(nameOfPal(pals, k)))}${words(x, 1546, 36, long(m), 'opacity=".82" font-weight="400"')}`; }).join('')}${FRONT}`);
  });
  out.push((css, _, plants) => {
    const some = t.log.slice(-49), facts = [r.unlocks.length ? `ได้${r.unlocks.slice(0, 2).map((u) => u.name).join(GAP)}${r.unlocks.length > 2 ? ` และอีก ${r.unlocks.length - 2} อย่าง` : ''}` : '', r.jobs ? `ทำงานเสร็จ ${num(r.jobs)} งาน` : '', r.books.length ? `อ่านจบ ${num(r.books.length)} เล่ม` : r.pages ? `อ่านหนังสือ ${num(r.pages)} หน้า` : '', r.goals ? `ครบเป้าหมาย ${num(r.goals)} วัน` : ''].filter(Boolean).slice(0, 3);
    return sheet(css, `${small(300, 'ได้ของใหม่บนเกาะ')}${words(540, 450, 130, `${num(r.rounds)} ชิ้น`)}${gardenView(some, subjects, t.kindOf, plants).replace('<svg class="garden"', '<svg x="60" y="520" width="960" height="800" preserveAspectRatio="xMidYMid meet" overflow="visible"')}${facts.map((f, i) => pill(1400 + i * 108 + (3 - facts.length) * 40, f)).join('')}${FRONT}`);
  });
  out.push((css, photo) => sheet(css, `${brand(250, INK)}${words(540, 380, fit(titleOf(r), 800, 72), titleOf(r))}${words(540, 540, fit(long(r.minutes), 900, 132), long(r.minutes))}${[`${num(r.rounds)} รอบ`, `อ่าน ${num(r.read)} วัน`, top1 ? `มากสุดคือ${cut(look(top1.sub)[0], 420, 42)}` : `รอบละราว ${long(r.usual)}`].map((f, i) => pill(640 + i * 108, f)).join('')}<image href="${photo(who)}" x="210" y="1010" width="660" height="746"/>${FRONT}${words(540, 1862, 42, `อ่านกับ${esc(name)}ที่ ${esc(town)}`)}`));
  return out;
}

/** A page for the screen, with the fonts and pictures the site already has. */
export const shown = (p: Page, plants: string): string => p('', (k) => PHOTOS[k], plants).replace(/ width="1080" height="1920"/, '').replace(/<style>.*?<\/style>/, '');
/** A page as a file that brings its own. */
export async function saved(p: Page, t: Told): Promise<Blob> {
  const need = new Set<Species>(), [css, plants] = await Promise.all([fontCss(), inline(t.plants)]); p('', (k) => (need.add(k), ''), '');
  const photos = new Map(await Promise.all(FOLK.filter((k) => need.has(k)).map(async (k) => [k, await inline(PHOTOS[k])] as const)));
  return paint(p(css, (k) => photos.get(k) ?? '', plants), TALL);
}
