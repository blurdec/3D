/* The office: what changes on the site without a new version of it. Thai only, and only for those the server lets in. */
import '@fontsource/mitr/thai-400.css';
import '@fontsource/mitr/thai-500.css';
import '@fontsource/mitr/latin-400.css';
import '@fontsource/mitr/latin-500.css';
import './styles.css';
import './office.css';
import { LONG, PARTS as HEALTH, stateOf, type Health, type Part, type State } from './health';
import { share, sums, type Kind as Device, type Row, type Use, type Wait } from './tally';
import { cloth$, isCloth } from './clothes';
import economy from './economy.json';
import { good$, SHELVES, type GoodId, type Shelf } from './goods';
import file from './seasons.json';
import { BLANK, changes, costs, GIFTS, HATS, MOST, readSite, SWITCHES, type Change, type Made, type Moved, type Notice, type Site, type Switch } from './site';
import { dayKey, long } from './stats';
import { WHYS, type Kind, type Why } from './friends';
import { ENDS, FITS, PAGES as PLACES, STEPS, TOPICS, type Filed, type Step } from './feedback';
import { DOORS, readArticle, ROOM, shelve, TOPICS as SHELF, type Article, type Kept, type Topic, type Words } from './help';
import articles from '../help/articles.json';
import news_ from '../help/news.json';
import stops from '../help/road.json';
import { ABOUT as IDEA_ABOUT, ROOM as IDEA_ROOM, SORTS as IDEA_SORTS, STAGES, STEPS as IDEA_STEPS, type About, type Step as IdeaStep, type Tended } from './ideas';
import { along, ARTS, byDay, readStop, readUpdate, SORTS, type Art, type Stop, type Update } from './road';
import { artOf } from './ui/arts';
import { may, type Right, type Role } from './roles';
import { isTrial, TRIALS, type Reach, type Trial } from './trials';
import { PHONES, type Phone } from './waiting';
import { $, esc, icon, say, swap } from './ui/dom';
import { shot } from './ui/shots';
import { COVERS, FIT, readPost } from '../web/kept';
import { TAGS, type Post } from '../web/parts';
import blog from '../help/blog.json';
import { setupSeek } from '../web/desk';
import { PARTS as CLUB_PARTS, type ClubPart, type Rate } from './club';
import { PART_NAMES, RATE_NAMES, setupClubDesk, toldClub } from './office-club';

interface Fault { id: string; text: string; place: string; browser: string; first: number; last: number; count: number }
interface Note { id: number; at: number; what: string; name: string | null; detail: unknown }
interface Case { id: number; at: number; kind: Kind; why: Why; text: string; about: string; name: string; muted: number; times: number }
/** What the server leaves out is not for this role. */
interface Desk { reports?: Case[]; staff?: { id: string; name: string }[]; letters?: number; me: { id: string; name: string; role: Role }; site: Site; rev: number; numbers?: { people: { every: number; fresh: number; active: number }; days: { day: string; n: number; min: number; who: number }[]; groups: { every: number; active: number } }; faults?: Fault[]; book?: Note[] }
interface Person { id: string; name: string; created: number; role: string; shared: number; open: number; rounds: number; min: number; last: number | null; muted?: number }
class Failed extends Error { constructor(readonly status: number, readonly why: string) { super(why); } }

async function call<T>(method: 'GET' | 'PUT' | 'POST', path: string, body?: unknown): Promise<T> {
  const r = await fetch(`/api${path}`, method === 'GET' ? {} : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const said = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Failed(r.status, said.error ?? '');
  return said;
}

const TABS = { letters: 'ความเห็น', ideas: 'ไอเดีย', reports: 'รับแจ้ง', road: 'แผน', news: 'อัปเดต', blog: 'บล็อก', seo: 'ค้นเจอ', notices: 'ประกาศ', help: 'ช่วยเหลือ', club: 'Shell Club', fests: 'เทศกาล', prices: 'ราคา', numbers: 'ตัวเลข', app: 'แอป', care: 'ดูแล', people: 'ผู้ใช้', book: 'สมุดจด' } as const;
type Tab = keyof typeof TABS;
const FOR: Record<Tab, Right> = { letters: 'voice', ideas: 'voice', reports: 'voice', road: 'site', news: 'site', blog: 'site', seo: 'site', notices: 'site', help: 'site', club: 'gifts', fests: 'site', prices: 'site', numbers: 'care', app: 'people', care: 'care', people: 'people', book: 'book' };
const mine_ = (): Tab[] => (Object.keys(TABS) as Tab[]).filter((t) => may(data.me.role, FOR[t]));
const PARTS: Record<Switch, [string, string]> = { push: ['แจ้งเตือนตอนปิดเว็บ', 'ปิดแล้วไม่รับรอบใหม่ รอบที่ฝากไว้แล้วยังส่งจนครบ'], waiting: ['ลงชื่อรอแอป', 'ปิดแล้วลงชื่อใหม่ไม่ได้ คนที่ลงไว้ยังถอนชื่อได้'], ideas: ['กระดานไอเดีย', 'ปิดแล้วเขียนและโหวตไม่ได้ ของที่อยู่บนกระดานยังอ่านได้'], feedback: ['ตู้รับความเห็น', 'ปิดแล้วส่งเรื่องใหม่ไม่ได้ เรื่องที่ส่งไว้ยังเปิดอ่านได้'], login: ['ล็อกอิน', 'ปิดแล้วคนใหม่เข้าไม่ได้ คนที่เข้าอยู่ใช้ต่อได้'], groups: ['กลุ่มอ่านด้วยกัน', 'ปิดแล้วเห็นว่าปิดปรับปรุง ข้อมูลกลุ่มยังอยู่'], friends: ['เพื่อนกับไปรษณีย์', 'ปิดแล้วเพิ่มเพื่อน เยี่ยมเกาะ และส่งโปสการ์ดไม่ได้ ของเดิมไม่หาย'], cards: ['ลิงก์บัตรที่แชร์', 'ปิดแล้วลิงก์ทุกใบขึ้นว่าปิดปรับปรุง'] };
const ROLES: Record<string, string> = { '': 'ผู้ใช้', mod: 'ผู้ดูแลชุมชน', editor: 'คนดูแลเนื้อหา', owner: 'เจ้าของ' };
const FALLS: Record<string, string> = { heart: 'หัวใจ', petal: 'กลีบดอกไม้', leaf: 'ใบไม้', paper: 'กระดาษสี' };
const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }), SHORT = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }), TIME = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dateOf = (day: string): Date => new Date(`${day}T12:00:00`), days = (from: string, to: string): string => (from === to ? DAY.format(dateOf(from)) : `${DAY.format(dateOf(from))} – ${DAY.format(dateOf(to))}`);
const FESTS = file.festivals as Record<string, { on: boolean; name: string; say: string; gifts: string[]; hat: string; from?: string; to?: string; dates?: Record<string, string[]>; days?: number }>;
const PRICES: Record<string, number> = economy.prices;

const desk = $('desk'), tabs = $('tabs'), bar = $('bar'), told = $('said');
let data: Desk, draft: Site = BLANK, tab: Tab = 'letters', busy = false, sure = '', find = '', wrong = '', quiet = 0;
let editing: { what: 'notice' | 'made' | 'moved' | 'page' | 'post' | 'incident'; id: string } | undefined;
let people: { list: Person[]; more: boolean } | undefined, seek = '';

const today = (): string => dayKey(Date.now());
const edited = (): Change[] => changes(data.site, draft);
const random = (n: number, set: string): string => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => set[x % set.length]).join('');
function tell(text: string): void { clearTimeout(quiet); say(told, text); told.hidden = false; quiet = window.setTimeout(() => { told.hidden = true; }, 5000); }
const trouble = (e: unknown): string => (e instanceof Failed ? ({ 401: 'หมดเวลาล็อกอินแล้ว กลับไปล็อกอินที่เกาะแล้วเปิดหน้านี้ใหม่', 403: 'บัญชีนี้ทำสิ่งนี้ไม่ได้', 409: e.why === 'self' ? 'เปลี่ยนบทบาทของตัวเองไม่ได้ ให้เจ้าของอีกคนเปลี่ยนให้' : 'มีคนแก้ก่อนหน้าคุณ' } as Record<number, string>)[e.status] ?? 'เซิร์ฟเวอร์มีปัญหา ลองใหม่อีกครั้ง' : 'ต่ออินเทอร์เน็ตไม่ได้ ลองใหม่อีกครั้ง');

/* Notices: a cork board, and a slip of paper to write one. */
const state = (n: { from: string; to: string }): string => (today() < n.from ? 'รอถึงวัน' : today() > n.to ? 'หมดแล้ว' : 'ขึ้นอยู่');
const field = (label: string, name: string, value: string, most: number, more = ''): string => `<label class="field">${label}<input name="${name}" data-k="${name}" type="text" maxlength="${most}" autocomplete="off" value="${esc(value)}"${more}></label>`;
const date = (label: string, name: string, value: string): string => `<label class="field">${label}<input name="${name}" data-k="${name}" type="date" required value="${value}"></label>`;
const english = (w: { title: string; body: string } | undefined, first: string, second: string): string => `<details class="en"${w ? ' open' : ''}><summary>ภาษาอังกฤษ ไม่ใส่ก็ได้</summary>${field(first, 'en-title', w?.title ?? '', MOST.title, ' lang="en"')}${field(second, 'en-body', w?.body ?? '', MOST.body, ' lang="en"')}</details>`;
const ends = (fresh: boolean): string => `${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}<div class="row">${fresh ? '' : `<button class="btn" type="button" data-act="drop">${sure === 'drop' ? 'แน่ใจ ลบเลย' : 'ลบ'}</button>`}<button class="btn" type="button" data-act="back">ยกเลิก</button><button class="btn main" type="submit">เก็บ</button></div>`;
function notices(): string {
  if (editing?.what === 'notice') {
    const n = draft.notices.find((x) => x.id === editing!.id);
    return `<form class="written"><h2>${n ? 'แก้ประกาศ' : 'ประกาศใหม่'}</h2>${field('หัวข้อ', 'title', n?.title ?? '', MOST.title, ' required')}<label class="field">ข้อความ<textarea name="body" data-k="body" rows="3" maxlength="${MOST.body}" required>${esc(n?.body ?? '')}</textarea></label>
<div class="two">${date('ขึ้นวันที่', 'from', n?.from ?? today())}${date('ถึงวันที่', 'to', n?.to ?? today())}</div>
<label class="tickbox"><input type="checkbox" name="loud"${n?.loud ? ' checked' : ''}><span>เด้งบอกทุกคนหนึ่งครั้งตอนเปิดเว็บ<small>ไม่ติ๊กก็ยังอ่านได้ที่กระดานในศาลากลาง</small></span></label>
${english(n?.en, 'หัวข้อ', 'ข้อความ')}${ends(!n)}</form>`;
  }
  const all = [...draft.notices].sort((a, b) => b.from.localeCompare(a.from));
  return `<ul class="pins cork">${all.map((n) => `<li><button type="button" data-k="n-${n.id}" data-edit="notice" data-id="${n.id}"><b>${esc(n.title)}</b><small>${esc(n.body)}</small><em class="${state(n) === 'ขึ้นอยู่' ? 'on' : ''}">${state(n)} · ${days(n.from, n.to)}${n.loud ? ' · เด้งบอก' : ''}</em></button></li>`).join('')}${all.length < MOST.notices ? `<li class="add"><button type="button" data-k="n-new" data-edit="notice" data-id="">${icon('plus')}เขียนประกาศ</button></li>` : ''}</ul>${all.length ? '' : '<p class="empty">ยังไม่มีประกาศ</p>'}`;
}

