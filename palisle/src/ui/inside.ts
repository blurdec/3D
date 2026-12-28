import { caught, collection, keyOf, leaf, onShow } from '../collection';
import { bake, eat, enough, FAVOURITE, inBox, isSweet, needs, readable, SWEETS, type Sweet } from '../bakery';
import type { Species } from '../card';
import { cloth$, CLOTH_IDS } from '../clothes';
import { daysOf, dayKey, long, week } from '../stats';
import { rename, TOWN_NAME, townName } from '../decor';
import { FOR_SALE, priceOf } from '../economy';
import { bedsOf, inSeason, seedsOf } from '../garden';
import { goalOf } from '../goals';
import { DYES, good$, PAINT, type Dye, type GoodId, type Shelf } from '../goods';
import { nextUnlock, RANKS, UNLOCKS } from '../island';
import { letters, wasRead } from '../letters';
import { booksOf, standOf } from '../books';
import { pins } from '../bulletin';
import { waiting } from '../capsule';
import type { Which } from '../paper';
import { bondOf, companion, FOLK, nameOfPal, sizeOf, together } from '../pal';
import { plant$, PLANT_IDS, type PlantId } from '../plants';
import { buy, owned } from '../purse';
import { blip } from '../chime';
import { cozyOf, furnish, homeOf, hoursOf, keeperOf, nameOfRoom, paintHome, piecesFor, roomLayout, roomPose, ROOM_DEFAULT, useRoomLayout, type RoomPose, type Piece, settleIn, settlers, shut, SPOT_IDS, SPOTS, spotOf, type Door, type Home, type Spot } from '../rooms';
import { debug, type Save, type Settings } from '../save';
import { flip, LAYERS, type Layer } from '../sound';
import { temperOf } from '../temper';
import { goodOf } from '../wardrobe';
import type { Visit } from '../world/inside';
import type { Clip } from '../world/pals';
import type { Company, World } from '../world/world';
import { front } from './books';
import type { Mail } from '../friends';
import { $, esc, icon, say } from './dom';
import { artOf } from './postcard';
import { freshPaper } from './paper';
import { BACKS, PHOTOS } from './portraits';
import { shells } from './shop';
import { roomShot, shot } from './shots';
import { skyShot } from './sky';
import { toast } from './toast';
import { deal, offer } from './tryon';
import { get, put } from '../things';
import { GAP } from '../tongue';

interface Hands {
  world(): World | undefined; /** Says why when there is no scene. */ none(): boolean; save(): Save; company(): Company; commit(next: Partial<Save>): void;
  settings(next: Partial<Settings>): void;
  /** Play or stop the sounds again after the room has changed. */ hear(): void;
  shop(at: GoodId | Shelf): void; closet(): void; garden(p?: PlantId): void; letter(id?: string): void; /** Postcards from friends. Nothing for whoever has no friends' page. */ cards(): readonly Mail[] | undefined; card(id: string): void; write(): void; photo(): void; arrange(): void; place(g: GoodId): void;
  /** The whole island, from outside. */ over(): void;
  /** The collection book, at one piece of it. */ book(at?: string): void; /** The companion's birthday. */ born(): string | undefined;
  /** The bookshelf in the notebook, or one book on it. */ shelf(id?: string): void; /** Where covers and ink are chosen. */ dress(book: Which): void;
}
export interface Rooms {
  /** Where someone is, and whether the timer runs there or they only look around. */
  readonly at: Door | undefined;
  readonly cozy: boolean;
  /** Who the room is about: the companion, or whoever sits for the picture. */
  readonly who: Species | undefined;
  /** `attempt` stands there without being bought. */
  go(to: Door, how?: { cozy?: boolean; spot?: Spot; attempt?: { g: GoodId; c?: Dye } }): Promise<void>;
  /** Straight out, for what needs the island. */
  out(): void;
  /** Out through the door. */
  leave(): void;
  /** Go on where the timer ran last time. */
  back(): Promise<void>;
  /** Someone tapped a piece of furniture. */
  spot(s: Spot): void;
  fit(): void; paint(): void; clock(text: string): void;
}
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }), WEEKDAY = new Intl.DateTimeFormat('th-TH', { weekday: 'narrow' });
const TUNES: Partial<Record<Layer, string>> = { waves: 'คลื่นทะเล', rain: 'ฝนโปรย', cafe: 'ร้านกาแฟ', fire: 'เตาผิง', music: 'ดนตรีเบาๆ' };
/** Quiet things to do on the secret island: what the button says, what the companion does, and what it says. */
const IDLE = {
  spring: ['แช่น้ำอุ่น', 'Stretching', ['อุ่นไปถึงปลายหูเลย', 'ขอแช่อีกห้านาทีนะ']],
  nap: ['งีบสักหน่อย', 'Sleeping', ['เสียงคลื่นกล่อมดีจัง', 'ขอหลับตาแป๊บเดียวนะ']],
  stars: ['นับดาวด้วยกัน', 'Sitting', ['เห็นดาวดวงนั้นไหม เราตั้งชื่อตามคุณ', 'หนึ่ง สอง สาม… นับใหม่ดีกว่า']],
} as const satisfies Record<string, readonly [string, Clip, readonly string[]]>;
const YUM = ['อร่อยจัง', 'หวานกำลังดีเลย', 'ขออีกชิ้นได้ไหม'];

