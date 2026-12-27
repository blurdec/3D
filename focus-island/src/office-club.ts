/* The desk of Shell Club in the office: which parts are open, what they pay, codes, letters with presents, events, and
 * the book of everything that was given. Thai only. What is open, the numbers and the events go up with the other changes
 * of the site; codes and letters go out at once, and only after a look at what they are and whom they reach. */
import { ARTS, BADGES, dayOf, GIVABLE, isArt, isBadge, LONG, PARTS, plus, rangeOf, rate, readClub, SOURCES, type Art, type Badge, type Club, type ClubPart, type Count, type Event, type Rate, type Source } from './club';
import { good$, isGood, type GoodId } from './goods';
import type { Site } from './site';
import { artOf } from './ui/arts';
import { esc, icon } from './ui/dom';
import { shot } from './ui/shots';

export const PART_NAMES: Record<ClubPart, [name: string, say: string]> = {
  day: ['ภารกิจประจำวัน', 'วันละ 3 ข้อ เริ่มใหม่เที่ยงคืนเวลาไทย'], week: ['ความท้าทายรายสัปดาห์', 'เริ่มใหม่ทุกวันจันทร์'], sea: ['เปลือกหอยบนชายหาด', 'จุดใหม่ทุกวัน แตะเก็บบนเกาะ'], pal: ['ของฝากจากเพื่อนคู่ใจ', 'หลังโฟกัส และในวันเกิดของเพื่อนคู่ใจ'],
  once: ['รางวัลครั้งแรกและวันครบรอบ', 'บัญชีเก่าที่ทำไว้แล้วจะรับได้ทันทีที่เปิด'], fest: ['กิจกรรมเทศกาล', 'ใช้กิจกรรมที่ตั้งไว้ในหน้ากิจกรรม'], codes: ['โค้ดของขวัญ', 'ปิดแล้วใช้โค้ดไม่ได้ และสร้างโค้ดใหม่ไม่ได้'], mail: ['ของขวัญทางจดหมาย', 'ปิดแล้วส่งและรับไม่ได้ จดหมายไม่หาย'],
};
export const RATE_NAMES: Record<Rate, string> = {
  cap: 'เพดานรางวัลเล็กต่อวัน (ภารกิจวัน ชายหาด ของฝาก)', seaLeast: 'จำนวนจุดน้อยสุด', seaMost: 'จำนวนจุดมากสุด', seaLow: 'ต่อจุด น้อยสุด', seaHigh: 'ต่อจุด มากสุด', palDay: 'ครั้งต่อวัน', palLeast: 'รอบต้องยาวอย่างน้อย (นาที)', palLow: 'ต่อครั้ง น้อยสุด', palHigh: 'ต่อครั้ง มากสุด', palLuck: 'โอกาสได้ของแต่ง (%)', palBorn: 'วันเกิดเพื่อนคู่ใจ',
  f25: 'โฟกัส 25 นาที', f50: 'โฟกัส 50 นาที', r2: 'โฟกัส 2 รอบ', sub: 'โฟกัสแบบเลือกวิชา', task: 'ทำงานเสร็จ 1 งาน', cards: 'ทบทวนแฟลชการ์ด', cardsNeed: 'แฟลชการ์ดกี่ใบ', friend: 'อ่านพร้อมเพื่อน', dayAll: 'โบนัสครบ 3 ข้อ',
  hours: 'โฟกัสรวม', hoursNeed: 'กี่ชั่วโมง', rounds: 'ครบรอบ', roundsNeed: 'กี่รอบ', days: 'มาหลายวัน', daysNeed: 'กี่วัน', tasks: 'ทำงานเสร็จ', tasksNeed: 'กี่งาน', lessons: 'ทบทวนบทเรียน', lessonsNeed: 'กี่ใบ',
  tour: 'เดินเที่ยวเกาะจบ', names: 'ตั้งชื่อเกาะและเพื่อนคู่ใจ', pals: 'เพื่อนคนแรก', together: 'อ่านพร้อมเพื่อนครั้งแรก', plant: 'ปลูกต้นแรก', decor: 'แต่งเกาะครั้งแรก', goods10: 'ของครบ 10 แบบ', goods50: 'ของครบ 50 แบบ', d30: 'อยู่ครบ 30 วัน', d100: 'อยู่ครบ 100 วัน', year: 'ครบรอบปี',
};
const GROUPS: readonly [string, readonly Rate[]][] = [
  ['เพดาน', ['cap']], ['ภารกิจประจำวัน', ['f25', 'f50', 'r2', 'sub', 'task', 'cards', 'cardsNeed', 'friend', 'dayAll']], ['ความท้าทายรายสัปดาห์', ['hours', 'hoursNeed', 'rounds', 'roundsNeed', 'days', 'daysNeed', 'tasks', 'tasksNeed', 'lessons', 'lessonsNeed']],
  ['เปลือกหอยบนชายหาด', ['seaLeast', 'seaMost', 'seaLow', 'seaHigh']], ['ของฝากจากเพื่อนคู่ใจ', ['palDay', 'palLeast', 'palLow', 'palHigh', 'palLuck', 'palBorn']], ['ครั้งแรกและวันครบรอบ', ['tour', 'names', 'plant', 'decor', 'pals', 'together', 'goods10', 'goods50', 'd30', 'd100', 'year']],
];
const COUNT_NAMES: Record<Count, string> = { min: 'นาทีที่โฟกัส', rounds: 'รอบที่โฟกัส', days: 'วันที่มาโฟกัส', tasks: 'งานที่ทำเสร็จ', cards: 'แฟลชการ์ดที่ทบทวน', friend: 'รอบที่อ่านกับเพื่อน' };
export const SOURCE_NAMES: Record<Source, string> = { day: 'ภารกิจวัน', week: 'ท้าทายสัปดาห์', sea: 'ชายหาด', pal: 'ของฝาก', once: 'ครั้งแรกและครบรอบ', fest: 'เทศกาล', code: 'โค้ด', mail: 'จดหมาย' };
const ART_NAMES: Record<Art, string> = { letter: 'จดหมาย', gift: 'กล่องของขวัญ', shell: 'เปลือกหอย', island: 'ธงเกาะ', jar: 'โหล', medal: 'ความทรงจำ' };
const KINDS = { all: 'ทุกบัญชี', ids: 'บัญชีที่เลือก', new: 'บัญชีใหม่', old: 'บัญชีเก่า', beta: 'นักทดลอง', group: 'กลุ่มตามการโฟกัส' } as const;
type Kind = keyof typeof KINDS;
const VIEWS = { sum: 'ภาพรวม', codes: 'โค้ด', mail: 'จดหมาย', fests: 'กิจกรรม', rates: 'อัตรา', book: 'ประวัติ' } as const;
type View = keyof typeof VIEWS;