/* Festivals: the ones in the file can be moved or left out, and new ones are made from what festivals give already. */
const md = (day: string): string => SHORT.format(dateOf(`2027-${day}`));
function when(id: string): string {
  const f = FESTS[id]!, m = draft.moved[id], year = today().slice(0, 4);
  if (f.days) return `${f.days} วันจากวันเกิดของแต่ละคน`;
  if (f.dates) { const all = { ...f.dates, ...m?.dates } as Record<string, readonly string[]>, y = Object.keys(all).sort().find((x) => `${x}-${all[x]![1]}` >= today()); return y ? `${days(`${y}-${all[y]![0]}`, `${y}-${all[y]![1]}`)}` : `ยังไม่มีวันของปี ${Number(year) + 543} เป็นต้นไป`; }
  return `${md(m?.from ?? f.from!)} – ${md(m?.to ?? f.to!)} ทุกปี`;
}
const line = (id: string, name: string, at: string, gifts: readonly string[], on: boolean, what: 'made' | 'moved', fixed: boolean): string => `<li class="${on ? '' : 'off'}"><span class="gifts">${gifts.slice(0, 3).map((g) => shot(g)).join('')}</span><span class="name"><b>${esc(name)}</b><small>${at}</small></span>${fixed ? '' : `<button class="text" type="button" data-k="f-${id}" data-edit="${what}" data-id="${id}">แก้</button>`}<button class="switch bare" type="button" role="switch" aria-checked="${on}" aria-label="เปิดเทศกาล${esc(name)}" data-k="s-${id}" data-fest="${id}"><i class="flip"></i></button></li>`;
function fests(): string {
  if (editing?.what === 'moved') {
    const id = editing.id, f = FESTS[id]!, m = draft.moved[id], year = today().slice(0, 4), all = { ...f.dates, ...m?.dates } as Record<string, readonly string[]>;
    const y = f.dates ? Object.keys(all).sort().find((x) => `${x}-${all[x]![1]}` >= today()) ?? year : year, [from, to] = f.dates ? all[y] ?? ['01-01', '01-01'] : [m?.from ?? f.from!, m?.to ?? f.to!];
    return `<form class="written"><h2>${f.name}</h2><p class="hint flat">${f.dates ? 'เทศกาลนี้วันไม่ตรงกันทุกปี วันที่ใส่ใช้กับปีนั้นปีเดียว' : 'ใช้แค่วันกับเดือน และเป็นแบบนี้ทุกปี'}</p><div class="two">${date('เริ่มวันที่', 'from', `${y}-${from}`)}${date('ถึงวันที่', 'to', `${from! > to! ? Number(y) + 1 : y}-${to}`)}</div>
${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}<div class="row">${m?.from || m?.dates ? '<button class="btn" type="button" data-act="undo">วันเดิม</button>' : ''}<button class="btn" type="button" data-act="back">ยกเลิก</button><button class="btn main" type="submit">เก็บ</button></div></form>`;
  }
  if (editing?.what === 'made') {
    const n = draft.made.find((x) => x.id === editing!.id), gifts = n?.gifts ?? [], hat = n?.hat ?? [...HATS][0]!, things = [...GIFTS];
    const pick = (g: string, on: boolean, name: string, label: string, kind: string): string => `<label title="${esc(label)}"><input type="${kind}" name="${name}" value="${g}"${on ? ' checked' : ''}>${shot(name === 'hat' ? `wear_${g}` : g)}<span>${esc(label)}</span></label>`;
    return `<form class="written"><h2>${n ? 'แก้เทศกาล' : 'เทศกาลใหม่'}</h2>${field('ชื่อเทศกาล', 'title', n?.title ?? '', MOST.title, ' required')}${field('ประโยคต้อนรับ', 'body', n?.body ?? '', MOST.body, ' required')}
<div class="two">${date('เริ่มวันที่', 'from', n?.from ?? today())}${date('ถึงวันที่', 'to', n?.to ?? today())}</div>
<fieldset class="grid"><legend>ของขวัญ เลือกได้ ${MOST.gifts} ชิ้น ชิ้นที่ตั้งได้จะไปอยู่บนเกาะด้วย</legend>${things.map((g) => pick(g, gifts.includes(g), 'gift', good$(g as GoodId).name, 'checkbox')).join('')}</fieldset>
<fieldset class="grid"><legend>หมวกของเพื่อนบ้าน</legend>${[...HATS].filter(isCloth).map((h) => pick(h, h === hat, 'hat', cloth$(h).name, 'radio')).join('')}</fieldset>
<fieldset class="wears"><legend>ปลิวลงมาจากฟ้า</legend>${['', ...Object.keys(FALLS)].map((f) => `<label><input type="radio" name="falls" value="${f}"${f === (n?.falls ?? '') ? ' checked' : ''}>${FALLS[f] ?? 'ไม่มี'}</label>`).join('')}</fieldset>
${english(n?.en, 'ชื่อเทศกาล', 'ประโยคต้อนรับ')}${ends(!n)}</form>`;
  }
  return `<ul class="fests">${draft.made.map((m) => line(m.id, m.title, days(m.from, m.to), m.gifts, m.on, 'made', false)).join('')}${Object.keys(FESTS).map((id) => line(id, FESTS[id]!.name, when(id), FESTS[id]!.gifts, draft.moved[id]?.on ?? FESTS[id]!.on, 'moved', !!FESTS[id]!.days)).join('')}</ul>${draft.made.length < MOST.made ? `<button class="btn wide" type="button" data-k="f-new" data-edit="made" data-id="">${icon('plus')}เพิ่มเทศกาล</button>` : ''}<p class="hint">ของขวัญที่คนได้ไปแล้วไม่หาย แม้ปิดหรือลบเทศกาล</p>`;
}