/** Inside a building: the room above, and below it what can be done there. */
export function setupInside(h: Hands): Rooms {
  const page = $('inside'), panel = $('inside-panel'), top = $('inside-top'), title = $('inside-name'), curtain = $('curtain');
  let at: Door | undefined, cozy = false, busy = 0, was = '', key = '';
  /** What is chosen in the room: a spot at home, a recipe, who is in the picture, or that the name is being written. */
  let trial: { g: GoodId; c?: Dye; /** Out of the shop, and back there without it. */ shop: boolean } | undefined, sure = false;
  let layout = '', fitting: { spot: Spot; original: Piece; pose: RoomPose } | undefined;
  let spot: Spot | 'paint' | undefined, part: 'wall' | 'floor' = 'wall', sweet: Sweet | undefined, star: Species | undefined, naming = false;
  const { save } = h, now = Date.now, name = (who?: Species): string => esc(nameOfPal(save().pals, who)), whose = (): Species => at?.who ?? companion(save().pals);

  const lamp = (who: Species): boolean | undefined => {
    const value = get(save().things, `room:${who}:light`);
    return typeof value === 'boolean' ? value : undefined;
  };
  const lampButton = (home: Home, who: Species): string => home.pieces.lamp ? btn('lamp', lamp(who) ? 'ปิดไฟในห้อง' : 'เปิดไฟในห้อง') : '';
  const napButton = (home: Home, who: Species): string => home.pieces.bed && companion(save().pals) === who && save().timer.status === 'idle' ? btn('nap-bed', 'ให้น้องงีบบนเตียง') : '';
  /** The home with what is only tried in its place. */
  const tried = (h_: Home): Home => {
    if (fitting) return { ...h_, pieces: { ...h_.pieces, [fitting.spot]: { ...fitting.original, pose: roomPose(fitting.spot, fitting.pose) } } };
    const at_ = trial && spotOf(trial.g); return trial && at_ ? { ...h_, pieces: { ...h_.pieces, [at_]: { g: trial.g, c: trial.c ?? good$(trial.g).dye! } } } : h_; };
  function visit(d: Door): Visit {
    const s = save(), c = h.company(), home = d.room === 'home' ? d.who ?? c.who : undefined, main = d.room === 'studio' && star && settlers(s).includes(star) ? star : c.who, minds = home ?? keeperOf(s, d.room);
    return { room: d.room, main, outfits: c.outfits, size: main === c.who ? c.size : sizeOf(bondOf(together(s.pals, s.log)[main])), temper: temperOf(s.things, main), ...(home && { lamp: lamp(home), home: tried((layout && roomLayout(s.things, home, layout)) || homeOf(s.things, home)) }), ...(minds && minds !== main && { other: minds }), ...(d.room === 'museum' && { show: { ...caught(s, h.born()), best: onShow(collection(s, now(), h.born())).map((p) => ({ g: (p.shape ?? p.good)! })) } }) };
  }
  const why = (d: Door): string => { const no = shut(save(), d); return !no ? '' : 'good' in no ? `${nameOfRoom(save(), d)}มีขายในร้านค้า` : 'hours' in no ? `หมอกจะจางเมื่อโฟกัสรวมอีก ${no.hours} ชั่วโมง` : `${nameOfRoom(save(), d)}เปิดเมื่อโฟกัสอีก ${no.togo} รอบ`; };

  /* ---- coming and going ---- */
  async function cover(d?: Door): Promise<void> { curtain.innerHTML = d ? `${roomShot(d.room)}<b>${esc(nameOfRoom(save(), d))}</b>` : ''; curtain.classList.add('on'); await wait(190); }
  const uncover = (): void => curtain.classList.remove('on');
  async function go(to: Door, how: { cozy?: boolean; spot?: Spot; attempt?: { g: GoodId; c?: Dye } } = {}): Promise<void> {
    const no = why(to), mine = ++busy;
    layout = ''; fitting = undefined; trial = undefined; sure = false;
    if (no) { toast(no); return; }
    if (h.none()) return;
    await cover(to);
    if (mine !== busy) return;
    if (how.attempt) trial = { ...how.attempt, shop: true };
    try {
      const v = visit(to);
      await h.world()!.enter(v);
      if (mine !== busy) return;
      at = to; cozy = !!how.cozy; spot = how.spot; sweet = undefined; star = undefined; naming = false; was = ''; key = JSON.stringify(v);
      show(!cozy); if (how.spot) h.world()!.look(how.spot);
      h.hear();
    } catch (e) {
      console.error(e);
      if (mine === busy) { out(); toast('เปิดห้องนี้ไม่ได้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง'); }
    } finally { if (mine === busy) uncover(); }
  }
  function show(on: boolean): void {
    page.hidden = !on; document.body.classList.toggle('inside', on);
    if (!on) { h.world()?.within(undefined); return; }
    page.dataset.room = at!.room; paint(); fit(); title.focus({ preventScroll: true });
  }
  function out(): void {
    busy++; uncover(); layout = ''; fitting = undefined; trial = undefined; sure = false;
    if (cozyOf(save())) h.commit({ things: settleIn(save().things, undefined, now()) });
    if (!at && !h.world()?.inside) return;
    at = undefined; cozy = false; was = ''; page.hidden = true; document.body.classList.remove('inside');
    h.world()?.leave(); h.world()?.within(undefined); h.hear();
  }
  async function leave(): Promise<void> { const mine = ++busy; await cover(); if (mine !== busy) return; out(); $('go').focus({ preventScroll: true }); }
  function stay(): void {
    const door = at!;
    cozy = true; trial = undefined; h.commit({ things: settleIn(save().things, door, now()) }); h.world()?.look(undefined); show(false); h.hear();
    $('go').focus({ preventScroll: true });
  }
  /** The room goes in what the panel leaves free. */
  function fit(): void {
    if (page.hidden) return;
    const p = panel.getBoundingClientRect(), y = top.getBoundingClientRect().bottom, aside = p.left > innerWidth * 0.4;
    document.body.style.setProperty('--panel', `${aside ? 0 : innerHeight - p.top}px`);
    h.world()?.within(aside ? { x: 0, y, width: p.left, height: innerHeight - y } : { x: 0, y, width: innerWidth, height: p.top - y });
  }
  new ResizeObserver(fit).observe(panel); addEventListener('resize', () => requestAnimationFrame(fit));

  /* ---- what each room is for ---- */
  const btn = (what: string, words: string, main = false, off = false): string => `<button type="button" class="btn${main ? ' main' : ''}" data-do="${what}"${off ? ' disabled' : ''}>${words}</button>`;
  const hint = (words: string): string => `<p class="hint">${words}</p>`, row = (...b: string[]): string => `<div class="row">${b.join('')}</div>`, here = (): string => btn('stay', 'โฟกัสที่นี่', true);
  const tile = (data: string, picture: string, words: string, more: { on?: boolean; small?: string; count?: number; dark?: boolean } = {}): string => `<li><button type="button" ${data}${more.on === undefined ? '' : ` aria-pressed="${more.on}"`}${more.dark ? ' class="dark"' : ''}>${picture}<span>${words}</span>${more.small ? `<small>${more.small}</small>` : ''}${more.count ? `<i class="count">${more.count}</i>` : ''}</button></li>`;
  const tray = (tiles: string[]): string => `<ul class="tray">${tiles.join('')}</ul>`;
  const dots = (chosen: Dye | undefined, plain = '', colors: (d: Dye) => string = (d) => DYES[d][1]): string => `<div class="dots" role="group" aria-label="สี">${plain}${(Object.keys(DYES) as Dye[]).map((d) => `<button type="button" data-dye="${d}" aria-pressed="${d === chosen}" aria-label="สี${DYES[d][0]}" style="--c:${colors(d)}"></button>`).join('')}</div>`;
  const face = (k: Species, data: string, on: boolean, words = name(k)): string => `<button type="button" ${data} aria-pressed="${on}"><img src="${PHOTOS[k]}" alt="" width="552" height="624" style="background:${BACKS[k]}"><b>${words}</b></button>`;
  const minded = (): string => { const k = keeperOf(save(), at!.room); return k ? `<b>${name(k)}</b>ดูแลที่นี่อยู่ · ` : ''; };

  function home(): string {
    const s = save(), who = whose(), look = homeOf(s.things, who);
    if (layout) {
      return row(btn('cancel-layout', 'ยกเลิกตัวอย่าง'), btn('apply-layout', 'ใช้ผังห้องนี้', true, !roomLayout(s.things, who, layout)));
    }
    if (!spot) {
      const plans = `<details><summary>ผังห้องที่บันทึกไว้</summary>${['1', '2', '3'].map((n) =>
        `<div class="row"><span>ผังห้อง ${n}</span><button type="button" class="btn" data-layout="${n}" ${roomLayout(s.things, who, n) ? '' : 'disabled'}>ดูตัวอย่าง</button>
        <button type="button" class="btn" data-save-layout="${n}">${roomLayout(s.things, who, n) ? 'แทนที่ด้วยผังปัจจุบัน' : 'บันทึกผังปัจจุบัน'}</button></div>`).join('')}</details>`;
      const open = FOLK.filter((k) => !shut(s, { room: 'home', who: k }));
      return `${open.length > 1 ? `<div class="faces" role="group" aria-label="บ้านของใคร">${[companion(s.pals), ...open.filter((k) => k !== companion(s.pals))].map((k) => face(k, `data-home="${k}"`, k === who)).join('')}</div>` : hint(`${name(who)}อยู่ที่นี่ แต่งห้องได้ตามใจเลย`)}${row(btn('edit', 'แต่งห้อง'), btn('photo', 'ถ่ายรูป'), here())}${row(lampButton(look, who), napButton(look, who))}${plans}`;
    }
    if (fitting) {
      const sliders = (['x', 'z', 'r'] as const).map((axis) => {
        const label = axis === 'x' ? 'ซ้ายขวา' : axis === 'z' ? 'หน้าหลัง' : 'หมุน';
        const [max, step] = axis === 'r' ? [180, 15] : [3.1, .05];
        return `<label class="adjust-line"><span>${label}</span><input type="range" data-room-axis="${axis}" min="-${max}" max="${max}" step="${step}" value="${fitting!.pose[axis]}"><output>${fitting!.pose[axis]}</output></label>`;
      }).join('');
      return `<p class="hint">ลองจัดตำแหน่งก่อนบันทึก</p><div class="adjust">${sliders}</div>${row(btn('cancel-fit', 'ยกเลิก'), btn('reset-fit', 'รีเซ็ต'), btn('apply-fit', 'บันทึกตำแหน่ง', true))}`;
    }
    const signs = `<div class="signs" role="group" aria-label="ส่วนของห้อง">${[...SPOT_IDS.map((k) => [k, SPOTS[k]]), ['paint', 'สีห้อง']].map(([k, words]) => `<button type="button" data-spot="${k}" aria-pressed="${k === spot}">${words}</button>`).join('')}</div>`, done = btn('done', 'เสร็จ', true);
    if (trial && spotOf(trial.g) === spot) return `${sure ? '' : signs}${offer(s, trial.g, sure)}${sure ? '' : dots(trial.c ?? good$(trial.g).dye)}${deal(s, trial.g, sure)}`;
    if (spot === 'paint') {
      const c = look[part];
      return `${signs}<div class="pick" role="group" aria-label="ทาส่วนไหน"><button type="button" data-part="wall" aria-pressed="${part === 'wall'}">ผนัง</button><button type="button" data-part="floor" aria-pressed="${part === 'floor'}">พื้น</button></div>${dots(c, `<button type="button" class="plain" data-dye="" aria-pressed="${!c}" aria-label="สีเดิม"></button>`, (d) => PAINT[d])}${row(done)}`;
    }
    const piece = look.pieces[spot], more = FOR_SALE.filter((g) => spotOf(g) === spot && !owned(s.things).has(g) && !piecesFor(s.things, who, spot as Spot).includes(g));
    return `${signs}${tray([...piecesFor(s.things, who, spot).map((g) => tile(`data-piece="${g}"`, shot(g), good$(g).name, { on: piece?.g === g })), tile('data-piece=""', `<i class="shot bare">${icon('close')}</i>`, 'ไม่วาง', { on: !piece }), ...more.map((g) => tile(`data-try="${g}"`, shot(g), good$(g).name, { small: shells(priceOf(g)!) }))])}${piece ? dots(piece.c) : ''}${row(piece && spot !== 'wall' ? btn('fit-piece', 'ขยับเฟอร์นิเจอร์') : '', spot === 'lamp' ? lampButton(look, who) : spot === 'bed' ? napButton(look, who) : '', done)}`;
  }
  function cafe(): string {
    const s = save(), pal = companion(s.pals), sweets = SWEETS.filter((k) => inBox(s.things, k)), { on } = s.settings.sound;
    return `${hint(`${minded()}สั่งอะไรให้${name()}ดีไหม`)}${tray([tile('data-do="tea"', shot('teaset'), 'ชาอุ่นๆ'), ...sweets.map((k) => tile(`data-eat="${k}"`, shot(k), good$(k).name, { count: inBox(s.things, k), ...(FAVOURITE[pal] === k && { small: 'ของโปรด' }) })), ...(sweets.length ? [] : [`<li class="note"><p>อบขนมที่ร้านเบเกอรี่ แล้วเอามากินที่นี่ได้</p></li>`])])}
<div class="tunes" role="group" aria-label="เสียงในร้าน">${LAYERS.filter((l) => TUNES[l]).map((l) => `<button type="button" data-tune="${l}" aria-pressed="${on.includes(l)}" aria-label="${TUNES[l]}">${icon(l === 'music' ? 'keys' : l)}</button>`).join('')}</div>${row(btn('group', 'อ่านกับกลุ่ม'), here())}`;
  }
  function bakery(): string {
    const { things, pals } = save(), can = (k: Sweet): boolean => readable(things, k), k = sweet ??= SWEETS.find((x) => enough(things, x)) ?? SWEETS.find(can) ?? SWEETS[0]!, n = inBox(things, k), need = needs(things, k), known = can(k);
    const list = tray(SWEETS.map((x) => tile(`data-sweet="${x}"`, shot(x), can(x) ? good$(x).name : 'สูตรลับ', { on: x === k, dark: !can(x), count: inBox(things, x) })));
    const parts = `<ul class="mix">${need.map((p) => `<li${p.have >= p.need ? ' class="ok"' : ''}>${p.known ? shot(`pot_${p.plant}`) : `<i class="shot bare">?</i>`}<span>${p.known ? plant$(p.plant).name : 'ยังไม่เคยเก็บ'}<small>${p.known ? `มี ${p.have} ใช้ ${p.need}` : 'ปลูกแล้วเก็บก่อนหนึ่งครั้ง'}</small></span></li>`).join('')}</ul>`;
    const acts = n ? [btn('taste', `ให้${name()}กิน`), btn('put', 'วางบนเกาะ')] : [];
    return `${list}<div class="recipe"><p><b>${known ? good$(k).name : 'สูตรลับ'}</b> ${known ? `${good$(k).say}${FAVOURITE[companion(pals)] === k ? ` ของโปรดของ${name()}เลย` : ''}` : 'เก็บของในสวนให้ครบทุกอย่างก่อน แล้วสูตรจะเปิดเอง'}</p>${parts}</div>${row(...acts, known && !enough(things, k) && !n ? btn('garden', 'ไปที่สวน') : '', btn('bake', 'อบเลย', true, !enough(things, k)))}`;
  }
  function florist(): string {
    const s = save(), have = seedsOf(s.things), t = now(), ripe = bedsOf(s, undefined, debug).filter((b) => b.ripe).length, sown = PLANT_IDS.filter((p) => (have.includes(p) || priceOf(`seed_${p}` as GoodId) !== undefined) && inSeason(p, t, s.rounds)).sort((a, b) => Number(have.includes(a)) - Number(have.includes(b)));
    return `${hint(`${minded()}${ripe ? `ในสวนมี ${ripe} กระถางพร้อมเก็บแล้ว` : 'เมล็ดที่ปลูกได้ตอนนี้'}`)}${tray(sown.map((p) => tile(`data-seed="${p}"`, shot(`${p}_2`), plant$(p).name, { small: have.includes(p) ? 'มีเมล็ดแล้ว' : shells(priceOf(`seed_${p}` as GoodId)!) })))}${row(btn('garden', 'สวนของฉัน'), here())}`;
  }
  function library(): string {
    const s = save(), days = daysOf(s.log), t = now(), last = week(days, t), most = Math.max(60, ...last.map((d) => d.minutes)), today = days[dayKey(t)]?.minutes ?? 0, goal = goalOf(s.things, 'day');
    return `<div class="spines" role="img" aria-label="${last.map((d) => `${WEEKDAY.format(d.date)} ${long(d.minutes)}`).join(' ')}">${last.map((d, i) => `<span class="${i === 6 ? 'now' : ''}"><i style="height:${d.minutes ? 26 + (d.minutes / most) * 58 : 8}px"${d.minutes ? '' : ' class="flat"'}></i>${WEEKDAY.format(d.date)}</span>`).join('')}<p><b>${today ? long(today) : 'ยังไม่ได้เริ่ม'}</b>${goal ? (today >= goal ? 'ครบเป้าหมายวันนี้แล้ว' : `อีก ${long(goal - today)} ครบเป้าหมายวันนี้`) : 'เวลาอ่านวันนี้ หนังสือแต่ละเล่มคือหนึ่งวัน'}</p></div>${row(btn('subjects', 'เลือกวิชา'), btn('stats', 'ดูสถิติ'))}${row(btn('shelf', 'ชั้นหนังสือ'), here())}`;
  }
  function stationer(): string {
    const have = owned(save().things), rest = FOR_SALE.filter((g) => good$(g).shelf === 'paper' && !have.has(g));
    return `${hint(`${minded()}${rest.length ? 'ปก หมึก และสติกเกอร์ ใช้ได้ตลอดไม่มีวันหมด' : 'คุณมีครบทุกอย่างในร้านแล้ว'}`)}${rest.length ? tray(rest.map((g) => tile(`data-good="${g}"`, shot(g), good$(g).name.replace('สติกเกอร์', '').replace(/^: /, ''), { small: shells(priceOf(g)!) }))) : ''}${row(btn('dress-plan', 'แต่งสมุดงาน'), btn('dress-diary', 'แต่งไดอารี่'))}${row(here())}`;
  }
  function bookshop(): string {
    const all = booksOf(save().things), now_ = all.filter((b) => standOf(b) === 'now'), wish = all.filter((b) => standOf(b) === 'wish'), show_ = [...now_, ...wish].slice(0, 12);
    return `${hint(`${minded()}${now_.length ? `กำลังอ่านอยู่ ${now_.length} เล่ม` : all.length ? 'เล่มต่อไปอ่านอะไรดี' : 'ชั้นของคุณยังว่าง ใส่เล่มแรกได้เลย'}`)}${show_.length ? tray(show_.map((b) => tile(`data-volume="${b.id}"`, front(b), esc(b.name), { small: standOf(b) === 'wish' ? 'อยากอ่าน' : b.pages ? `${b.page}/${b.pages}` : 'กำลังอ่าน' }))) : ''}${row(btn('shelf', all.length ? 'เปิดชั้นหนังสือ' : 'เพิ่มหนังสือ'), here())}`;
  }
  function hall(): string {
    const s = save(), { rounds, log } = s, i = RANKS.findLastIndex(([a]) => rounds >= a), next = nextUnlock(rounds), called = townName(s.things);
    const when = (n: number): string => { const e = log[n - 1 - (rounds - log.length)]; return e ? DATE.format(e.at) : 'นานแล้ว'; };
    const top_ = naming ? `<form class="naming"><input id="hall-name" maxlength="${TOWN_NAME}" value="${esc(called)}" placeholder="Palisle" aria-label="ชื่อเกาะ" autocomplete="off" enterkeyhint="done"><button class="btn main">ใช้ชื่อนี้</button></form>` : `<div class="over"><p class="hint"><b>${esc(called || 'Palisle')}</b>${RANKS[i]![1]} · ครบ ${rounds} รอบ</p><button type="button" class="text" data-do="name">${icon('pencil')}เปลี่ยนชื่อ</button></div>`;
    const past = UNLOCKS.filter((u) => u.at <= rounds).reverse();
    const board = pins(s, now(), { fresh: freshPaper(s, now()), born: h.born() }).map(({ title, body, opens, sky }) => { const words = `${sky ? skyShot(sky) : ''}<b>${esc(title)}</b><small>${esc(body)}</small>`; return `<li>${opens ? `<button type="button" data-do="pin-${opens}">${words}</button>` : `<div>${words}</div>`}</li>`; }).join('');
    return `${top_}<ul class="pins" aria-label="กระดานข่าว">${board}</ul><ol class="climb" aria-label="ขั้นของเกาะ">${RANKS.map(([a, words], n) => `<li class="${n < i ? 'was' : n === i ? 'now' : ''}"${n === i ? ' aria-current="step"' : ''}><i></i>${words}<small>${a} รอบ</small></li>`).join('')}</ol>
<ul class="story">${next ? `<li class="next"><b>${next.name}</b><small>อีก ${next.togo} รอบ</small></li>` : ''}${past.map((u) => `<li><b>${u.name}</b><small>${when(u.at)}</small></li>`).join('')}${past.length ? '' : '<li><b>เกาะเพิ่งเริ่ม</b><small>เรื่องแรกกำลังจะมา</small></li>'}</ul>${row(btn('arrange', 'แต่งเกาะ', true))}`;
  }
  function boutique(): string {
    const have = owned(save().things), rest = CLOTH_IDS.filter((c) => !have.has(goodOf(c))).sort((a, b) => priceOf(goodOf(a))! - priceOf(goodOf(b))!);
    return `${hint(`${minded()}${rest.length ? 'ชุดที่ยังไม่มี ลองก่อนซื้อได้ทุกชิ้น' : 'คุณมีครบทุกชิ้นในร้านแล้ว'}`)}${rest.length ? tray(rest.map((c) => tile(`data-cloth="${c}"`, shot(`wear_${c}`), cloth$(c).name, { small: shells(priceOf(goodOf(c))!) }))) : ''}${row(btn('closet', 'เปิดตู้เสื้อผ้า', true))}`;
  }
  function furniture(): string {
    const have = owned(save().things);
    return `${hint(`${minded()}ของแต่งบ้านทุกชิ้น วางได้ในบ้านของทุกตัว`)}${tray(FOR_SALE.filter((g) => good$(g).shelf === 'indoor').map((g) => tile(`data-good="${g}"`, shot(g), good$(g).name, { small: have.has(g) ? 'มีแล้ว' : shells(priceOf(g)!) })))}${row(btn('goods', 'ของวางบนเกาะ'), btn('home', 'แต่งบ้าน', true))}`;
  }
  function post(): string {
    const s = save(), all = letters(s, now()), cards = h.cards(), send = cards ? btn('write', 'เขียนโปสการ์ด') : '';
    if (!all.length && !cards?.length) return `${hint(`ยังไม่มีจดหมาย โฟกัสครบรอบแรกแล้ว${name()}จะเขียนมา`)}${send ? row(send) : ''}`;
    const from = (cards ?? []).slice(0, 12).map((m) => `<li><button type="button" data-card="${m.id}"><i class="envelope card"><img src="${artOf(m.art)}" alt="" width="840" height="560"></i><span>${esc(m.from.name)}</span><small>${m.opened ? DATE.format(m.at) : '<b class="fresh">ใหม่</b>'}</small></button></li>`).join('');
    return `${hint(cards?.length ? `${minded()}มีโปสการ์ด ${cards.length} ใบ และจดหมาย ${all.length} ฉบับ` : `${minded()}มีจดหมาย ${all.length} ฉบับ`)}<ul class="tray mails">${from}${all.slice(0, 12).map((l) => `<li><button type="button" data-letter="${l.id}"><i class="envelope" style="--stamp:${BACKS[l.who]}"><img src="${PHOTOS[l.who]}" alt="" width="552" height="624"></i><span>${l.title}</span><small>${wasRead(s, l) ? DATE.format(l.at) : '<b class="fresh">ใหม่</b>'}</small></button></li>`).join('')}</ul>${row(send, btn('letters', 'จดหมายทั้งหมด', true))}`;
  }
  function studio(): string {
    const s = save(), pal = companion(s.pals), who = star ?? pal, all = [pal, ...settlers(s)];
    return `${all.length > 1 ? `${hint('ใครจะเข้าฉากพระจันทร์')}<div class="faces" role="group" aria-label="ใครจะเข้าฉาก">${all.map((k) => face(k, `data-star="${k}"`, k === who)).join('')}</div>` : hint(`${name()}พร้อมเข้าฉากพระจันทร์แล้ว`)}${row(btn('photo', 'ถ่ายรูป', true))}`;
  }
  function lighthouse(): string {
    const { rounds } = save(), ahead = UNLOCKS.filter((u) => u.at > rounds).slice(0, 3), far = ahead.at(-1)?.at ?? 0;
    return `${hint(ahead.length ? `${minded()}จากตรงนี้มองเห็นสิ่งที่กำลังจะมา` : `${minded()}เห็นเมืองครบทั้งเมืองแล้ว`)}${ahead.length ? `<ol class="horizon">${ahead.map((u) => `<li style="--far:${(u.at - rounds) / (far - rounds)}"><b>${u.name}</b><small>อีก ${u.at - rounds} รอบ</small></li>`).join('')}</ol>` : ''}${row(btn('over', 'มองทั้งเกาะ'), here())}`;
  }
  function museum(): string {
    const s = save(), all = collection(s, now(), h.born()), best = onShow(all), { flies, sea } = caught(s, h.born()), last = leaf(all.filter((p) => p.have && p.at !== undefined && p.chapter !== 'nature' && p.chapter !== 'stamps' && p.chapter !== 'pals'), { order: 'new' }).slice(0, 12);
    const say_ = best.length ? `บนแท่นมี${best.map((p) => esc(p.name)).join(GAP)}` : 'แท่นยังว่าง ชิ้นแรกที่คุณได้จะมาตั้งที่นี่';
    return `${hint(`${minded()}ผีเสื้อ ${flies.length} จาก 10 · ของจากทะเล ${sea.length} จาก 10<br>${say_}`)}${last.length ? tray(last.map((p) => tile(`data-relic="${keyOf(p)}"`, shot(p.chapter === 'places' && !p.good ? `mark_${p.id}` : p.good ?? p.shape ?? (p.id === 'hat' ? `gift_hat_${companion(s.pals)}` : `gift_${p.id}`)), esc(p.name), { small: DATE.format(p.at) }))) : ''}${row(btn('book', 'เปิดสมุดสะสม'), here())}`;
  }
  function secret(): string {
    const s = save(), n = Math.floor(hoursOf(s.log)), ready = waiting(s.things, now()).length;
    return `${hint(`${minded()}คุณมาถึงที่นี่ด้วยเวลาโฟกัส ${n.toLocaleString('th-TH')} ชั่วโมง`)}<div class="signs" role="group" aria-label="ทำอะไรดี">${Object.entries(IDLE).map(([k, [words]]) => `<button type="button" data-idle="${k}">${words}</button>`).join('')}<button type="button" data-do="chest">หีบแคปซูลเวลา${ready ? `<i class="count">${ready}</i>` : ''}</button></div>${row(btn('photo', 'ถ่ายรูป'), here())}`;
  }
  const PAGES: Record<Door['room'], () => string> = { secret, museum, home, cafe, bakery, florist, library, hall, boutique, furniture, post, studio, lighthouse, stationer, bookshop };

  function keyOfVisit(v: Visit): void {
    const next = JSON.stringify(v);
    if (next !== key) { key = next; h.world()?.change(v); }
  }
  function paint(): void {
    if (!at) return;
    // Do not recreate the focused slider while a different device updates its copy.
    keyOfVisit(visit(at));
    if (page.hidden || document.activeElement?.id === 'hall-name') return;
    const html = PAGES[at.room](); say(title, nameOfRoom(save(), at));
    if (html === was) return;
    const had = panel.contains(document.activeElement) ? Object.entries((document.activeElement as HTMLElement).dataset)[0] : undefined, scroll = [...panel.querySelectorAll('.tray, .signs, .story, .pins')].map((e) => e.scrollLeft);
    const opened = panel.querySelector('details')?.open;
    was = html; panel.innerHTML = html; if (opened) panel.querySelector('details')?.setAttribute('open', '');
    panel.querySelectorAll('.tray, .signs, .story, .pins').forEach((e, i) => { e.scrollLeft = scroll[i] ?? 0; });
    // The island's own step is what matters, so begin there.
    if (!scroll.length || scroll.every((v) => !v)) { const now_ = panel.querySelector<HTMLElement>('.climb .now'); if (now_) now_.parentElement!.scrollLeft = now_.offsetLeft - now_.parentElement!.clientWidth / 2 + now_.clientWidth / 2; }
    if (had) panel.querySelector<HTMLElement>(`[data-${had[0]}="${had[1]}"]`)?.focus({ preventScroll: true });
  }

  function give(k: Sweet): void {
    const next = eat(save().things, k, now()), pal = companion(save().pals);
    if (!next) return;
    h.commit({ things: next }); h.world()?.treat(FAVOURITE[pal] === k ? `${good$(k).name} ของโปรดเลย!` : `${good$(k).name}${YUM[Math.floor(Math.random() * YUM.length)]!}`); h.world()?.act('Snacking');
  }
  function oven(): void {
    const k = sweet!, got = bake(save().things, k, now());
    if (!got) return;
    h.commit({ things: got.things }); h.world()?.act('Celebrating');
    toast(got.first ? `ได้${good$(k).name}ชิ้นแรกแล้ว` : `อบ${good$(k).name}เสร็จแล้ว`);
  }
  const look = (s: typeof spot): void => {
    const here = panel.contains(document.activeElement);
    fitting = undefined; spot = s; trial = undefined; sure = false; was = ''; paint(); h.world()?.look(s === 'paint' ? undefined : s);
    if (here && !panel.contains(document.activeElement)) panel.querySelector<HTMLElement>(s ? `[data-spot=${s}]` : '[data-do=edit]')?.focus({ preventScroll: true });
  };
  /** Take it away again, and what stood there comes back. */
  function untry(): void { const t = trial; trial = undefined; sure = false; paint(); if (t?.shop) h.shop(t.g); }
  const DO: Record<string, () => void> = {
    chest: () => $('capsule').showPopover(), 'pin-capsule': () => $('capsule').showPopover(), 'pin-paper': () => $('paper').showPopover(), 'pin-feast': () => $('feast').showPopover(), 'pin-plan': () => $('plan').showPopover(),
    lamp: () => {
      const s = save(), who = whose();
      if (at?.room === 'home' && homeOf(s.things, who).pieces.lamp) h.commit({ things: put(s.things, `room:${who}:light`, lamp(who) !== true, now()) });
    },
    'nap-bed': () => {
      const s = save(), who = whose();
      if (at?.room === 'home' && companion(s.pals) === who && s.timer.status === 'idle' && homeOf(s.things, who).pieces.bed) {
        h.world()?.act('Sleeping'); toast('ขอพักบนเตียงแป๊บนึงนะ');
      }
    },
    'fit-piece': () => {
      if (!spot || spot === 'paint' || spot === 'wall') return;
      const original = homeOf(save().things, whose()).pieces[spot];
      if (!original) return;
      fitting = { spot, original, pose: original.pose ?? { ...ROOM_DEFAULT } }; paint();
      panel.querySelector<HTMLInputElement>('[data-room-axis]')?.focus({ preventScroll: true });
    },
    'cancel-fit': () => { fitting = undefined; paint(); panel.querySelector<HTMLButtonElement>('[data-do=fit-piece]')?.focus({ preventScroll: true }); },
    'reset-fit': () => { if (fitting) { fitting.pose = { ...ROOM_DEFAULT }; paint(); } },
    'apply-fit': () => {
      if (!fitting) return;
      const edit = fitting, s = save(), who = whose(), current = homeOf(s.things, who).pieces[edit.spot];
      fitting = undefined;
      if (current?.g === edit.original.g) h.commit({ things: furnish(s.things, who, edit.spot, { ...current, pose: edit.pose }, now()) });
      paint();
    },
    stay, photo: h.photo, edit: () => look('bed'), done: () => look(undefined), sure: () => { sure = true; paint(); }, unsure: () => { sure = false; paint(); }, untry: () => untry(),
    pay: () => {
      if (!sure || !trial) return;
      const t = trial, store = save(), at = now();
      sure = false;
      if (owned(store.things).has(t.g)) {
        trial = undefined; toast('มีชิ้นนี้แล้ว เลือกจากถาดได้เลย'); paint(); return;
      }
      const things = buy(store, t.g, at, debug);
      if (!things) { toast('เปลือกหอยไม่พอแล้ว'); paint(); return; }
      trial = undefined; blip('coin'); h.commit({ things: furnish(things, whose(), spotOf(t.g)!, { g: t.g, ...(t.c && { c: t.c }) }, at) }); paint(); toast(`ได้${good$(t.g).name}แล้ว`);
    },
    tea: () => { h.world()?.treat(['อุ่นจัง ขอบคุณนะ', 'หอมชาเลย', 'พักกันสักครู่ดีกว่า'][Math.floor(Math.random() * 3)]!); h.world()?.act('Drinking'); },
    group: () => $('group').showPopover(), subjects: () => $('subjects').showPopover(), stats: () => $('stats').showPopover(),
    bake: oven, taste: () => give(sweet!), put: () => h.place(sweet!), garden: () => h.garden(), name: () => { naming = true; was = ''; paint(); const f = $<HTMLInputElement>('hall-name'); f.focus(); f.select(); },
    arrange: h.arrange, closet: h.closet, goods: () => h.shop('seat'), home: () => void go({ room: 'home' }, { spot: 'bed' }), letters: () => h.letter(), write: () => h.write(), over: h.over, shelf: () => h.shelf(), book: () => h.book(), 'dress-plan': () => h.dress('plan'), 'dress-diary': () => h.dress('diary'),
  };
  panel.addEventListener('click', (e) => {
    const d = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset, s = save();
    if (!d || !at) return;
    const who = whose();
    if (d.do === 'cancel-layout') { layout = ''; paint(); }
    else if (d.do === 'apply-layout') {
      const home = roomLayout(s.things, who, layout);
      layout = '';
      if (home) h.commit({ things: useRoomLayout(s.things, who, home, now()) });
      paint();
    }
    else if (d.saveLayout) { h.commit({ things: put(s.things, `room-layout:${who}:${d.saveLayout}`, homeOf(s.things, who), now()) }); paint(); }
    else if (d.layout) { layout = d.layout; paint(); panel.querySelector<HTMLElement>('[data-do=apply-layout]')?.focus(); }
    else if (d.do) DO[d.do]!();
    else if (d.home) { if (d.home !== who) void go({ room: 'home', ...(d.home !== companion(s.pals) && { who: d.home as Species }) }); }
    else if (d.spot) look(d.spot as Spot | 'paint');
    else if (d.part) { part = d.part as typeof part; paint(); }
    else if (d.try) { trial = { g: d.try as GoodId, shop: false }; sure = false; paint(); }
    else if (d.piece !== undefined) h.commit({ things: furnish(s.things, who, spot as Spot, d.piece ? { g: d.piece as GoodId } : undefined, now()) });
    else if (d.dye !== undefined) {
      const c = (d.dye || undefined) as Dye | undefined;
      if (trial) { trial = { ...trial, ...(c && { c }) }; paint(); return; }
      const on = spot !== 'paint' && spot ? homeOf(s.things, who).pieces[spot] : undefined;
      h.commit({ things: spot === 'paint' ? paintHome(s.things, who, part, c, now()) : furnish(s.things, who, spot!, { ...on!, c }, now()) });
    }
    else if (isSweet(d.eat)) give(d.eat);
    else if (isSweet(d.sweet)) { sweet = d.sweet; paint(); }
    else if (d.tune) { const { sound } = s.settings, l = d.tune as Layer; h.settings({ sound: flip(sound, l) }); }
    else if (d.seed) { const p = d.seed as PlantId; if (seedsOf(s.things).includes(p)) h.garden(p); else h.shop(`seed_${p}` as GoodId); }
    else if (d.cloth) h.closet();
    else if (d.good) h.shop(d.good as GoodId);
    else if (d.letter) h.letter(d.letter);
    else if (d.card) h.card(d.card);
    else if (d.volume) h.shelf(d.volume);
    else if (d.relic) h.book(d.relic);
    else if (d.idle) { const [, clip, words] = IDLE[d.idle as keyof typeof IDLE]; h.world()?.treat(words[Math.floor(Math.random() * words.length)]!); h.world()?.act(clip); }
    else if (d.star) { star = d.star as Species; paint(); }
  });
  panel.addEventListener('input', (e) => {
    const slider = e.target as HTMLInputElement, key = slider.dataset.roomAxis as keyof RoomPose | undefined;
    if (!key || !fitting || !at) return;
    fitting.pose = roomPose(fitting.spot, { ...fitting.pose, [key]: Number(slider.value) }) ?? { ...ROOM_DEFAULT };
    slider.nextElementSibling!.textContent = String(fitting.pose[key]);
    const v = visit(at); keyOfVisit(v);
  });
  panel.addEventListener('change', (e) => {
    const slider = e.target as HTMLInputElement, axis = slider.dataset.roomAxis as keyof RoomPose | undefined;
    if (axis && fitting) slider.value = String(fitting.pose[axis]);
  });
  panel.addEventListener('submit' , (e) => { e.preventDefault(); const f = $<HTMLInputElement>('hall-name'); naming = false; f.blur(); h.commit({ things: rename(save().things, f.value, now()) }); was = ''; paint(); });
  $('inside-out').onclick = () => void leave();
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || page.hidden || document.body.classList.contains('photo') || document.querySelector('.sheet:popover-open')) return;
    if (fitting) { DO['cancel-fit']!(); } else if (layout) { layout = ''; paint(); } else if (sure) { sure = false; paint(); } else if (trial) untry(); else if (naming) { naming = false; (document.activeElement as HTMLElement).blur(); was = ''; paint(); } else if (spot) look(undefined); else void leave();
  });

  return {
    get at() { return at; }, get cozy() { return cozy; }, get who() { return at && visit(at).main; }, go, out, leave: () => void leave(), fit, paint,
    async back() { const door = cozyOf(save()); if (door) await go(door, { cozy: true }); },
    spot(s) { if (!layout && !cozy && at?.room === 'home') look(s); },
    clock(text) { say($('inside-clock'), text); },
  };
}
