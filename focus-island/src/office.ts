/* The office: what changes on the site without a new version of it. Thai only, and only for those the server lets in. */
import '@fontsource/mitr/thai-400.css';
import '@fontsource/mitr/thai-500.css';
import '@fontsource/mitr/latin-400.css';
import '@fontsource/mitr/latin-500.css';
import './styles.css';
import './office.css';
import { cloth$, isCloth } from './clothes';
import economy from './economy.json';
import { good$, SHELVES, type GoodId, type Shelf } from './goods';
import file from './seasons.json';
import { BLANK, changes, costs, GIFTS, HATS, MOST, readSite, SWITCHES, type Change, type Made, type Moved, type Notice, type Site, type Switch } from './site';
import { dayKey, long } from './stats';
import { WHYS, type Kind, type Why } from './friends';
import { ENDS, FITS, PAGES as PLACES, STEPS, TOPICS, type Filed, type Step } from './feedback';
import { DOORS, readArticle, ROOM, shelve, TOPICS as SHELF, type Article, type Kept, type Topic } from './help';
import articles from '../help/articles.json';
import { may, type Right, type Role } from './roles';
import { $, esc, icon, say, swap } from './ui/dom';
import { shot } from './ui/shots';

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

const TABS = { letters: 'ความเห็น', reports: 'รับแจ้ง', notices: 'ประกาศ', help: 'ช่วยเหลือ', fests: 'เทศกาล', prices: 'ราคา', care: 'ดูแล', people: 'ผู้ใช้', book: 'สมุดจด' } as const;
type Tab = keyof typeof TABS;
const FOR: Record<Tab, Right> = { letters: 'voice', reports: 'voice', notices: 'site', help: 'site', fests: 'site', prices: 'site', care: 'care', people: 'people', book: 'book' };
const mine_ = (): Tab[] => (Object.keys(TABS) as Tab[]).filter((t) => may(data.me.role, FOR[t]));
const PARTS: Record<Switch, [string, string]> = { ideas: ['กระดานไอเดีย', 'ปิดแล้วเขียนและโหวตไม่ได้ ของที่อยู่บนกระดานยังอ่านได้'], feedback: ['ตู้รับความเห็น', 'ปิดแล้วส่งเรื่องใหม่ไม่ได้ เรื่องที่ส่งไว้ยังเปิดอ่านได้'], login: ['ล็อกอิน', 'ปิดแล้วคนใหม่เข้าไม่ได้ คนที่เข้าอยู่ใช้ต่อได้'], groups: ['กลุ่มอ่านด้วยกัน', 'ปิดแล้วเห็นว่าปิดปรับปรุง ข้อมูลกลุ่มยังอยู่'], friends: ['เพื่อนกับไปรษณีย์', 'ปิดแล้วเพิ่มเพื่อน เยี่ยมเกาะ และส่งโปสการ์ดไม่ได้ ของเดิมไม่หาย'], cards: ['ลิงก์บัตรที่แชร์', 'ปิดแล้วลิงก์ทุกใบขึ้นว่าปิดปรับปรุง'] };
const ROLES: Record<string, string> = { '': 'ผู้ใช้', mod: 'ผู้ดูแลชุมชน', editor: 'คนดูแลเนื้อหา', owner: 'เจ้าของ' };
const FALLS: Record<string, string> = { heart: 'หัวใจ', petal: 'กลีบดอกไม้', leaf: 'ใบไม้', paper: 'กระดาษสี' };
const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }), SHORT = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }), TIME = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dateOf = (day: string): Date => new Date(`${day}T12:00:00`), days = (from: string, to: string): string => (from === to ? DAY.format(dateOf(from)) : `${DAY.format(dateOf(from))} – ${DAY.format(dateOf(to))}`);
const FESTS = file.festivals as Record<string, { on: boolean; name: string; say: string; gifts: string[]; hat: string; from?: string; to?: string; dates?: Record<string, string[]>; days?: number }>;
const PRICES: Record<string, number> = economy.prices;