/* Pages: help articles, the plan, and what is new. Each goes up at once and alone, not with the rest of the changes. What the office wrote lies on top of what the site brings. */
type Any = Article | Stop | Update | Post;
type Shelved = 'help' | 'road' | 'news' | 'blog';
const isShelved = (t: string): t is Shelved => t === 'help' || t === 'road' || t === 'news' || t === 'blog';
const READ: Record<Shelved, (v: unknown) => Any | undefined> = { help: readArticle, road: readStop, news: readUpdate, blog: readPost };
const FILES = Object.fromEntries(Object.entries({ help: articles, road: stops, news: news_, blog }).map(([k, all]) => [k, (all as unknown[]).flatMap((a) => READ[k as Shelved](a) ?? [])])) as Record<Shelved, Any[]>;
const CALLED: Record<Shelved, [one: string, inBook: string, said: string]> = { help: ['บทความ', 'บทความช่วยเหลือ', 'แก้แล้วขึ้นเว็บทันที คนที่เปิดหน้าช่วยเหลือครั้งถัดไปจะเห็น'], road: ['จุดหมาย', 'แผน', 'แก้แล้วขึ้นเว็บทันที อยู่ในหน้า “แผนของเรา” คู่กับกระดานไอเดีย'], news: ['ข่าวอัปเดต', 'ข่าวอัปเดต', 'แก้แล้วขึ้นเว็บทันที อยู่ในหนังสือพิมพ์และกล่องแจ้งเตือน ข่าวที่ลงวันล่วงหน้าจะรอถึงวันนั้น'], blog: ['บทความ', 'บล็อก', 'แก้แล้วขึ้นหน้า /blog ภายในหนึ่งนาที และเข้าแผนผังเว็บให้เอง บทความที่ลงวันล่วงหน้าจะรอถึงวันนั้น'] };
const kept: Partial<Record<Shelved, Kept<Any>[]>> = {};
const keptOf = (kind: Shelved, id: string): Kept<Any> | undefined => kept[kind]?.find((p) => p.page.id === id);
const allOf = (kind: Shelved): Any[] => shelve(FILES[kind], (kept[kind] ?? []).map((p) => p.page));
const pick = (name: string, label: string, list: Readonly<Record<string, string>>, on: string): string => `<label class="field">${label}<select name="${name}" data-k="${name}">${Object.entries(list).map(([v, n]) => `<option value="${v}"${v === on ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
const area = (label: string, name: string, value: string, most: number, more = ''): string => `<label class="field">${label}<textarea name="${name}" data-k="${name}" rows="8" maxlength="${most}"${more}>${esc(value)}</textarea></label>`;
const drawn = (on: Art): string => `<div class="drawn"><span id="drawn">${artOf(on)}</span>${pick('art', 'รูป', ARTS, on)}</div>`;
const VIEWS: Record<string, string> = { 'view-morning': 'ตอนเช้า', 'view-village': 'หมู่บ้าน', 'view-castle': 'ปราสาท', 'view-garden': 'สวน', 'view-lighthouse': 'ประภาคาร', 'view-sunset': 'พระอาทิตย์ตก', 'view-sakura': 'ซากุระ', 'view-moon': 'พระจันทร์', 'view-snow': 'หิมะ', 'view-night': 'กลางคืน' };
/** A count that turns when it gets longer than search engines show. */
const short = (label: string, name: string, value: string, fit: number, more = ''): string => `${field(label, name, value, FIT.most, ` data-fit="${fit}"${more}`)}<p class="hint fits" data-of="${name}"${value.length > fit ? ' data-over' : ''}>${value.length} จาก ${fit} ตัวอักษรที่ Google มักแสดง</p>`;
/** What only this kind has. */
function own(kind: Shelved, x: Any | undefined): string {
  if (kind === 'help') { const a = x as Article | undefined; return `<div class="two">${pick('topic', 'หมวด', SHELF, a?.topic ?? 'start')}${pick('go', 'ปุ่มใต้บทความ', { '': 'ไม่มี', ...DOORS }, a?.go ?? '')}</div>
<label class="tickbox"><input type="checkbox" name="often"${a?.often ? ' checked' : ''}><span>อยู่ในถามกันบ่อย</span></label>${field('คำค้นเพิ่ม คั่นด้วยเว้นวรรค', 'also', a?.also ?? '', ROOM.also)}`; }
  if (kind === 'road') { const a = x as Stop | undefined, from = a?.idea ?? grown?.id, number = (label: string, name: string, v: number | undefined): string => `<label class="field">${label}<input name="${name}" data-k="${name}" type="number" inputmode="numeric" min="0" max="20" step="1" value="${v ?? ''}"></label>`; return `${drawn(a?.art ?? 'idea')}${pick('stage', 'ถึงขั้นไหนแล้ว', STAGES, a?.stage ?? 'look')}
<div class="two">${number('ทำเสร็จแล้วกี่ส่วน', 'made', a?.part?.[0])}${number('จากทั้งหมดกี่ส่วน', 'of', a?.part?.[1])}</div><p class="hint">ใส่สองช่องนี้เมื่อแบ่งงานเป็นส่วนไว้จริง ไม่ใส่ก็ได้</p>
<label class="field">วันที่เสร็จ<input name="day" data-k="day" type="date" value="${a?.day ?? ''}"></label><p class="hint">วันที่ขึ้นเฉพาะขั้น “เสร็จแล้ว” ขั้นอื่นไม่บอกวัน เพราะยังไม่แน่นอน</p>${pick('go', 'ปุ่มใต้เรื่องนี้', { '': 'ไม่มี', ...DOORS }, a?.go ?? '')}${from ? `<label class="tickbox"><input type="checkbox" name="idea" value="${from}" checked><span>โยงกับไอเดียบนกระดาน<small>คนที่ติดตามไอเดียนี้จะรู้ทุกครั้งที่เปลี่ยนขั้น</small></span></label>` : ''}`; }
  if (kind === 'blog') { const a = x as Post | undefined; return `${a ? `<p class="hint">ที่อยู่ /blog/${esc(a.id)} เปลี่ยนไม่ได้ เพราะลิงก์ที่คนแชร์ไปแล้วจะเสีย</p>` : `${field('ที่อยู่ของบทความ ตัวอังกฤษเล็กกับขีดกลาง', 'slug', '', 60, ' required pattern="[a-z0-9][a-z0-9\\-]{2,59}" autocapitalize="none" spellcheck="false" placeholder="how-to-focus"')}<p class="hint">จะเป็น /blog/how-to-focus ตั้งแล้วเปลี่ยนไม่ได้</p>`}
<div class="two">${pick('tag', 'หมวด', Object.fromEntries(Object.entries(TAGS).map(([k, t]) => [k, t.th])), a?.tag ?? 'tips')}${date('ลงวันที่', 'day', a?.day ?? today())}</div>
<div class="drawn cover"><span id="cover"><img src="/i/${a?.cover ?? COVERS[0]}.webp" alt="" width="180" height="120"></span>${pick('cover', 'รูปปก', VIEWS, a?.cover ?? COVERS[0])}</div>${field('คนเขียน เว้นไว้ได้ จะขึ้นว่าทีม Palisle', 'by', a?.by ?? '', 40)}`; }
  const a = x as Update | undefined; return `${drawn(a?.art ?? 'paper')}<div class="two">${pick('sort', 'ประเภท', SORTS, a?.sort ?? 'new')}${date('ลงวันที่', 'day', a?.day ?? today())}</div>
<label class="tickbox"><input type="checkbox" name="loud"${a?.loud ? ' checked' : ''}><span>เด้งบอกหนึ่งครั้งตอนเปิดเว็บ<small>เก็บไว้ใช้กับเรื่องใหญ่ ไม่เด้งระหว่างโฟกัส และคนที่ปิดข่าวไว้จะไม่เห็น</small></span></label>`;
}
/** What was filled in, as a page of its kind. The kind's own reader decides whether it is whole. */
function filled(kind: Shelved, f: FormData, id: string, en: Words | undefined): Any | undefined {
  const text = (k: string): string => String(f.get(k) ?? ''), on = (k: string): boolean => f.get(k) === 'on', made = text('made'), of = text('of');
  return READ[kind]({
    id, th: { title: text('title'), body: text('body'), ...(kind === 'blog' && { desc: text('desc') }) }, en: en && kind === 'blog' ? { ...en, desc: text('en-desc') } : en, off: keptOf(kind, id)?.page.off,
    ...(kind === 'help' ? { topic: text('topic'), go: text('go'), also: text('also'), often: on('often') } : kind === 'road' ? { art: text('art'), stage: text('stage'), ...(made && of && { part: [Number(made), Number(of)] }), day: text('day'), idea: text('idea'), go: text('go') } : kind === 'blog' ? { tag: text('tag'), day: text('day'), cover: text('cover'), by: text('by'), upd: today() } : { art: text('art'), sort: text('sort'), day: text('day'), loud: on('loud') }),
  });
}
/** A stop on the plan that begins with an idea from the board. */
let grown: Tended | undefined;
function shelfOf(kind: Shelved): string {
  if (!kept[kind]) return '<p class="empty">กำลังโหลด</p>';
  const all = allOf(kind), [called, , hint] = CALLED[kind], most = kind === 'blog' ? FIT.body : ROOM.body;
  if (editing?.what === 'page') {
    const { id } = editing, a = all.find((x) => x.id === id), k = keptOf(kind, id), mine = !FILES[kind].some((f) => f.id === id);
    return `<form class="written"><h2>${a ? 'แก้' : 'เขียน'}${called}</h2>${kind === 'blog' ? `${short('หัวข้อ', 'title', a?.th.title ?? '', FIT.title, ' required')}${short('คำอธิบายสั้น ใช้ใต้หัวข้อและในผลค้นหา', 'desc', (a as Post | undefined)?.th.desc ?? '', FIT.desc, ' required')}` : field('หัวข้อ', 'title', a?.th.title ?? grown?.title ?? '', ROOM.title, ' required')}${area('เนื้อหา', 'body', a?.th.body ?? grown?.text ?? '', most, ' required')}<p class="hint">เว้นบรรทัดเพื่อขึ้นย่อหน้า ขึ้นต้นด้วย - เป็นรายการ และ 1. เป็นขั้นตอน${kind === 'blog' ? ' ใส่ ## หน้าหัวข้อย่อย **ตัวหนา** และลิงก์ในเว็บแบบ [คำ](/pomodoro)' : ''}</p>
${own(kind, a)}
<details class="en"${a?.en ? ' open' : ''}><summary>ภาษาอังกฤษ ไม่ใส่ก็ได้</summary>${kind === 'blog' ? `${short('หัวข้อ', 'en-title', a?.en?.title ?? '', FIT.title, ' lang="en"')}${short('คำอธิบายสั้น', 'en-desc', (a as Post | undefined)?.en?.desc ?? '', FIT.desc, ' lang="en"')}` : field('หัวข้อ', 'en-title', a?.en?.title ?? '', ROOM.title, ' lang="en"')}${area('เนื้อหา', 'en-body', a?.en?.body ?? '', most, ' lang="en"')}</details>
${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}<div class="row">${k ? `<button class="btn" type="button" data-act="forget">${sure === 'forget' ? 'แน่ใจ ทำเลย' : mine ? 'ลบ' : 'ใช้ของเดิม'}</button>` : ''}<button class="btn" type="button" data-act="back">ยกเลิก</button><button class="btn main" type="submit">ขึ้นเว็บ</button></div></form>`;
  }
  const row = (a: Any, more: string): string => { const k = keptOf(kind, a.id), tags = [more, k ? (FILES[kind].some((f) => f.id === a.id) ? 'แก้แล้ว' : 'เขียนเพิ่ม') : '', a.off ? 'ซ่อนอยู่' : '', a.en ? '' : 'ยังไม่มีภาษาอังกฤษ'].filter(Boolean).join(' · '); return `<li class="${a.off ? 'off' : ''}">${'art' in a ? artOf(a.art) : ''}<span class="name"><b>${esc(a.th.title)}</b>${tags ? `<small>${tags}</small>` : ''}</span><button class="text" type="button" data-k="h-${a.id}" data-edit="page" data-id="${a.id}">แก้</button><button class="switch bare" type="button" role="switch" aria-checked="${!a.off}" aria-label="แสดง${esc(a.th.title)}" data-k="hs-${a.id}" data-page="${a.id}"><i class="flip"></i></button></li>`; };
  const parts: [string, string][] = kind === 'help' ? (Object.keys(SHELF) as Topic[]).map((t) => [SHELF[t], (all as Article[]).filter((a) => a.topic === t).map((a) => row(a, a.often ? 'ถามกันบ่อย' : '')).join('')])
    : kind === 'blog' ? Object.entries(TAGS).map(([t, name]): [string, string] => [name.th, (all as Post[]).filter((a) => a.tag === t).sort((a, b) => b.day.localeCompare(a.day)).map((a) => row(a, `/blog/${a.id} · ${DAY.format(dateOf(a.day))}${a.day > today() ? ' · รอถึงวัน' : ''}`)).join('')])
    : kind === 'road' ? along(all as Stop[]).map(([s, list]) => [STAGES[s], list.map((a) => row(a, [a.part ? `${a.part[0]} จาก ${a.part[1]} ส่วน` : '', a.day ? DAY.format(dateOf(a.day)) : '', a.idea ? 'มาจากกระดาน' : ''].filter(Boolean).join(' · '))).join('')])
      : byDay(all as Update[], '2999').map(([day, list]) => [`${DAY.format(dateOf(day))}${day > today() ? ' · รอถึงวัน' : ''}`, list.map((a) => row(a, [SORTS[a.sort], a.loud ? 'เด้งบอก' : ''].filter(Boolean).join(' · '))).join('')]);
  return `<button class="btn wide" type="button" data-k="h-new" data-edit="page" data-id="">${icon('plus')}เขียน${called}</button><p class="hint">${hint}</p>${parts.map(([name, rows]) => (rows ? `<h2 class="part">${name}</h2><ul class="fests">${rows}</ul>` : '')).join('')}`;
}
const readPages = async (kind: Shelved): Promise<void> => { try { kept[kind] = (await call<{ pages: Kept<Any>[] }>('GET', `/office/pages?kind=${kind}`)).pages; paint(); } catch (e) { tell(trouble(e)); } };
/** Puts one page up, or takes away what the office wrote. What was typed stays in the form when it does not work. */
async function putUp(kind: Shelved, id: string, page: Any | null, done: string): Promise<void> {
  if (busy) return;
  busy = true;
  const was = allOf(kind).find((x) => x.id === id);
  try {
    kept[kind] = (await call<{ pages: Kept<Any>[] }>('PUT', '/office/page', { kind, id, rev: keptOf(kind, id)?.rev ?? 0, page })).pages; close(); tell(done);
    // Whoever follows the idea it grew from hears how far it is.
    if (page && 'stage' in page && page.idea && (was as Stop | undefined)?.stage !== page.stage && may(data.me.role, 'voice')) await call('POST', '/office/idea', { id: page.idea, do: 'step', step: page.stage }).then(() => { wall = undefined; }, () => tell('แผนขึ้นเว็บแล้ว แต่เปลี่ยนสถานะของไอเดียที่โยงไว้ไม่ได้ อาจถูกลบไปแล้ว'));
    void again(); paint();
  } catch (e) {
    if (e instanceof Failed && e.status === 409) { wrong = 'มีคนแก้หน้านี้ก่อนหน้าคุณ กดขึ้นเว็บอีกครั้งถ้าจะใช้ของคุณแทน'; if (desk.querySelector('form')) { paintForm(); kept[kind] = (await call<{ pages: Kept<Any>[] }>('GET', `/office/pages?kind=${kind}`).catch(() => ({ pages: kept[kind]! }))).pages; } else { wrong = ''; void readPages(kind); tell(trouble(e)); } } else tell(trouble(e));
  } finally { busy = false; }
}

/* The idea board, as those who look after it see it. */
let wall: { ideas: Tended[]; more: boolean; steps: Partial<Record<IdeaStep, number>> } | undefined, look = { step: 'on', kind: '', sort: 'top', q: '' }, unfolded = '';
/** The one that goes into another, while that other is looked for. */
let joining: Tended | undefined;
const option = (v: string, name: string, on: string): string => `<option value="${v}"${v === on ? ' selected' : ''}>${name}</option>`;
function ideas(): string {
  if (editing?.what === 'post') return `<form class="written"><h2>ประกาศบนกระดาน</h2><p class="hint flat">ปักหมุดไว้บนสุด เขียนในชื่อทีม และทุกคนอ่านได้</p>${field('หัวข้อ', 'title', '', IDEA_ROOM.title, ' required')}${area('ข้อความ', 'body', '', IDEA_ROOM.text, ' required')}${ends(true)}</form>`;
  const n = wall?.steps ?? {}, on = (Object.keys(IDEA_STEPS) as IdeaStep[]).reduce((sum, s) => sum + (s === 'done' || s === 'shut' ? 0 : n[s] ?? 0), 0);
  const button = (i: Tended, what: string, text: string, more = ''): string => `<button class="btn" type="button" data-k="i-${i.id}-${what}" data-idea="${i.id}" data-do="${what}"${more}>${text}</button>`;
  const said = (i: Tended, w: Tended['talk'][number]): string => `<li class="${w.team ? 'us' : 'them'}"><p>${esc(w.text)}</p><small>${w.team ? 'ทีม · ' : ''}${esc(w.name ?? 'บัญชีที่ลบแล้ว')} · ${TIME.format(w.at)}<button class="text" type="button" data-k="w-${w.id}" data-idea="${i.id}" data-do="wipe" data-word="${w.id}">${sure === `wipe ${w.id}` ? 'แน่ใจ ลบเลย' : 'ลบ'}</button></small></li>`;
  const one = (i: Tended): string => {
    const team = i.kind === 'team', head = `<span class="name"><b>${esc(i.title)}</b><small>${team ? 'ประกาศจากทีม' : `${IDEA_ABOUT[i.kind as About]} · ${esc(i.who || 'บัญชีที่ลบแล้ว')}${i.name ? '' : ' (ไม่บอกชื่อบนกระดาน)'}`} · ${TIME.format(i.at)}${i.muted ? ' · ถูกปิดการเขียนอยู่' : ''}</small></span>${team ? '' : `<span class="hearts">${icon('heart')}${i.votes.toLocaleString('th-TH')}</span>`}<em class="step-${team ? 'open' : i.step}">${i.pinned ? 'ปักหมุด' : IDEA_STEPS[i.step]}</em>`;
    if (joining) return i.id === joining.id || team ? '' : `<li class="target">${head}<button class="btn" type="button" data-k="i-${i.id}-to" data-idea="${i.id}" data-do="to">${sure === `to ${i.id}` ? 'แน่ใจ รวมเลย' : 'รวมเข้าเรื่องนี้'}</button></li>`;
    return `<li><details data-letter="${i.id}"${unfolded === i.id ? ' open' : ''}><summary data-k="i-${i.id}">${head}</summary><blockquote>${esc(i.text)}</blockquote>
${i.talk.length ? `<ol class="talk">${i.talk.map((w) => said(i, w)).join('')}</ol>` : ''}<form data-answer="${i.id}"><label class="field">ตอบใต้ไอเดีย ทุกคนอ่านได้<textarea name="text" data-k="ia-${i.id}" rows="2" maxlength="${IDEA_ROOM.say}"></textarea></label><div class="acts"><button class="btn main" type="submit" data-k="is-${i.id}">ส่งคำตอบ</button></div></form>
<div class="acts">${team ? '' : `<label class="field">สถานะ<select data-k="it-${i.id}" data-stage="${i.id}">${Object.entries(IDEA_STEPS).map(([v, name]) => option(v, name, i.step)).join('')}</select></label>`}${button(i, 'pin', i.pinned ? 'เอาหมุดออก' : 'ปักหมุด')}${team ? '' : `${button(i, 'join', 'รวมกับเรื่องอื่น')}${may(data.me.role, 'site') ? button(i, 'plan', 'ใส่ในแผน') : ''}`}${button(i, 'drop', sure === `drop ${i.id}` ? 'แน่ใจ ลบเลย' : 'ลบ')}</div></details></li>`;
  };
  const list = wall?.ideas.map(one).join('') ?? '';
  return `${joining ? `<div class="merge" role="status"><p><b>รวม “${esc(joining.title)}” เข้ากับเรื่องไหน</b>เสียงโหวต คนติดตาม และความเห็นจะย้ายไปอยู่เรื่องนั้น แยกกลับไม่ได้</p><button class="btn" type="button" data-act="apart" data-k="apart">ไม่รวมแล้ว</button></div>` : `<button class="btn wide" type="button" data-k="i-new" data-edit="post" data-id="">${icon('plus')}เขียนประกาศบนกระดาน</button>`}
<div class="sift"><label class="field">สถานะ<select data-k="g-step" data-look="step">${option('on', `ยังไม่จบ ${on}`, look.step)}${Object.entries(IDEA_STEPS).map(([v, name]) => option(v, `${name} ${n[v as IdeaStep] ?? 0}`, look.step)).join('')}${option('', 'ทั้งหมด', look.step)}</select></label><label class="field">เรื่อง<select data-k="g-kind" data-look="kind">${option('', 'ทุกเรื่อง', look.kind)}${Object.entries(IDEA_ABOUT).map(([v, name]) => option(v, name, look.kind)).join('')}</select></label><label class="field">เรียง<select data-k="g-sort" data-look="sort">${Object.entries(IDEA_SORTS).map(([v, name]) => option(v, name, look.sort)).join('')}</select></label></div><label class="field find">หาคำ<input type="text" data-k="g-q" data-find="idea" value="${esc(look.q)}" autocomplete="off"></label>
${!wall ? '<p class="empty">กำลังโหลด</p>' : list ? `<ul class="roster mailroom">${list}</ul>` : `<p class="empty">${joining ? 'ไม่มีเรื่องอื่นในช่องนี้ ลองเปลี่ยนตัวกรอง' : 'ไม่มีไอเดียในช่องนี้'}</p>`}${wall?.more ? '<button class="btn wide" type="button" data-act="further" data-k="further">ดูต่อ</button>' : ''}`;
}
async function gather(more = false): Promise<void> {
  const asked = JSON.stringify(look), from = more ? wall?.ideas.length ?? 0 : 0;
  try {
    const r = await call<NonNullable<typeof wall>>('GET', `/office/ideas?${new URLSearchParams({ ...look, from: String(from) })}`);
    if (asked !== JSON.stringify(look)) return;
    const had = more ? wall?.ideas ?? [] : []; wall = { ...r, ideas: [...had, ...r.ideas.filter((i) => !had.some((x) => x.id === i.id))] }; paint();
  } catch (e) { tell(trouble(e)); }
}
async function onIdea(what: Record<string, unknown>, done: string): Promise<boolean> {
  try { await call('POST', '/office/idea', what); sure = ''; tell(done); await Promise.all([gather(), again()]); return true; } catch (e) { tell(e instanceof Failed && e.why === 'join' ? 'รวมสองเรื่องนี้ไม่ได้ เรื่องใดเรื่องหนึ่งถูกรวมหรือถูกลบไปแล้ว' : e instanceof Failed && e.status === 404 ? 'ไอเดียนี้ถูกลบไปแล้ว' : trouble(e)); return false; }
}
function doIdea(b: HTMLElement): void {
  const { idea: id = '', do: what = '', word } = b.dataset, i = wall?.ideas.find((x) => x.id === id), again_ = (key: string): boolean => { if (sure === key) return true; sure = key; paint(); return false; };
  if (!i) return;
  if (what === 'pin') void onIdea({ id, do: 'pin', on: !i.pinned }, i.pinned ? 'เอาหมุดออกแล้ว' : 'ปักหมุดแล้ว');
  else if (what === 'join') { joining = i; sure = ''; paint(); scrollTo({ top: 0 }); }
  else if (what === 'to') { if (again_(`to ${id}`)) void onIdea({ id: joining!.id, do: 'join', to: id }, 'รวมเป็นเรื่องเดียวแล้ว').then((ok) => { if (ok) { joining = undefined; unfolded = id; paint(); } }); }
  else if (what === 'plan') { const has = allOf('road').find((s) => (s as Stop).idea === id); tab = 'road'; close(); if (!has) grown = i; editing = { what: 'page', id: has?.id ?? '' }; void (kept.road ? paint() : readPages('road')); scrollTo({ top: 0 }); }
  else if (what === 'drop') { if (again_(`drop ${id}`)) void onIdea({ id, do: 'drop' }, 'ลบแล้ว'); }
  else if (what === 'wipe' && again_(`wipe ${word}`)) void onIdea({ id, do: 'wipe', word: Number(word) }, 'ลบความเห็นแล้ว');
}

/* Prices, shelf by shelf. */
function prices(): string {
  const hit = Object.keys(PRICES).filter((g) => !find || good$(g as GoodId).name.toLowerCase().includes(find.toLowerCase())), by = new Map<Shelf, string[]>();
  for (const g of hit) { const { shelf } = good$(g as GoodId); by.set(shelf, [...(by.get(shelf) ?? []), g]); }
  return `<label class="field find">หาของ<input type="text" data-k="find" data-find="price" value="${esc(find)}" autocomplete="off"></label><p class="hint flat">ราคาใหม่ใช้ทันที คนที่ซื้อไว้ตอนไม่มีเน็ตยังใช้ราคาเดิมได้อีก 7 วัน ของที่ซื้อแล้วไม่เปลี่ยน</p>
${[...by].map(([s, all]) => `<h2 class="part">${SHELVES[s]}</h2><ul class="goods">${all.map((g) => { const now = costs(draft, g)!, moved = now !== PRICES[g]; return `<li class="${moved ? 'moved' : ''}">${shot(g)}<b>${esc(good$(g as GoodId).name)}</b><input type="number" inputmode="numeric" min="1" max="${MOST.price}" step="1" value="${now}" aria-label="ราคา${esc(good$(g as GoodId).name)}" data-k="p-${g}" data-price="${g}">${moved ? `<button class="text" type="button" data-reset="${g}">เดิม ${PRICES[g]}</button>` : ''}</li>`; }).join('')}</ul>`).join('') || '<p class="empty">ไม่มีของชื่อนี้</p>'}`;
}

/* How the site is used. The first part counts browsers without knowing whose they are, the second the accounts. */
let used: { rows: Row[]; letters: { kind: string; n: number }[]; waiting: { n: number; fresh: number } } | undefined;
async function counted(): Promise<void> { try { used = await call<NonNullable<typeof used>>('GET', '/office/numbers'); paint(); } catch (e) { tell(trouble(e)); } }
const USES: Record<Use, string> = { stats: 'สถิติ', plan: 'วางแผน', diary: 'ไดอารี่', sounds: 'เสียง', times: 'ตั้งเวลา', subjects: 'วิชา', shop: 'ร้านค้า', closet: 'ตู้เสื้อผ้า', garden: 'สวน', build: 'จัดเกาะ', photo: 'ถ่ายรูป', places: 'แผนที่', pal: 'คู่หู', letters: 'จดหมาย', feast: 'เทศกาล', me: 'บัตรของฉัน', group: 'กลุ่ม', friends: 'เพื่อน', collect: 'ของสะสม', passport: 'สมุดตราประทับ', paper: 'ข่าวเกาะ', capsule: 'แคปซูลเวลา', moving: 'ย้ายเกาะ', album: 'อัลบั้ม', recap: 'สรุปเดือน', board: 'กระดานไอเดีย', road: 'แผนของเรา', help: 'ช่วยเหลือ', tell: 'ส่งความเห็น', bell: 'กล่องแจ้งเตือน', prefs: 'ตั้งค่า', wait: 'รอแอป', trials: 'ของทดลอง', daily: 'รางวัลรายวัน', club: 'Shell Club' };
const DEVICES: Record<Device, string> = { phone: 'มือถือ', tablet: 'แท็บเล็ต', computer: 'คอมพิวเตอร์' };
const LOADS: Record<Wait, string> = { quick: 'ไม่ถึง 2 วิ', fair: '2–4 วิ', slow: '4–8 วิ', long: 'เกิน 8 วิ' };
const n_ = (n: number): string => n.toLocaleString('th-TH'), pc = (part: number, of: number): string => { const x = share(part, of); return x === undefined ? '–' : `${x}%`; };
/** A list where each line is as long as its share of the longest one, with the number written at its end. */
const ranks = (all: readonly (readonly [string, number])[], of = Math.max(1, ...all.map(([, n]) => n)), end = (n: number): string => n_(n)): string => `<ul class="ranks">${all.map(([name, n]) => `<li><span>${name}</span><i style="--w:${(100 * n) / of}%"></i><b>${end(n)}</b></li>`).join('')}</ul>`;
function figures(): string {
  if (!used) return '<p class="empty">กำลังนับ</p>';
  const all = Array.from({ length: 30 }, (_, i) => dayKey(new Date().setDate(new Date().getDate() - 29 + i))), s = sums(used.rows, all), top = Math.max(4, ...s.days.map((d) => d.n)), devices = s.devices.reduce((n, [, x]) => n + x, 0), loads = s.loads.reduce((n, [, x]) => n + x, 0);
  const cell = (name: string, big: string, more: string): string => `<div><dt>${name}</dt><dd>${big}</dd><dd>${more}</dd></div>`;
  return `<dl class="totals">${cell('วันนี้', n_(s.today), 'เครื่องที่เปิดเว็บ')}${cell('วันนี้จับเวลาจริง', n_(s.focused), pc(s.focused, s.today))}${cell('สัปดาห์นี้', n_(s.week), 'นับจากวันจันทร์')}${cell('เดือนนี้', n_(s.month), 'นับจากวันที่ 1')}</dl>
<h2 class="part">คนเปิดเว็บ 30 วัน</h2><ol class="bars thirty">${s.days.map((d, i) => { const text = `${SHORT.format(dateOf(d.day))} ${n_(d.n)} เครื่อง ใหม่ ${n_(d.fresh)}`; return `<li title="${text}"><span class="sr">${text}</span><i style="height:${Math.round((100 * d.n) / top)}%"></i>${[0, 10, 20, 29].includes(i) ? `<small aria-hidden="true">${SHORT.format(dateOf(d.day))}</small>` : ''}</li>`; }).join('')}</ol>
<p class="hint flat">${s.visits ? `มาครั้งแรก ${n_(s.fresh)} เครื่อง กลับมาอีก ${n_(s.back)} ครั้ง วันที่มากสุด ${n_(Math.max(...s.days.map((d) => d.n)))} เครื่อง ` : 'ยังไม่มีข้อมูล เริ่มนับตั้งแต่รุ่นนี้ขึ้นเว็บ '}คนเดียวใช้สองเครื่องนับเป็นสอง และคนที่ปิดการนับไว้ไม่อยู่ในนี้</p>
<h2 class="part">รายวัน 14 วัน</h2><table class="daily"><thead><tr><th scope="col">วันที่</th><th scope="col">เปิดเว็บ</th><th scope="col">จับเวลา</th><th scope="col">รอบจบ</th><th scope="col">นาที</th></tr></thead><tbody>${s.days.slice(-14).reverse().map((d) => `<tr><th scope="row">${SHORT.format(dateOf(d.day))}</th><td>${n_(d.n)}</td><td>${n_(d.focus)}</td><td>${n_(d.done)}</td><td>${n_(d.min)}</td></tr>`).join('')}</tbody></table>
<p class="hint flat">“จับเวลา” คือเครื่องที่กดเริ่มโฟกัสอย่างน้อยหนึ่งครั้งในวันนั้น เริ่มนับตั้งแต่รุ่นนี้ขึ้นเว็บ วันก่อนหน้าจึงเป็น 0</p>
<h2 class="part">โฟกัสและพาเที่ยว 30 วัน</h2><dl class="totals">${cell('โฟกัสจนจบ', pc(s.rounds.done, s.rounds.begin), `${n_(s.rounds.done)} จาก ${n_(s.rounds.begin)} รอบ`)}${cell('เฉลี่ยต่อรอบ', s.rounds.done ? n_(Math.round(s.rounds.min / s.rounds.done)) : '–', 'นาที')}${cell('พาเที่ยวจนจบ', pc(s.tour.done, s.tour.begin), `เริ่ม ${n_(s.tour.begin)} ข้าม ${n_(s.tour.skip)}`)}</dl>
<h2 class="part">ส่วนที่คนเปิดใช้</h2>${s.uses.length ? `${ranks(s.uses.map(([u, n]) => [USES[u], n]))}<p class="hint flat">นับวันละครั้งต่อเครื่อง</p>` : '<p class="empty">ยังไม่มีข้อมูล</p>'}
<h2 class="part">อุปกรณ์</h2>${devices ? `${ranks(s.devices.map(([d, n]) => [DEVICES[d], n]), devices, (n) => pc(n, devices))}<p class="hint flat">เปิดจากไอคอนบนหน้าจอโฮม ${pc(s.app, s.visits)}</p>` : '<p class="empty">ยังไม่มีข้อมูล</p>'}
<h2 class="part">เวลาโหลดจนเห็นเกาะ</h2>${loads ? ranks(s.loads.map(([w, n]) => [LOADS[w], n]), loads, (n) => pc(n, loads)) : '<p class="empty">ยังไม่มีข้อมูล</p>'}<p class="hint flat">เจอปัญหาอย่างน้อยหนึ่งครั้ง ${pc(s.oops, s.visits)} ของการเข้าใช้ รายละเอียดอยู่ในแท็บดูแล</p>
<h2 class="part">ความเห็นที่ส่งมา 30 วัน</h2>${used.letters.length ? ranks([...used.letters].sort((a, b) => b.n - a.n).map((l) => [TOPICS[l.kind as keyof typeof TOPICS] ?? 'อื่นๆ', l.n])) : '<p class="empty">ยังไม่มี</p>'}<p class="hint flat">ลงชื่อรอแอป ${n_(used.waiting.n)} คน ใหม่ใน 30 วัน ${n_(used.waiting.fresh)}</p>
${accounts()}`;
}
function accounts(): string {
  const { people: p, days: list, groups } = data.numbers!, by = new Map(list.map((d) => [d.day, d])), last = Array.from({ length: 14 }, (_, i) => dayKey(new Date().setDate(new Date().getDate() - 13 + i))), most = Math.max(60, ...last.map((d) => by.get(d)?.min ?? 0));
  return `<h2 class="part">บัญชีที่ล็อกอิน</h2><dl class="totals"><div><dt>บัญชีทั้งหมด</dt><dd>${p.every.toLocaleString('th-TH')}</dd><dd>ใหม่ใน 7 วัน ${p.fresh}</dd></div><div><dt>โฟกัสใน 7 วัน</dt><dd>${p.active.toLocaleString('th-TH')}</dd><dd>บัญชี</dd></div><div><dt>กลุ่ม</dt><dd>${groups.every.toLocaleString('th-TH')}</dd><dd>${groups.active} คนเปิดดูใน 7 วัน</dd></div></dl>
<h2 class="part">เวลาโฟกัสรวม 14 วัน</h2><ol class="bars">${last.map((d, i) => { const x = by.get(d), text = `${SHORT.format(dateOf(d))} ${long(x?.min ?? 0)} จาก ${x?.who ?? 0} บัญชี`; return `<li title="${text}"><span class="sr">${text}</span><i style="height:${Math.round((100 * (x?.min ?? 0)) / most)}%"></i>${i % 7 === 0 || i === 13 ? `<small aria-hidden="true">${SHORT.format(dateOf(d))}</small>` : ''}</li>`; }).join('')}</ol><p class="hint flat">วันที่สูงสุด ${long(Math.max(0, ...last.map((d) => by.get(d)?.min ?? 0)))} นับเฉพาะคนที่ล็อกอิน คนที่ไม่ล็อกอินเราไม่เห็น</p>`;
}

/* What is closed, how the parts answer, and what broke. */
let condition: Health | undefined;
async function examined(): Promise<void> { try { condition = await call<Health>('GET', '/status'); paint(); } catch (e) { tell(trouble(e)); } }
const IS: Record<State, string> = { ok: 'ปกติ', slow: 'ช้า', bad: 'มีปัญหา', off: 'ปิดไว้', unknown: 'ไม่มีผลเช็ก' };
const local = (at: number): string => new Date(at - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
function trouble_(): string {
  if (!condition) return '<p class="empty">กำลังถาม</p>';
  return `<ul class="health">${(Object.keys(HEALTH) as Part[]).map((p) => { const is = stateOf(condition!, p); return `<li><span>${HEALTH[p].name}</span><b data-is="${is}">${IS[is]}</b></li>`; }).join('')}</ul>
<ul class="faults">${condition.incidents.map((i) => `<li><b>${esc(i.title)}</b><small>${TIME.format(i.began)}${i.ended ? ` – ${TIME.format(i.ended)} แก้แล้ว` : ' ยังไม่จบ'}</small><button class="text" type="button" data-edit="incident" data-id="${i.id}">แก้</button></li>`).join('')}</ul>
<button class="btn wide" type="button" data-edit="incident" data-id="">เขียนบอกว่ามีปัญหา</button><p class="hint flat">ขึ้นหน้า <a href="/status" target="_blank">/status</a> ทันที หน้านั้นทุกคนเปิดดูได้</p>`;
}
function incidentForm(): string {
  const i = condition?.incidents.find((x) => x.id === editing!.id), time = (label: string, name: string, at: number | undefined, must: boolean): string => `<label class="field">${label}<input name="${name}" type="datetime-local"${must ? ' required' : ''} value="${at ? local(at) : ''}"></label>`;
  return `<form class="slip"><h2>${i ? 'แก้เรื่องนี้' : 'เรื่องที่เกิดขึ้น'}</h2>${field('หัวข้อ', 'title', i?.title ?? '', LONG.title, ' required')}<label class="field">เกิดอะไรขึ้น และเราทำอะไรอยู่<textarea name="body" rows="4" maxlength="${LONG.body}" required>${esc(i?.body ?? '')}</textarea></label>
<label class="field">ส่วนไหน<select name="part">${option('', 'ไม่เจาะจง', i?.part ?? '')}${(Object.keys(HEALTH) as Part[]).map((p) => option(p, HEALTH[p].name, i?.part ?? '')).join('')}</select></label>
${time('เริ่มเมื่อ', 'began', i?.began ?? Date.now(), true)}${time('แก้เสร็จเมื่อ', 'ended', i?.ended, false)}<p class="hint flat">เว้นเวลาแก้เสร็จไว้ถ้ายังไม่จบ หน้าสถานะจะบอกว่ามีปัญหาจนกว่าจะใส่</p>${english(i?.en, 'หัวข้อ', 'เกิดอะไรขึ้น')}${ends(!i)}</form>`;
}
function care(): string {
  if (editing?.what === 'incident') return incidentForm();
  return `<h2 class="part first">ระบบตอนนี้</h2>${trouble_()}
<h2 class="part">เปิดปิดระบบ</h2>${SWITCHES.map((s) => `<button class="switch" type="button" role="switch" aria-checked="${!draft.off.includes(s)}" data-k="w-${s}" data-switch="${s}"><span>${PARTS[s][0]}<small>${PARTS[s][1]}</small></span><i class="flip"></i></button>`).join('')}
<h2 class="part">ของทดลอง</h2>${(Object.keys(TRIALS) as Trial[]).map((t) => `<div class="reach"><span>${TRIALS[t].name}<small>${TRIALS[t].say}</small></span><select data-k="r-${t}" data-reach="${t}" aria-label="ใครใช้${TRIALS[t].name}ได้">${Object.entries(REACH).map(([v, name]) => option(v, name, draft.trials[t] ?? 'test')).join('')}</select></div>`).join('')}
<h2 class="part">ปัญหาที่เจอบนเครื่องผู้ใช้</h2>${data.faults!.length ? `<ul class="faults">${data.faults!.map((f) => `<li><code>${esc(f.text)}</code><small>${esc(f.browser)} · ${f.count.toLocaleString('th-TH')} ครั้ง · ล่าสุด ${TIME.format(f.last)}</small>${f.place ? `<small class="at">${esc(f.place)}</small>` : ''}<button class="text" type="button" data-fixed="${esc(f.id)}">แก้แล้ว</button></li>`).join('')}</ul>` : '<p class="empty">30 วันที่ผ่านมายังไม่มี</p>'}`;
}

/* Who wants to hear when there is an app. Only the owner sees the addresses. */
const REACH: Record<Reach, string> = { off: 'ปิดไว้', test: 'เฉพาะนักทดลอง', all: 'ทุกคน' };
interface Line { email: string; at: number; phone: Phone; beta: boolean }
let queue: { rows: Line[]; more: boolean; sums: { n: number; ios: number; android: number; beta: number; testers: number } } | undefined;
function app(): string {
  if (!queue) return '<p class="empty">กำลังโหลด</p>';
  const { rows, more, sums } = queue;
  return `<dl class="totals"><div><dt>ลงชื่อรอแอป</dt><dd>${sums.n.toLocaleString('th-TH')}</dd><dd>อีเมล</dd></div><div><dt>iPhone</dt><dd>${sums.ios.toLocaleString('th-TH')}</dd><dd>Android ${sums.android.toLocaleString('th-TH')}</dd></div><div><dt>อยากช่วยลอง</dt><dd>${sums.beta.toLocaleString('th-TH')}</dd><dd>นักทดลองในเว็บ ${sums.testers.toLocaleString('th-TH')} บัญชี</dd></div></dl>
<p class="hint flat">ใช้อีเมลพวกนี้แจ้งเรื่องแอปเท่านั้น ตามที่บอกไว้ตอนลงชื่อ เว็บยังส่งอีเมลเองไม่ได้ ให้โหลดตารางไปใช้</p>${rows.length ? `<button class="btn wide" type="button" data-act="sheet">โหลดเป็นตาราง</button><ul class="queue">${rows.map((r) => `<li><span><b>${esc(r.email)}</b><small>${PHONES[r.phone]}${r.beta ? ' · อยากช่วยลอง' : ''} · ${TIME.format(r.at)}</small></span><button class="text" type="button" data-k="q-${esc(r.email)}" data-unlist="${esc(r.email)}">${sure === `list ${r.email}` ? 'แน่ใจ ลบเลย' : 'ลบ'}</button></li>`).join('')}</ul>${more ? '<button class="btn wide" type="button" data-act="queue">ดูต่อ</button>' : ''}` : '<p class="empty">ยังไม่มีใครลงชื่อ</p>'}`;
}
async function line_(more = false): Promise<void> {
  try { const r = await call<NonNullable<typeof queue>>('GET', `/office/waiting${more && queue?.rows.length ? `?before=${queue.rows.at(-1)!.at}` : ''}`); queue = { ...r, rows: [...(more ? queue?.rows ?? [] : []), ...r.rows] }; paint(); } catch (e) { tell(trouble(e)); }
}
/** Everyone on the list as a table. A cell that begins like a formula is made plain, so no program runs it. */
async function sheet(): Promise<void> {
  while (queue?.more) { const n = queue.rows.length; await line_(true); if (queue.rows.length === n) return; }
  const cell = (s: string): string => `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`, rows = (queue?.rows ?? []).map((r) => [r.email, r.phone, r.beta ? 'yes' : 'no', new Date(r.at).toISOString()].map(cell).join(','));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`\ufeffemail,phone,beta,since\r\n${rows.join('\r\n')}`], { type: 'text/csv' })); a.download = `palisle-app-${today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/* What people asked us to read. Taking the words away or stopping someone closes the report, and is written in the book. */
const ABOUT: Record<Kind, string> = { name: 'ชื่อ', isle: 'ชื่อเกาะ', note: 'สมุดเยี่ยม', post: 'โปสการ์ด', idea: 'ไอเดีย', word: 'ความเห็นใต้ไอเดีย' }, DROP: Record<Kind, string> = { name: 'เปลี่ยนเป็น “ชาวเกาะ”', isle: 'ลบชื่อเกาะ', note: 'ลบข้อความ', post: 'ลบข้อความ', idea: 'ลบไอเดีย', word: 'ลบข้อความ' };
function reports(): string {
  const act = (c: Case, what: string, text: string, plain = false): string => `<button class="btn" type="button" data-k="c-${c.id}-${what}" data-case="${c.id}" data-do="${what}">${!plain && sure === `${c.id} ${what}` ? 'แน่ใจ ทำเลย' : text}</button>`;
  return data.reports!.length ? `<ul class="cases">${data.reports!.map((c) => `<li><p class="hint flat">${ABOUT[c.kind]}ของ ${esc(c.name)} · ${WHYS[c.why] ?? esc(c.why)} · ${TIME.format(c.at)}</p><blockquote>${c.text ? esc(c.text) : 'ไม่มีข้อความ'}</blockquote>${c.times > 1 || c.muted ? `<p class="hint flat">${[c.times > 1 ? `คนนี้ถูกแจ้ง ${c.times} เรื่อง` : '', c.muted ? 'ปิดการเขียนไว้แล้ว' : ''].filter(Boolean).join(' · ')}</p>` : ''}<div class="acts">${act(c, 'fine', 'ไม่มีปัญหา', true)}${act(c, 'drop', DROP[c.kind])}${c.muted ? '' : act(c, 'mute', `${DROP[c.kind]}และปิดการเขียน`)}</div></li>`).join('')}</ul>` : '<p class="empty">ไม่มีเรื่องค้าง</p>';
}

/* What people sent us. The newest first, and what is over only when asked for. */
let mail: { letters: Filed[]; more: boolean; steps: Partial<Record<Step, number>> } | undefined, sort = { step: 'open', kind: '', keeper: '', q: '' }, opened = '';
function letters(): string {
  const n = mail?.steps ?? {}, open = (Object.keys(STEPS) as Step[]).reduce((sum, s) => sum + (ENDS.has(s) ? 0 : n[s] ?? 0), 0);
  const say_ = (w: Filed['talk'][number]): string => `<li class="${w.side}"><p>${esc(w.text)}</p><small>${w.side === 'them' ? 'คนส่ง' : `${esc(w.name ?? 'ทีมงาน')}${w.side === 'desk' ? ' · โน้ตในทีม' : ''}`} · ${TIME.format(w.at)}</small></li>`;
  const one = (l: Filed): string => `<li><details data-letter="${l.id}"${opened === l.id ? ' open' : ''}><summary data-k="l-${l.id}"><span class="name"><b>${esc(l.title)}</b><small>${TOPICS[l.kind]} · ${esc(l.name ?? 'ไม่บอกชื่อ')} · ${TIME.format(l.at)}</small></span><em class="step-${l.step}">${STEPS[l.step]}</em></summary>
