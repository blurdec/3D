import { isInstrument, type Instrument } from '../studio';
import type { Source } from '../club';
import { blip } from '../chime';
import { BEDS } from '../build';
import { FOR_SALE, priceOf, RATES, type Line } from '../economy';
import { minutesOf } from '../garden';
import { DYES, good$, plantIn, SHELVES, stands, type Dye, type GoodId, type Shelf } from '../goods';
import { BOOKS, type Which } from '../paper';
import { plant$, type PlantId } from '../plants';
import { buy, owned, purse } from '../purse';
import { debug, type Save } from '../save';
import { dayKey } from '../stats';
import { $, icon } from './dom';
import shell from './icons/shell.webp';
import { live as site } from '../site';
import { shot } from './shots';
import { tabletop } from './tabletop';
import { toast } from './toast';

export interface Shop {
  paint(): void;
  /** Open at one thing, or at a shelf. */
  open(at?: GoodId | Shelf): void;
}
export const shells = (n: number): string => `<span class="shells"><img src="${shell}" alt="เปลือกหอย" width="192" height="192">${n.toLocaleString('th-TH')}</span>`;
const CLUB: Record<Source, string> = { day: 'ภารกิจประจำวัน', week: 'ความท้าทายประจำสัปดาห์', sea: 'เปลือกหอยบนชายหาด', pal: 'ของฝากจากเพื่อนคู่ใจ', once: 'รางวัลครั้งแรกและวันครบรอบ', fest: 'ภารกิจเทศกาล', code: 'โค้ดของขวัญ', mail: 'ของขวัญจากจดหมาย' };
const WHAT: Record<Line['what'], (l: Line) => string> = { club: (l) => CLUB[l.of!], round: () => 'เวลาโฟกัส', hello: () => 'ของขวัญต้อนรับ', day: () => 'ครบเป้าหมายรายวัน', week: () => 'ครบเป้าหมายรายสัปดาห์', milestone: (l) => (l.n === 1 ? 'โฟกัสรอบแรก' : `โฟกัสครบ ${l.n!.toLocaleString('th-TH')} รอบ`), hours: (l) => `ตรา ${l.n!.toLocaleString('th-TH')} ชั่วโมง`, visit: (l) => `มาต่อเนื่องวันที่ ${l.n!.toLocaleString('th-TH')}`, days: (l) => `ตรา ${l.n!.toLocaleString('th-TH')} วัน`, buy: (l) => good$(l.good!).name, gift: (l) => `ส่ง${good$(l.good!).name}ให้เพื่อน` };
export const whatFor = (l: Line): string => WHAT[l.what](l);
/** Every shell that came and went, by day, the newest first. */
export function ledger(lines: readonly Line[], days: number): string {
  const by = new Map<string, Line[]>();
  for (const l of [...lines].reverse()) { const k = dayKey(l.at); by.set(k, [...(by.get(k) ?? []), l]); }
  const list = [...by.values()].slice(0, days).map((day) => {
    const time = day.filter((l) => l.what === 'round').reduce((s, l) => s + l.shells, 0), rows = [...(time ? [['เวลาโฟกัส', time] as const] : []), ...day.filter((l) => l.what !== 'round').map((l) => [whatFor(l), l.shells] as const)];
    return `<section><h4>${DAY.format(day[0]!.at)}</h4><dl>${rows.map(([name, n]) => `<div><dt>${name}</dt><dd${n < 0 ? ' class="out"' : ''}>${n < 0 ? '−' : '+'}${Math.abs(n).toLocaleString('th-TH')}</dd></div>`).join('')}</dl></section>`;
  }).join('');
  return `<div class="ledger">${list || '<p class="soft mid">ยังไม่มีรายการ โฟกัสครบรอบแรกแล้วจะได้เปลือกหอยทันที</p>'}</div>${by.size > days ? '<button type="button" class="btn wide" data-do="more">ดูวันก่อนหน้า</button>' : ''}`;
}
const codes = (): boolean => site.site.club.on.includes('codes');
const MONTH = new Intl.DateTimeFormat('th-TH', { month: 'short' });
/** The months a plant can be sown in, if not all. */
export const months = (p: PlantId): string => { const { season } = plant$(p); return season ? season.map((m) => MONTH.format(new Date(2026, m - 1, 1))).join('–') : ''; };
const SHOWN = (Object.keys(SHELVES) as Shelf[]).filter((k) => FOR_SALE.some((g) => good$(g).shelf === k));
const DAY = new Intl.DateTimeFormat('th-TH', { weekday: 'short', day: 'numeric', month: 'short' });