const desk = $('desk'), tabs = $('tabs'), bar = $('bar'), told = $('said');
let data: Desk, draft: Site = BLANK, tab: Tab = 'letters', busy = false, sure = '', find = '', wrong = '', quiet = 0;
let editing: { what: 'notice' | 'made' | 'moved' | 'page'; id: string } | undefined;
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
    return `<form class="slip"><h2>${n ? 'แก้ประกาศ' : 'ประกาศใหม่'}</h2>${field('หัวข้อ', 'title', n?.title ?? '', MOST.title, ' required')}<label class="field">ข้อความ<textarea name="body" data-k="body" rows="3" maxlength="${MOST.body}" required>${esc(n?.body ?? '')}</textarea></label>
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
    return `<form class="slip"><h2>${f.name}</h2><p class="hint flat">${f.dates ? 'เทศกาลนี้วันไม่ตรงกันทุกปี วันที่ใส่ใช้กับปีนั้นปีเดียว' : 'ใช้แค่วันกับเดือน และเป็นแบบนี้ทุกปี'}</p><div class="two">${date('เริ่มวันที่', 'from', `${y}-${from}`)}${date('ถึงวันที่', 'to', `${from! > to! ? Number(y) + 1 : y}-${to}`)}</div>
${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}<div class="row">${m?.from || m?.dates ? '<button class="btn" type="button" data-act="undo">วันเดิม</button>' : ''}<button class="btn" type="button" data-act="back">ยกเลิก</button><button class="btn main" type="submit">เก็บ</button></div></form>`;
  }
  if (editing?.what === 'made') {
    const n = draft.made.find((x) => x.id === editing!.id), gifts = n?.gifts ?? [], hat = n?.hat ?? [...HATS][0]!, things = [...GIFTS];
    const pick = (g: string, on: boolean, name: string, label: string, kind: string): string => `<label title="${esc(label)}"><input type="${kind}" name="${name}" value="${g}"${on ? ' checked' : ''}>${shot(name === 'hat' ? `wear_${g}` : g)}<span>${esc(label)}</span></label>`;
    return `<form class="slip"><h2>${n ? 'แก้เทศกาล' : 'เทศกาลใหม่'}</h2>${field('ชื่อเทศกาล', 'title', n?.title ?? '', MOST.title, ' required')}${field('ประโยคต้อนรับ', 'body', n?.body ?? '', MOST.body, ' required')}