<blockquote>${esc(l.text)}</blockquote>${l.pictures ? `<div class="pics">${Array.from({ length: l.pictures }, (_, i) => `<a href="/api/office/picture?id=${l.id}&n=${i}" target="_blank" rel="noopener"><img loading="lazy" src="/api/office/picture?id=${l.id}&n=${i}" alt="รูปที่ ${i + 1}"></a>`).join('')}</div>` : ''}
<p class="hint flat">${[l.page ? `หน้า${PLACES[l.page]}` : '', l.score ? `ความรู้สึก ${6 - l.score} จาก 5` : '', l.email ? `<a href="mailto:${esc(encodeURI(l.email))}">${esc(l.email)}</a>` : ''].filter(Boolean).join(' · ')}</p>${l.about ? `<pre>${esc(l.about)}</pre>` : ''}
${l.talk.length ? `<ol class="talk">${l.talk.map(say_).join('')}</ol>` : ''}<form data-say="${l.id}"><label class="field">เขียนถึงคนส่ง<textarea name="text" data-k="w-${l.id}" rows="2" maxlength="${FITS.say}"></textarea></label><div class="acts"><button class="btn" type="submit" value="note" data-k="sn-${l.id}">เก็บเป็นโน้ตในทีม</button><button class="btn main" type="submit" value="say" data-k="ss-${l.id}">ส่งคำตอบ</button></div></form>
<div class="acts"><label class="field">สถานะ<select data-k="st-${l.id}" data-step="${l.id}">${Object.entries(STEPS).map(([v, name]) => option(v, name, l.step)).join('')}</select></label><label class="field">คนดูแล<select data-k="kp-${l.id}" data-keeper="${l.id}">${option('', 'ยังไม่มี', l.keeper)}${data.staff!.map((p) => option(p.id, esc(p.name), l.keeper)).join('')}</select></label><button class="btn" type="button" data-k="ld-${l.id}" data-bin="${l.id}">${sure === `bin ${l.id}` ? 'แน่ใจ ลบเลย' : 'ลบ'}</button></div></details></li>`;
  return `<div class="sift"><label class="field">สถานะ<select data-k="f-step" data-sift="step">${option('open', `ยังไม่จบ ${open}`, sort.step)}${Object.entries(STEPS).map(([v, name]) => option(v, `${name} ${n[v as Step] ?? 0}`, sort.step)).join('')}${option('', 'ทั้งหมด', sort.step)}</select></label><label class="field">เรื่อง<select data-k="f-kind" data-sift="kind">${option('', 'ทุกเรื่อง', sort.kind)}${Object.entries(TOPICS).map(([v, name]) => option(v, name, sort.kind)).join('')}</select></label><label class="field">คนดูแล<select data-k="f-keeper" data-sift="keeper">${option('', 'ทุกคน', sort.keeper)}${data.staff!.map((p) => option(p.id, esc(p.name), sort.keeper)).join('')}</select></label></div><label class="field find">หาคำ<input type="text" data-k="f-q" data-find="letter" value="${esc(sort.q)}" autocomplete="off"></label>
