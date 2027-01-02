import { blip } from '../chime';
import { BEDS, keptAt, type Kept, LIFTS, lookOf, nearest, SIZES, sites, sizing, spare, TURN, whyNot, whyNotItem, type Placed, type Pose, type Scene } from '../build';
import { once } from '../count';
import { rename, themesOf, TOWN_NAME, townName, type Decor } from '../decor';
import { fresh, go, lines, layOut, planAt, savePlan, SLOTS, step, writeAway, writeLook, writeMove, writePut, writeSwap, writeTheme, type Step, type Write } from '../edit';
import { ONCE, DYES, good$, GOODS, SHELVES, stands, type Dye, type GoodId, type Shelf } from '../goods';
import { KINDS } from '../island';
import { buy, owned } from '../purse';
import { debug } from '../save';
import { companion, nameOfPal, neighbours } from '../pal';
import { PLOTS, type PlotId } from '../plots';
import type { Save } from '../save';
import type { Things } from '../things';
import type { ThemeId } from '../theme';
import { fromTown, LOTS, nameOf, OWN, plotsOf, stageAt } from '../world/layout';
import type { Target, World } from '../world/world';
import { $, esc, icon, say } from './dom';
import { shot } from './shots';
import { toast } from './toast';
import { deal, missing, offer } from './tryon';

export interface Builder {
  readonly on: boolean;
  /** Is it the dream island that is shown? */
  readonly dream: boolean;
  /** Start arranging, with one of these in hand if asked, or at a piece of land. */
  open(g?: GoodId, c?: Dye, at?: PlotId): void;
  previewPlot(at: PlotId): void;
  /** Stand one on the island that is not bought yet. */
  attempt(g: GoodId, c?: Dye): void;
  paint(): void;
  /** The time that is left, while a round runs. */
  clock(text: string): void;
}
interface Hands { world(): World | undefined; /** Says why when there is no scene. */ none(): boolean; save(): Save; decor(): Decor; commit(next: Partial<Save>): void; /** Show the island again: the real one or the dream. */ again(): void; shop(at?: GoodId | Shelf): void }
const THEME_NAMES: Record<ThemeId, string> = { spring: 'ฤดูใบไม้ผลิ', sakura: 'ซากุระ', autumn: 'ใบไม้ร่วง', sea: 'เมืองริมทะเล' };
const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** Where the camera looks while arranging. */
type Where = 'home' | 'town' | PlotId;
type Hand = { pose: Pose; from: Pose | undefined; no: string | undefined } & ({ g: GoodId; id: string; c?: Dye; was?: Dye; /** Only tried: not bought, and not written anywhere. */ trial?: true } | { item: number });

