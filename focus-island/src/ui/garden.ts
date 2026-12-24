import { BEDS, nearest, whyNot } from '../build';
import type { Decor } from '../decor';
import { go, step, writePut } from '../edit';
import { bedsOf, clear, cross, crossed, inBag, inSeason, minutesOf, pick, seedsOf, sow, stageAt, stageOf, STAGES, use, type Bed, type Live } from '../garden';
import { nameOfPal } from '../pal';
import { plant$, PLANT_IDS, type PlantId } from '../plants';
import { cropsOf } from '../purse';
import { debug, type Save } from '../save';
import { get, put } from '../things';
import type { GoodId, Shelf } from '../goods';
import { CAT, stageAt as landAt } from '../world/layout';
import { $, icon } from './dom';
import can from './icons/can.webp';
import { months } from './shop';
import { shot } from './shots';
import { tabletop } from './tabletop';
import { toast } from './toast';

export interface Garden {
  /** The window, and the round button beside "start". */
  paint(): void;
  /** Open at one planter, or with this seed in hand. */
  open(n?: number, seed?: PlantId): void;
  /** Someone tapped a planter on the island. */
  tend(id: string): void;
}
interface Hands {
  save(): Save; commit(next: Partial<Save>): void; decor(): Decor;
  /** The round that is running. */ live(): Live | undefined;
  shop(at: GoodId | Shelf): void;
  /** Take a pot to the island and choose where it stands. */ place(g: GoodId): void;
  /** Give this to the companion. Nothing where there is no island to see it on. */ feed: ((p: PlantId) => void) | undefined;
  start(): void;
}
type Tab = 'beds' | 'book' | 'cross';
const TABS: Record<Tab, string> = { beds: 'แปลงปลูก', book: 'สมุดสวน', cross: 'ผสมพันธุ์' };
const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });

export function setupGarden(h: Hands): Garden {
  const box = $('garden'), body = $('garden-body'), plot = $<HTMLButtonElement>('plot'), top = tabletop(body);
  let tab: Tab = 'beds', at: number | undefined, choosing = false, got: { plant: PlantId; first: boolean; n: number } | undefined, page: PlantId | undefined, pair: PlantId[] = [], made: PlantId | undefined, seed: PlantId | undefined,
    /** This pair was tried and gave nothing. */ tried = false;

  const beds = (): Bed[] => bedsOf(h.save(), h.live(), debug);
  const nameOf = (p: PlantId): string => plant$(p).name;
  const left = (b: Bed): string => (b.ripe ? 'พร้อมเก็บแล้ว' : b.v >= 0.999 ? 'จบรอบนี้ก็เก็บได้' : `อีก ${Math.ceil(minutesOf(b.plant!) * (1 - b.v) - 1e-6)} นาที`);
  const back = (words = 'กลับ'): string => `<button type="button" class="text back" data-go="back">${icon('left')}${words}</button>`;
  const model = (p: PlantId): string => `<div class="stand"><canvas aria-label="${nameOf(p)} หมุนดูรอบๆ ได้"></canvas></div>`;

  /** A planter with what grows in it, as a small picture. */
  function crate(b: Bed | undefined): string {
    if (!b?.plant) return '<span class="crate"></span>';
    const { look, size } = stageOf(b.v), { many } = plant$(b.plant), one = shot(typeof look === 'string' ? look : `${b.plant}_${look}`);
    return `<span class="crate n${many}" style="--s:${size.toFixed(2)}">${one.repeat(many)}</span>`;
  }
  function yard(): string {
    const all = beds();
    if (!all.some((b) => b.out || b.plant)) return `<div class="first">${crate(undefined)}<h3 tabindex="-1">แปลงแรกของคุณ</h3><p>ปลูกอะไรลงไป มันจะโตเฉพาะตอนที่คุณโฟกัส หยุดไปนานแค่ไหนก็ไม่เหี่ยว</p></div><div class="row"><button type="button" class="btn" data-do="self" data-n="1">เลือกที่เอง</button><button type="button" class="btn main" data-do="near" data-n="1">วางข้าง${nameOfPal(h.save().pals)}</button></div>`;
    return `<ul class="beds">${all.map((b) => `<li><button type="button" data-bed="${b.n}"${b.ripe ? ' class="ripe"' : ''}>${crate(b)}<b>${b.plant ? nameOf(b.plant) : 'แปลงว่าง'}</b><small>${!b.out ? 'ยังไม่ได้วาง' : b.plant ? left(b) : 'เลือกเมล็ด'}</small>${b.plant && !b.ripe ? `<i class="grow"><i style="scale:${b.v.toFixed(3)} 1"></i></i>` : ''}</button></li>`).join('')}${all.length < BEDS ? `<li><button type="button" data-do="bed"><span class="crate ghost">${icon('plus')}</span><b>เพิ่มแปลง</b><small>ที่ร้านค้า</small></button></li>` : ''}</ul>`;
  }
  function one(b: Bed): string {
    const p = b.plant!, need = minutesOf(p), stage = stageAt(b.v);
    return `${back()}<div class="big">${crate(b)}</div><div class="ware mid"><h3 tabindex="-1">${nameOf(p)}</h3><p>${b.ripe ? 'โตเต็มที่แล้ว เก็บได้เลย' : `โตแล้ว ${Math.floor(need * b.v)} จาก ${need} นาที`}</p></div>
<ol class="stages">${STAGES.map((s, i) => `<li${i < stage ? ' class="past"' : i === stage ? ' aria-current="step"' : ''}><i></i>${s}</li>`).join('')}</ol>
${b.ripe ? '' : '<p class="soft mid">โตเฉพาะตอนโฟกัส ไม่เหี่ยว กลับมาเมื่อไหร่ก็โตต่อ</p>'}
<div class="row">${!b.out ? `<button type="button" class="btn" data-do="near" data-n="${b.n}">วางบนเกาะ</button>` : ''}${b.ripe ? `<button type="button" class="btn main" data-do="pick" data-n="${b.n}">เก็บ${nameOf(p)}</button>` : `<button type="button" class="btn" data-do="dig" data-n="${b.n}">ขุดออก</button>${h.save().timer.status === 'idle' ? '<button type="button" class="btn main" data-do="start">เริ่มโฟกัส</button>' : ''}`}</div>`;
  }
  function seeds(): string {
    const { things, rounds } = h.save(), now = Date.now(), mine = seedsOf(things), can = mine.filter((p) => inSeason(p, now, rounds)), wait = mine.filter((p) => !can.includes(p));
    return `${back()}<h3 class="ask" tabindex="-1">ปลูกอะไรดี</h3><ul class="packs">${[...can, ...wait].map((p) => { const ok = can.includes(p); return `<li><button type="button" data-seed="${p}"${ok ? '' : ' disabled'}>${shot(`seed_${p}`)}<b>${nameOf(p)}</b><small>${ok ? `${minutesOf(p)} นาที` : `ปลูกได้ ${months(p)}`}</small></button></li>`; }).join('')}<li><button type="button" data-do="seeds"><span class="shot packet blank">${icon('plus')}</span><b>เมล็ดใหม่</b><small>ที่ร้านค้า</small></button></li></ul>${wait.length ? '<p class="soft mid">เมื่อหมู่บ้านมีเรือนกระจก จะปลูกได้ทุกฤดู</p>' : ''}`;
  }
  function harvest({ plant, first, n }: NonNullable<typeof got>): string {
    const ok = inSeason(plant, Date.now(), h.save().rounds);
    return `${back()}${model(plant)}<div class="ware mid"><h3 tabindex="-1">ได้${nameOf(plant)} 1 กระถาง</h3><p>${first ? 'กระถางแรกของคุณ ติดลงสมุดสวนแล้ว' : `ตอนนี้มี ${inBag(h.save().things, plant)} กระถางในกระเป๋า`}</p></div>
<div class="row"><button type="button" class="btn" data-do="other" data-n="${n}">เลือกเมล็ดอื่น</button>${ok ? `<button type="button" class="btn main" data-do="again" data-n="${n}">ปลูก${nameOf(plant)}อีก</button>` : ''}</div><button type="button" class="text wide" data-do="stand" data-p="${plant}">วางกระถางนี้บนเกาะ</button>`;
  }
  function album(): string {
    const have = cropsOf(h.save().things);
    return `<p class="soft mid">เก็บแล้ว ${have.size} จาก ${PLANT_IDS.length} ชนิด</p><ul class="album">${PLANT_IDS.map((p) => { const c = have.get(p), secret = !!plant$(p).from && !c; return `<li><button type="button" data-page="${p}"${c ? '' : ' class="unknown"'} aria-label="${secret ? 'ดอกไม้ที่ยังไม่เคยเห็น' : nameOf(p)}${c ? ` เก็บแล้ว ${c.n}` : ' ยังไม่เคยเก็บ'}">${shot(`${p}_2`)}<b>${secret ? '???' : nameOf(p)}</b>${c ? `<small>×${c.n}</small>` : ''}</button></li>`; }).join('')}</ul>`;
  }
  /** How to get one that is not in the book yet. */
  function way(p: PlantId): string {
    const { from } = plant$(p), { things } = h.save(), have = cropsOf(things);
    if (seedsOf(things).includes(p)) return `มีเมล็ดแล้ว ปลูกแล้วโฟกัสครบ ${minutesOf(p)} นาทีก็เก็บได้${months(p) ? ` ปลูกได้ช่วง ${months(p)}` : ''}`;
    if (!from) return `ซื้อเมล็ดได้ที่ร้านค้า${months(p) ? ` ปลูกได้ช่วง ${months(p)}` : ''}`;
    const known = (from as readonly PlantId[]).find((x) => have.has(x));
    return known ? `ลองผสม${nameOf(known)}กับต้นอื่นดู` : 'ไม่มีเมล็ดขาย ต้องผสมพันธุ์เอง';
  }
  function leaf(p: PlantId): string {
    const { things, pals } = h.save(), c = cropsOf(things).get(p), bag = inBag(things, p), { fruit, from, say } = plant$(p);
    if (!c) return `${back('สมุดสวน')}<div class="stand dark">${shot(`${p}_2`)}</div><div class="ware mid"><h3 tabindex="-1">${from ? 'ยังไม่เคยเห็น' : nameOf(p)}</h3><p>${way(p)}</p></div>${seedsOf(things).includes(p) || from ? '' : `<div class="row"><button type="button" class="btn main" data-do="buy" data-p="${p}">ดูเมล็ดที่ร้าน</button></div>`}`;
    return `${back('สมุดสวน')}${model(p)}<div class="ware mid"><h3 tabindex="-1">${nameOf(p)}</h3><p>${say}</p><p class="soft">เก็บครั้งแรก ${DATE.format(c.at)} รวม ${c.n} กระถาง${bag !== c.n ? ` เหลือในกระเป๋า ${bag}` : ''}</p></div>${bag ? `<div class="row">${fruit && h.feed ? `<button type="button" class="btn" data-do="feed" data-p="${p}">ให้${nameOfPal(pals)}กิน</button>` : ''}<button type="button" class="btn main" data-do="stand" data-p="${p}">วางบนเกาะ</button></div>` : ''}`;
  }
  function mix(): string {
    const { things } = h.save(), have = PLANT_IDS.filter((p) => inBag(things, p) > 0);
    if (made) return `${model(made)}<div class="ware mid"><h3 tabindex="-1">ได้เมล็ด${nameOf(made)}</h3><p>พันธุ์ใหม่จากสวนของคุณเอง ปลูกได้ตลอด</p></div><div class="row"><button type="button" class="btn" data-go="mix">ผสมต่อ</button><button type="button" class="btn main" data-do="grow" data-p="${made}">ปลูกเลย</button></div>`;
    if (have.length < 2 && !pair.length) return `<div class="first"><div class="pairing"><span></span>${icon('plus')}<span></span></div><h3 tabindex="-1">ต้องมีสองชนิดก่อน</h3><p>เก็บจากแปลงให้ได้สองชนิด แล้วนำมาผสมกัน บางคู่จะได้พันธุ์ใหม่ที่ไม่มีขาย</p></div>`;
    const [a, b] = pair, both = a && b, could = both ? crossed(a, b) : undefined, known = could && !!get(things, `cross:${could}`);
    const slot = (p: PlantId | undefined): string => (p ? `<button type="button" data-mix="${p}" aria-label="เอา${nameOf(p)}ออก">${shot(`${p}_2`)}</button>` : '<span></span>');
    return `<div class="pairing">${slot(a)}${icon('plus')}${slot(b)}</div><p class="mid tell" role="status">${known ? `คู่นี้ได้${nameOf(could)} ซึ่งมีเมล็ดอยู่แล้ว` : tried && both ? 'คู่นี้ยังไม่ได้พันธุ์ใหม่ ต้นไม้ยังอยู่ครบ' : both ? 'ใช้อย่างละ 1 กระถาง ถ้าไม่ได้พันธุ์ใหม่ก็ไม่เสียอะไร' : 'เลือกสองชนิดที่อยากผสม'}</p>
<ul class="packs">${have.map((p) => `<li><button type="button" data-mix="${p}" aria-pressed="${pair.includes(p)}">${shot(`pot_${p}`)}<b>${nameOf(p)}</b><small>มี ${inBag(things, p)}</small></button></li>`).join('')}</ul><div class="row"><button type="button" class="btn main" data-do="cross"${both && !known && !tried ? '' : ' disabled'}>ผสมพันธุ์</button></div>`;
  }

  function html(): readonly [string, GoodId?] {
    const all = beds(), b = all.find((x) => x.n === at);
    if (tab === 'book' && page) return [leaf(page), `pot_${page}`];
    if (got) return [harvest(got), `pot_${got.plant}`];
    if (b && tab === 'beds') return b.plant && !choosing ? [one(b)] : [seeds()];
    const tabs = `<div class="pick" role="group" aria-label="หน้าในสวน">${(Object.entries(TABS) as [Tab, string][]).map(([k, name]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${name}</button>`).join('')}</div>`;
    return [tabs + (tab === 'beds' ? yard() : tab === 'book' ? album() : mix()), made && `pot_${made}`];
  }
  function paint(): void {
    const { timer } = h.save(), all = beds(), show = all.find((b) => b.ripe) ?? all.filter((b) => b.plant).sort((a, b) => b.v - a.v)[0];
    // Before a round there is time to choose a seed. During one the button makes room for "cancel".
    plot.hidden = timer.phase !== 'focus' || timer.status !== 'idle';
    if (!plot.hidden) {
      const words = show ? `สวน ${nameOf(show.plant!)} ${left(show)}` : 'สวน เลือกเมล็ดที่จะปลูก', { look } = stageOf(show?.v ?? 0), inside = show ? shot(typeof look === 'string' ? `seed_${show.plant!}` : `${show.plant}_${look}`) : `<img src="${can}" alt="" width="192" height="192">`;
      if (plot.dataset.is !== `${words}${look}`) { plot.dataset.is = `${words}${look}`; plot.innerHTML = inside; plot.ariaLabel = words; plot.classList.toggle('ripe', !!show?.ripe); plot.style.setProperty('--v', String(show && !show.ripe ? show.v : 0)); }
    }
    if (!box.matches(':popover-open')) return;
    // A planter that was picked or cleared elsewhere.
    if (at && !all.some((b) => b.n === at)) at = undefined;
    top.fill(...html());
  }
  /** Another page of the window, from its top. */
  function turn(focus = 'h3'): void { paint(); body.scrollTop = 0; body.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true }); }
  const write = (things: Save['things']): void => h.commit({ things });

  /** Put a planter down beside the companion, or as near as there is room. */
  function lay(n: number): boolean {
    const d = h.decor(), scene = { stage: landAt(h.save().rounds), items: d.items, placed: d.placed }, spot = nearest({ x: CAT.x + (n === 2 ? 1.4 : -1.1), z: CAT.z - (n === 2 ? 1.5 : 2), r: 0 }, (p) => !whyNot('planter', p, scene));
    const s = spot && step(h.save().things, [writePut({ id: `bed${n}`, g: 'planter', ...spot }, false)]);
    if (!s) { toast('รอบๆ ไม่มีที่ว่างพอ ลองเลือกที่เอง'); return false; }
    write(go(h.save().things, s, Date.now()));
    return true;
  }
  function plant(n: number, p: PlantId): void { got = undefined; choosing = false; seed = undefined; at = n; tab = 'beds'; write(sow(h.save().things, n, p, Date.now())); turn(); }
  function take(n: number): typeof got {
    const r = pick(h.save(), n, Date.now(), debug);
    if (!r) return undefined;
    write(r.things);
    return { plant: r.plant, first: r.first, n };
  }
  const reset = (): void => { at = got = page = made = seed = undefined; choosing = tried = false; pair = []; };

  body.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'), d = b?.dataset;
    if (!b || !d) return;
    const n = Number(d.n), p = d.p as PlantId, free = (): Bed | undefined => beds().find((x) => x.out && !x.plant);
    if (d.tab) { reset(); tab = d.tab as Tab; turn(`[data-tab="${tab}"]`); }
    else if (d.go === 'back') { const from = at, was = page; reset(); turn(was ? `[data-page="${was}"]` : `[data-bed="${from}"]`); }
    else if (d.go === 'mix') { reset(); turn('[data-mix]'); }
    else if (d.bed) { const x = beds().find((o) => o.n === Number(d.bed))!; if (!x.plant && !x.out && !lay(x.n)) return; if (!x.plant && seed) { plant(x.n, seed); return; } at = x.n; turn(); }
    else if (d.seed) plant(at!, d.seed as PlantId);
    else if (d.page) { page = d.page as PlantId; turn(); }
    else if (d.mix) { const x = d.mix as PlantId; tried = false; pair = pair.includes(x) ? pair.filter((o) => o !== x) : [...pair, x].slice(-2); paint(); (body.querySelector<HTMLElement>(`.packs [data-mix="${x}"]`))?.focus({ preventScroll: true }); }
    else if (d.do === 'near') { if (lay(n)) { if (seed) plant(n, seed); else { at = n; turn(); } } }
    else if (d.do === 'self') { box.hidePopover(); h.place('planter'); }
    else if (d.do === 'bed' || d.do === 'seeds' || d.do === 'buy') { box.hidePopover(); h.shop(d.do === 'bed' ? 'planter' : d.do === 'seeds' ? 'seed' : `seed_${p}`); }
    else if (d.do === 'pick') { got = take(n); turn(); }
    else if (d.do === 'again') plant(n, got!.plant);
    else if (d.do === 'other') { got = undefined; at = n; choosing = true; turn(); }
    else if (d.do === 'dig') {
      const { things } = h.save(), was = get(things, `bed:${n}`), name = nameOf(beds().find((x) => x.n === n)!.plant!);
      write(clear(things, n, Date.now())); at = undefined; turn(`[data-bed="${n}"]`);
      toast(`ขุด${name}ออกแล้ว`, { label: 'เอากลับ', run: () => { write(put(h.save().things, `bed:${n}`, was, Date.now())); open(n); } });
    } else if (d.do === 'start') { box.hidePopover(); h.start(); }
    else if (d.do === 'stand') { box.hidePopover(); h.place(`pot_${p}`); }
    else if (d.do === 'feed') { const next = use(h.save().things, p, Date.now()); if (next) { write(next); box.hidePopover(); h.feed!(p); } }
    else if (d.do === 'cross') {
      const r = cross(h.save().things, pair[0]!, pair[1]!, Date.now());
      if (r) { made = r.got; pair = []; write(r.things); turn(); } else { tried = true; paint(); }
    } else if (d.do === 'grow') { const x = free(); seed = p; made = undefined; if (x && inSeason(p, Date.now(), h.save().rounds)) plant(x.n, p); else { tab = 'beds'; turn('[data-bed]'); toast('แปลงเต็มอยู่ เก็บหรือเพิ่มแปลงก่อนนะ'); } }
  };
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') paint(); else { top.clear(); reset(); tab = 'beds'; } });
  function open(n?: number, s?: PlantId): void {
    const all = beds(), x = n ? all.find((b) => b.n === n) : all.find((b) => b.ripe) ?? all.find((b) => b.out && !b.plant) ?? (all.filter((b) => b.plant).length === 1 ? all.find((b) => b.plant) : undefined);
    if (box.matches(':popover-open')) box.hidePopover();
    reset(); tab = 'beds'; seed = s;
    if (s) { const f = all.find((b) => b.out && !b.plant); if (f && inSeason(s, Date.now(), h.save().rounds)) { box.showPopover(); plant(f.n, s); return; } }
    else if (x && (x.out || x.plant)) at = x.n;
    box.showPopover();
  }
  plot.onclick = () => open();
  return {
    paint, open,
    tend(id) {
      const b = beds().find((x) => x.id === id);
      if (!b) return;
      if (!b.plant) { open(b.n); return; }
      if (!b.ripe) { toast(`${nameOf(b.plant)} ${left(b)}`, { label: 'ดูสวน', run: () => open(b.n) }); return; }
      const r = take(b.n);
      if (r) toast(`ได้${nameOf(r.plant)} 1 กระถาง${r.first ? ' ติดลงสมุดสวนแล้ว' : ''}`, { label: 'ปลูกต่อ', run: () => open(b.n) });
    },
  };
}