${!mail ? '<p class="empty">กำลังโหลด</p>' : mail.letters.length ? `<ul class="roster mailroom">${mail.letters.map(one).join('')}</ul>${mail.more ? '<button class="btn wide" type="button" data-act="older">ดูต่อ</button>' : ''}` : '<p class="empty">ไม่มีเรื่องในช่องนี้</p>'}`;
}
async function sift(more = false): Promise<void> {
  const asked = JSON.stringify(sort), from = more ? mail?.letters.length ?? 0 : 0;
  try {
    const r = await call<NonNullable<typeof mail>>('GET', `/office/letters?${new URLSearchParams({ ...sort, from: String(from) })}`);
    if (asked !== JSON.stringify(sort)) return;
    mail = { ...r, letters: [...(more ? mail?.letters ?? [] : []), ...r.letters] }; data.letters = r.steps.got ?? 0; paint();
  } catch (e) { tell(trouble(e)); }
}
async function onLetter(id: string, what: Record<string, string>, done: string): Promise<boolean> {
  try { await call('POST', '/office/letter', { id, ...what }); sure = ''; opened = what.do === 'drop' ? '' : id; tell(done); await Promise.all([sift(), again()]); return true; } catch (e) { tell(trouble(e)); return false; }
}

/* People. Names and how much, never what about. */
function folk(): string {
  const row = (p: Person): string => { const me = p.id === mine; return `<li><details${sure.startsWith(p.id) ? ' open' : ''}><summary data-k="u-${p.id}"><span class="name"><b>${esc(p.name)}</b>${p.role ? ` <em class="on">${ROLES[p.role]}</em>` : ''}<small>${p.rounds.toLocaleString('th-TH')} รอบ · ${long(p.min)}${p.last ? ` · ล่าสุด ${SHORT.format(p.last)}` : ''}</small></span></summary>