/** Ready to begin with. Nothing here is on by itself: the owner looks at the dates, puts it down and turns it on. */
const TEMPLATES: readonly { from: string; to: string; title: string; body: string; en: [string, string]; aims: readonly [Count, number, number][]; good: string }[] = [
  { from: '12-30', to: '01-05', title: 'ต้อนรับปีใหม่', body: 'เริ่มปีด้วยรอบเล็กๆ ไปด้วยกัน', en: ['Happy New Year', 'Begin the year with a few small rounds together'], aims: [['min', 100, 20], ['days', 3, 20]], good: 'starlamp' },
  { from: '02-10', to: '02-16', title: 'สัปดาห์วาเลนไทน์', body: 'อ่านหนังสือก็อบอุ่นหัวใจได้', en: ['Valentine’s week', 'Reading warms the heart too'], aims: [['min', 100, 20], ['rounds', 5, 20]], good: 'tub' },
  { from: '04-12', to: '04-18', title: 'สงกรานต์บนเกาะ', body: 'พักให้ชุ่มฉ่ำ แล้วกลับมาอ่านต่อ', en: ['Songkran on the island', 'Cool down, then come back to read'], aims: [['min', 75, 20], ['days', 2, 20]], good: 'jars' },
  { from: '05-10', to: '05-23', title: 'เปิดเทอมใหม่', body: 'จัดสมุดงาน แล้วเริ่มไปทีละเรื่อง', en: ['Back to school', 'Set up your planner and take one thing at a time'], aims: [['tasks', 5, 20], ['min', 200, 30]], good: 'planter' },
  { from: '10-25', to: '10-31', title: 'ฮาโลวีน', body: 'คืนนี้มีแสงโคมนำทางไปอ่านหนังสือ', en: ['Halloween', 'Lanterns light the way to your books tonight'], aims: [['rounds', 5, 20], ['cards', 20, 20]], good: 'toro' },
  { from: '12-20', to: '12-26', title: 'คริสต์มาสอุ่นๆ', body: 'หิมะข้างนอก หนังสือข้างใน', en: ['A warm Christmas', 'Snow outside, books inside'], aims: [['min', 100, 20], ['friend', 1, 20]], good: 'picket' },
  { from: '', to: '', title: 'วันเกิด Focus Island', body: 'ขอบคุณที่ทำให้เกาะนี้มีชีวิต', en: ['Focus Island’s birthday', 'Thank you for bringing this island to life'], aims: [['min', 100, 30], ['days', 3, 30]], good: 'sunflowers' },
];

interface Lot { lot: string; code: string; codes: number; name: string; shells: number; goods: string; badge: string; starts: number; ends: number; most: number; used: number; each: number; kind: Kind; a: number; b: number; off: number; made: number; giver: string | null }
interface Sent { id: string; title: string; text: string; shells: number; goods: string; badge: string; art: string; starts: number; ends: number; kind: Kind; a: number; b: number; off: number; made: number; giver: string | null; read: number; got: number }
interface Row { id: number; at: number; day: string; user: string; name: string; source: Source; ref: string; key: string; shells: number; goods: string; badge: string; giver: string | null }
interface Sums { codes: Lot[]; mail: Sent[]; days: { day: string; shells: number; who: number }[]; sums: { source: Source; shells: number; n: number; who: number }[]; day: string }
interface Who { id: string; name: string; created: number; earned: number; spent: number; club: number; left: number }
type Form = Record<string, string>;
export interface ClubDesk { view(): string; need(): void; /** A form is open. */ readonly writing: boolean; close(): void; click(b: HTMLElement): void; input(x: HTMLInputElement): void; change(x: HTMLInputElement | HTMLSelectElement): void; submit(f: HTMLFormElement): void }