<div class="two">${date('เริ่มวันที่', 'from', n?.from ?? today())}${date('ถึงวันที่', 'to', n?.to ?? today())}</div>
<fieldset class="grid"><legend>ของขวัญ เลือกได้ ${MOST.gifts} ชิ้น ชิ้นที่ตั้งได้จะไปอยู่บนเกาะด้วย</legend>${things.map((g) => pick(g, gifts.includes(g), 'gift', good$(g as GoodId).name, 'checkbox')).join('')}</fieldset>
<fieldset class="grid"><legend>หมวกของเพื่อนบ้าน</legend>${[...HATS].filter(isCloth).map((h) => pick(h, h === hat, 'hat', cloth$(h).name, 'radio')).join('')}</fieldset>
<fieldset class="wears"><legend>ปลิวลงมาจากฟ้า</legend>${['', ...Object.keys(FALLS)].map((f) => `<label><input type="radio" name="falls" value="${f}"${f === (n?.falls ?? '') ? ' checked' : ''}>${FALLS[f] ?? 'ไม่มี'}</label>`).join('')}</fieldset>
${english(n?.en, 'ชื่อเทศกาล', 'ประโยคต้อนรับ')}${ends(!n)}</form>`;
  }
  return `<ul class="fests">${draft.made.map((m) => line(m.id, m.title, days(m.from, m.to), m.gifts, m.on, 'made', false)).join('')}${Object.keys(FESTS).map((id) => line(id, FESTS[id]!.name, when(id), FESTS[id]!.gifts, draft.moved[id]?.on ?? FESTS[id]!.on, 'moved', !!FESTS[id]!.days)).join('')}</ul>${draft.made.length < MOST.made ? `<button class="btn wide" type="button" data-k="f-new" data-edit="made" data-id="">${icon('plus')}เพิ่มเทศกาล</button>` : ''}<p class="hint">ของขวัญที่คนได้ไปแล้วไม่หาย แม้ปิดหรือลบเทศกาล</p>`;
}

/* Help articles. Each goes up at once and alone, not with the rest of the changes. What the office wrote lies on top of what the site brings. */
const FILE = (articles as unknown[]).flatMap((a) => readArticle(a) ?? []);
let pages: Kept[] | undefined;
const keptOf = (id: string): Kept | undefined => pages?.find((p) => p.page.id === id);
function help(): string {
  if (!pages) return '<p class="empty">กำลังโหลด</p>';
  const all = shelve(FILE, pages.map((p) => p.page));
  if (editing?.what === 'page') {
    const { id } = editing, a = all.find((x) => x.id === id), k = keptOf(id), mine = !FILE.some((f) => f.id === id);
    const pick = (name: string, label: string, list: Readonly<Record<string, string>>, on: string): string => `<label class="field">${label}<select name="${name}" data-k="${name}">${Object.entries(list).map(([v, n]) => `<option value="${v}"${v === on ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
    const text = (label: string, name: string, value: string, more = ''): string => `<label class="field">${label}<textarea name="${name}" data-k="${name}" rows="8" maxlength="${ROOM.body}"${more}>${esc(value)}</textarea></label>`;
    return `<form class="slip"><h2>${a ? 'แก้บทความ' : 'บทความใหม่'}</h2>${field('หัวข้อ', 'title', a?.th.title ?? '', ROOM.title, ' required')}${text('เนื้อหา', 'body', a?.th.body ?? '', ' required')}<p class="hint">เว้นบรรทัดเพื่อขึ้นย่อหน้า ขึ้นต้นด้วย - เป็นรายการ และ 1. เป็นขั้นตอน</p>
<div class="two">${pick('topic', 'หมวด', SHELF, a?.topic ?? 'start')}${pick('go', 'ปุ่มใต้บทความ', { '': 'ไม่มี', ...DOORS }, a?.go ?? '')}</div>
<label class="tickbox"><input type="checkbox" name="often"${a?.often ? ' checked' : ''}><span>อยู่ในถามกันบ่อย</span></label>${field('คำค้นเพิ่ม คั่นด้วยเว้นวรรค', 'also', a?.also ?? '', ROOM.also)}
<details class="en"${a?.en ? ' open' : ''}><summary>ภาษาอังกฤษ ไม่ใส่ก็ได้</summary>${field('หัวข้อ', 'en-title', a?.en?.title ?? '', ROOM.title, ' lang="en"')}${text('เนื้อหา', 'en-body', a?.en?.body ?? '', ' lang="en"')}</details>
${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}<div class="row">${k ? `<button class="btn" type="button" data-act="forget">${sure === 'forget' ? 'แน่ใจ ทำเลย' : mine ? 'ลบ' : 'ใช้ของเดิม'}</button>` : ''}<button class="btn" type="button" data-act="back">ยกเลิก</button><button class="btn main" type="submit">ขึ้นเว็บ</button></div></form>`;
  }
  return `${(Object.keys(SHELF) as Topic[]).map((t) => { const list = all.filter((a) => a.topic === t); return list.length ? `<h2 class="part${t === 'start' ? ' first' : ''}">${SHELF[t]}</h2><ul class="fests">${list.map((a) => { const k = keptOf(a.id), tags = [a.often ? 'ถามกันบ่อย' : '', k ? (FILE.some((f) => f.id === a.id) ? 'แก้แล้ว' : 'เขียนเพิ่ม') : '', a.off ? 'ซ่อนอยู่' : '', a.en ? '' : 'ยังไม่มีภาษาอังกฤษ'].filter(Boolean).join(' · '); return `<li class="${a.off ? 'off' : ''}"><span class="name"><b>${esc(a.th.title)}</b>${tags ? `<small>${tags}</small>` : ''}</span><button class="text" type="button" data-k="h-${a.id}" data-edit="page" data-id="${a.id}">แก้</button><button class="switch bare" type="button" role="switch" aria-checked="${!a.off}" aria-label="แสดง${esc(a.th.title)}" data-k="hs-${a.id}" data-page="${a.id}"><i class="flip"></i></button></li>`; }).join('')}</ul>` : ''; }).join('')}<button class="btn wide" type="button" data-k="h-new" data-edit="page" data-id="">${icon('plus')}เขียนบทความ</button><p class="hint">แก้แล้วขึ้นเว็บทันที คนที่เปิดหน้าช่วยเหลือครั้งถัดไปจะเห็น</p>`;
}
const readPages = async (): Promise<void> => { try { pages = (await call<{ pages: Kept[] }>('GET', '/office/pages?kind=help')).pages; paint(); } catch (e) { tell(trouble(e)); } };
/** Puts one page up, or takes away what the office wrote. What was typed stays in the form when it does not work. */
async function putUp(id: string, page: Article | null, done: string): Promise<void> {
  if (busy) return;
  busy = true;
  try { pages = (await call<{ pages: Kept[] }>('PUT', '/office/page', { kind: 'help', id, rev: keptOf(id)?.rev ?? 0, page })).pages; close(); tell(done); void again(); paint(); } catch (e) {
    if (e instanceof Failed && e.status === 409) { wrong = 'มีคนแก้บทความนี้ก่อนหน้าคุณ กดขึ้นเว็บอีกครั้งถ้าจะใช้ของคุณแทน'; if (desk.querySelector('form')) { paintForm(); pages = (await call<{ pages: Kept[] }>('GET', '/office/pages?kind=help').catch(() => ({ pages: pages! }))).pages; } else { wrong = ''; void readPages(); tell(trouble(e)); } } else tell(trouble(e));
  } finally { busy = false; }
}

/* Prices, shelf by shelf. */
function prices(): string {
  const hit = Object.keys(PRICES).filter((g) => !find || good$(g as GoodId).name.toLowerCase().includes(find.toLowerCase())), by = new Map<Shelf, string[]>();
  for (const g of hit) { const { shelf } = good$(g as GoodId); by.set(shelf, [...(by.get(shelf) ?? []), g]); }
  return `<label class="field find">หาของ<input type="text" data-k="find" data-find="price" value="${esc(find)}" autocomplete="off"></label><p class="hint flat">ราคาใหม่ใช้ทันที คนที่ซื้อไว้ตอนไม่มีเน็ตยังใช้ราคาเดิมได้อีก 7 วัน ของที่ซื้อแล้วไม่เปลี่ยน</p>
${[...by].map(([s, all]) => `<h2 class="part">${SHELVES[s]}</h2><ul class="goods">${all.map((g) => { const now = costs(draft, g)!, moved = now !== PRICES[g]; return `<li class="${moved ? 'moved' : ''}">${shot(g)}<b>${esc(good$(g as GoodId).name)}</b><input type="number" inputmode="numeric" min="1" max="${MOST.price}" step="1" value="${now}" aria-label="ราคา${esc(good$(g as GoodId).name)}" data-k="p-${g}" data-price="${g}">${moved ? `<button class="text" type="button" data-reset="${g}">เดิม ${PRICES[g]}</button>` : ''}</li>`; }).join('')}</ul>`).join('') || '<p class="empty">ไม่มีของชื่อนี้</p>'}`;
}

/* How the site is doing, what is closed, and what broke. */
function care(): string {
  const { people: p, days: list, groups } = data.numbers!, by = new Map(list.map((d) => [d.day, d])), last = Array.from({ length: 14 }, (_, i) => dayKey(new Date().setDate(new Date().getDate() - 13 + i))), most = Math.max(60, ...last.map((d) => by.get(d)?.min ?? 0));
  return `<dl class="totals"><div><dt>บัญชีทั้งหมด</dt><dd>${p.every.toLocaleString('th-TH')}</dd><dd>ใหม่ใน 7 วัน ${p.fresh}</dd></div><div><dt>โฟกัสใน 7 วัน</dt><dd>${p.active.toLocaleString('th-TH')}</dd><dd>บัญชี</dd></div><div><dt>กลุ่ม</dt><dd>${groups.every.toLocaleString('th-TH')}</dd><dd>${groups.active} คนเปิดดูใน 7 วัน</dd></div></dl>
<h2 class="part">เวลาโฟกัสรวม 14 วัน</h2><ol class="bars">${last.map((d, i) => { const x = by.get(d), text = `${SHORT.format(dateOf(d))} ${long(x?.min ?? 0)} จาก ${x?.who ?? 0} บัญชี`; return `<li title="${text}"><span class="sr">${text}</span><i style="height:${Math.round((100 * (x?.min ?? 0)) / most)}%"></i>${i % 7 === 0 || i === 13 ? `<small aria-hidden="true">${SHORT.format(dateOf(d))}</small>` : ''}</li>`; }).join('')}</ol><p class="hint flat">วันที่สูงสุด ${long(Math.max(0, ...last.map((d) => by.get(d)?.min ?? 0)))} นับเฉพาะคนที่ล็อกอิน คนที่ไม่ล็อกอินเราไม่เห็น</p>
<h2 class="part">เปิดปิดระบบ</h2>${SWITCHES.map((s) => `<button class="switch" type="button" role="switch" aria-checked="${!draft.off.includes(s)}" data-k="w-${s}" data-switch="${s}"><span>${PARTS[s][0]}<small>${PARTS[s][1]}</small></span><i class="flip"></i></button>`).join('')}
<h2 class="part">ปัญหาที่เจอบนเครื่องผู้ใช้</h2>${data.faults!.length ? `<ul class="faults">${data.faults!.map((f) => `<li><code>${esc(f.text)}</code><small>${esc(f.browser)} · ${f.count.toLocaleString('th-TH')} ครั้ง · ล่าสุด ${TIME.format(f.last)}</small>${f.place ? `<small class="at">${esc(f.place)}</small>` : ''}<button class="text" type="button" data-fixed="${esc(f.id)}">แก้แล้ว</button></li>`).join('')}</ul>` : '<p class="empty">30 วันที่ผ่านมายังไม่มี</p>'}`;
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
  const option = (v: string, name: string, on: string): string => `<option value="${v}"${v === on ? ' selected' : ''}>${name}</option>`;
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
  if (n.what === 'site' && Array.isArray(d)) return (d as Change[]).map(([what, name, was, now]) => (what === 'price' ? `ราคา${esc(name in PRICES ? good$(name as GoodId).name : name)} ${esc(was)} เป็น ${esc(now)}` : what === 'switch' ? `${now === 'off' ? 'ปิด' : 'เปิด'}${PARTS[name as Switch]?.[0] ?? esc(name)}` : `${!was ? (what === 'fest' && name in FESTS ? 'แก้' : 'เพิ่ม') : !now ? (what === 'fest' && name in FESTS ? 'คืนค่าเดิม' : 'ลบ') : 'แก้'}${what === 'notice' ? 'ประกาศ' : 'เทศกาล'} “${esc(FESTS[name]?.name ?? name)}”`)).join('<br>');
  const who = Array.isArray(d) ? String(d[0]) : String(d), name = people?.list.find((p) => p.id === who)?.name, whom = name ? ` “${esc(name)}”` : '';
  if (n.what === 'letter' && Array.isArray(d)) { const [, kind, act, more] = d.map(String); return `เรื่อง${TOPICS[kind as keyof typeof TOPICS] ?? ''} ${act === 'step' ? `เปลี่ยนเป็น “${STEPS[more as Step] ?? ''}”` : act === 'say' ? 'ตอบคนส่ง' : act === 'keep' ? 'เปลี่ยนคนดูแล' : 'ลบ'}`; }
  if (n.what === 'page' && Array.isArray(d)) { const [, , act, title] = d.map(String); return `${{ write: 'เขียน', hide: 'ซ่อน', drop: 'เลิกใช้' }[act ?? ''] ?? ''}บทความช่วยเหลือ${title ? ` “${esc(title)}”` : ''}`; }
  return n.what === 'role' && Array.isArray(d) ? `เปลี่ยนบทบาท${whom} เป็น${ROLES[String(d[2])] ?? ''}` : n.what === 'unshare' ? `ปิดลิงก์บัตร${whom}` : n.what === 'signout' ? `ให้${whom ? `${whom} ` : 'ผู้ใช้'}ออกจากทุกเครื่อง` : n.what === 'unmute' ? `ให้${whom ? `${whom} ` : 'ผู้ใช้'}กลับมาเขียนได้` : n.what === 'report' && Array.isArray(d) ? (d[2] === 'fine' ? `อ่าน${ABOUT[d[1] as Kind] ?? 'เรื่อง'}ที่มีคนแจ้ง${whom ? ` ของ${whom}` : ''} แล้วไม่มีปัญหา` : `ลบ${ABOUT[d[1] as Kind] ?? 'ข้อความ'}ที่มีคนแจ้ง${whom ? ` ของ${whom}` : ''}${d[2] === 'mute' ? ' และปิดการเขียน' : ''}`) : n.what === 'fixed' ? `แก้ปัญหาแล้ว <code>${esc(String(d))}</code>` : esc(n.what);
}
const book = (): string => (data.book!.length ? `<ol class="logbook">${data.book!.map((n) => `<li><time>${TIME.format(n.at)}</time><b>${esc(n.name ?? 'บัญชีที่ลบแล้ว')}</b><p>${told_(n)}</p></li>`).join('')}</ol>` : '<p class="empty">ยังไม่มีใครแก้อะไร</p>');

const PAGES: Record<Tab, () => string> = { letters, notices, help, fests, prices, care, reports, people: folk, book };
function paint(): void {
  const n = edited().length, all = mine_(), many: Partial<Record<Tab, number>> = { care: data.faults?.length, reports: data.reports?.length, letters: data.letters };
  if (!all.includes(tab)) tab = all[0]!;
  if (tab === 'letters' && !mail) void sift();
  if (tab === 'help' && !pages) void readPages();
  swap(tabs, all.map((t) => `<button type="button" data-k="t-${t}" data-tab="${t}"${t === tab ? ' aria-current="page"' : ''}>${TABS[t]}${many[t] ? `<small>${many[t]}</small>` : ''}</button>`).join(''));
  swap(desk, PAGES[tab]());
  // A form has its own buttons, and the bar would lie over them.
  bar.hidden = !n || !!editing; say($('bar-text'), `แก้ไว้ ${n} อย่าง ยังไม่ขึ้นเว็บ`); $<HTMLButtonElement>('bar-save').ariaBusy = String(busy); say($('bar-save'), busy ? 'กำลังส่ง' : 'ขึ้นเว็บ');
}
const change = (next: Partial<Site>): void => { draft = readSite({ ...draft, ...next }); paint(); };
const close = (): void => { editing = undefined; wrong = ''; sure = ''; };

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
  return readSite({ notices: list(base.notices, my.notices, theirs.notices), made: list(base.made, my.made, theirs.made), moved: map(base.moved, my.moved, theirs.moved), prices: map(base.prices, my.prices, theirs.prices), was: theirs.was, off: SWITCHES.filter((s) => (my.off.includes(s) === base.off.includes(s) ? theirs : my).off.includes(s)) });
}

$('bar-save').onclick = () => void save();
$('bar-drop').onclick = () => { draft = data.site; close(); paint(); };
tabs.onclick = (e) => { const t = (e.target as Element).closest<HTMLElement>('[data-tab]')?.dataset.tab as Tab | undefined; if (!t) return; tab = t; close(); if ((t === 'people' || t === 'book') && !people && data.me.role === 'owner') void load(); paint(); scrollTo({ top: 0 }); };
desk.addEventListener('submit', (e) => {
  e.preventDefault();
  const to = (e.target as HTMLElement).dataset.say;
  if (to) { const field = (e.target as HTMLElement).querySelector('textarea')!, act = (e.submitter as HTMLButtonElement | null)?.value === 'note' ? 'note' : 'say', words = field.value.trim(); if (!words) { field.focus(); return; } field.value = ''; void onLetter(to, { do: act, text: words }, act === 'note' ? 'เก็บโน้ตแล้ว' : 'ส่งคำตอบแล้ว').then((ok) => { if (!ok) field.value = words; }); return; }
  const f = new FormData(e.target as HTMLFormElement), text = (k: string): string => String(f.get(k) ?? ''), id = editing!.id, en = text('en-title') || text('en-body') ? { title: text('en-title'), body: text('en-body') } : undefined;
  if (en && !(en.title.trim() && en.body.trim())) { wrong = 'ภาษาอังกฤษต้องใส่ทั้งสองช่อง หรือเว้นไว้ทั้งคู่'; paintForm(); return; }
  if (editing!.what === 'page') {
    const key = id || `x${random(7, 'abcdefghjkmnpqrstuvwxyz23456789')}`, a = readArticle({ id: key, topic: text('topic'), th: { title: text('title'), body: text('body') }, en, go: text('go'), also: text('also'), often: f.get('often') === 'on', off: keptOf(id)?.page.off });
    if (!a) { wrong = 'ใส่หัวข้อกับเนื้อหาก่อน'; paintForm(); return; }
    void putUp(key, a, 'ขึ้นเว็บแล้ว'); return;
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
  else if (b.dataset.page) { const at = b.dataset.page, a = shelve(FILE, pages!.map((p) => p.page)).find((x) => x.id === at)!; void putUp(at, { ...a, off: a.off ? undefined : true } as Article, a.off ? 'แสดงแล้ว' : 'ซ่อนแล้ว'); }
  else if (act === 'forget') { if (sure !== 'forget') { sure = 'forget'; b.textContent = 'แน่ใจ ทำเลย'; return; } const own = !FILE.some((x) => x.id === editing!.id); void putUp(editing!.id, null, own ? 'ลบแล้ว' : 'กลับไปใช้ของเดิมแล้ว'); }
  else if (act === 'older') void sift(true);
  else if (act === 'more') void load(true);
  else if (act === 'back') { close(); paint(); }
  else if (act === 'undo') { const { id: key } = editing!, { [key]: was, ...rest } = draft.moved; close(); change({ moved: was?.on === false ? { ...rest, [key]: { on: false } } : rest }); }
  else if (act === 'drop') {
    if (sure !== 'drop') { sure = 'drop'; b.textContent = 'แน่ใจ ลบเลย'; return; }
    const { what: kind, id: gone } = editing!; close(); change(kind === 'notice' ? { notices: draft.notices.filter((n) => n.id !== gone) } : { made: draft.made.filter((m) => m.id !== gone) });
  }
});
const again = async (): Promise<void> => { sure = ''; const [d] = await Promise.all([call<Desk>('GET', '/office').catch(() => undefined), data.me.role === 'owner' ? load() : undefined]); if (d) { data = { ...d, site: data.site, rev: data.rev }; paint(); } };
let wait = 0;
desk.addEventListener('input', (e) => {
  const x = e.target as HTMLInputElement, kind = x.dataset.find;
  if (kind === 'price') { find = x.value; paint(); }
  else if (kind === 'letter') { sort = { ...sort, q: x.value }; clearTimeout(wait); wait = window.setTimeout(() => void sift(), 300); }
  else if (kind === 'person') { seek = x.value; clearTimeout(wait); wait = window.setTimeout(() => void load(), 300); }
  else if (x.name === 'gift' && x.checked && desk.querySelectorAll('[name=gift]:checked').length > MOST.gifts) { x.checked = false; tell(`เลือกได้ ${MOST.gifts} ชิ้น`); }
});
desk.addEventListener('change', (e) => {
  const x = e.target as HTMLInputElement | HTMLSelectElement;
  if (x.dataset.price) {
    const good = x.dataset.price, n = Number(x.value);
    if (Number.isInteger(n) && n >= 1 && n <= MOST.price) change({ prices: { ...draft.prices, [good]: n } }); else { x.value = String(costs(draft, good)); tell(`ราคาเป็นเลขเต็ม 1 ถึง ${MOST.price.toLocaleString('th-TH')}`); }
  } else if (x.dataset.sift) { sort = { ...sort, [x.dataset.sift]: x.value }; mail = undefined; paint(); }
  else if (x.dataset.step) void onLetter(x.dataset.step, { do: 'step', step: x.value }, 'เปลี่ยนสถานะแล้ว คนส่งจะเห็นในหน้าของเขา');
  else if (x.dataset.keeper) void onLetter(x.dataset.keeper, { do: 'keep', who: x.value }, 'เปลี่ยนคนดูแลแล้ว');
  else if (x.dataset.role) void call('POST', '/office/person', { id: x.dataset.role, do: 'role', role: x.value }).then(() => { tell('เปลี่ยนบทบาทแล้ว'); return again(); }, (err: unknown) => { tell(trouble(err)); void load(); });
});
desk.addEventListener('toggle', (e) => { const d = e.target as HTMLDetailsElement, id = d.dataset?.letter; if (id) opened = d.open ? id : opened === id ? '' : opened; }, { capture: true });
addEventListener('beforeunload', (e) => { if (data && edited().length) e.preventDefault(); });
void open();