<p class="hint flat">เริ่มเมื่อ ${DAY.format(p.created)} · เปิดค้างอยู่ ${p.open} เครื่อง</p><div class="acts">${p.shared ? act(p, 'unshare', 'ปิดลิงก์บัตร') : ''}${p.open ? act(p, 'signout', 'ให้ออกจากทุกเครื่อง') : ''}${p.muted ? act(p, 'unmute', 'ให้กลับมาเขียนได้') : ''}${me ? '<span class="soft">บทบาทของตัวเอง ให้เจ้าของอีกคนเปลี่ยนให้</span>' : `<label class="field">บทบาท<select data-role="${p.id}">${Object.entries(ROLES).map(([v, n]) => `<option value="${v}"${v === p.role ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`}</div></details></li>`; };
  const act = (p: Person, what: string, text: string): string => `<button class="btn" type="button" data-k="a-${p.id}-${what}" data-person="${p.id}" data-do="${what}">${sure === `${p.id} ${what}` ? 'แน่ใจ ทำเลย' : text}</button>`;
  return `<label class="field find">หาชื่อ<input type="text" data-k="seek" data-find="person" value="${esc(seek)}" autocomplete="off"></label>${!people ? '<p class="empty">กำลังโหลด</p>' : people.list.length ? `<ul class="roster">${people.list.map(row).join('')}</ul>${people.more ? '<button class="btn wide" type="button" data-act="more">ดูต่อ</button>' : ''}` : '<p class="empty">ไม่มีชื่อนี้</p>'}<p class="hint">ที่นี่เห็นแค่ชื่อกับเวลารวม งาน ไดอารี่ และหนังสือของแต่ละคนดูไม่ได้</p>`;
}
let mine = '';

/* The book: who did what. */
function told_(n: Note): string {
  const d = n.detail;
  if (n.what === 'site' && Array.isArray(d)) return (d as Change[]).map(([what, name, was, now]) => (what === 'club' ? `${now === 'on' ? 'เปิด' : 'ปิด'}${PART_NAMES[name as ClubPart]?.[0] ?? esc(name)}ใน Shell Club` : what === 'rate' ? `${RATE_NAMES[name as Rate] ?? esc(name)} ${esc(was)} เป็น ${esc(now)}` : what === 'event' ? `${!was ? 'เพิ่ม' : !now ? 'ลบ' : 'แก้'}กิจกรรม “${esc(name)}”` : what === 'price' ? `ราคา${esc(name in PRICES ? good$(name as GoodId).name : name)} ${esc(was)} เป็น ${esc(now)}` : what === 'trial' && isTrial(name) ? `${TRIALS[name].name}: ${REACH[now as Reach] ?? ''}` : what === 'switch' ? `${now === 'off' ? 'ปิด' : 'เปิด'}${PARTS[name as Switch]?.[0] ?? esc(name)}` : `${!was ? (what === 'fest' && name in FESTS ? 'แก้' : 'เพิ่ม') : !now ? (what === 'fest' && name in FESTS ? 'คืนค่าเดิม' : 'ลบ') : 'แก้'}${what === 'notice' ? 'ประกาศ' : 'เทศกาล'} “${esc(FESTS[name]?.name ?? name)}”`)).join('<br>');
  const who = Array.isArray(d) ? String(d[0]) : String(d), name = people?.list.find((p) => p.id === who)?.name, whom = name ? ` “${esc(name)}”` : '';
  if (n.what === 'letter' && Array.isArray(d)) { const [, kind, act, more] = d.map(String); return `เรื่อง${TOPICS[kind as keyof typeof TOPICS] ?? ''} ${act === 'step' ? `เปลี่ยนเป็น “${STEPS[more as Step] ?? ''}”` : act === 'say' ? 'ตอบคนส่ง' : act === 'keep' ? 'เปลี่ยนคนดูแล' : 'ลบ'}`; }
  if (n.what === 'page' && Array.isArray(d)) { const [kind, id, act, title] = d.map(String); if (kind === 'seo' || kind === 'move' || kind === 'mark') return seek_.told(kind, id!, act!, title ?? ''); return `${{ write: 'เขียน', hide: 'ซ่อน', drop: 'เลิกใช้' }[act ?? ''] ?? ''}${CALLED[kind as Shelved]?.[1] ?? ''}${title ? ` “${esc(title)}”` : ''}`; }
  if (n.what === 'idea' && Array.isArray(d)) { const [, act, title, more] = d.map(String), it = title ? `ไอเดีย “${esc(title)}”` : 'ไอเดียหนึ่งเรื่อง'; return ({ post: `ปักประกาศ “${esc(title ?? '')}” บนกระดาน`, step: `เปลี่ยน${it} เป็น “${IDEA_STEPS[more as IdeaStep] ?? ''}”`, say: `ตอบใต้${it}`, pin: `${more === 'on' ? 'ปักหมุด' : 'เอาหมุดออกจาก'}${it}`, join: `รวม${it} เข้ากับ “${esc(more ?? '')}”`, drop: `ลบ${it}`, wipe: `ลบความเห็นใต้${it}` } as Record<string, string>)[act ?? ''] ?? ''; }
  if (n.what === 'incident' && Array.isArray(d)) return `${{ on: 'เขียนเรื่องที่เกิดขึ้น', over: 'บอกว่าแก้แล้ว', drop: 'ลบเรื่องที่เกิดขึ้น' }[String(d[0])] ?? ''} “${esc(String(d[1]))}”`;
  if (n.what === 'club' && Array.isArray(d)) return toldClub(d);
  if (n.what === 'waiting') return 'ลบหนึ่งอีเมลจากรายชื่อรอแอป';
  return n.what === 'role' && Array.isArray(d) ? `เปลี่ยนบทบาท${whom} เป็น${ROLES[String(d[2])] ?? ''}` : n.what === 'unshare' ? `ปิดลิงก์บัตร${whom}` : n.what === 'signout' ? `ให้${whom ? `${whom} ` : 'ผู้ใช้'}ออกจากทุกเครื่อง` : n.what === 'unmute' ? `ให้${whom ? `${whom} ` : 'ผู้ใช้'}กลับมาเขียนได้` : n.what === 'report' && Array.isArray(d) ? (d[2] === 'fine' ? `อ่าน${ABOUT[d[1] as Kind] ?? 'เรื่อง'}ที่มีคนแจ้ง${whom ? ` ของ${whom}` : ''} แล้วไม่มีปัญหา` : `ลบ${ABOUT[d[1] as Kind] ?? 'ข้อความ'}ที่มีคนแจ้ง${whom ? ` ของ${whom}` : ''}${d[2] === 'mute' ? ' และปิดการเขียน' : ''}`) : n.what === 'fixed' ? `แก้ปัญหาแล้ว <code>${esc(String(d))}</code>` : esc(n.what);
}
const book = (): string => (data.book!.length ? `<ol class="logbook">${data.book!.map((n) => `<li><time>${TIME.format(n.at)}</time><b>${esc(n.name ?? 'บัญชีที่ลบแล้ว')}</b><p>${told_(n)}</p></li>`).join('')}</ol>` : '<p class="empty">ยังไม่มีใครแก้อะไร</p>');