/** The stall. `place` puts one on the island right away, `dress` uses a theme or goes to a piece of land, `peek` only shows it on the island for a moment, `claim` shows new land rising and says no when there is no scene, `sow` takes a new seed to the garden, `fit` opens the wardrobe, where clothes are tried on and bought, `settle` takes a new piece of furniture home, `desk` puts something from the stationery shop to use, `attempt` stands one on the island or at home before it is bought. */
export function setupShop(current: () => Save, commit: (next: Partial<Save>) => void, place: (g: GoodId, c?: Dye) => void, dress: (g: GoodId) => void, peek: (g: GoodId) => void, claim: (g: GoodId) => boolean, sow: (p: PlantId) => void, fit: () => void, settle: (g: GoodId) => void, desk: (g: GoodId, book?: Which) => void, attempt: (g: GoodId, c?: Dye) => void, audition: (g: Instrument) => void): Shop {
  const box = $('shop'), body = $('shop-body');
  let shelf: Shelf = 'seat', good: GoodId | undefined, view: 'shelf' | 'good' | 'sure' | 'got' | 'purse' = 'shelf', count = 1, dye: Dye | undefined, days = 7;
  const top = tabletop(body);
  /** How many someone can have. One of each building is enough, and planters run out of beds. */
  const most = (g: GoodId): number => (g === 'planter' ? BEDS : good$(g).shelf === 'house' ? 1 : Infinity);
  const left = (): number => purse(current(), Date.now(), debug).left;

  const head = (back?: string): string => `<div class="till">${back ? `<button type="button" class="text back" data-go="${back === 'shelf' ? 'shelf' : back}">${icon('paw')}${back === 'shelf' ? 'กลับไปที่ชั้น' : 'กลับ'}</button>` : ''}<button type="button" class="purse" data-go="purse" aria-label="กระเป๋าเงิน มี ${left().toLocaleString('th-TH')} เปลือกหอย">${shells(left())}</button></div>`;
  function shelves(): string {
    const have = owned(current().things), all = FOR_SALE.filter((g) => good$(g).shelf === shelf), rows = Array.from({ length: Math.ceil(all.length / 3) }, (_, i) => all.slice(i * 3, i * 3 + 3));
    return `${head()}<div class="signs" role="group" aria-label="ชั้นวางของ">${SHOWN.map((k) => `<button type="button" data-shelf="${k}" aria-pressed="${k === shelf}">${SHELVES[k]}</button>`).join('')}</div>
${rows.map((r) => `<ul class="plank">${r.map((g) => { const n = have.get(g) ?? 0; return `<li><button type="button" data-good="${g}">${shot(g)}<span class="tag">${shells(priceOf(g)!)}</span><b>${good$(g).name}</b>${n ? `<small>มีแล้ว${stands(g) && good$(g).shelf !== 'house' ? ` ${n}` : ''}</small>` : plantIn(g) ? `<small>โต ${minutesOf(plantIn(g)!)} นาที</small>` : ''}</button></li>`; }).join('')}</ul>`).join('')}`;
  }
  function one(g: GoodId): string {
    const it = good$(g), n = owned(current().things).get(g) ?? 0, each = priceOf(g)!, sum = each * count, short = sum - left(), once = !stands(g), seed = once ? plantIn(g) : undefined, indoor = it.shelf === 'indoor', paper = it.shelf === 'paper', theme = it.shelf === 'theme', land = it.shelf === 'land', room = Math.min(20, most(g) - n);
    /** What a cover, an ink or a sheet is for. A cover fits both books. */
    const uses = g.startsWith('cover_') ? (Object.entries(BOOKS) as [Which, string][]).map(([k, name], i) => `<button type="button" class="btn${i ? ' main' : ''}" data-do="use" data-on="${k}">ใช้กับ${name}</button>`).join('') : `<button type="button" class="btn main" data-do="use">${g.startsWith('ink_') ? 'ใช้หมึกนี้' : 'ไปแปะในไดอารี่'}</button>`;
    const picture = theme || paper || land ? `<div class="stand">${shot(g)}</div>` : `<div class="stand"><canvas id="shop-table" aria-label="${it.name} หมุนดูรอบๆ ได้"></canvas></div>`;
    const about = `<h3 tabindex="-1">${it.name}</h3><p>${it.say}</p>${it.pack ? `<p class="soft">หนึ่งชุดมี ${it.pack} ${it.shelf === 'path' ? 'แผ่น' : 'ชิ้น'}</p>` : ''}${n && !once && it.shelf !== 'house' ? `<p class="soft">ตอนนี้มี ${n} ชิ้น${g === 'planter' ? ` มีได้มากสุด ${BEDS}` : ''}</p>` : ''}${seed ? `<p class="soft">โฟกัส ${minutesOf(seed)} นาทีจึงเก็บได้ ซื้อครั้งเดียวปลูกได้ตลอด${months(seed) ? ` ปลูกได้ช่วง ${months(seed)}` : ''}</p>` : ''}`;
    const dots = it.dye ? `<div class="dots" role="group" aria-label="ลองสี">${(Object.entries(DYES) as [Dye, readonly [string, string]][]).map(([k, [name, c]]) => `<button type="button" data-dye="${k}" aria-pressed="${k === (dye ?? it.dye)}" aria-label="สี${name}" style="--c:${c}"></button>`).join('')}</div><p class="soft">เปลี่ยนสีได้ทุกเมื่อตอนแต่ง${indoor ? 'บ้าน' : 'เกาะ'}</p>` : '';
    if (view === 'got') return `${head('shelf')}${picture}<div class="ware">${`<h3 tabindex="-1">ได้${it.name}แล้ว</h3><p>${land ? 'อยู่ติดเกาะของคุณแล้ว วางของบนนั้นได้ทุกอย่าง' : theme ? 'ใช้ธีมนี้ได้เลย หรือเปลี่ยนทีหลังในหน้าแต่งเกาะ' : seed ? 'ปลูกซ้ำได้ตลอด ไม่ต้องซื้ออีก' : indoor ? 'วางได้ในบ้านของทุกตัว' : paper ? 'ใช้ได้ตลอด ไม่มีวันหมด' : it.shelf === 'house' ? 'วางบนเกาะแล้วแตะที่อาคารเพื่อเข้าไปได้เลย' : 'เก็บไว้ในกระเป๋าแล้ว วางตอนไหนก็ได้'}</p>`}</div><div class="row">${paper ? uses : `<button type="button" class="btn" data-go="shelf">ดูของต่อ</button><button type="button" class="btn main" data-do="use">${land ? 'ไปดู' : theme ? 'ใช้เลย' : seed ? 'ปลูกเลย' : indoor ? 'แต่งบ้าน' : 'วางเลย'}</button>`}</div>`;
    if (view === 'sure') return `${head('good')}${picture}<div class="ware"><h3 tabindex="-1">ซื้อ${it.name}${count > 1 ? ` ${count} ${it.pack ? 'ชุด' : 'ชิ้น'}` : ''}ไหม</h3><p>จ่าย ${sum.toLocaleString('th-TH')} จะเหลือ ${(left() - sum).toLocaleString('th-TH')} เปลือกหอย</p></div><div class="row"><button type="button" class="btn" data-go="good">ยังก่อน</button><button type="button" class="btn main" data-do="buy">ซื้อเลย</button></div>`;
    const mine = once && n > 0, full = room < 1, action = mine && paper ? uses : mine ? `<button type="button" class="btn main" data-do="use">${land ? 'ไปดู' : seed ? 'ไปที่สวน' : indoor ? 'แต่งบ้าน' : 'ใช้ธีมนี้'}</button>` : full ? `<button type="button" class="btn main" disabled>${it.shelf === 'house' ? 'มีแล้ว' : 'มีครบแล้ว'}</button>` : short > 0 ? `<button type="button" class="btn main" disabled>ขาดอีก ${short.toLocaleString('th-TH')}</button>` : `<button type="button" class="btn main" data-go="sure">ซื้อ ${shells(sum)}</button>`;
    const stepper = once || full || it.shelf === 'house' ? '' : `<div class="stepper wide"><span>จำนวน${it.pack ? 'ชุด' : ''}</span><button type="button" data-step="-1" aria-label="ลด"${count < 2 ? ' disabled' : ''}>−</button><output>${count}</output><button type="button" data-step="1" aria-label="เพิ่ม"${count >= room ? ' disabled' : ''}>+</button></div>`;
    return `${head('shelf')}${picture}<div class="ware">${about}${dots}</div>${stepper}${short > 0 && !mine && !full ? `<p class="soft mid">โฟกัสอีก ${Math.ceil(short / RATES.minute)} นาทีก็พอแล้ว</p>` : ''}<div class="row">${theme || (land && !mine) ? '<button type="button" class="btn" data-do="peek">ลองดูบนเกาะ</button>' : (indoor && !mine) || (!once && !full) ? '<button type="button" class="btn" data-do="try">ลองวาง</button>' : ''}${isInstrument(g) ? '<button type="button" class="btn" data-do="studio">ทดลองเล่น</button>' : ''}${action}</div>`;
  }
  function wallet(): string {
    return `${head('shelf')}<div class="ware"><h3 tabindex="-1">มี ${left().toLocaleString('th-TH')} เปลือกหอย</h3><p>โฟกัส 1 นาทีได้ ${RATES.minute} เปลือกหอย ครบเป้าหมายรายวันได้เพิ่ม ${RATES.goal.day} รายสัปดาห์ได้เพิ่ม ${RATES.goal.week}</p></div>
<button type="button" class="btn wide" data-club="${codes() ? 'gifts' : 'day'}">${codes() ? 'ใส่โค้ดของขวัญ' : 'ดูรางวัลใน Shell Club'}</button>${ledger(purse(current(), Date.now(), debug).lines, days)}`;
  }

  function paint(): void {
    if (!box.matches(':popover-open')) return;
    top.fill(view === 'purse' ? wallet() : view === 'shelf' || !good ? shelves() : one(good), good, dye);
  }
  function show(next: typeof view, focus = true): void {
    const last = good; view = next; paint(); body.scrollTop = 0;
    if (focus) (next === 'shelf' ? body.querySelector<HTMLElement>(`[data-good="${last}"]`) : body.querySelector<HTMLElement>('h3'))?.focus({ preventScroll: next !== 'shelf' });
  }
  body.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'), d = b?.dataset;
    if (!d) return;
    if (d.shelf === 'wear') { box.hidePopover(); fit(); }
    else if (d.shelf) { shelf = d.shelf as Shelf; paint(); body.querySelector<HTMLElement>(`[data-shelf="${shelf}"]`)?.focus(); }
    else if (d.good) { good = d.good as GoodId; count = 1; dye = undefined; show('good'); }
    else if (d.dye) { dye = d.dye as Dye; paint(); body.querySelector<HTMLElement>(`[data-dye="${dye}"]`)?.focus(); }
    else if (d.step) { count = Math.min(20, good ? most(good) - (owned(current().things).get(good) ?? 0) : 1, Math.max(1, count + Number(d.step))); paint(); body.querySelector<HTMLElement>(`[data-step="${d.step}"]`)?.focus(); }
    else if (d.go) show(d.go as typeof view);
    else if (d.do === 'more') { days += 14; paint(); }
    else if (d.do === 'buy' && good) {
      const things = buy(current(), good, Date.now(), debug, count);
      if (!things) { toast('เปลือกหอยไม่พอแล้ว'); show('good'); return; }
      view = 'got'; blip('coin'); commit({ things });
      if (good$(good).shelf === 'land' && claim(good)) box.hidePopover(); else show('got');
    } else if (d.do === 'use' && good) { const g = good, c = dye; box.hidePopover(); const p = plantIn(g); if (stands(g)) place(g, c); else if (p) sow(p); else if (good$(g).shelf === 'indoor') settle(g); else if (good$(g).shelf === 'paper') desk(g, d.on as Which | undefined); else dress(g); }
    else if (d.do === 'studio' && isInstrument(good)) { const g = good; box.hidePopover(); audition(g); }
    else if (d.do === 'try' && good) { const g = good, c = dye; box.hidePopover(); attempt(g, c); }
    else if (d.do === 'peek' && good) { const g = good; box.hidePopover(); peek(g); }
  };
  box.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState === 'open') { paint(); return; }
    top.clear(); view = 'shelf'; good = undefined; days = 7;
  });
  return { paint, open(at) { if (at && at in SHELVES) { shelf = at as Shelf; view = 'shelf'; } else if (at) { good = at as GoodId; shelf = good$(good).shelf; view = 'good'; count = 1; dye = undefined; } box.showPopover(); } };
}