/** Arranging the island: a tray of things below, the island above it, and whatever is in hand. */
export function setupBuild({ world, none, save, decor, commit, again, shop }: Hands): Builder {
  const page = $('build'), panel = $('build-panel'), menu = $('build-menu'), menuBody = $('build-menu-body'), why = $('build-why'), sign = $<HTMLButtonElement>('build-name'), field = $<HTMLInputElement>('build-field'), back = $<HTMLButtonElement>('build-undo'), forth = $<HTMLButtonElement>('build-redo');
  let on = false, dream = false, where: Where = 'home', hand: Hand | undefined, lot: number | undefined, swapping = false, wall = false, done: Step[] = [], undone: Step[] = [], last: Placed | undefined, was = '', menuWas = '', shelf: Shelf = 'seat', sure = false, came = false;

  const scene = (): Scene => { const d = decor(); return { land: d.land, items: d.items, placed: d.placed }; };
  /** Every part of the island there is now, in the order the button goes through them. */
  const parts = (): [Where, string][] => { const { land } = decor(); return [['home', 'หน้าเกาะ'], ...(stageAt(save().rounds) ? [['town', 'หมู่บ้าน'] as [Where, string]] : []), ...PLOTS.flatMap((p, i): [Where, string][] => (plotsOf(land) >> i & 1 ? [[p.id, p.name]] : []))]; };
  const next = (): [Where, string] => { const all = parts(); return all[(all.findIndex(([w]) => w === where) + 1) % all.length]!; };
  function look(to: Where): void { where = to; world()?.over(to === 'home' || to === 'town' ? to === 'town' : PLOTS.find((p) => p.id === to)!); }
  const refuse = (p: Pose): string | undefined => (!hand ? undefined : 'item' in hand ? whyNotItem(hand.item, p, scene()) : whyNot(hand.g, p, scene(), hand.trial ? undefined : hand.id));
  /** The animals a spot is kept for are pictured as themselves. */
  const who = (k: Kept): Kept => (k.for === 'เพื่อนคู่หู' ? { ...k, art: companion(save().pals) } : k.for === 'เพื่อนบ้าน' ? { ...k, art: neighbours(save().pals)[0] ?? 'dog' } : k);
  function hold(): void {
    if (hand) world()?.hold({ ...hand.pose, ok: !hand.no, ...(hand.no && { kept: keptAt('item' in hand ? hand.item : hand.g, hand.pose, decor().items).map(who) }), ...('item' in hand ? { item: hand.item } : { g: hand.g, id: hand.id, ...(hand.c && { c: hand.c }) }) }); else world()?.hold(undefined);
    say(why, hand?.no ?? ''); why.hidden = !hand?.no;
  }
  function move(x: number, z: number, r = hand!.pose.r): void {
    const p = { ...hand?.pose, x: Math.round(x * 2) / 2, z: Math.round(z * 2) / 2, r };
    if (!hand || (p.x === hand.pose.x && p.z === hand.pose.z && p.r === hand.pose.r)) return;
    sure = false;
    hand = { ...hand, pose: p, no: refuse(p) }; hold(); paint();
  }
  /** Write this down as one step that can be taken back. */
  function write(writes: readonly Write[]): boolean { const s = step(save().things, writes); if (s) act(s); return !!s; }
  function act(s: Step, things = save().things, now = Date.now()): void { done.push(s); undone = []; commit({ things: go(things, s, now) }); }
  function rewind(forward: boolean): void {
    const s = (forward ? undone : done).pop();
    if (!s) return;
    drop(); (forward ? done : undone).push(s); commit({ things: go(save().things, s, Date.now(), !forward) });
  }
  function drop(): void { sure = false; tool = 'move'; startPose = undefined; hand = undefined; lot = undefined; swapping = false; hold(); world()?.mark([]); paint(); }

  /** Take one out of the bag, where there is room for it. */
  function take(what: { g: GoodId; c?: Dye } | { item: number }, near?: Pose): boolean {
    const spot = near ?? { ...world()!.spot, r: 0 }, s = scene(), at = nearest(spot, (p) => !('item' in what ? whyNotItem(what.item, p, s) : whyNot(what.g, p, s)));
    if (!at) { toast('แถวนี้ไม่มีที่ว่างแล้ว ลองเลื่อนไปที่อื่น'); return false; }
    lot = undefined; swapping = false; world()?.mark([]);
    hand = { pose: at, from: undefined, no: undefined, ...('item' in what ? what : { ...what, id: fresh(save().things, dream, what.g) }) };
    hold(); paint(); return true;
  }
  function attempt(g: GoodId, c?: Dye): void {
    last = undefined;
    if (!take({ g, ...(c && { c }) }, { x: 3.5, z: 3, r: 0 })) {
      if (came) shut();
      shop(g); return;
    }
    if (hand && 'g' in hand) { hand = { ...hand, trial: true }; paint(); world()?.over({ x: hand.pose.x, z: hand.pose.z, r: Math.max(...good$(g).size) / 2 }); }
  }
  /** Give it back. Whoever came out of the shop for it is taken there again. */
  function untry(): void {
    if (!hand || !('g' in hand)) return;
    const { g } = hand;
    drop(); if (came) shut(); else look(where); shop(g);
  }
  /** It is mine now, and stays where it is. */
  function pay(): void {
    if (!sure || !hand || !('g' in hand) || !hand.trial) return;
    sure = false;
    const no = refuse(hand.pose);
    if (no) { hand = { ...hand, no }; hold(); paint(); return; }
    const { trial: _, ...h } = hand, current = save();
    if (h.g === 'planter' && (owned(current.things).get('planter') ?? 0) >= BEDS) {
      untry(); toast('มีกระถางครบแล้ว'); return;
    }
    const now = Date.now(), things = buy(current, h.g, now, debug);
    if (!things) { toast('เปลือกหอยไม่พอแล้ว'); paint(); return; }
    came = false; blip('coin');
    hand = { ...h, id: fresh(things, false, h.g), no: undefined };
    place(things, now);
    toast(`ได้${good$(h.g).name}แล้ว`);
  }
  function pick(on: Target): void {
    drop();
    if ('fixed' in on) { toast(`${on.fixed}อยู่ที่เดิมเสมอ ย้ายไม่ได้`); return; }
    const d = decor();
    if ('put' in on) { const p = d.placed.find((o) => o.id === on.put); if (p) { const pose = { x: p.x, z: p.z, r: p.r, ...sizing(p.g, p.s, p.y) }; hand = { g: p.g, id: p.id, ...(p.c && { c: p.c, was: p.c }), pose, from: pose, no: undefined }; } }
    else if ('item' in on) { const it = d.items[on.item]!, pose = { x: it.x, z: it.z, r: 0 }; hand = { item: on.item, pose, from: pose, no: undefined }; }
    else { lot = on.lot; world()?.mark([], sites(save().things, dream)(lot)); }
    hold(); paint();
  }
  function place(purchased?: Things, at?: number): void {
    if (!hand) return;
    if (hand.no) { why.classList.remove('shake'); void why.offsetWidth; why.classList.add('shake'); return; }
    if ('g' in hand && hand.trial) { sure = missing(save(), hand.g) <= 0; paint(); return; }
    const h = hand, { pose } = h, fresh = !h.from;
    blip('set');
    hand = undefined;
    if ('item' in h) { const moved = !h.from || h.from.x !== pose.x || h.from.z !== pose.z || h.from.r !== pose.r; if (moved) write([writeMove(h.item, pose, dream)]); drop(); return; }
    const now: Placed = { id: h.id, g: h.g, ...pose, ...(h.c && { c: h.c }) }, before = last;
    const s = step(save().things, [writePut(now, dream)]);
    if (s) act(s, purchased, at);
    drop();
    // Paths and fences go on where the last piece ended.
    if (!fresh || !(good$(h.g).flat || good$(h.g).pack) || (!dream && !(spare(save().things).get(h.g) ?? 0))) { last = undefined; return; }
    const [w] = good$(h.g).size, near = before && before.g === h.g && Math.hypot(before.x - now.x, before.z - now.z) < 1.6, dx = near ? now.x - before.x : Math.cos(now.r * TURN) * w, dz = near ? now.z - before.z : -Math.sin(now.r * TURN) * w;
    last = now; take({ g: h.g, ...(h.c && { c: h.c }) }, { x: now.x + dx, z: now.z + dz, r: now.r });
  }
  function store(): void {
    if (!hand) return;
    const h = hand; hand = undefined; last = undefined;
    if (h.from) write([('item' in h ? writeMove(h.item, 'away', dream) : writeAway(h.id, dream))]);
    drop();
  }
  /** The building that belongs to the lot at this place, whether it stands yet or not. */
  const ownerOf = (place: number): number => { const to = sites(save().things, dream); return LOTS.findIndex((_, i) => to(i) === place); };
  const choices = (): number[] => { const at = sites(save().things, dream)(lot!), stage = stageAt(save().rounds); return LOTS.flatMap((l, i) => (i !== at && l.stage <= stage && l.nook === LOTS[lot!]!.nook ? [i] : [])); };
  function swap(place: number): void {
    const to = sites(save().things, dream), mine = lot!;
    swapping = false; write(writeSwap(mine, ownerOf(place), to, dream)); lot = mine; world()?.mark([], place); paint();
  }

  /* ---- size and height of the thing in hand ---- */
  let tuning = false, tool: 'move' | 'rotate' | 'scale' = 'move', startPose: Pose | undefined;
  const SIZE = { s: ['ขนาด', SIZES], y: ['ความสูง', LIFTS] } as const;
  const shown = (axis: 's' | 'y', v: number): string => (axis === 's' ? `${Math.round(v * 100)}%` : `${Math.round(v * 100) / 100}`);
  const sliders = (pose: Pose): string => `<div class="adjust">${(['s', 'y'] as const).map((a) => { const [name, [least, most, step]] = SIZE[a], v = pose[a] ?? (a === 's' ? 1 : 0); return `<label class="adjust-line"><span>${name}</span><input type="range" data-size="${a}" min="${least}" max="${most}" step="${step}" value="${v}"><output>${shown(a, v)}</output></label>`; }).join('')}</div>`;
  function preview(pose: Pose): void {
    if (!hand) return;
    sure = false; hand = { ...hand, pose, no: refuse(pose) }; hold();
  }
  /** While the slider is held the thing follows; the panel is drawn again only when it is let go. */
  const resize = (e: Event): void => {
    const el = e.target as HTMLInputElement, axis = el.dataset.size as 's' | 'y' | undefined;
    if (!axis || !hand || !('g' in hand)) return;
    const { s: _, y: __, ...at } = hand.pose, next = { ...hand.pose, [axis]: Number(el.value) }, pose = { ...at, ...sizing(hand.g, next.s, next.y) };
    preview(pose);
    el.nextElementSibling!.textContent = shown(axis, Number(el.value));
    if (e.type === 'change') { paint(); panel.querySelector<HTMLElement>(`[data-size="${axis}"]`)?.focus({ preventScroll: true }); }
  };

  /* ---- what the panel shows ---- */
  const dots = (now: Dye | undefined, plain = ''): string => `<div class="dots" role="group" aria-label="สี">${plain}${(Object.entries(DYES) as [Dye, readonly [string, string]][]).map(([k, [name, c]]) => `<button type="button" data-dye="${k}" aria-pressed="${k === now}" aria-label="สี${name}" style="--c:${c}"></button>`).join('')}</div>`;
  const act$ = (what: string, name: string, pic: string, main = false): string => `<button type="button" class="btn${main ? ' main' : ''}" data-do="${what}">${icon(pic)}${name}</button>`;
  function tray(): string {
    const { things, items } = save(), all = dream ? (Object.keys(GOODS) as GoodId[]).filter((g) => stands(g) && good$(g).shelf === shelf).map((g) => [g, 0] as const) : [...spare(things)].filter(([, n]) => n > 0), away = new Map<string, number[]>();
    decor().items.forEach((it, i) => { if (!it.size) away.set(it.kind, [...(away.get(it.kind) ?? []), i]); });
    const tile = (data: string, pic: string, name: string, n: number): string => `<li><button type="button" ${data} aria-label="วาง${name}${n ? ` เหลือ ${n}` : ''}">${shot(pic)}<span>${name}</span>${n > 1 ? `<i class="count">${n}</i>` : ''}</button></li>`;
    const goods = all.map(([g, n]) => tile(`data-take="${g}"`, g, good$(g).name, n)), mine = [...away].map(([k, list]) => tile(`data-item="${list[0]}"`, k, KINDS[items[list[0]!]!.kind].name, list.length));
    const signs = dream ? `<div class="signs" role="group" aria-label="หมวดของ">${(Object.entries(SHELVES) as [Shelf, string][]).filter(([k]) => !ONCE.includes(k)).map(([k, name]) => `<button type="button" data-shelf="${k}" aria-pressed="${k === shelf}">${name}</button>`).join('')}</div>` : '';
    const jump = parts().length > 1 ? `<button type="button" class="text" data-do="next">${next()[1]}</button>` : '';
    return `<div class="over"><p class="hint">${goods.length + mine.length ? 'แตะของในถาดเพื่อวาง หรือแตะของบนเกาะเพื่อย้าย' : 'กระเป๋าว่างอยู่ แตะต้นไม้ บ้าน หรือของบนเกาะเพื่อย้ายได้เลย'}</p>${jump}</div>${signs}<ul class="tray">${mine.join('')}${goods.join('')}${dream ? '' : `<li><button type="button" class="more" data-do="shop">${icon('plus')}<span>ไปร้านค้า</span></button></li>`}</ul>`;
  }
  function inHand(h: Hand): string {
    const name = 'item' in h ? KINDS[save().items[h.item]!.kind].name : good$(h.g).name, dye = 'g' in h ? dots(h.c ?? good$(h.g).dye, good$(h.g).dye ? '' : `<button type="button" class="plain" data-dye="" aria-pressed="${!h.c}" aria-label="สีเดิม"></button>`) : '';
    const more = 'g' in h && !good$(h.g).flat ? `<button type="button" class="text" data-do="tune" aria-expanded="${tuning}">${tuning ? 'ซ่อนขนาดและความสูง' : 'ปรับขนาดและความสูง'}</button>${tuning ? `${sliders(h.pose)}<button type="button" class="text" data-do="plain">รีเซ็ตขนาดและความสูง</button>` : ''}` : '';
    const tools = `<div class="adjust-row">
      <button type="button" class="btn" data-tool="move" aria-pressed="${tool === 'move'}">ย้าย</button>
      <button type="button" class="btn" data-tool="rotate" aria-pressed="${tool === 'rotate'}">ลากเพื่อหมุน</button>
      ${'g' in h && !good$(h.g).flat ? `<button type="button" class="btn" data-tool="scale" aria-pressed="${tool === 'scale'}">ลากเพื่อย่อขยาย</button>` : ''}
      </div>`;
    if ('g' in h && h.trial) return `${offer(save(), h.g, sure)}${sure ? '' : dye + more + tools}${deal(save(), h.g, sure, act$('turn', 'หมุน', 'turn'))}`;
    return `<p class="hint"><b>${name}</b> ลากหรือแตะพื้นเพื่อเลือกที่</p>${dye}${more}${tools}<div class="row">${h.from ? act$('store', 'เก็บ', 'box') : act$('cancel', 'ยกเลิก', 'close')}${act$('turn', 'หมุน', 'turn')}${act$('place', 'วาง', 'check', true)}</div>`;
  }
  function building(n: number): string {
    const b = decor().town.find((t) => t.lot === n);
    if (!b) return tray();
    const s = save(), name = nameOf(typeof OWN.get(n) === 'undefined' ? b : { ...b, tier: 1 }, neighbours(s.pals).map((w) => nameOfPal(s.pals, w))), home = typeof OWN.get(n) === 'number', look = lookOf(s.things, n, dream), nook = LOTS[n]!.nook;
    if (swapping) return `<p class="hint"><b>${esc(name)}</b> แตะวงสีขาวที่อยากย้ายไป</p><div class="row">${act$('noswap', 'ยกเลิก', 'close')}</div>`;
    const sides = home || nook ? '' : `<div class="pick" role="group" aria-label="ทาสีส่วนไหน"><button type="button" data-do="roof" aria-pressed="${!wall}">หลังคา</button><button type="button" data-do="wall" aria-pressed="${wall}">ผนัง</button></div>`;
    const now = wall && !nook ? look.w : look.c;
    return `<p class="hint"><b>${esc(name)}</b></p>${home ? '' : `<div class="paint">${sides}${dots(now, `<button type="button" class="plain" data-dye="" aria-pressed="${!now}" aria-label="สีเดิม"></button>`)}</div>`}<div class="row">${act$('swap', 'ย้ายที่', 'swap')}${act$('turnhouse', 'หมุน', 'turn')}${act$('cancel', 'เสร็จ', 'check', true)}</div>`;
  }
  function paint(): void {
    if (!on) return;
    const html = hand ? inHand(hand) : lot !== undefined ? building(lot) : tray();
    if (html !== was) {
      const focus = panel.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset : undefined, scroll = panel.querySelector('.tray')?.scrollLeft ?? 0;
      was = html; panel.innerHTML = html;
      const list = panel.querySelector('.tray'); if (list) list.scrollLeft = scroll;
      const key = focus && Object.entries(focus)[0]; if (key) (panel.querySelector<HTMLElement>(`[data-${key[0]}="${key[1]}"]`) ?? panel.querySelector<HTMLElement>('.btn.main, button'))?.focus({ preventScroll: true });
      fit();
    }
    back.disabled = !done.length; forth.disabled = !undone.length;
    page.classList.toggle('dream', dream); say($('build-sign'), dream ? 'เกาะฝัน' : townName(save().things) || 'ตั้งชื่อเกาะ');
    paintMenu();
  }
  /** Keep what matters above the panel, or beside it. */
  function fit(): void {
    const p = panel.getBoundingClientRect(), beside = p.left > innerWidth * 0.4, top = $('build-top').getBoundingClientRect().bottom;
    document.body.style.setProperty('--panel', `${beside ? 0 : innerHeight - p.top}px`);
    world()?.within({ x: 0, y: top, width: beside ? p.left : innerWidth, height: (beside ? innerHeight : p.top) - top });
  }

  /* ---- the menu ---- */
  function paintMenu(): void {
    if (!menu.matches(':popover-open')) return;
    const { things } = save(), mine = themesOf(things, dream), now = decor().theme;
    const plans = Array.from({ length: SLOTS }, (_, i) => { const p = planAt(things, i); return `<li><span><b>แบบที่ ${i + 1}</b><small>${p ? `${DATE.format(p.at)} · วางไว้ ${p.count} ชิ้น` : 'ยังว่างอยู่'}</small></span>${p ? `<button type="button" class="btn" data-plan="${i}">ใช้</button>` : ''}<button type="button" class="btn" data-keep="${i}">${p ? 'บันทึกทับ' : 'บันทึก'}</button></li>`; }).join('');
    const html = `<div class="pick" role="group" aria-label="กำลังแต่งเกาะไหน"><button type="button" data-do="real" aria-pressed="${!dream}">เกาะจริง</button><button type="button" data-do="dream" aria-pressed="${dream}">เกาะฝัน</button></div>
<p class="soft">${dream ? 'ลองวางได้ทุกอย่างโดยไม่ใช้เปลือกหอย เกาะจริงไม่เปลี่ยนจนกว่าจะกดใช้' : 'เกาะฝันมีของครบทุกชิ้นให้ลองวางฟรี ไม่กระทบเกาะจริง'}</p>
${dream ? '<div class="row"><button type="button" class="btn" data-do="copy">เริ่มจากเกาะจริง</button><button type="button" class="btn main" data-do="use">ใช้กับเกาะจริง</button></div>' : ''}
<h3>ธีมเกาะ</h3><div class="themes">${(Object.keys(THEME_NAMES) as ThemeId[]).map((t) => { const have = mine.includes(t); return `<button type="button" data-theme="${t}" aria-pressed="${t === now}">${shot(`theme_${t}`)}<span>${THEME_NAMES[t]}</span>${have ? '' : `<small>${icon('lock')}ดูในร้าน</small>`}</button>`; }).join('')}</div>
<h3>แบบที่บันทึกไว้</h3><ul class="plans">${plans}</ul>
<button type="button" class="btn wide" data-do="clear">เก็บของที่วางทั้งหมดเข้ากระเป๋า</button>`;
    if (html !== menuWas) { menuWas = html; menuBody.innerHTML = html; }
  }
  function visit(next: boolean): void {
    if (next === dream) return;
    drop(); done = []; undone = []; dream = next;
    // The first dream begins where the real island is.
    const { things } = save();
    if (dream && !Object.keys(things).some((k) => k.startsWith('dream:'))) { const s = layOut(things, lines(things, false), true); if (s) commit({ things: go(things, s, Date.now()) }); }
    again(); if (!parts().some(([w]) => w === where)) look('home'); paint();
  }
  menuBody.onclick = (e) => {
    const d = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset, { things } = save();
    if (!d) return;
    if (d.do === 'real' || d.do === 'dream') visit(d.do === 'dream');
    else if (d.theme) { if (themesOf(things, dream).includes(d.theme as ThemeId)) write([writeTheme(d.theme, dream)]); else { menu.hidePopover(); shop(`theme_${d.theme}` as GoodId); } }
    else if (d.keep) { commit({ things: savePlan(things, Number(d.keep), dream, Date.now()) }); toast(`บันทึกเป็นแบบที่ ${Number(d.keep) + 1} แล้ว`); }
    else if (d.plan || d.do === 'clear' || d.do === 'copy') {
      drop();
      const s = layOut(things, d.plan ? planAt(things, Number(d.plan))?.lines ?? [] : d.do === 'copy' ? lines(things, false) : lines(things, dream).filter((l) => !l.startsWith('p ')), dream);
      if (s) { act(s); toast(d.plan ? `ใช้แบบที่ ${Number(d.plan) + 1} แล้ว` : d.do === 'copy' ? 'เกาะฝันเหมือนเกาะจริงแล้ว' : 'เก็บของเข้ากระเป๋าแล้ว', { label: 'เอากลับ', run: () => rewind(false) }); }
    } else if (d.do === 'use') {
      const plan = lines(things, true), s = layOut(things, plan, false);
      visit(false); if (s) act(s);
      const missing = plan.filter((l) => l.startsWith('p ')).length - decor().placed.length;
      menu.hidePopover();
      if (missing > 0) toast(`ใช้กับเกาะจริงแล้ว ยังขาด ${missing} ชิ้นที่ยังไม่ได้ซื้อ`, { label: 'ไปร้านค้า', run: () => shop() });
      else if (s) toast('ใช้กับเกาะจริงแล้ว', { label: 'เอากลับ', run: () => rewind(false) }); else toast('เกาะจริงเหมือนเกาะฝันอยู่แล้ว');
    }
  };
  menu.addEventListener('toggle', (e) => { menuWas = ''; if ((e as ToggleEvent).newState === 'open') paintMenu(); });

  /* ---- hands ---- */
  panel.onclick = (e) => {
    const d = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset;
    if (!d) return;
    if (d.tool === 'move' || d.tool === 'rotate' || d.tool === 'scale') { tool = d.tool; paint(); return; }
    if (d.take) { last = undefined; take({ g: d.take as GoodId }); }
    else if (d.item) take({ item: Number(d.item) });
    else if (d.shelf) { shelf = d.shelf as Shelf; paint(); }
    else if (d.dye !== undefined) {
      const c = (d.dye || undefined) as Dye | undefined;
      if (hand && 'g' in hand) { const { c: _, ...h } = hand; hand = { ...h, ...(c && { c }) }; hold(); paint(); }
      else if (lot !== undefined) { const { c: roof, w, r } = lookOf(save().things, lot, dream), side = wall && !LOTS[lot]!.nook, C = side ? roof : c, W = side ? c : w; write([writeLook(lot, { ...(C && { c: C }), ...(W && { w: W }), ...(r && { r }) }, dream)]); }
    }
    else switch (d.do) {
      case 'turn': turn(); break;
      case 'tune': tuning = !tuning; paint(); break;
      case 'plain': if (hand) { const { s: _, y: __, ...pose } = hand.pose; hand = { ...hand, pose, no: refuse(pose) }; sure = false; hold(); paint(); } break;
      case 'place': case 'sure': place(); break;
      case 'unsure': sure = false; paint(); break;
      case 'pay': pay(); break;
      case 'untry': untry(); break;
      case 'store': store(); break;
      case 'cancel': last = undefined; drop(); break;
      case 'shop': shop(); break;
      case 'next': look(next()[0]); paint(); break;
      case 'roof': case 'wall': wall = d.do === 'wall'; paint(); break;
      case 'turnhouse': if (lot !== undefined) { const l = lookOf(save().things, lot, dream); write([writeLook(lot, { ...l, r: ((l.r ?? 0) + 1) % 8 }, dream)]); } break;
      case 'swap': swapping = true; world()?.mark(choices(), sites(save().things, dream)(lot!)); paint(); break;
      case 'noswap': swapping = false; world()?.mark([], sites(save().things, dream)(lot!)); paint(); break;
    }
  };
  panel.oninput = panel.onchange = resize;
  // Tiles stay square to each other, everything else turns by an eighth.
  const turn = (): void => { if (hand) move(hand.pose.x, hand.pose.z, (hand.pose.r + ('g' in hand && good$(hand.g).flat ? 2 : 1)) % 8); };
  const ears = {
    tap(on: Target | undefined, x: number, z: number): void {
      if (swapping) {
        const free = choices(), near = free.map((i) => { const l = LOTS[i]!, [a, b] = fromTown(l.u, l.v); return [i, Math.hypot(a - x, b - z)] as const; }).sort((a, b) => a[1] - b[1])[0], tapped = on && 'lot' in on ? sites(save().things, dream)(on.lot) : -1;
        if (free.includes(tapped)) swap(tapped); else if (near && near[1] < 2.2) swap(near[0]);
        return;
      }
      const same = hand?.from && hand.from.x === hand.pose.x && hand.from.z === hand.pose.z && hand.from.r === hand.pose.r && hand.from.s === hand.pose.s && hand.from.y === hand.pose.y && ('item' in hand || hand.c === hand.was);
      if (hand && !(on && same)) { if (tool === 'move') move(x, z); } else if (on) pick(on); else if (lot !== undefined) drop();
    },
    startDrag(): void { startPose = hand?.pose; },
    drag(x: number, z: number, over: boolean): void {
      const from = startPose;
      if (!hand || !from) return;
      if (tool === 'move') move(x, z);
      else if (tool === 'rotate') {
        const step = 'g' in hand && good$(hand.g).flat ? 2 : 1;
        move(from.x, from.z, ((from.r + Math.round((x - from.x) * 2 / step) * step) % 8 + 8) % 8);
      } else if ('g' in hand && !good$(hand.g).flat) {
        const { s, y, ...position } = from;
        const pose = { ...position, ...sizing(hand.g, (s ?? 1) + (from.z - z) * 0.25, y) };
        if (pose.s !== hand.pose.s) { preview(pose); paint(); }
      }
      if (over) startPose = undefined;
    },
  };
  back.onclick = () => rewind(false); forth.onclick = () => rewind(true);
  $('build-done').onclick = shut;
  sign.onclick = () => { if (dream) { menu.showPopover(); return; } sign.hidden = true; field.hidden = false; field.value = townName(save().things); field.focus(); field.select(); };
  field.maxLength = TOWN_NAME;
  const named = (keep: boolean): void => { if (field.hidden) return; const name = field.value.trim(); field.hidden = true; sign.hidden = false; if (keep && name !== townName(save().things)) commit({ things: rename(save().things, name, Date.now()) }); };
  field.onblur = () => named(true);
  field.onkeydown = (e) => { if (e.isComposing) return; if (e.key === 'Enter') field.blur(); if (e.key === 'Escape') { e.stopPropagation(); named(false); sign.focus(); } };
  addEventListener('keydown', (e) => {
    if (!on || e.target instanceof HTMLInputElement || document.querySelector('.sheet:popover-open')) return;
    const way = ({ ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] } as Record<string, [number, number]>)[e.key];
    if (e.key === 'Escape' && hand && 'g' in hand && hand.trial) { if (sure) { sure = false; paint(); } else untry(); }
    else if (e.key === 'Escape') { if (hand || lot !== undefined) { last = undefined; drop(); } else shut(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); rewind(e.shiftKey); }
    else if (hand && way) { e.preventDefault(); move(hand.pose.x + way[0], hand.pose.z + way[1]); }
    else if (hand && e.key.toLowerCase() === 'r') turn();
    else if (hand && (e.key === 'Delete' || e.key === 'Backspace')) store();
    else if (hand && e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) { if (sure) pay(); else place(); }
  });
  addEventListener('resize', () => { if (on) requestAnimationFrame(fit); });

  function shut(): void {
    if (!on) return;
    drop(); named(true); on = false; dream = false; came = false; last = undefined; done = []; undone = [];
    if (menu.matches(':popover-open')) menu.hidePopover();
    page.hidden = true; document.body.classList.remove('build'); world()?.within(undefined); world()?.arrange(undefined); again();
    document.querySelector<HTMLElement>('.tool[popovertarget=bag]')?.focus();
  }
  return {
    get on() { return on; }, get dream() { return dream; },
    open(g, c, at) {
      if (none()) return;
      once('use:build');
      if (!on) { on = true; where = 'home'; was = ''; page.hidden = false; document.body.classList.add('build'); paint(); world()!.arrange(ears); fit(); $('build-done').focus({ preventScroll: true }); }
      if (at && parts().some(([w]) => w === at)) { look(at); paint(); }
      if (g) { if (dream) visit(false); last = undefined; take({ g, ...(c && { c }) }, { x: 3.5, z: 3, r: 0 }); }
    },
    previewPlot(at) { this.open(); if (!on) return; visit(true); look(at); paint(); },
    attempt(g, c) { const was = on; this.open(); if (!on) return; if (dream) visit(false); came = !was; attempt(g, c); },
    paint, clock(text) { say($('build-clock'), text); },
  };
}