const PAGES: Record<Tab, () => string> = { letters, ideas, notices, help: () => shelfOf('help'), road: () => shelfOf('road'), news: () => shelfOf('news'), blog: () => shelfOf('blog'), seo: () => seek_.view(), club: () => giving.view(), fests, prices, numbers: figures, care, app, reports, people: folk, book };
function paint(): void {
  const n = edited().length, all = mine_(), many: Partial<Record<Tab, number>> = { care: data.faults?.length, reports: data.reports?.length, letters: data.letters };
  if (!all.includes(tab)) tab = all[0]!;
  if (tab === 'letters' && !mail) void sift();
  if (tab === 'ideas' && !wall) void gather();
  if (tab === 'app' && !queue) void line_();
  if (tab === 'numbers' && !used) void counted();
  if (tab === 'care' && !condition) void examined();
  if (isShelved(tab) && !kept[tab]) void readPages(tab);
  if (tab === 'seo') seek_.need();
  if (tab === 'club') giving.need();
  swap(tabs, all.map((t) => `<button type="button" data-k="t-${t}" data-tab="${t}"${t === tab ? ' aria-current="page"' : ''}>${TABS[t]}${many[t] ? `<small>${many[t]}</small>` : ''}</button>`).join(''));
  swap(desk, (data.me.role === 'owner' ? '<p class="row beside"><a class="btn small" href="/api/office/premium/panel">Premium Sandbox</a></p>' : '') + PAGES[tab]());
  // A form has its own buttons, and the bar would lie over them.
  bar.hidden = !n || !!editing || (tab === 'club' && giving.writing); say($('bar-text'), `แก้ไว้ ${n} อย่าง ยังไม่ขึ้นเว็บ`); $<HTMLButtonElement>('bar-save').ariaBusy = String(busy); say($('bar-save'), busy ? 'กำลังส่ง' : 'ขึ้นเว็บ');
}
const seek_ = setupSeek({ desk, call, tell, trouble, paint: () => { if (tab === 'seo') paint(); }, field, short, book: () => (data.book ?? []).filter((n) => n.what === 'page' && Array.isArray(n.detail) && ['seo', 'move', 'mark', 'blog'].includes(String(n.detail[0]))).slice(0, 12).map((n) => `<li><time>${TIME.format(n.at)}</time><b>${esc(n.name ?? 'บัญชีที่ลบแล้ว')}</b><p>${told_(n)}</p></li>`).join(''), again: () => void again() });
const giving = setupClubDesk({ call, tell, trouble, why: (e) => (e instanceof Failed ? e.why : ''), paint: () => { if (tab === 'club') paint(); }, draft: () => draft, live: () => data.site, change: (next) => change(next), again: () => void again() });
const change = (next: Partial<Site>): void => { draft = readSite({ ...draft, ...next }); paint(); };
const close = (): void => { editing = undefined; grown = undefined; wrong = ''; sure = ''; };

async function open(): Promise<void> {
  try {
    data = await call<Desk>('GET', '/office'); draft = data.site;
    mine = data.me.id;
    say($('who'), `${data.me.name} · ${ROLES[data.me.role]}`); tabs.hidden = false; paint();
  } catch (e) {
    const status = e instanceof Failed ? e.status : 0, shut = status === 401 && !(await call<{ google: string }>('GET', '/me').catch(() => ({ google: 'x' }))).google;
    desk.innerHTML = `<p class="empty">${shut ? 'ยังไม่ได้เปิดล็อกอิน หลังบ้านจึงยังเข้าไม่ได้' : status === 401 ? 'ล็อกอินที่เกาะก่อน แล้วค่อยกลับมาหน้านี้' : status === 403 ? 'บัญชีนี้ไม่มีสิทธิ์เข้าหลังบ้าน' : trouble(e)}</p>${status === 401 || status === 403 ? '<a class="start" href="/">กลับไปที่เกาะ</a>' : ''}`;
  }
}
async function load(more = false): Promise<void> {
  const q = seek, from = more ? people?.list.length ?? 0 : 0;
  try { const r = await call<{ people: Person[]; more: boolean }>('GET', `/office/people?q=${encodeURIComponent(q)}&from=${from}`); if (q !== seek) return; people = { list: [...(more ? people?.list ?? [] : []), ...r.people], more: r.more }; paint(); } catch (e) { tell(trouble(e)); }
}
async function save(): Promise<void> {
  if (busy) return;
  busy = true; paint();
  try {
    const r = await call<{ site: Site; rev: number }>('PUT', '/office/site', { site: draft, rev: data.rev });
    data = await call<Desk>('GET', '/office').catch(() => ({ ...data, ...r })); draft = data.site; tell('ขึ้นเว็บแล้ว คนที่เปิดเว็บอยู่จะเห็นภายใน 1 ชั่วโมง');
  } catch (e) {
    if (e instanceof Failed && e.status === 409) {
      // Put what I changed on top of what they saved, so neither is lost.
      const next = await call<Desk>('GET', '/office').catch(() => undefined);
      if (next) { draft = join(data.site, draft, next.site); data = next; tell('มีคนขึ้นเว็บก่อนหน้าคุณ รวมให้แล้ว ดูอีกครั้งแล้วกดใหม่'); }
      else tell(trouble(e));
    } else tell(trouble(e));
  } finally { busy = false; paint(); }
}
/** `mine` was made from `base`, and `theirs` too. */
function join(base: Site, my: Site, theirs: Site): Site {
  const list = <T extends { id: string }>(b: readonly T[], m: readonly T[], t: readonly T[]): T[] => { const same = (x?: T, y?: T): boolean => JSON.stringify(x) === JSON.stringify(y), at = (all: readonly T[], id: string): T | undefined => all.find((x) => x.id === id); return [...new Set([...m, ...t].map((x) => x.id))].flatMap((id) => (same(at(m, id), at(b, id)) ? at(t, id) : at(m, id)) ?? []); };
  const map = <T>(b: Readonly<Record<string, T>>, m: Readonly<Record<string, T>>, t: Readonly<Record<string, T>>): Record<string, T> => Object.fromEntries([...new Set([...Object.keys(b), ...Object.keys(m), ...Object.keys(t)])].flatMap((k) => { const v = JSON.stringify(m[k]) === JSON.stringify(b[k]) ? t[k] : m[k]; return v === undefined ? [] : [[k, v]]; }));
  return readSite({ notices: list(base.notices, my.notices, theirs.notices), made: list(base.made, my.made, theirs.made), moved: map(base.moved, my.moved, theirs.moved), prices: map(base.prices, my.prices, theirs.prices), was: theirs.was, off: SWITCHES.filter((s) => (my.off.includes(s) === base.off.includes(s) ? theirs : my).off.includes(s)), trials: map(base.trials as Record<string, Reach>, my.trials as Record<string, Reach>, theirs.trials as Record<string, Reach>),
    club: { on: CLUB_PARTS.filter((p) => (my.club.on.includes(p) === base.club.on.includes(p) ? theirs : my).club.on.includes(p)), rates: map(base.club.rates as Record<string, number>, my.club.rates as Record<string, number>, theirs.club.rates as Record<string, number>), events: list(base.club.events, my.club.events, theirs.club.events) } });
}