const n$ = (n: number): string => n.toLocaleString('th-TH'), WHEN = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }), DAYS = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'Asia/Bangkok' });
/** The clock of Thailand, whatever this computer is set to. */
const local = (t: number): string => new Date(t + 7 * 3_600_000).toISOString().slice(0, 16), moment = (v: string): number => new Date(`${v}:00+07:00`).getTime();
const listed = (text: string): string[] => { try { const v = JSON.parse(text) as unknown; return Array.isArray(v) ? v.filter(isGood) : []; } catch { return []; } };
const inside = (g: { shells: number; goods: readonly string[]; badge: string }): string => [g.shells ? `${n$(g.shells)} เปลือกหอย` : '', ...g.goods.map((x) => esc(good$(x as GoodId).name)), isBadge(g.badge) ? `เหรียญ${BADGES[g.badge].name}` : ''].filter(Boolean).join(' · ') || 'ไม่มีของแนบ';
const whom = (k: Kind, a: number, b: number): string => (k === 'new' ? `บัญชีที่เปิดไม่เกิน ${n$(a)} วันก่อนเริ่ม` : k === 'old' ? `บัญชีที่เปิดมาเกิน ${n$(a)} วันก่อนเริ่ม` : k === 'group' ? `โฟกัสครบ ${n$(a)} รอบ${b ? ` และมาใน ${n$(b)} วันล่าสุด` : ''}` : KINDS[k]);
/** A cell that begins like a formula is made plain, so no program runs it. */
const table = (name: string, head: readonly string[], rows: readonly (readonly (string | number)[])[]): void => {
  const cell = (v: string | number): string => { const s = String(v); return `"${(/^[=+\-@\t]/.test(s) && typeof v === 'string' ? `'${s}` : s).replace(/"/g, '""')}"`; }, a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\ufeff${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv' })); a.download = `focus-island-${name}-${dayOf(Date.now())}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
};

export function setupClubDesk(h: {
  call<T>(method: 'GET' | 'PUT' | 'POST', path: string, body?: unknown): Promise<T>; tell(text: string): void; trouble(e: unknown): string; why(e: unknown): string; paint(): void; draft(): Site; live(): Site; change(next: { club: Club }): void; again(): void;
}): ClubDesk {
  let view: View = 'sum', sums: Sums | undefined, form: { what: 'code' | 'mail' | 'event'; id: string } | undefined, f: Form = {}, goods: string[] = [], ids: { id: string; name: string }[] = [], found: { id: string; name: string }[] = [], seek = '', wait = 0, wrong = '', busy = false, late = false, sure = '';
  let look: { n: number; names: string[]; body: Record<string, unknown> } | undefined, done: { lot: string; name: string; codes: string[] } | undefined;
  let book: { lines: Row[]; more: boolean } | undefined, who: Who | undefined, source = '', asked = 0;
  const club = (): Club => h.draft().club, open = (p: ClubPart): boolean => h.live().club.on.includes(p);
  const set = (next: Partial<Club>): void => h.change({ club: readClub({ ...club(), ...next }) });

  async function load(): Promise<void> { late = true; try { sums = await h.call<Sums>('GET', '/office/club'); h.paint(); } catch (e) { h.tell(h.trouble(e)); } finally { late = false; } }
  async function lines(more = false): Promise<void> {
    const mine = ++asked, q = new URLSearchParams({ ...(who && { user: who.id }), ...(source && { source }), ...(more && book?.lines.length && { before: String(book.lines.at(-1)!.id) }) });
    try { const r = await h.call<NonNullable<typeof book>>('GET', `/office/club/book?${q}`); if (mine !== asked) return; book = { lines: [...(more ? book?.lines ?? [] : []), ...r.lines], more: r.more }; h.paint(); } catch (e) { h.tell(h.trouble(e)); }
  }
  async function person(id: string): Promise<void> { try { who = await h.call<Who>('GET', `/office/club/person?id=${id}`); found = []; seek = ''; book = undefined; h.paint(); void lines(); } catch (e) { h.tell(h.trouble(e)); } }
  function search(q: string): void { seek = q; clearTimeout(wait); wait = window.setTimeout(() => { if (!q.trim()) { found = []; h.paint(); return; } void h.call<{ people: { id: string; name: string }[] }>('GET', `/office/people?q=${encodeURIComponent(q.trim())}&from=0`).then((r) => { if (q === seek) { found = r.people.slice(0, 8); h.paint(); } }, (e: unknown) => h.tell(h.trouble(e))); }, 300); }

  /* Parts of a form. What was typed is kept in `f`, so painting again loses nothing. */
  const v = (k: string, or = ''): string => f[k] ?? or;
  const box = (label: string, k: string, more = '', type = 'text'): string => `<label class="field">${label}<input name="${k}" data-k="cf-${k}" type="${type}" autocomplete="off" value="${esc(v(k))}"${more}></label>`;
  const num = (label: string, k: string, least: number, most: number): string => box(label, k, ` inputmode="numeric" min="${least}" max="${most}" step="1" required`, 'number');
  const text = (label: string, k: string, most: number, more = ''): string => `<label class="field">${label}<textarea name="${k}" data-k="cf-${k}" rows="5" maxlength="${most}"${more}>${esc(v(k))}</textarea></label>`;
  const choose = (label: string, k: string, list: Readonly<Record<string, string>>): string => `<label class="field">${label}<select name="${k}" data-k="cf-${k}">${Object.entries(list).map(([x, name]) => `<option value="${x}"${x === v(k) ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
  const GOODS = Object.fromEntries(GIVABLE.map((g) => [g, good$(g as GoodId).name]).sort((a, b) => a[1]!.localeCompare(b[1]!, 'th'))), MEDALS = { '': 'ไม่มี', ...Object.fromEntries(Object.entries(BADGES).map(([k, b]) => [k, b.name])) };
  const finder = (act: string): string => `<label class="field find">หาชื่อบัญชี<input type="text" data-k="club-seek" data-find="club" value="${esc(seek)}" autocomplete="off"></label>${found.length ? `<ul class="picks">${found.map((p) => `<li><button type="button" class="btn" data-club-do="${act}" data-id="${p.id}" data-name="${esc(p.name)}" data-k="cp-${p.id}">${esc(p.name)}</button></li>`).join('')}</ul>` : seek ? '<p class="hint flat">ไม่มีชื่อนี้</p>' : ''}`;
  const wares = (): string => `<h3 class="part">ของที่ให้</h3><div class="two">${num(`เปลือกหอย ไม่เกิน ${n$(LONG.give)}`, 'shells', 0, LONG.give)}${choose('เหรียญ', 'badge', MEDALS)}</div>
<ul class="wares">${goods.map((g, i) => `<li>${shot(g)}<b>${esc(good$(g as GoodId).name)}</b><button type="button" class="text" data-club-do="less" data-n="${i}" aria-label="เอา${esc(good$(g as GoodId).name)}ออก">เอาออก</button></li>`).join('')}</ul>${goods.length < LONG.goods ? `<label class="field">เพิ่มของ เสื้อผ้า หรือเฟอร์นิเจอร์<select data-club-more data-k="cf-more"><option value="">เลือก</option>${Object.entries(GOODS as Record<string, string>).map(([g, name]) => `<option value="${g}">${esc(name)}</option>`).join('')}</select></label>` : ''}`;
  const span = (): string => `<div class="two fromto">${box('เริ่ม เวลาไทย', 'starts', ' required', 'datetime-local')}${box('หมดเขต เวลาไทย', 'ends', ' required', 'datetime-local')}</div>`;
  const crowd = (): string => { const k = v('kind') as Kind; return `<h3 class="part">ให้ใคร</h3>${choose('กลุ่ม', 'kind', KINDS)}${k === 'new' || k === 'old' ? num('นับที่กี่วันก่อนเวลาเริ่ม', 'a', 0, 3650) : k === 'group' ? `<div class="two">${num('โฟกัสมาแล้วอย่างน้อยกี่รอบ', 'a', 0, 100_000)}${num('มาในกี่วันล่าสุด ใส่ 0 ถ้าไม่นับ', 'b', 0, 3650)}</div>` : k === 'beta' ? '<p class="hint flat">บัญชีที่เปิดของทดลองไว้ หรือลงชื่อช่วยลองแอป</p>' : k === 'ids' ? `<ul class="picks">${ids.map((p) => `<li><button type="button" class="btn" data-club-do="unpick" data-id="${p.id}" aria-label="เอา${esc(p.name)}ออก">${esc(p.name)} ${icon('close')}</button></li>`).join('')}</ul>${finder('pick')}` : '<p class="hint flat">ทุกบัญชีที่มีอยู่ และบัญชีที่สมัครก่อนหมดเขต</p>'}`; };
  const foot = (go: string): string => `${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}<div class="row"><button class="btn" type="button" data-club-do="back">ยกเลิก</button><button class="btn main" type="submit"${busy ? ' aria-busy="true"' : ''}>${go}</button></div>`;
  function codeForm(): string {
    return `<form class="written" data-club-form><h2>โค้ดใหม่</h2>${box('ชื่อที่ผู้เล่นเห็นในประวัติ', 'name', ` required maxlength="${LONG.name}"`)}${choose('แบบ', 'type', { one: 'โค้ดเดียว ใช้ได้หลายคน', many: 'โค้ดส่วนตัว สุ่มให้หลายใบ' })}
${v('type') === 'many' ? num(`กี่ใบ ไม่เกิน ${LONG.codes}`, 'count', 1, LONG.codes) : box('โค้ด ตัวอักษรหรือตัวเลขอย่างน้อย 4 ตัว', 'code', ' required minlength="4" maxlength="32" autocapitalize="characters"')}
<div class="two">${num(v('type') === 'many' ? 'แต่ละใบใช้ได้กี่ครั้ง' : 'ใช้ได้ทั้งหมดกี่ครั้ง', 'most', 1, 1_000_000)}${num('บัญชีละกี่ครั้ง', 'each', 1, 100)}</div>${wares()}<h3 class="part">เมื่อไร</h3>${span()}${crowd()}${foot('ดูตัวอย่างก่อน')}</form>`;
  }
  function mailForm(): string {
    return `<form class="written" data-club-form><h2>จดหมายใหม่</h2>${box('หัวข้อ', 'title', ` required maxlength="${LONG.title}"`)}${text('ข้อความ', 'body', LONG.text, ' required')}<div class="drawn"><span id="drawn">${artOf(ARTS[isArt(v('art')) ? (v('art') as Art) : 'letter'])}</span>${choose('รูป', 'art', ART_NAMES)}</div>
<details class="en"${v('en-title') ? ' open' : ''}><summary>ภาษาอังกฤษ ไม่ใส่ก็ได้</summary>${box('หัวข้อ', 'en-title', ` lang="en" maxlength="${LONG.title}"`)}${text('ข้อความ', 'en-body', LONG.text, ' lang="en"')}</details>${wares()}<h3 class="part">เมื่อไร</h3>${span()}<p class="hint">ตั้งเวลาเริ่มล่วงหน้าได้ จดหมายจะไปถึงเองเมื่อถึงเวลา</p>${crowd()}${foot('ดูตัวอย่างก่อน')}</form>`;
  }
  function eventForm(): string {
    return `<form class="written" data-club-form><h2>${club().events.some((e) => e.id === form!.id) ? 'แก้กิจกรรม' : 'กิจกรรมใหม่'}</h2>${box('ชื่อ', 'title', ` required maxlength="${LONG.title}"`)}${text('คำชวน', 'body', LONG.body, ' required')}<div class="two">${box('วันแรก', 'from', ' required', 'date')}${box('วันสุดท้าย', 'to', ' required', 'date')}</div><p class="hint">นับตามเวลาไทย ยาวได้ไม่เกิน ${LONG.days} วัน รับรางวัลได้อีก 2 วันหลังจบ</p>
<h3 class="part">ภารกิจ</h3>${[0, 1, 2, 3].map((i) => `<div class="aim">${choose(`ข้อ ${i + 1}`, `what${i}`, { '': 'ไม่ใช้', ...COUNT_NAMES })}${v(`what${i}`) ? `${num('ให้ครบ', `need${i}`, 1, 9999)}${num('ได้', `pay${i}`, 0, 500)}` : ''}</div>`).join('')}
<h3 class="part">เมื่อครบทุกข้อ</h3><div class="two">${num('เปลือกหอยเพิ่ม', 'pay', 0, 1000)}${choose('เหรียญ', 'badge', MEDALS)}</div>${choose('ของแต่ง', 'good', { '': 'ไม่มี', ...GOODS })}
<details class="en"${v('en-title') ? ' open' : ''}><summary>ภาษาอังกฤษ ไม่ใส่ก็ได้</summary>${box('ชื่อ', 'en-title', ` lang="en" maxlength="${LONG.title}"`)}${text('คำชวน', 'en-body', LONG.body, ' lang="en"')}</details>
${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}<div class="row">${club().events.some((e) => e.id === form!.id) ? `<button class="btn" type="button" data-club-do="erase">${sure === 'erase' ? 'แน่ใจ ลบเลย' : 'ลบ'}</button>` : ''}<button class="btn" type="button" data-club-do="back">ยกเลิก</button><button class="btn main" type="submit">เก็บ</button></div></form>`;
  }
  /** What it will look like and whom it reaches, before anything goes out. */
  function preview(): string {
    const { n, names, body: b } = look!, g = { shells: Number(b.shells), goods, badge: v('badge') }, k = v('kind') as Kind, mail = form!.what === 'mail', most = mail ? n : Math.min(n * Number(b.each), Number(b.most) * Number(b.count ?? 1));
    return `<div class="written"><h2>ตรวจก่อน${mail ? 'ส่ง' : 'สร้าง'}</h2>${mail ? `<article class="letter fromus"><span class="stamp">${artOf(ARTS[isArt(v('art')) ? (v('art') as Art) : 'letter'])}</span><time>${DAYS.format(Number(b.starts))}</time><h3>${esc(v('title'))}</h3>${v('body').split('\n').filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join('')}<footer>จากทีม Focus Island</footer></article>` : `<p class="bigcode">${v('type') === 'many' ? `${n$(Number(b.count))} ใบ สุ่มให้ตอนสร้าง` : esc(v('code').toUpperCase().replace(/[^A-Z0-9]/g, ''))}</p>`}
<dl class="deal"><div><dt>ให้</dt><dd>${inside(g)}</dd></div><div><dt>ถึง</dt><dd>${whom(k, Number(v('a', '0')), Number(v('b', '0')))} ตอนนี้ ${n$(n)} บัญชี${names.length ? `<small>${names.map(esc).join(' · ')}${n > names.length ? ' และอื่นๆ' : ''}</small>` : ''}</dd></div><div><dt>เวลา</dt><dd>${WHEN.format(Number(b.starts))} ถึง ${WHEN.format(Number(b.ends))}</dd></div>${mail ? '' : `<div><dt>จำกัด</dt><dd>${n$(Number(b.most))} ครั้ง${v('type') === 'many' ? 'ต่อใบ' : ''} บัญชีละ ${n$(Number(b.each))}</dd></div>`}<div><dt>แจกรวมมากสุด</dt><dd>${n$(most * g.shells)} เปลือกหอย</dd></div></dl>
${n ? '' : '<p class="wrong">ตอนนี้ยังไม่มีบัญชีที่ตรงเงื่อนไข</p>'}${k === 'all' ? `<label class="tickbox"><input type="checkbox" data-club-all${sure === 'all' ? ' checked' : ''}><span>ให้ทุกบัญชี ${n$(n)} บัญชี ตามนี้<small>ของที่รับไปแล้วเรียกคืนไม่ได้</small></span></label>` : ''}${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}
<div class="row"><button class="btn" type="button" data-club-do="edit">กลับไปแก้</button><button class="btn main" type="button" data-club-do="send"${k === 'all' && sure !== 'all' ? ' disabled' : ''}${busy ? ' aria-busy="true"' : ''}>${mail ? (Number(b.starts) > Date.now() + 60_000 ? 'ตั้งเวลาส่ง' : 'ส่งเลย') : 'สร้างโค้ด'}</button></div></div>`;
  }
  const made = (): string => `<div class="written"><h2>สร้าง “${esc(done!.name)}” แล้ว</h2><p class="hint flat">${done!.codes.length > 1 ? 'แต่ละใบให้คนละคน คัดลอกหรือโหลดเป็นตารางได้ และกลับมาดูทีหลังได้' : 'ส่งโค้ดนี้ให้ผู้เล่นได้เลย'}</p><ul class="codelist">${done!.codes.map((c) => `<li><code>${esc(c)}</code></li>`).join('')}</ul><div class="row"><button class="btn" type="button" data-club-do="copy">คัดลอก</button><button class="btn" type="button" data-club-do="codes-csv">โหลดเป็นตาราง</button><button class="btn main" type="button" data-club-do="back">เสร็จแล้ว</button></div></div>`;

  /* The six pages. */
  function summary(): string {
    const on = club().on, max = Math.max(1, ...(sums?.days ?? []).map((d) => d.shells));
    return `<p class="hint flat">ทุกส่วนปิดอยู่จนกว่าจะเปิดเอง เปิดหรือปิดแล้วกดขึ้นเว็บด้านล่าง ผู้เล่นจะเห็นภายใน 1 ชั่วโมง ของที่รับไปแล้วไม่หาย</p>${PARTS.map((p) => `<button class="switch" type="button" role="switch" aria-checked="${on.includes(p)}" data-k="cl-${p}" data-club-part="${p}"><span>${PART_NAMES[p][0]}<small>${PART_NAMES[p][1]}</small></span><i class="flip"></i></button>`).join('')}
<h2 class="part">แจกไปแล้ว</h2>${!sums ? '<p class="empty">กำลังโหลด</p>' : sums.sums.length ? `<ul class="given">${sums.sums.map((s) => `<li><span>${SOURCE_NAMES[s.source]}</span><b>${n$(s.shells)}</b><small>${n$(s.n)} ครั้ง ${n$(s.who)} บัญชี</small></li>`).join('')}</ul><h2 class="part">14 วันล่าสุด</h2><ul class="given bars">${[...sums.days].reverse().map((d) => `<li><span>${DAYS.format(new Date(`${d.day}T12:00:00+07:00`))}</span><i style="--p:${d.shells / max}"></i><b>${n$(d.shells)}</b><small>${n$(d.who)} บัญชี</small></li>`).join('')}</ul>` : '<p class="empty">ยังไม่มีใครได้รับอะไร</p>'}`;
  }
  const shut = (p: ClubPart): string => (open(p) ? '' : `<p class="hint flat">${PART_NAMES[p][0]}ปิดอยู่ ${club().on.includes(p) ? 'กดขึ้นเว็บก่อนจึงจะใช้ได้' : 'เปิดที่หน้าภาพรวมแล้วกดขึ้นเว็บก่อน'}</p>`);
  const phase = (x: { starts: number; ends: number; off: number }): string => (x.off ? 'หยุดไว้' : Date.now() < x.starts ? 'รอถึงเวลา' : Date.now() > x.ends ? 'หมดเขต' : 'ใช้ได้อยู่');
  const row = (head: string, state: string, small: string, acts: string, off: boolean): string => `<li class="${off ? 'off' : ''}"><span class="name"><b>${head}</b><small>${state} · ${small}</small></span>${acts}</li>`;
  const stop = (what: 'code' | 'mail', id: string, off: number, ends: number): string => (ends < Date.now() ? '' : `<button class="text" type="button" data-club-do="stop" data-what="${what}" data-id="${id}" data-off="${off ? '' : '1'}" data-k="st-${id}">${off ? 'ใช้ต่อ' : sure === `stop ${id}` ? 'แน่ใจ หยุดเลย' : 'หยุด'}</button>`);
  const codes = (): string => `${shut('codes')}<button class="btn wide" type="button" data-club-do="new-code" data-k="new-code"${open('codes') ? '' : ' disabled'}>${icon('plus')}สร้างโค้ด</button>${!sums ? '<p class="empty">กำลังโหลด</p>' : sums.codes.length ? `<ul class="fests">${sums.codes.map((c) => row(`${esc(c.name)} ${c.codes === 1 ? `<code>${esc(c.code)}</code>` : `<small>${n$(c.codes)} ใบ</small>`}`, phase(c), `ใช้ไป ${n$(c.used)} จาก ${n$(c.most)} · ${inside({ ...c, goods: listed(c.goods) })} · ${whom(c.kind, c.a, c.b)} · ถึง ${WHEN.format(c.ends)} · โดย ${esc(c.giver ?? 'บัญชีที่ลบแล้ว')}`, `${c.codes > 1 ? `<button class="text" type="button" data-club-do="lot" data-id="${c.lot}" data-name="${esc(c.name)}">ดูโค้ด</button>` : ''}${stop('code', c.lot, c.off, c.ends)}`, !!c.off || c.ends < Date.now())).join('')}</ul>` : '<p class="empty">ยังไม่มีโค้ด</p>'}`;
  const mails = (): string => `${shut('mail')}<button class="btn wide" type="button" data-club-do="new-mail" data-k="new-mail"${open('mail') ? '' : ' disabled'}>${icon('plus')}เขียนจดหมาย</button>${!sums ? '<p class="empty">กำลังโหลด</p>' : sums.mail.length ? `<ul class="fests">${sums.mail.map((m) => row(esc(m.title), phase(m), `อ่าน ${n$(m.read)} รับ ${n$(m.got)} · ${inside({ ...m, goods: listed(m.goods) })} · ${whom(m.kind, m.a, m.b)} · ${WHEN.format(m.starts)} ถึง ${WHEN.format(m.ends)} · โดย ${esc(m.giver ?? 'บัญชีที่ลบแล้ว')}`, stop('mail', m.id, m.off, m.ends), !!m.off || m.ends < Date.now())).join('')}</ul>` : '<p class="empty">ยังไม่มีจดหมาย</p>'}`;
  const fests = (): string => { const all = club().events, today = dayOf(Date.now()); return `<p class="hint flat">กิจกรรมขึ้นเมื่อเปิดส่วนกิจกรรมเทศกาล เปิดสวิตช์ของกิจกรรมนั้น และถึงวัน ที่ยังไม่ถึงวันจะอยู่ในปฏิทินของผู้เล่น</p>${all.length ? `<ul class="fests">${[...all].sort((a, b) => a.from.localeCompare(b.from)).map((e) => `<li class="${e.on ? '' : 'off'}">${e.good ? shot(e.good) : artOf('present')}<span class="name"><b>${esc(e.title)}</b><small>${e.to < today ? 'จบแล้ว' : e.from > today ? 'รอถึงวัน' : 'อยู่ในช่วงนี้'} · ${e.from} ถึง ${e.to} · ${e.aims.map((a) => `${COUNT_NAMES[a.what]} ${n$(a.need)}`).join(' · ')}</small></span><button class="text" type="button" data-club-do="event" data-id="${e.id}" data-k="ev-${e.id}">แก้</button><button class="switch bare" type="button" role="switch" aria-checked="${e.on}" aria-label="เปิด${esc(e.title)}" data-club-event="${e.id}" data-k="es-${e.id}"><i class="flip"></i></button></li>`).join('')}</ul>` : '<p class="empty">ยังไม่มีกิจกรรม</p>'}
${all.length < LONG.events ? `<h2 class="part">เริ่มจากแบบ</h2><div class="picks">${TEMPLATES.map((t, i) => `<button class="btn" type="button" data-club-do="template" data-n="${i}" data-k="tp-${i}">${t.title}</button>`).join('')}<button class="btn" type="button" data-club-do="event" data-id="" data-k="tp-new">${icon('plus')}เขียนเอง</button></div><p class="hint">แบบสำเร็จรูปปิดไว้ก่อนเสมอ แก้วันที่และรางวัลได้ก่อนเปิด</p>` : ''}`; };
  const rates = (): string => `<p class="hint flat">รางวัลเสริมทั้งหมดปรับได้ที่นี่ ค่าโฟกัส 1 นาทีและรางวัลเดิมไม่ได้อยู่ในหน้านี้ ที่ทำครบและรับไปแล้วไม่เปลี่ยน</p>${GROUPS.map(([name, all]) => `<h2 class="part">${name}</h2><ul class="goods plain">${all.map((r) => { const [is, least, most] = rangeOf(r), now = rate(club(), r); return `<li class="${now !== is ? 'moved' : ''}"><b>${RATE_NAMES[r]}</b><input type="number" inputmode="numeric" min="${least}" max="${most}" step="1" value="${now}" data-club-rate="${r}" data-k="ra-${r}" aria-label="${RATE_NAMES[r]}">${now !== is ? `<button class="text" type="button" data-club-do="rate" data-id="${r}">กลับเป็น ${n$(is)}</button>` : ''}</li>`; }).join('')}</ul>`).join('')}`;
  function history(): string {
    return `${who ? `<div class="person"><h2>${esc(who.name)}</h2><dl class="deal"><div><dt>มีอยู่</dt><dd>${n$(who.left)}</dd></div><div><dt>ได้ทั้งหมด</dt><dd>${n$(who.earned)} จาก Shell Club ${n$(who.club)}</dd></div><div><dt>ใช้ไป</dt><dd>${n$(who.spent)}</dd></div></dl><div class="acts"><button class="btn" type="button" data-club-do="gift" data-id="${who.id}" data-name="${esc(who.name)}"${open('mail') ? '' : ' disabled'}>ส่งของขวัญให้บัญชีนี้</button><button class="btn" type="button" data-club-do="everyone">ดูทุกบัญชี</button></div></div>` : finder('person')}
<div class="sift"><label class="field">ที่มา<select data-club-source data-k="cs">${['', ...SOURCES].map((s) => `<option value="${s}"${s === source ? ' selected' : ''}>${s ? SOURCE_NAMES[s as Source] : 'ทั้งหมด'}</option>`).join('')}</select></label></div>
${!book ? '<p class="empty">กำลังโหลด</p>' : book.lines.length ? `<button class="btn wide" type="button" data-club-do="csv"${busy ? ' aria-busy="true"' : ''}>โหลดเป็นตาราง</button><ol class="logbook">${book.lines.map((l) => `<li><time>${WHEN.format(l.at)}</time><b>${esc(l.name)}</b><p>${SOURCE_NAMES[l.source]}${l.giver ? ` “${esc(l.giver)}”` : ''} · ${inside({ ...l, goods: listed(l.goods) })}</p></li>`).join('')}</ol>${book.more ? '<button class="btn wide" type="button" data-club-do="older">ดูต่อ</button>' : ''}` : '<p class="empty">ยังไม่มีรายการ</p>'}`;
  }

  const begin = (what: NonNullable<typeof form>['what'], id = '', to?: { id: string; name: string }): void => {
    form = { what, id }; wrong = sure = seek = ''; goods = []; ids = to ? [to] : []; found = []; look = undefined; done = undefined;
    f = { shells: '0', badge: '', kind: to ? 'ids' : 'all', a: '30', b: '0', type: 'one', count: '10', most: '100', each: '1', art: 'gift', pay: '30', starts: local(Date.now()), ends: local(Date.now() + 14 * 86_400_000) };
    scrollTo({ top: 0 });
  };
  const fill = (e: { title: string; body: string; en?: { title: string; body: string } | undefined; from: string; to: string; aims: readonly { what: Count; need: number; pay: number }[]; pay: number; good: string; badge: string }): void => { f = { title: e.title, body: e.body, 'en-title': e.en?.title ?? '', 'en-body': e.en?.body ?? '', from: e.from, to: e.to, pay: String(e.pay), good: e.good, badge: e.badge }; e.aims.forEach((a, i) => { Object.assign(f, { [`what${i}`]: a.what, [`need${i}`]: String(a.need), [`pay${i}`]: String(a.pay) }); }); };
  const random = (n: number): string => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
  const WHY: Record<string, string> = { taken: 'มีโค้ดนี้อยู่แล้ว ลองชื่ออื่น', sure: 'จำนวนบัญชีเปลี่ยนไประหว่างนี้ กลับไปแก้แล้วดูตัวอย่างใหม่', closed: 'ส่วนนี้ยังปิดอยู่ เปิดแล้วกดขึ้นเว็บก่อน', empty: 'ยังไม่ได้ใส่ของที่ให้', time: 'เช็กเวลาเริ่มกับหมดเขตอีกครั้ง', ids: 'เลือกบัญชีก่อน', words: 'ใส่หัวข้อกับข้อความก่อน', name: 'ใส่ชื่อโค้ดก่อน', code: 'โค้ดต้องมีตัวอักษรหรือตัวเลขอย่างน้อย 4 ตัว', most: 'เช็กจำนวนครั้งอีกครั้ง', shells: `เปลือกหอยเป็นเลขเต็ม 0 ถึง ${n$(LONG.give)}` };
  const oops = (e: unknown): string => WHY[h.why(e)] ?? h.trouble(e);

  function submitEvent(): void {
    const id = form!.id || `e${random(5)}`, old = club().events.find((e) => e.id === id), aims = [0, 1, 2, 3].flatMap((i) => (v(`what${i}`) ? [{ what: v(`what${i}`), need: Number(v(`need${i}`)), pay: Number(v(`pay${i}`, '0')) }] : [])), en = v('en-title').trim() || v('en-body').trim() ? { title: v('en-title'), body: v('en-body') } : undefined;
    if (v('to') < v('from')) wrong = 'วันสุดท้ายอยู่ก่อนวันแรก'; else if (!aims.length) wrong = 'ใส่ภารกิจอย่างน้อย 1 ข้อ'; else if (new Set(aims.map((a) => a.what)).size < aims.length) wrong = 'ภารกิจแต่ละข้อต้องนับคนละอย่าง'; else if (en && !(en.title.trim() && en.body.trim())) wrong = 'ภาษาอังกฤษต้องใส่ทั้งสองช่อง หรือเว้นไว้ทั้งคู่'; else wrong = '';
    if (wrong) { h.paint(); return; }
    const one = { id, on: old?.on ?? false, from: v('from'), to: v('to'), title: v('title'), body: v('body'), en, aims, pay: Number(v('pay', '0')), good: v('good'), badge: v('badge') }, next = readClub({ ...club(), events: old ? club().events.map((e) => (e.id === id ? one : e)) : [...club().events, one] });
    if (!next.events.some((e) => e.id === id)) { wrong = `เช็กวันที่และตัวเลขอีกครั้ง กิจกรรมยาวได้ไม่เกิน ${LONG.days} วัน`; h.paint(); return; }
    form = undefined; h.change({ club: next }); h.tell(old ? 'เก็บแล้ว กดขึ้นเว็บเพื่อใช้จริง' : 'เก็บแล้วและยังปิดอยู่ เปิดสวิตช์แล้วกดขึ้นเว็บเมื่อพร้อม');
  }
  async function check(): Promise<void> {
    if (busy) return;
    const k = v('kind') as Kind, starts = moment(v('starts')), stops = moment(v('ends')), many = v('type') === 'many', mail = form!.what === 'mail', en = v('en-title').trim() || v('en-body').trim();
    wrong = !(stops > starts && stops > Date.now()) ? WHY.time! : k === 'ids' && !ids.length ? WHY.ids! : !mail && !Number(v('shells')) && !goods.length && !v('badge') ? WHY.empty! : mail && en && !(v('en-title').trim() && v('en-body').trim()) ? 'ภาษาอังกฤษต้องใส่ทั้งสองช่อง หรือเว้นไว้ทั้งคู่' : '';
    if (wrong) { h.paint(); return; }
    const to = { kind: k, a: Number(v('a', '0')), b: Number(v('b', '0')), ids: ids.map((x) => x.id) }, body = { shells: Number(v('shells')), goods, badge: v('badge'), starts, ends: stops, for: to, ...(mail ? { id: random(12), title: v('title'), body: v('body'), art: v('art'), ...(en && { en: { title: v('en-title'), body: v('en-body') } }) } : { name: v('name'), code: many ? '' : v('code'), count: many ? Number(v('count')) : 1, most: Number(v('most')), each: Number(v('each')) }) };
    busy = true; h.paint();
    try { look = { ...(await h.call<{ n: number; names: string[] }>('POST', '/office/club/count', { for: to, starts })), body }; sure = ''; scrollTo({ top: 0 }); } catch (e) { wrong = oops(e); } finally { busy = false; h.paint(); }
  }
  async function send(): Promise<void> {
    if (busy || !look) return;
    busy = true; wrong = ''; h.paint();
    try {
      const body = { ...look.body, sure: look.n };
      if (form!.what === 'mail') { await h.call('POST', '/office/club/mail', body); h.tell(Number(look.body.starts) > Date.now() ? 'ตั้งเวลาส่งแล้ว' : 'ส่งแล้ว ผู้เล่นจะเห็นเมื่อเปิดเกาะ'); form = undefined; }
      else { const r = await h.call<{ lot: string; codes: string[] }>('POST', '/office/club/code', body); done = { ...r, name: v('name') }; }
      look = undefined; sure = ''; sums = undefined; h.again(); scrollTo({ top: 0 });
    } catch (e) { wrong = oops(e); } finally { busy = false; h.paint(); }
  }
  async function csv(): Promise<void> {
    if (busy) return;
    busy = true; h.paint();
    try {
      while (book?.more) { const n = book.lines.length; await lines(true); if (!book || book.lines.length === n) break; }
      table('shell-club', ['time', 'account', 'account_id', 'source', 'reference', 'about_and_giver', 'shells', 'items', 'badge'], (book?.lines ?? []).map((l) => [new Date(l.at).toISOString(), l.name, l.user, l.source, `${l.ref}/${l.key}`, l.giver ?? '', l.shells, listed(l.goods).map((g) => good$(g as GoodId).name).join(' + '), l.badge ? BADGES[l.badge as Badge]?.name ?? l.badge : '']));
    } finally { busy = false; h.paint(); }
  }
  return {
    get writing() { return !!form; },
    close() { form = undefined; look = undefined; done = undefined; wrong = sure = ''; },
    need() { if (!sums && !late) void load(); if (view === 'book' && !book && !asked) void lines(); },
    view() {
      if (form) return done ? made() : look ? preview() : form.what === 'code' ? codeForm() : form.what === 'mail' ? mailForm() : eventForm();
      const pages: Record<View, () => string> = { sum: summary, codes, mail: mails, fests, rates, book: history };
      return `<div class="pick clubs" role="group" aria-label="ส่วนของ Shell Club">${(Object.keys(VIEWS) as View[]).map((k) => `<button type="button" data-k="cv-${k}" data-club-view="${k}" aria-pressed="${k === view}">${VIEWS[k]}</button>`).join('')}</div>${pages[view]()}`;
    },
    submit(el) { if (!form || !('clubForm' in el.dataset)) return; for (const [k, x] of new FormData(el)) f[k] = String(x); if (form.what === 'event') submitEvent(); else void check(); },
    input(x) { if (x.dataset.find === 'club') search(x.value); else if (form && x.name) f[x.name] = x.value; },
    change(x) {
      const d = x.dataset;
      if (d.clubRate) { const r = d.clubRate as Rate, [is, least, most] = rangeOf(r), n = Number(x.value); if (Number.isInteger(n) && n >= least && n <= most) { const { [r]: _, ...rest } = club().rates; set({ rates: n === is ? rest : { ...rest, [r]: n } }); } else { x.value = String(rate(club(), r)); h.tell(`ใส่เลขเต็ม ${n$(least)} ถึง ${n$(most)}`); } }
      else if ('clubSource' in d) { source = x.value; book = undefined; h.paint(); void lines(); }
      else if ('clubMore' in d) { if (x.value) goods = [...goods, x.value]; h.paint(); }
      else if ('clubAll' in d) { sure = (x as HTMLInputElement).checked ? 'all' : ''; h.paint(); }
      else if (form && x.name) { f[x.name] = x.value; if (x instanceof HTMLSelectElement) h.paint(); }
    },
    click(b) {
      const d = b.dataset, id = d.id ?? '', what = d.clubDo;
      if (d.clubView) { view = d.clubView as View; sure = ''; h.paint(); if (view === 'book') void lines(); }
      else if (d.clubPart) { const p = d.clubPart as ClubPart, on = club().on; set({ on: on.includes(p) ? on.filter((x) => x !== p) : [...on, p] }); }
      else if (d.clubEvent) set({ events: club().events.map((e): Event => (e.id === d.clubEvent ? { ...e, on: !e.on } : e)) });
      else if (what === 'rate') { const { [id as Rate]: _, ...rest } = club().rates; set({ rates: rest }); }
      else if (what === 'new-code') { begin('code'); h.paint(); } else if (what === 'new-mail') { begin('mail'); h.paint(); }
      else if (what === 'gift') { begin('mail', '', { id, name: d.name ?? '' }); h.paint(); }
      else if (what === 'event') { begin('event', id); const e = club().events.find((x) => x.id === id), t = dayOf(Date.now()); fill(e ?? { title: '', body: '', from: t, to: plus(t, 6), aims: [{ what: 'min', need: 100, pay: 20 }], pay: 30, good: '', badge: 'fest' }); h.paint(); }
      else if (what === 'template') {
        const t = TEMPLATES[Number(d.n)]!, today = dayOf(Date.now()), year = Number(today.slice(0, 4)), at = (y: number): [string, string] => (t.from ? [`${y}-${t.from}`, `${t.to < t.from ? y + 1 : y}-${t.to}`] : [plus(today, 7), plus(today, 13)]), [from, to] = [year - 1, year, year + 1].map(at).find((x) => x[1] >= today)!;
        begin('event'); fill({ title: t.title, body: t.body, en: { title: t.en[0], body: t.en[1] }, from, to, aims: t.aims.map(([w, need, pay]) => ({ what: w, need, pay })), pay: 30, good: t.good, badge: 'fest' }); h.paint();
      }
      else if (what === 'back') { form = undefined; look = undefined; done = undefined; wrong = sure = ''; h.paint(); }
      else if (what === 'edit') { look = undefined; wrong = sure = ''; h.paint(); }
      else if (what === 'send') void send();
      else if (what === 'less') { goods = goods.filter((_, i) => i !== Number(d.n)); h.paint(); }
      else if (what === 'pick') { if (!ids.some((x) => x.id === id) && ids.length < LONG.ids) ids = [...ids, { id, name: d.name ?? '' }]; seek = ''; found = []; h.paint(); }
      else if (what === 'unpick') { ids = ids.filter((x) => x.id !== id); h.paint(); }
      else if (what === 'erase') { if (sure !== 'erase') { sure = 'erase'; h.paint(); return; } const gone = form!.id; form = undefined; sure = ''; set({ events: club().events.filter((e) => e.id !== gone) }); }
      else if (what === 'stop') {
        if (d.off && sure !== `stop ${id}`) { sure = `stop ${id}`; h.paint(); return; }
        sure = ''; void h.call('POST', '/office/club/stop', { what: d.what, id, off: !!d.off }).then(() => { h.tell(d.off ? 'หยุดแล้ว คนที่รับไปแล้วยังมีของอยู่' : 'ใช้ต่อได้แล้ว'); h.again(); return load(); }, (e: unknown) => h.tell(oops(e)));
      }
      else if (what === 'lot') void h.call<{ codes: { code: string; used: number }[] }>('GET', `/office/club/codes?lot=${id}`).then((r) => { begin('code'); done = { lot: id, name: d.name ?? '', codes: r.codes.map((c) => c.code) }; h.paint(); }, (e: unknown) => h.tell(h.trouble(e)));
      else if (what === 'copy') void navigator.clipboard.writeText(done!.codes.join('\n')).then(() => h.tell('คัดลอกแล้ว'), () => h.tell('คัดลอกไม่ได้ กดค้างที่โค้ดแทน'));
      else if (what === 'codes-csv') table(`codes-${done!.lot}`, ['code'], done!.codes.map((c) => [c]));
      else if (what === 'person') void person(id);
      else if (what === 'everyone') { who = undefined; book = undefined; h.paint(); void lines(); }
      else if (what === 'older') void lines(true);
      else if (what === 'csv') void csv();
    },
  };
}
/** What someone gave or stopped, for the book of the office. */
export function toldClub(d: readonly unknown[]): string {
  const [act, name, shells, goods, count, kind, n] = d as [string, string, number, string[], number, string, number], it = `“${esc(String(name))}”`;
  if (act === 'stop' || act === 'go') return `${act === 'stop' ? 'หยุด' : 'ให้ใช้ต่อ'}${kind === 'mail' ? 'จดหมาย' : 'โค้ด'} ${it}`;
  return `${act === 'mail' ? 'ส่งจดหมาย' : count > 1 ? `สร้างโค้ด ${n$(Number(count))} ใบ` : 'สร้างโค้ด'} ${it} ${inside({ shells: Number(shells), goods: Array.isArray(goods) ? goods.filter(isGood) : [], badge: '' })} ให้${KINDS[kind as Kind] ?? ''} ${n$(Number(n))} บัญชี`;
}