$('bar-save').onclick = () => void save();
$('bar-drop').onclick = () => { draft = data.site; close(); paint(); };
tabs.onclick = (e) => { const t = (e.target as Element).closest<HTMLElement>('[data-tab]')?.dataset.tab as Tab | undefined; if (!t) return; tab = t; close(); seek_.close(); giving.close(); joining = undefined; if ((t === 'people' || t === 'book') && !people && data.me.role === 'owner') void load(); paint(); scrollTo({ top: 0 }); };
desk.addEventListener('submit', (e) => {
  e.preventDefault();
  if (tab === 'seo') { seek_.submit(e.target as HTMLFormElement); return; }
  if (tab === 'club') { giving.submit(e.target as HTMLFormElement); return; }
  const to = (e.target as HTMLElement).dataset.say;
  if (to) { const field = (e.target as HTMLElement).querySelector('textarea')!, act = (e.submitter as HTMLButtonElement | null)?.value === 'note' ? 'note' : 'say', words = field.value.trim(); if (!words) { field.focus(); return; } field.value = ''; void onLetter(to, { do: act, text: words }, act === 'note' ? 'เก็บโน้ตแล้ว' : 'ส่งคำตอบแล้ว').then((ok) => { if (!ok) field.value = words; }); return; }
  const under = (e.target as HTMLElement).dataset.answer;
  if (under) { const field = (e.target as HTMLElement).querySelector('textarea')!, words = field.value.trim(); if (!words) { field.focus(); return; } field.value = ''; void onIdea({ id: under, do: 'say', text: words }, 'ตอบแล้ว ทุกคนที่ติดตามจะรู้').then((ok) => { if (!ok) field.value = words; }); return; }
  const f = new FormData(e.target as HTMLFormElement), text = (k: string): string => String(f.get(k) ?? ''), id = editing!.id, en = text('en-title') || text('en-body') ? { title: text('en-title'), body: text('en-body') } : undefined;
  if (en && !(en.title.trim() && en.body.trim())) { wrong = 'ภาษาอังกฤษต้องใส่ทั้งสองช่อง หรือเว้นไว้ทั้งคู่'; paintForm(); return; }
  if (editing!.what === 'page') {
    const kind = tab as Shelved, at = id || (kind === 'blog' ? text('slug').trim() : `x${random(7, 'abcdefghjkmnpqrstuvwxyz23456789')}`), a = filled(kind, f, at, en);
    if (kind === 'blog' && !id && allOf('blog').some((x) => x.id === at)) { wrong = 'มีบทความที่ใช้ที่อยู่นี้แล้ว'; paintForm(); return; }
    if (kind === 'blog' && en && !text('en-desc').trim()) { wrong = 'ภาษาอังกฤษต้องมีคำอธิบายสั้นด้วย'; paintForm(); return; }
    if (kind === 'road' && text('stage') === 'done' && !text('day')) { wrong = 'ขั้น “เสร็จแล้ว” ต้องใส่วันที่เสร็จ'; paintForm(); return; }
    if (kind === 'road' && text('stage') !== 'done' && (text('made') || text('of')) && !(a as Stop | undefined)?.part) { wrong = 'จำนวนส่วนทั้งหมดต้องเป็น 2 ถึง 20 และส่วนที่เสร็จต้องไม่เกินนั้น'; paintForm(); return; }
    if (!a) { wrong = kind === 'blog' ? 'ใส่หัวข้อ คำอธิบาย และเนื้อหาให้ครบ ที่อยู่ใช้ได้เฉพาะ a-z ตัวเลข และขีดกลาง' : 'ใส่หัวข้อกับเนื้อหาก่อน'; paintForm(); return; }
    void putUp(kind, a.id, a, 'ขึ้นเว็บแล้ว'); return;
  }
  if (editing!.what === 'post') { void onIdea({ do: 'post', title: text('title'), text: text('body') }, 'ปักประกาศบนกระดานแล้ว').then((ok) => { if (ok) { close(); look = { ...look, step: 'on', kind: '', q: '' }; void gather(); } }); return; }
  if (editing!.what === 'incident') {
    const began = new Date(text('began')).getTime(), ended = text('ended') ? new Date(text('ended')).getTime() : undefined;
    if (ended !== undefined && ended < began) { wrong = 'เวลาแก้เสร็จอยู่ก่อนเวลาเริ่ม'; paintForm(); return; }
    if (Math.max(began, ended ?? 0) > Date.now() + 60_000) { wrong = 'ใส่เวลาที่ยังมาไม่ถึงไม่ได้'; paintForm(); return; }
    void onIncident({ id: id || random(8, 'abcdefghjkmnpqrstuvwxyz23456789'), do: 'put', incident: { title: text('title'), body: text('body'), part: text('part'), began, ...(ended !== undefined && { ended }), ...(en && { en }) } }, 'ขึ้นหน้าสถานะแล้ว'); return;
  }
  const base = { from: text('from'), to: text('to'), title: text('title'), body: text('body'), ...(en && { en }) };
  if (base.to < base.from) { wrong = 'วันสุดท้ายอยู่ก่อนวันแรก'; paintForm(); return; }
  if (editing!.what === 'moved') {
    const old = draft.moved[id], [from, to] = [base.from.slice(5), base.to.slice(5)], m: Moved = FESTS[id]!.dates ? { on: old?.on ?? true, dates: { ...old?.dates, [base.from.slice(0, 4)]: [from, to] } } : { on: old?.on ?? true, from, to };
    close(); change({ moved: { ...draft.moved, [id]: m } }); return;
  }
  const notice = editing!.what === 'notice', gifts = f.getAll('gift').map(String), key = id || (notice ? random(8, 'abcdefghjkmnpqrstuvwxyz23456789') : `x${random(5, 'abcdefghjkmnpqrstuvwxyz')}`);
  if (!notice && !(gifts.length && gifts.length <= MOST.gifts)) { wrong = `เลือกของขวัญ 1 ถึง ${MOST.gifts} ชิ้น`; paintForm(); return; }
  const one = notice ? { id: key, ...base, loud: f.get('loud') === 'on' } : { id: key, on: draft.made.find((x) => x.id === id)?.on ?? true, ...base, gifts, hat: text('hat'), falls: text('falls') };
  const put = <T extends { id: string }>(all: readonly T[]): unknown[] => (id ? all.map((x) => (x.id === id ? one : x)) : [one, ...all]);
  const next = readSite({ ...draft, ...(notice ? { notices: put<Notice>(draft.notices) } : { made: put<Made>(draft.made) }) });
  if (!(notice ? next.notices : next.made).some((x) => x.id === key)) { wrong = notice ? 'ประกาศอยู่ได้นานสุดราวหนึ่งปี เช็กวันอีกครั้ง' : `เทศกาลยาวได้ไม่เกิน ${MOST.days} วัน เช็กวันอีกครั้ง`; paintForm(); return; }
  close(); draft = next; paint();
});
/** The error alone, so nothing that was typed is lost. */
function paintForm(): void { const form = desk.querySelector('form')!, was = form.querySelector('.wrong'), p = document.createElement('p'); p.className = 'wrong'; p.setAttribute('role', 'alert'); p.textContent = wrong; if (was) was.replaceWith(p); else form.querySelector('.row')!.before(p); }

desk.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('button'); if (!b) return;
  if (tab === 'seo') { seek_.click(b); return; }
  if (tab === 'club') { giving.click(b); return; }
  const { edit, id = '', fest, reset, fixed, person, do: what, act } = b.dataset, part = b.dataset.switch as Switch | undefined;
  if (edit) { close(); editing = { what: edit as 'notice', id }; paint(); desk.querySelector<HTMLElement>('input')?.focus(); scrollTo({ top: 0 }); }
  else if (fest) { if (fest in FESTS) { const old = draft.moved[fest]; change({ moved: { ...draft.moved, [fest]: { ...old, on: !(old?.on ?? true) } } }); } else change({ made: draft.made.map((m) => (m.id === fest ? { ...m, on: !m.on } : m)) }); }
  else if (part) change({ off: draft.off.includes(part) ? draft.off.filter((x) => x !== part) : [...draft.off, part] });
  else if (reset) { const { [reset]: _, ...rest } = draft.prices; change({ prices: rest }); }
  else if (fixed) void call('POST', '/office/fixed', { id: fixed }).then(() => { data = { ...data, faults: data.faults!.filter((f) => f.id !== fixed) }; paint(); }, (x: unknown) => tell(trouble(x)));
  else if (person && what) {
    if (sure !== `${person} ${what}`) { sure = `${person} ${what}`; paint(); return; }
    void call('POST', '/office/person', { id: person, do: what }).then(() => { tell(what === 'unshare' ? 'ปิดลิงก์แล้ว' : what === 'unmute' ? 'กลับมาเขียนได้แล้ว' : 'ออกจากทุกเครื่องแล้ว'); return again(); }, (x: unknown) => tell(trouble(x)));
  }
  else if (b.dataset.unlist) {
    const email = b.dataset.unlist;
    if (sure !== `list ${email}`) { sure = `list ${email}`; paint(); return; }
    void call('POST', '/office/waiting', { email }).then(() => { sure = ''; tell('ลบแล้ว'); return Promise.all([line_(), again()]); }, (x: unknown) => tell(trouble(x)));
  }
  else if (b.dataset.idea) doIdea(b);
  else if (b.dataset.case && what) {
    const key = b.dataset.case;
    if (what !== 'fine' && sure !== `${key} ${what}`) { sure = `${key} ${what}`; paint(); return; }
    void call('POST', '/office/report', { id: Number(key), do: what }).then(() => { tell(what === 'fine' ? 'ปิดเรื่องแล้ว' : what === 'mute' ? 'ลบและปิดการเขียนแล้ว' : 'ลบแล้ว'); return again(); }, (x: unknown) => tell(trouble(x)));
  }
  else if (b.dataset.bin) {
    const id = b.dataset.bin;
    if (sure !== `bin ${id}`) { sure = `bin ${id}`; paint(); return; }
    void onLetter(id, { do: 'drop' }, 'ลบแล้ว');
  }
  else if (b.dataset.page) { const at = b.dataset.page, kind = tab as Shelved, a = allOf(kind).find((x) => x.id === at)!; void putUp(kind, at, { ...a, off: a.off ? undefined : true } as Any, a.off ? 'แสดงแล้ว' : 'ซ่อนแล้ว'); }
  else if (act === 'forget') { if (sure !== 'forget') { sure = 'forget'; b.textContent = 'แน่ใจ ทำเลย'; return; } const kind = tab as Shelved, mine = !FILES[kind].some((x) => x.id === editing!.id); void putUp(kind, editing!.id, null, mine ? 'ลบแล้ว' : 'กลับไปใช้ของเดิมแล้ว'); }
  else if (act === 'older') void sift(true);
  else if (act === 'further') void gather(true);
  else if (act === 'apart') { joining = undefined; sure = ''; paint(); }
  else if (act === 'queue') void line_(true);
  else if (act === 'sheet') void sheet();
  else if (act === 'more') void load(true);
  else if (act === 'back') { close(); paint(); }
  else if (act === 'undo') { const { id: key } = editing!, { [key]: was, ...rest } = draft.moved; close(); change({ moved: was?.on === false ? { ...rest, [key]: { on: false } } : rest }); }
  else if (act === 'drop') {
    if (sure !== 'drop') { sure = 'drop'; b.textContent = 'แน่ใจ ลบเลย'; return; }
    const { what: kind, id: gone } = editing!; if (kind === 'incident') { void onIncident({ id: gone, do: 'drop' }, 'ลบแล้ว'); return; } close(); change(kind === 'notice' ? { notices: draft.notices.filter((n) => n.id !== gone) } : { made: draft.made.filter((m) => m.id !== gone) });
  }
});
const onIncident = async (body: object, done: string): Promise<void> => { try { await call('POST', '/office/incident', body); close(); tell(done); await Promise.all([examined(), again()]); } catch (e) { tell(trouble(e)); } };
const again = async (): Promise<void> => { sure = ''; const [d] = await Promise.all([call<Desk>('GET', '/office').catch(() => undefined), data.me.role === 'owner' ? load() : undefined]); if (d) { data = { ...d, site: data.site, rev: data.rev }; paint(); } };
let wait = 0;
desk.addEventListener('input', (e) => {
  const x = e.target as HTMLInputElement, kind = x.dataset.find;
  if (x.dataset.fit) { const h = desk.querySelector<HTMLElement>(`[data-of="${x.name}"]`)!, n = x.value.length, fit = Number(x.dataset.fit); h.textContent = `${n} จาก ${fit} ตัวอักษรที่ Google มักแสดง`; h.toggleAttribute('data-over', n > fit); }
  if (tab === 'club') giving.input(x);
  else if (kind === 'price') { find = x.value; paint(); }
  else if (kind === 'letter') { sort = { ...sort, q: x.value }; clearTimeout(wait); wait = window.setTimeout(() => void sift(), 300); }
  else if (kind === 'idea') { look = { ...look, q: x.value }; clearTimeout(wait); wait = window.setTimeout(() => void gather(), 300); }
  else if (kind === 'person') { seek = x.value; clearTimeout(wait); wait = window.setTimeout(() => void load(), 300); }
  else if (x.name === 'gift' && x.checked && desk.querySelectorAll('[name=gift]:checked').length > MOST.gifts) { x.checked = false; tell(`เลือกได้ ${MOST.gifts} ชิ้น`); }
});
desk.addEventListener('change', (e) => {
  const x = e.target as HTMLInputElement | HTMLSelectElement;
  if (tab === 'club') giving.change(x);
  else if (x.dataset.price) {
    const good = x.dataset.price, n = Number(x.value);
    if (Number.isInteger(n) && n >= 1 && n <= MOST.price) change({ prices: { ...draft.prices, [good]: n } }); else { x.value = String(costs(draft, good)); tell(`ราคาเป็นเลขเต็ม 1 ถึง ${MOST.price.toLocaleString('th-TH')}`); }
  } else if (x.dataset.sift) { sort = { ...sort, [x.dataset.sift]: x.value }; mail = undefined; paint(); }
  else if (x.dataset.look) { look = { ...look, [x.dataset.look]: x.value }; wall = undefined; paint(); }
  else if (x.dataset.stage) void onIdea({ id: x.dataset.stage, do: 'step', step: x.value }, 'เปลี่ยนสถานะแล้ว ทุกคนที่ติดตามจะรู้');
  else if (x.name === 'cover') $('cover').querySelector('img')!.src = `/i/${x.value}.webp`;
else if (isTrial(x.dataset.reach)) change({ trials: { ...draft.trials, [x.dataset.reach]: x.value as Reach } });
  else if (x.name === 'art') $('drawn').innerHTML = artOf(x.value as Art);
  else if (x.dataset.step) void onLetter(x.dataset.step, { do: 'step', step: x.value }, 'เปลี่ยนสถานะแล้ว คนส่งจะเห็นในหน้าของเขา');
  else if (x.dataset.keeper) void onLetter(x.dataset.keeper, { do: 'keep', who: x.value }, 'เปลี่ยนคนดูแลแล้ว');
  else if (x.dataset.role) void call('POST', '/office/person', { id: x.dataset.role, do: 'role', role: x.value }).then(() => { tell('เปลี่ยนบทบาทแล้ว'); return again(); }, (err: unknown) => { tell(trouble(err)); void load(); });
});
desk.addEventListener('toggle', (e) => { const d = e.target as HTMLDetailsElement, id = d.dataset?.letter; if (!id) return; if (tab === 'ideas') unfolded = d.open ? id : unfolded === id ? '' : unfolded; else opened = d.open ? id : opened === id ? '' : opened; }, { capture: true });
addEventListener('beforeunload', (e) => { if (data && edited().length) e.preventDefault(); });
void open();
