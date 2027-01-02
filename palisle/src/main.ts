import { homeOf } from './study-tools';
import { setupStudyTools } from './ui/study-tools';
import { scenery } from './scenery';
import '@fontsource/mitr/thai-400.css';
import '@fontsource/mitr/thai-500.css';
import '@fontsource/mitr/latin-400.css';
import '@fontsource/mitr/latin-500.css';
import { members } from './account';
import { awake } from './awake';
import { wordsOf } from './bulletin';
import { chime, coo, ctx, levels, unlock, blip } from './chime';
import { count, loaded, once, startCounting } from './count';
import { hurry } from './early';
import { guard } from './guard';
import { dropFirst, keepFirst, paintIslandPicture } from './ui/first';
import { broke, plain, watchFaults } from './faults';
import { refresh } from './live';
import { live as shown, posted } from './site';
import { speak, stranger } from './tongue';
import { pulse } from './pulse';
import { hear, playing, slide } from './sound';
import { hourNow, partOf, type Part } from './daylight';
import { setupDebug, travel } from './debug';
import { builtBy, earn, KINDS, UNLOCKS } from './island';
import { bondOf, companion, FOLK, nameOfPal, neighbours, sizeOf, together, WEARS } from './pal';
import type { Species } from './card';
import { holdOn, offline } from './offline';
import { debug, empty, KEY, lately, load, parse, setAside, store, type Save } from './save';
import { back, dayKey, daysOf, note } from './stats';
import { begin, drop, due, finish, hold, LEAST, left, LONGEST, passed, progress, resume, settle, wrap, type Phase, type Timer } from './timer';
import { bornOf, lines, PURRS, temperOf } from './temper';
import { capOf, collect, current, decorates, FESTIVALS, greet, greeted, oddsFor, path, type Fest } from './seasons';
import { airAt, isKind, skyOf, type Air } from './weather';
import { good$, type GoodId } from './goods';
import { find$, findsOf, FLY_IDS, freshFinds, note as noteFinds } from './finds';
import { setupCollect } from './ui/collect';
import { slotOf } from './wardrobe';
import { setupDaily } from './ui/daily';
import { mark, streak } from './daily';
import { posts, waiting as ripeIn } from './club';
import { clubhouse } from './clubhouse';
import { PHOTOS } from './ui/portraits';
import { bringWords, setupClub, type Side } from './ui/club';
import { setupFeast } from './ui/feast';
import { $, say } from './ui/dom';
import type { TaleId } from './ui/tales';
import { cardOf } from './ui/holder';
import { pretty } from './group';
import { adopt, jobOf, doneOn, spentOf, tick as tickOff, keep } from './jobs';
import { bookOf, workOf } from './books';
import { wrapIn, write } from './desk';
import type { CoverId, InkId, SheetId } from './paper';
import { setupDesk } from './ui/desk';
import { press, stamp$, unseen } from './stamps';
import { setupDiary } from './ui/diary';
import { setupPassport } from './ui/passport';
import { setupPlan } from './ui/plan';
import { setupReview } from './ui/review';
import { paintClock, paintNext, paintPanel } from './ui/panel';
import { setupStats } from './ui/stats';
import { setupSubjects } from './ui/subjects';
import { setupRadio } from './ui/radio';
import { hintSong, setupSounds } from './ui/sounds';
import { setupTimes } from './ui/times';
import { setupBag } from './ui/bag';
import { newMail, setupLetters } from './ui/letters';
import { setupBuild, type Builder } from './ui/build';
import { setupPhoto } from './ui/photo';
import { setupAlbum } from './ui/album';
import { arrive, setupMoving } from './ui/moving';
import { setupCapsule } from './ui/capsule';
import { freshPaper, setupPaper } from './ui/paper';
import { setupPast } from './ui/past';
import { waiting } from './capsule';
import { setupGarden } from './ui/garden';
import { setupInside, type Rooms } from './ui/inside';
import { room$, shut, spotOf } from './rooms';
import type { ClothId } from './clothes';
import { setupMusicStudio } from './ui/music-studio';
import studioIcon from './ui/icons/fb_look.webp';
import { setupShop } from './ui/shop';
import { setupCloset } from './ui/closet';
import { setupPrefs } from './ui/prefs';
import chartIcon from './ui/icons/chart.webp';
import showcaseIcon from './ui/icons/fb_building.webp';
import updatesIcon from './ui/icons/lamp_idea.webp';
import mapIcon from './ui/icons/islemap.webp';
import houseIcon from './ui/icons/house.webp';
import afloatIcon from './ui/icons/afloat.webp';
import readingIcon from './ui/icons/reading.webp';
import alarmIcon from './ui/icons/alarm.webp';
import albumIcon from './ui/icons/album.webp';
import jarIcon from './ui/icons/jar.webp';
import paperIcon from './ui/icons/paper.webp';
import yearsIcon from './ui/icons/years.webp';
import canIcon from './ui/icons/can.webp';
import cameraIcon from './ui/icons/camera.webp';
import presentIcon from './ui/icons/present.webp';
import cardIcon from './ui/icons/idcard.webp';
import gearIcon from './ui/icons/gear.webp';
import hangerIcon from './ui/icons/hanger.webp';
import kioskIcon from './ui/icons/kiosk.webp';
import flagIcon from './ui/icons/flag.webp';
import friendsIcon from './ui/icons/friends.webp';
import mailIcon from './ui/icons/mail.webp';
import bookIcon from './ui/icons/notebook.webp';
import diaryIcon from './ui/icons/diary.webp';
import passportIcon from './ui/icons/passport.webp';
import radioIcon from './ui/icons/radio.webp';
import scrapIcon from './ui/icons/scrapbook.webp';
import screenIcon from './ui/icons/screen.webp';
import shovelIcon from './ui/icons/shovel.webp';
import shellIcon from './ui/icons/shell.webp';
import stallIcon from './ui/icons/stall.webp';
import { settledOn } from './build';
import { outfit, type Outfit } from './wardrobe';
import { decorator, townName, type Decor } from './decor';
import { banter, type Act, type Moment } from './banter';
import { HELLO as WELCOME, RATES, WON } from './economy';
import { go as take, step, writeTheme } from './edit';
import { purse, uid } from './purse';
import type { ThemeId } from './theme';
import { get, put } from './things';
import { broughtBy } from './island';
import { daysIn, goalOf, reached, SPANS } from './goals';
import { bedsOf, type Live } from './garden';
import { nudge } from './nudge';
import { far as beyond } from './far';
import { join, tries } from './trials';
import { setupTrials } from './ui/trials';
import { setupDusk } from './ui/dusk';
import { canFloat, setupFloat } from './ui/float';
import { focusWidget } from './ui/focus-widget';
import { setupStorage } from './ui/storage';
import { setupWait } from './ui/wait';
import phoneIcon from './ui/icons/phone.webp';
import flaskIcon from './ui/icons/flask.webp';
import { plant$, type PlantId } from './plants';
import { plotOf, withPlot, type PlotId } from './plots';
import { hide, toast } from './ui/toast';
import { minded } from './ui/twice';
import { setupPal } from './ui/pal';
import { setupGroup } from './ui/group';
import { together as circles } from './together';
import { befriend } from './social';
import { PLAYS } from './play';
import { setupAway, type Away } from './ui/away';
import { readingNow, setupFriends } from './ui/friends';
import { setupGuestbook } from './ui/guestbook';
import { setupCards, type Cards } from './ui/mail';
import { setupPostcard } from './ui/postcard';
import { setupReport } from './ui/report';
import { board as ideaBoard } from './board';
import { BOARD_SNAGS, setupBoard } from './ui/board';
import { setupRoad } from './ui/road';
import { shelf } from './shelf';
import { readUpdate } from './road';
import { firstTime, offBells, rings } from './bell';
import { setupBell } from './ui/bell';
import { english } from './tongue';
import { wordsIn } from './help';
import bellIcon from './ui/icons/doorbell.webp';
import { SNAGS } from './ui/snags';
import { setupTell } from './ui/tell';
import { setupTour } from './ui/tour';
import { setupDoor } from './ui/door';
import { setupHelp } from './ui/help';
import { stepOf, wantsDoor, wantsTour } from './tour';
import { DOORS, type Door } from './help';
import { stuffed } from './stuffed';
import { level, setLevel } from './gear';
import { setupRoundup } from './ui/roundup';
import { setupStill } from './ui/still';
import { shot } from './ui/shots';
import { letters as lettersToUs } from './tell';
import postboxIcon from './ui/icons/postbox.webp';
import boardIcon from './ui/icons/board.webp';
import { setupPlaces } from './ui/places';
import { CASTLE, nameOf } from './world/layout';
import { PLACES, type Place } from './world/places';
import type { RenderEvents, Shade } from './world/stage';
import type { Company, World } from './world/world';

guard();
if (debug) travel();
startCounting(!debug);
watchFaults();
const opening = adopt(await arrive(load()), uid(), Date.now());
store(opening);
let save = opening;
let world: World | undefined;
let warned = false, stored = true;
/** Stands in for the island where that is not drawn. */
const still = $('still'), quietly = setupStill(() => { if (level() === 'none') on3d(); else help.open('no-3d'); }, () => { const who = companion(save.pals); quietly.answer(talk(who, false)); coo(who); });
/** What the last round came to. It goes when the next thing begins. */
const ticket = setupRoundup();
document.addEventListener('beforetoggle', (e) => { if ((e as ToggleEvent).newState === 'open' && (e.target as Element).id !== 'toast') ticket.hide(); }, true);

/** In test mode a round takes 5 seconds, and one that counts up runs at 5 minutes a second. */
const MINUTE = debug ? 200 : 60_000;
const lengthOf = (phase: Phase): number => (phase === 'focus' && save.settings.up ? 0 : debug ? 5000 : (phase === 'focus' && save.settings.solo ? save.settings.once : save.settings[phase]) * 60_000);
const start = (t: Timer, now: number): Timer => (t.phase === 'focus' && (count('round:begin'), once('focus')), t.phase === 'focus' && save.settings.up ? begin(t, LONGEST, LONGEST * MINUTE, now, 'up') : t.phase === 'focus' && save.settings.solo ? begin(t, save.settings.once, lengthOf(t.phase), now, 'solo') : begin(t, save.settings[t.phase], lengthOf(t.phase), now));
const stay = awake();
const beat = pulse(tick);

function set(next: Save): void {
  save = next;
  if (!(stored = store(save)) && !warned) { warned = true; toast('เบราว์เซอร์ไม่ให้บันทึกข้อมูล ความคืบหน้าจะหายเมื่อปิดหน้านี้'); }
  paint(); far?.follow(save.timer);
}
/** Tells the phone when a round is over while this page is closed. Not in test mode, where a round is over at once. */
const far = debug ? undefined : beyond((t) => (t.phase === 'focus' ? { title: 'ครบรอบแล้ว', body: 'เปิดเกาะดูสิว่าได้อะไรมา แล้วพักสักหน่อยนะ' } : { title: 'หมดเวลาพัก', body: `${nameOfPal(save.pals)}รออยู่ที่เกาะ` }));
/** True, and says why, when something needs the island and it is not there. */
let broken = false;
const on3d = (): void => { setLevel('auto'); location.reload(); };
function flat(): boolean {
  if (world) return false;
  if (level() === 'none') toast('ตรงนี้ต้องใช้ภาพ 3D', { label: 'เปิดภาพ 3D', run: on3d });
  else if (broken) toast('เครื่องนี้แสดงเกาะ 3D ไม่ได้ แต่ยังจับเวลาได้ตามปกติ', { label: 'ลองเปิดเกาะ 3D อีกครั้ง', run: retryRender });
  else toast('ฉากยังโหลดไม่เสร็จ ลองอีกครั้งในอีกสักครู่');
  return true;
}
/** The one way anything changes here: update the save, store it, show it, and tell the account. */
function commit(next: Partial<Save>): void { set({ ...save, ...next }); account?.soon(); }

/** Test mode has no account, so its rounds never reach a real one. */
const account = debug ? undefined : members(() => save, (next) => { set(next); paintTimes(); }, () => { paintAccountLink(); paintMe(); sameOne(); if ($('bag').matches(':popover-open')) paintBag(); if ($('prefs').matches(':popover-open')) paintPrefs(); }, (n) => toast(`คืนของ ${n} ชิ้นแล้ว เพราะเปลือกหอยถูกใช้ในอีกเครื่องไปก่อน`));
let paintMe = (): void => {};
let paintStudyTools = (): void => {};

/** Deep focus: the time and the companion, and nothing else until the round is over. */
const deep = (): boolean => save.settings.deep && save.timer.phase === 'focus' && save.timer.status === 'running';
/** Friends who cheered meanwhile. */
let cheers: string[] = [], filled = false, quiet = 0;
const waited = (): string => { const n = cheers.length, who = cheers[0]; cheers = []; return n ? `${n === 1 ? `${who} ส่งกำลังใจให้คุณ` : `${who} กับเพื่อนอีก ${n - 1} คน ส่งกำลังใจให้คุณ`}` : ''; };
const cheered = (): string => { const w = waited(); return w && ` · ${w}`; };
/** Fills the screen where that can be done, and gives it back once the timer rests. Someone who did it alone keeps it. */
function fill(): void {
  if (document.body.classList.contains('deep') !== deep()) { document.body.classList.toggle('deep', deep()); stir(); }
  if (deep()) { if (!filled && document.fullscreenEnabled && !document.fullscreenElement && navigator.userActivation?.isActive !== false) document.documentElement.requestFullscreen().then(() => { filled = true; }, () => { /* it works without */ }); }
  else if (filled && (save.timer.status === 'idle' || !save.settings.deep)) { filled = false; if (document.fullscreenElement) void document.exitFullscreen().catch(() => { /* gone already */ }); }
}

/* Groups. The name friends see is the one given there, or the account's. Test mode joins none. */
const NICK = `${KEY}:nick`;
let nick = ''; try { nick = localStorage.getItem(NICK) ?? ''; } catch { /* asked again next time */ }
const name = (text: string): void => { nick = text; try { if (text) localStorage.setItem(NICK, text); else localStorage.removeItem(NICK); } catch { /* kept until this page closes */ } };
const me = (): { name: string; species: Species } => ({ name: nick || account?.user?.name || '', species: companion(save.pals) });
const groups = circles(() => save, me, () => !!account?.user, () => paintGroup(), (from) => { if (deep()) cheers.push(...from.map((f) => f.name)); else toast(from.length === 1 ? `${from[0]!.name} ส่งกำลังใจให้คุณ` : `${from[0]!.name} กับเพื่อนอีก ${from.length - 1} คน ส่งกำลังใจให้คุณ`); });
let paintGroup = (): void => {}, paintFriends = (): void => {}, someone = account?.user?.id;
/** Friends need an account, so only what is signed in here asks for them. */
const signedIn = (): boolean => !!account?.user && account.state !== 'closed';
function paintAccountLink(): void {
  const link = $('tool-me');
  const guest = account && !signedIn() && !shown.site.off.includes('login');
  link.ariaLabel = guest ? 'บัตรกับล็อกอิน' : 'บัตรของฉัน';
  link.querySelector('span')!.textContent = guest ? 'ล็อกอิน' : 'บัตร';
}
const social = befriend(() => save, me, signedIn, () => !!groups.room?.circles.length, () => paintFriends());
/** A guest's groups follow them into the account. Whoever leaves takes theirs along. */
function sameOne(): void { if (account?.user?.id === someone) return; if (someone) name(''); someone = account?.user?.id; groups.again(); social.again(); house.again(); void house.glance(true); }
/** Shell Club. What it gives is decided by the server and comes with the account. */
const house = clubhouse(signedIn, () => matched(), () => paintClub());
let clubbed = '';
function paintClub(): void {
  club.paint(); paintBag(); paintShore();
  const s = house.state, gifts = s ? posts(s) : [], box = $('gift-line'), say_ = gifts.length ? `ของขวัญจากทีมเกาะ ${gifts.length} ชิ้น` : '';
  box.hidden = !gifts.length; if (clubbed !== say_) { clubbed = say_; box.querySelector('b')!.textContent = say_; }
}
/** The shells of the day lie on the beach while nobody reads. Without the island they lie under the picture. */
function paintShore(): void {
  const s = house.state, open = s?.sea && s.now && house.now() < s.next && !away?.guest && !then && !(save.timer.phase === 'focus' && save.timer.status !== 'idle') ? s.sea.filter((x) => x.shells === undefined && !picking.has(x.id)) : [];
  world?.shells(open);
  const box = $('shore'), html = !still.hidden ? open.map((x) => `<button type="button" data-find="${x.id}" style="--x:${x.at}" aria-label="เก็บเปลือกหอย"><img src="${shellIcon}" alt="" width="192" height="192"></button>`).join('') : '';
  if (box.dataset.was !== html) { box.dataset.was = html; box.innerHTML = html; } box.hidden = !html;
  const p = s?.pal, wait = p ? p.ready + Number(!!p.born) : 0, bring = $('bring'), show = wait > 0 && !tour.on && !away?.guest && !(save.timer.phase === 'focus' && save.timer.status !== 'idle');
  if (show && bring.hidden) { const words = p!.born ? `วันนี้วันเกิด${nameOfPal(save.pals)}` : bringWords(save, brought++); bring.innerHTML = `<span class="carry"><img class="face" src="${PHOTOS[companion(save.pals)]}" alt="" width="552" height="624"><img class="box" src="${presentIcon}" alt="" width="192" height="192"></span><span class="said"></span>`; bring.querySelector('.said')!.textContent = words; if (still.hidden && world && !document.querySelector(':popover-open')) world.treat(words); }
  bring.hidden = !show; if (show) clear();
}
let brought = 0;
/** Right above the buttons, or above the ticket of the round while that is there. */
const clear = (): void => { const t = $('roundup'); $('bring').style.setProperty('--up', `${innerHeight - (t.hidden ? $('dock') : t).getBoundingClientRect().top + (t.hidden && !still.hidden ? 60 : 10)}px`); };
{ const see = new ResizeObserver(clear); see.observe($('dock')); see.observe($('roundup')); addEventListener('resize', clear); }
const picking = new Set<number>();
/** Picks up one shell. The server knows how many it was, and that it is only once. */
async function pickUp(id: number): Promise<void> {
  const day = house.state?.day; if (!day || picking.has(id)) return;
  picking.add(id); chime('rest'); paintShore();
  const { got, error } = await house.act('sea', { id, day }); picking.delete(id); paintShore();
  if (error) { club.oops(error); return; }
  const all = house.state?.sea ?? [], left = all.filter((x) => x.shells === undefined).length;
  toast(got?.shells ? `ได้ ${got.shells} เปลือกหอย · ${left ? `เหลืออีก ${left} จุด` : 'ครบแล้วของวันนี้'}` : 'วันนี้รับรางวัลเล็กๆ ครบแล้ว', undefined, left ? 1800 : 4000);
}
$('shore').addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-find]'); if (b) void pickUp(Number(b.dataset.find)); });
$('bring').addEventListener('click', () => { $('bring').hidden = true; void club.gift(); });
const club = setupClub({
  save: () => save, club: house, loose: debug, guest: () => !!account && !signedIn() && !shown.site.off.includes('login'), tell: toast, coin: () => { if (!save.settings.muted) blip('coin'); }, cheer: () => world?.treat(bringWords(save, brought++)),
  go: (to) => { if (to !== 'beach') into(to as Door); else { rooms!.out(); if (still.hidden) world?.seek(); else $('shore').querySelector('button')?.focus(); } },
});
document.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-club]'); if (!b) return; b.closest<HTMLElement>('.sheet')?.hidePopover(); club.open(b.dataset.club as Side); });
/** How friends find this person: the server is the only one who knows. */
const known = (): { code?: string } => { const code = signedIn() ? social.social?.code : ''; return code ? { code } : {}; };
/** Making a picture to share. Its parts come when it is first asked for. */
let studio: Promise<(tale?: TaleId, day?: Date) => void> | undefined;
function story(tale?: TaleId, day?: Date): void {
  studio ??= import('./ui/studio').then(({ setupStudio }) => {
    return setupStudio({
      save: () => save, holder: () => cardOf(save, account?.user, known()), outfit: () => outfit(save, cardOf(save, account?.user, {}).card.species), solid: () => !!world,
      isle: () => (world && !rooms?.at && !away?.guest && !past.on ? world.portrait(1200, 900) : undefined),
    });
  });
  studio.then((open) => open(tale, day), (e: unknown) => { studio = undefined; console.error(e); toast('เปิดห้องทำ Story ไม่ได้ รีเฟรชหน้านี้แล้วลองอีกครั้ง'); });
}
let card: Promise<void> | undefined;
$('me').addEventListener('beforetoggle', () => {
  // This fails after a new version came out while the page was open: the old file is gone.
  card ??= import('./ui/me').then(({ setupMe }) => { paintMe = setupMe({ save: () => save, things: (things) => commit({ things }), story: () => story('passport'), known, codes: () => !!house.state?.codes, wears: (who) => (world ? outfit(save, who) : {}) }, account); }, (e: unknown) => { card = undefined; console.error(e); toast('เปิดบัตรไม่ได้ รีเฟรชหน้านี้แล้วลองอีกครั้ง'); });
});

function paint(): void {
  const { timer } = save;
  paintPanel(timer, save.settings.solo); fill();
  paintLook();
  paintNext(save.rounds);
  paintStats();
  paintSubjects(); desk.paint(); plan.paint(); diary.paint(); passport.paint();
  stampSoon();
  paintPal();
  paintAccountLink();
  paintMe();
  paintStudyTools();
  paintBag(); post.paint(); paintPrefs(); paintDaily(); paintFeast(); paintClub(); scrap.paint(); paper.paint(); capsule.paint();
  groups.report(); social.report();
  world?.update(shownIsland(), company(), decor());
  builder?.paint(); shop?.paint(); garden?.paint(); closet.paint(); rooms?.paint();
  tour.paint();
  paintClock(tour.timer ?? timer, Date.now(), lengthOf(timer.phase)); paintStill();
  paintSounds();
  radio.timer(timer, save.subject); musicStudio?.paint();
  playSounds();
  beat(timer.status === 'running' || !!tour.timer);
  stay(save.settings.awake && timer.status === 'running' && timer.phase === 'focus');
}

/** Stamps are looked for a moment after something changed, so nothing waits for it. */
let inked: Pick<Save, 'log' | 'things'> | undefined, inking = 0;
function stamp(): string[] {
  clearTimeout(inking); inking = 0;
  const p = inked?.log === save.log && inked.things === save.things ? undefined : press(save, Date.now());
  inked = save;
  if (!p) return [];
  commit({ things: p.things }); inked = save;
  return p.got.map((id) => stamp$(id).name);
}
/** Butterflies and what the sea brought, written down the first time. */
function find(): string[] {
  const f = noteFinds(save, Date.now(), born());
  if (f) commit({ things: f.things });
  return f?.got.map((id) => find$(id).name) ?? [];
}
function stampSoon(): void { if (!inking && (inked?.log !== save.log || inked.things !== save.things)) inking = window.setTimeout(() => { unwrap(); find(); stamp(); }, 600); }

/* Festivals and the weather. A birthday counts too: the companion's own. */
const born = (): string | undefined => bornOf(save.things, companion(save.pals));
const feast = (): Fest | undefined => current(Date.now(), born())[0];
let feasting: string | undefined;
const skyNow = new URLSearchParams(location.search).get('sky');
const air = (): Air => airAt(Date.now(), oddsFor(born()), debug && isKind(skyNow) ? skyNow : skyOf(save.things));
/** Keep the gifts a festival brought, and say which ones are new. */
function unwrap(): string[] {
  const g = collect(save, Date.now(), born());
  if (g) commit({ things: g.things });
  return g?.got.map(({ good }) => good$(good).name) ?? [];
}

function tick(): void {
  // A tab that is out of sight waits a moment, so the one someone looks at is the one that tells them.
  const now = Date.now(), over = document.hidden ? now - 1500 : now;
  if (due(save.timer, over)) {
    // Another tab may have finished this round already, so look at what is stored first.
    save = load();
    if (due(save.timer, over)) complete(save.timer, now); else paint();
  }
  tour.tick(now);
  paintClock(tour.timer ?? save.timer, now, lengthOf(save.timer.phase)); paintStill();
  garden?.paint();
  const time = save.timer.status === 'idle' ? '' : document.title.split(' · ')[0]!;
  if (builder?.on) builder.clock(time);
  if (rooms?.at) rooms.clock(time);
  if (away?.guest) away.clock(time);
  dusk?.tick(now); float?.tick(); paintWidget?.();
}

/** The island as someone arranged it: the real one, the dream while it is being built, or a theme that is only tried. */
const decorate = decorator();
/** The island as it was, while someone looks back. */
let then: Save | undefined;
/** A friend's island, while I am there. */
let away: Away | undefined, cards: Cards | undefined;
const shownIsland = (): Save => away?.guest?.save ?? then ?? save;
let trying: GoodId | undefined, tried: Decor | undefined, builder: Builder | undefined, rooms: Rooms | undefined, shop: ReturnType<typeof setupShop> | undefined, garden: ReturnType<typeof setupGarden> | undefined;
function decor(): Decor {
  const guest = away?.guest, f = feast(), d = decorate(shownIsland(), builder?.dream, !then && f && decorates(save.things) && !(guest && f.id === 'birthday') ? f.id : undefined, builder?.on);
  feasting = f && f.id + f.year;
  if (!trying || guest) return (tried = undefined, d);
  const plot = plotOf(trying), land = plot ? withPlot(d.land, plot.id) : d.land, theme = plot ? d.theme : trying.slice('theme_'.length) as ThemeId;
  return tried?.items === d.items && tried.placed === d.placed && tried.town === d.town && tried.theme === theme && tried.land === land ? tried : (tried = { ...d, theme, land });
}

function complete(ended: Timer, now: number): void {
  stir(); past.close();
  if (ended.phase === 'focus') { count('round:done'); count('round:min', ended.minutes); }
  const before = save, focus = ended.phase === 'focus', ready = finish(ended),
    // The next round starts by itself only for someone who is still there, and never after the long break.
    auto = save.settings.auto && !ended.solo && ended.phase !== 'long' && now - ended.endsAt < 15_000, timer = auto ? start(ready, now) : ready, gift = focus ? award(ended.endsAt, ended.minutes, timer) : '';
  if (!focus) commit({ timer });
  // A round that ended while the page was closed is announced, but not with a late chime.
  const late = now - ended.endsAt > 90_000;
  if (!late && !save.settings.muted) chime(focus ? 'focus' : 'rest');
  // On a friend's island nothing of mine happens. It is there when I am back.
  if (focus && !away?.guest) { world?.cheer(); keepsake(late, before.rounds); }
  const grew = focus ? closer(before) : '';
  const at = late ? `ตอน ${new Date(ended.endsAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.` : 'แล้ว';
  const hit = focus ? reached(save.things, daysOf(save.log), ended.minutes, ended.endsAt) : [], goals = hit.map((s) => SPANS[s]);
  // A goal pays once for its day or week. What it was is written down, so a later change does not matter.
  const won = hit.flatMap((s) => (s === 'month' ? [] : [[`${WON}${s}:${daysIn(s, ended.endsAt).at(-1)!}`, goalOf(save.things, s)] as const]));
  if (won.length) commit({ things: won.reduce((t, [k, v]) => put(t, k, v, now), save.things) });
  const grown = focus ? bedsOf(save, undefined, debug).filter((b) => b.ripe && !bedsOf(before, undefined, debug)[b.n - 1]?.ripe).map((b) => plant$(b.plant!).name) : [];
  // The job this round was spent on. One that was ticked off meanwhile makes room for the next.
  const job = focus ? jobOf(save.things, save.job) : undefined, today = dayKey(now), over = !!job && doneOn(job, today), full = !!job && !over && job.want > 0 && spentOf(save.log).get(job.id)?.rounds === job.want;
  const reading = focus ? bookOf(save.things, save.job) : undefined;
  if (over) commit({ job: '' });
  const presents = focus ? unwrap() : [], finds = focus ? find() : [], stamps = focus ? stamp() : [], paid = purse(save, now, debug).left - purse(before, now, debug).left;
  const hail = waited(), stood = UNLOCKS.some((u) => u.at === save.rounds), got = focus ? [
    gift, grew, grown.length ? `${grown.join(' กับ ')}พร้อมเก็บแล้ว` : '', goals.length ? `ครบเป้าหมาย${goals.join('และ')}แล้ว` : '', presents.length ? `ได้ของขวัญเทศกาล: ${presents.join(' กับ ')}` : '',
    finds.length > 2 ? `เจอของใหม่ ${finds.length} อย่าง` : finds.length ? `เจอ${finds.join(' กับ ')}ครั้งแรก` : '', full ? `ครบ ${job.want} รอบของ “${job.name}” แล้ว` : '', stamps.length ? `ได้ตรา${stamps.length > 2 ? ` ${stamps.length} ดวง` : stamps.map((n) => ` “${n}”`).join(' กับ')}` : '', hail,
  ].filter(Boolean) : [];
  const words = focus ? [late || !stood ? `ครบรอบ${at} ${gift}` : gift, ...got.slice(1), ...(paid > 0 ? [`+${paid} เปลือกหอย`] : [])].join(' · ') : `หมดเวลาพัก${at}`;
  const act = grown.length ? { label: 'ไปเก็บ', run: () => garden!.open() } : full ? { label: 'เสร็จแล้ว', run: () => { const j = jobOf(save.things, job.id); if (j && !doneOn(j, today)) commit({ things: keep(save.things, tickOff(j, today, Date.now()), Date.now()), ...(save.job === j.id && { job: '' }) }); } } : !focus ? undefined : reading ? { label: 'ถึงหน้าไหน', run: () => plan.open('books', reading.id) } : undefined;
  const tell = { label: 'แชร์ Story', run: () => story(stamps.length ? 'stamp' : 'today', new Date(ended.endsAt)) }, write = { label: 'จดบันทึก', run: () => diary.open({ day: dayKey(ended.endsAt), round: ended.endsAt }) };
  // A ticket when the island is all there is to see, and a line when something else is open or the next round runs already.
  if (focus && !auto && !document.querySelector(':popover-open:not(#toast)') && !rooms?.at && !document.body.matches('.build, .photo, .bygone, .away, .touring')) {
    const day = daysOf(save.log)[dayKey(ended.endsAt)] ?? { minutes: 0, rounds: 0 }, mark = UNLOCKS.find((u) => u.at === save.rounds);
    hide();
    ticket.show({
      picture: shot(mark ? `mark_${mark.id}` : broughtBy(save, save.rounds - 1)), title: late ? `ครบรอบตอน ${new Date(ended.endsAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.` : `โฟกัสครบ ${ended.minutes} นาที##แล้ว`, got, shells: paid,
      today: [day.minutes, day.rounds], goal: goalOf(save.things, 'day'), acts: [...(act ? [act] : []), tell, write],
      // Seldom, and only where an answer reaches someone.
      ...(!debug && !shown.site.off.includes('feedback') && save.rounds % 50 === 12 && { ask: (score: number) => tellUs.open('other', '', score) }),
    });
  } else toast(words, act ?? (focus ? write : undefined));
  if (focus) void house.glance(true);
  if (save.settings.nudge && !late) void nudge(focus ? 'ครบรอบแล้ว' : 'หมดเวลาพัก', focus ? words : `${nameOfPal(save.pals)}รออยู่ที่เกาะ`);
}

/** A picture for the album when something large came to the island, taken while the camera shows it. */
function keepsake(late: boolean, was: number): void {
  const u = UNLOCKS.find((x) => x.at > was && x.at <= save.rounds);
  if (!u || late) return;
  setTimeout(() => {
    if (!world || rooms?.at || document.hidden || past.on || builder?.on || away?.guest || document.body.classList.contains('photo')) return;
    const side = Math.min(innerWidth, innerHeight * 0.8), h = side * 1.25;
    album.add(world.snap({ x: (innerWidth - side) / 2, y: Math.max(0, innerHeight * 0.52 - h / 2), width: side, height: h }, 900), u.name, u.id).catch((e: unknown) => console.error(e));
  }, 7000);
}
const bond = (s: Save) => { const who = companion(s.pals); return bondOf(together(s.pals, s.log)[who]); };
/** Who lives on the island now, how big the companion has grown, and what it wears. */
function company(): Company {
  const guest = away?.guest?.save, mine = guest ?? save, s = shownIsland(), who = companion(s.pals), b = bond(s), party = then ? undefined : feast(), f = guest && party?.id === 'birthday' ? undefined : party, cap = f && decorates(save.things) ? capOf(f) : undefined;
  // Neighbours put on the hat of the festival, unless someone chose what they wear. The companion does only on its birthday.
  const dressed = (k: Species): Outfit => { const on = outfit(mine, k); return cap && !on.head && !mine.things[`wear:${k}:head`] && (k !== who || f!.id === 'birthday') ? { ...on, head: { id: cap } } : on; };
  return { who, outfits: Object.fromEntries(FOLK.map((k) => [k, dressed(k)])) as Company['outfits'], size: sizeOf(b), temper: temperOf(mine.things, who), neighbours: neighbours(s.pals), flies: FLY_IDS.filter((id) => findsOf(save, born()).has(id)) };
}
/** Did this round bring the two of you closer? */
function closer(before: Save): string {
  const a = bond(before), b = bond(save), gift = b.gifts.at(-1);
  return b.level === a.level ? '' : `${nameOfPal(save.pals)}กับคุณเป็น${b.name}แล้ว${b.gifts.length > a.gifts.length && gift ? ` ได้${WEARS[gift]}` : ''}`;
}

/** Give the reward for a finished focus round, and say what it was. */
function award(ended: number, minutes: number, timer: Timer): string {
  const r = earn(save, settledOn(save.things, save.items)), { rounds, items } = r.island, { name, unit } = KINDS[items[r.index]!.kind], unlock = UNLOCKS.find((u) => u.at === rounds);
  commit({ timer, rounds, items, log: note(save.log, ended, minutes, save.subject, save.job) });
  const got = r.grew ? `เกาะเต็มแล้ว ${name}จึงสูงขึ้นแทน` : `ได้${name} 1\u00a0${unit}`;
  if (unlock) return `ปลดล็อก${unlock.name} และ${got}`;
  const b = builtBy(rounds);
  if ((CASTLE as readonly number[]).includes(rounds)) return `ปราสาทต่อเติมขึ้นอีกส่วน และ${got}`;
  return b ? `${got} กับ${nameOf(b, neighbours(save.pals).map((w) => nameOfPal(save.pals, w)))}ในหมู่บ้าน` : got;
}

const pressTimer = (): void => {
  const { timer } = save, now = Date.now();
  hide(); ticket.hide();
  commit({ timer: timer.status === 'running' ? hold(timer, now) : timer.status === 'paused' ? resume(timer, now) : start(timer, now) });
};
$('go').onclick = pressTimer;
$('drop').onclick = () => {
  const before = save.timer, now = Date.now(), whole = before.phase === 'focus' && before.up ? wrap(before, now, MINUTE) : undefined;
  if (whole) { complete(whole, now); return; }
  commit({ timer: drop(before) });
  // The round is just an end time, so taking the cancel back puts it exactly where it would be.
  if (before.phase === 'focus') toast(before.up ? `โฟกัสยังไม่ถึง ${LEAST} นาที รอบนี้จึงไม่ได้ของ${cheered()}` : `ยกเลิกรอบนี้แล้ว${cheered()}`, { label: 'ทำต่อ', run: () => { if (save.timer.status === 'idle' && save.timer.phase === 'focus') commit({ timer: before }); } });
};
const paintTimes = setupTimes(() => save, commit);
const desk = setupDesk(() => save, commit, (g) => shop!.open(g)), undo = (text: string, run: () => void): void => toast(text, { label: 'เอากลับ', run });
const diary = setupDiary({ save: () => save, commit, undo, desk, shop: (g) => shop!.open(g) });
const review = setupReview({
  save: () => save.things, write: (things) => commit({ things }), today: () => dayKey(Date.now()),
  world: () => (world && !away?.guest ? world : undefined),
  photo: () => PHOTOS[companion(save.pals)],
  clock: () => (save.timer.phase === 'focus' && save.timer.status === 'running' ? $('clock').textContent ?? undefined : undefined),
});
const plan = setupPlan({
  save: () => save, commit, undo, desk,
  cards(ids, title) { rooms?.out(); review.open(ids, title); },
  /** A break gives way, and a round that is running goes on with this job. */
  focus(id) {
    const now = Date.now(), job = workOf(save.things, id), t = save.timer.phase === 'focus' ? save.timer : drop(save.timer), going = t.status === 'running';
    if (!job) return;
    hide();
    commit({ job: id, ...(save.subjects.some((s) => s.id === job.sub && !s.gone) && { subject: job.sub }), timer: going ? t : t.status === 'paused' ? resume(t, now) : start(t, now) });
    if (going) toast(`รอบนี้นับให้ “${job.name}”`);
  },
  cheer() { if (!away?.guest) world?.cheer(); toast(`ครบทุกงานของวันนี้แล้ว ${nameOfPal(save.pals)}ดีใจด้วย`); },
});

const { paint: paintSounds, alone } = setupSounds(() => save.settings, (next) => {
  commit({ settings: { ...save.settings, ...next } });
  if (next.muted === false) chime('rest');
}, () => playSounds());
const radio = setupRadio({
  sound: () => save.settings.sound,
  set: (sound) => commit({ settings: { ...save.settings, sound } }),
  companion: () => companion(save.pals),
  subjects: () => save.subjects,
  changed: playSounds,
  within: (box) => world?.within(box),
});
paintStudyTools = setupStudyTools({
  save: () => save, commit, music: radio.templateMusic,
  apply(template) {
    const picked = parse(JSON.stringify({settings:{...save.settings,focus:template.focus,short:template.short,
      long:template.long,once:template.once,up:template.up,solo:template.solo,sound:{...save.settings.sound,...template.mix}}})).settings;
    commit({ settings:picked, subject:save.subjects.some(s=>s.id===template.subject && !s.gone) ? template.subject : '',
      job:workOf(save.things,template.job) ? template.job : '', near:template.near===true });
    world?.settle(save.near);
    radio.useTemplateMusic(template.audio);
    paintTimes();
  },
});
paintStudyTools();
/** Is the island there? Until then the song is only made ready where the browser already lets it play. */
let arrived = false;
function playSounds(): void {
  const { timer, settings } = save;
  for (const kind of ['bell', 'game', 'pet'] as const) levels[kind] = slide(settings.sound, kind);
  radio.mix(settings.sound, !!alone());
  world?.listen(radio.listening());
  if (!arrived && ctx?.state !== 'running') return;
  const personal = radio.player.active || radio.tube.up, solo = alone();
  hear(playing(settings.sound, {
    running: timer.status === 'running', focus: timer.phase === 'focus', personal,
    islandRadio: radio.islandTrack(), islandLevel: radio.islandLevel(), ambient: radio.ambient(),
    trying: $('radio').matches(':popover-open') || $('sounds').matches(':popover-open') || (rooms?.at?.room === 'cafe' && !rooms.cozy),
    away: document.hidden, alone: solo, rain: rooms?.at ? 0 : air().rain,
  }), personal);
}
$('sounds').addEventListener('toggle', playSounds);
$('radio').addEventListener('toggle', playSounds);

const paintStats = setupStats(() => save, (span, ago, term) => {
  if (span === 'day') { story('today', back(Date.now(), ago)); return; }
  import('./ui/recap').then(({ openRecap }) => openRecap(save, span, ago, townName(save.things) || 'Palisle', term), (e: unknown) => { console.error(e); toast('เปิดสรุปไม่ได้ รีเฟรชหน้านี้แล้วลองอีกครั้ง'); });
}, (day, minutes) => commit({ things: put(save.things, 'goal:week:'+day, minutes, Date.now()) }));
const passport = setupPassport(() => save, commit, () => ({ name: me().name, town: townName(save.things) || 'Palisle' }));
const closet = setupCloset(() => save, commit);
const paintPal = setupPal(() => save, commit, closet.open, () => { void rooms!.go({ room: 'home' }); });
/** Where everything is kept right now. */
const kept = (): readonly [icon: string, words: string, fine: boolean] => {
  if (!stored) return ['close', 'เบราว์เซอร์ไม่ให้บันทึก ความคืบหน้าจะหายเมื่อปิดหน้านี้', false];
  switch (account?.state) {
    case 'saved': return ['check', 'บันทึกในบัญชีแล้ว', true];
    case 'waiting': return ['save', 'บันทึกในเครื่องแล้ว กำลังส่งขึ้นบัญชี', true];
    case 'offline': return ['save', 'บันทึกในเครื่องแล้ว จะส่งขึ้นบัญชีเมื่อมีเน็ต', true];
    case 'closed': return ['close', 'บันทึกแค่ในเครื่อง ล็อกอินอีกครั้งเพื่อเก็บในบัญชี', false];
    default: return ['check', 'บันทึกในเครื่องนี้แล้ว', true];
  }
};
const post = setupLetters(() => save, commit, social, () => cards!), paintPrefs = setupPrefs(() => save, commit, () => kept()[1], (l) => world?.gear(l), far, { closed: () => shown.site.off.includes('waiting'), joined: () => tries(save.things) });
const musicStudio = setupMusicStudio({
  save: () => save, commit: (things) => commit({ things }), allowed: () => !save.settings.sound.hush && !(save.timer.phase === 'focus' && save.timer.status === 'running'),
  mixer: () => slide(save.settings.sound, 'music'), hasWorld: () => !!world && !away?.guest,
  shop: (g) => shop!.open(g), place: (g) => { rooms!.out(); builder!.open(g); },
  radio: radio.open, groups: () => groups.room?.circles ?? [], refreshGroups: () => void groups.act('now'), group: () => $('group').showPopover(),
  hold: (instrument) => { if (!away?.guest) world?.musicHold(instrument); },
  note: (instrument, note, key) => { if (!away?.guest) world?.musicNote(instrument, note, key); },
  stage: (active) => { if (!away?.guest) world?.musicStage(active); },
  room: (box, instrument, touch) => {
    if (away?.guest) return;
    world?.studio(box, instrument, touch);
    if (!box && rooms?.at) rooms.fit();
  },
});
$('inside-music').onclick = () => musicStudio.open();
const album = setupAlbum(() => photo(), () => paintBag());
const camera = setupPhoto(() => world, () => ({ who: rooms?.who ?? companion(save.pals), name: nameOfPal(save.pals, rooms?.who), town: townName(save.things) || 'Palisle', near: photoNear, whole: rooms?.at ? 'ทั้งห้อง' : 'ทั้งเกาะ' }), (near) => { photoNear = near; world?.settle(near); }, () => { if (rooms?.at) world?.settle(false); rooms!.fit(); }, (picture, words) => album.add(picture, words));
let photoNear = true;
const photo = (): void => { if (flat()) return; photoNear = rooms?.at ? false : save.near; camera(); };
/** Goes with everything said about a piece of land. */
const dressLand = (at: PlotId): { label: string; run(): void } => ({ label: 'แต่งที่ดิน', run: () => builder!.open(undefined, undefined, at) });
shop = setupShop(() => save, commit, (g, c) => { rooms!.out(); builder!.open(g, c); }, (g) => {
  const plot = plotOf(g);
  if (plot) { if (!flat()) { rooms!.out(); world?.visit(PLACES.find((p) => p.id === plot.id)); toast(plot.name, dressLand(plot.id)); } return; }
  const s = step(save.things, [writeTheme(g.slice('theme_'.length), false)]); if (s) commit({ things: take(save.things, s, Date.now()) }); rooms!.out(); see(false);
}, (t) => {
  const plot = plotOf(t);
  if (flat()) return;
  rooms!.out(); trying = t; paint(); if (!builder!.on) { if (plot) world?.visit(PLACES.find((p) => p.id === plot.id)); else world?.settle(false); }
  const stop = (): void => { if (trying !== t) return; trying = undefined; paint(); if (!builder!.on) world?.settle(save.near); };
  toast(plot ? `ลองมี${plot.name}ดูก่อน` : 'กำลังลองธีมนี้บนเกาะ', { label: 'กลับไปที่ร้าน', run: () => { stop(); shop!.open(t); } }); window.setTimeout(stop, plot ? 9000 : 7200);
}, (g) => {
  const plot = plotOf(g);
  if (!plot || !world) return false;
  rooms!.out(); world.visit(PLACES.find((p) => p.id === plot.id)); toast(`ได้${plot.name}แล้ว`, dressLand(plot.id));
  return true;
}, (p) => garden!.open(undefined, p), () => closet.open(), (g) => { void rooms!.go({ room: 'home' }, { spot: spotOf(g)! }); }, (g, on) => {
  const now = Date.now();
  if (on) { commit({ things: wrapIn(save.things, on, g as CoverId, now) }); if (on === 'plan') plan.open(); else diary.open(); }
  else if (g.startsWith('ink_')) { commit({ things: write(save.things, g as InkId, now) }); diary.open(); }
  else diary.open({ sheet: g.slice('sticker_'.length) as SheetId });
}, (g, c) => {
  const spot = spotOf(g);
  if (spot) void rooms!.go({ room: 'home' }, { spot, attempt: { g, ...(c && { c }) } }); else { rooms!.out(); builder!.attempt(g, c); }
}, (g) => musicStudio.open(g));
builder = setupBuild({ world: () => world, none: flat, save: () => save, decor, commit, again: paint, shop: (at) => shop!.open(at) });
/** The round that is running, for what grows with it. */
function live(): Live | undefined {
  const { timer } = save, now = Date.now();
  return timer.phase !== 'focus' || timer.status === 'idle' ? undefined : { minutes: timer.up ? passed(timer, now) / MINUTE : progress(timer, now) * timer.minutes, now };
}
const YUM: readonly string[] = ['อร่อยจัง', 'หวานมากเลย', 'ขออีกได้ไหม'];
garden = setupGarden({
  save: () => save, commit, decor, live, shop: (at) => shop!.open(at), place: (g) => { rooms!.out(); builder!.open(g); }, start: () => $('go').click(),
  feed: (p: PlantId) => { if (rooms?.at) world?.settle(true); else see(true); world?.treat(`${plant$(p).name}${YUM[Math.floor(Math.random() * YUM.length)]!}`); },
});
let sorting = false;
rooms = setupInside({
  world: () => world, none: flat, save: () => save, company, commit, settings: (next) => commit({ settings: { ...save.settings, ...next } }), hear: () => { paintLook(); playSounds(); },
  shop: (at) => shop!.open(at), closet: () => closet.open(), garden: (p) => garden!.open(undefined, p), letter: (id) => post.open(id), photo,
  cards() {
    const s = social.social;
    if (!s?.code) return undefined;
    // The post office shows what has come since, too.
    if (!sorting && (!social.mail || s.mail > social.mail.filter((m) => !m.opened).length)) { sorting = true; void social.ask('mail').then(() => { setTimeout(() => { sorting = false; }, 5000); }); }
    return social.mail ?? [];
  },
  card: (id) => post.cards(id), write: () => writing.open(),
  arrange: () => { rooms!.out(); builder!.open(); }, place: (g) => { rooms!.out(); builder!.open(g); }, over: () => { rooms!.out(); see(false); },
  shelf: (id) => plan.open('books', id), dress: (book) => { if (book === 'plan') plan.dress(); else diary.open({ dress: true }); }, book: (at) => scrap.open(at), born,
});
const full = (): void => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast('เปิดเต็มจอไม่ได้ในเบราว์เซอร์นี้')); };
const scrap = setupCollect({
  save: () => save, commit, born, museum: () => !shut(save, { room: 'museum' }),
  go(to, p) {
    const g = p.good;
    if (to === 'shop') shop!.open(p.chapter === 'garden' ? `seed_${p.id}` as GoodId : g);
    else if (to === 'place') { rooms!.out(); builder!.open(g); }
    else if (to === 'closet') closet.open(undefined, g ? slotOf(g.slice('wear_'.length) as ClothId) : undefined);
    else if (to === 'garden') garden!.open();
    else if (to === 'home') void rooms!.go({ room: 'home' }, { spot: spotOf(g!)! });
    else if (to === 'bakery' || to === 'museum') void rooms!.go({ room: to });
    else if (to === 'passport') $('passport').showPopover();
    else if (to === 'pal') $('pal').showPopover();
    else if (!flat()) { const place = PLACES.find((x) => x.id === (VIEW[p.id] ?? (g && plotOf(g)?.id) ?? p.id)); rooms!.out(); if (place) { world?.visit(place); toast(p.name); } else see(false); }
  },
});
/** New land is seen from its best known corner. */
const VIEW: Readonly<Record<string, string>> = { land1: 'square', land2: 'pond', land3: 'watermill' };
const paintDaily = setupDaily({ save: () => save, guest: () => !!account && !signedIn() });
const paintFeast = setupFeast({ save: () => save, now: feast, born, place: (g) => { rooms!.out(); builder!.open(g); }, wear: (slot) => closet.open(undefined, slot), shop: (g) => shop!.open(g) });
/** What changed on the site: a page of the newspaper, and the notification box. */
const updates = shelf('news', () => import('../help/news.json'), readUpdate, () => { paper.paint(); paintBag(); });
const paper = setupPaper({ save: () => save, commit, born, town: () => townName(save.things) || 'Palisle', updates });
const capsule = setupCapsule({ save: () => save, commit });
const past = setupPast({
  save: () => save, still: () => matchMedia('(prefers-reduced-motion: reduce)').matches, within: (box) => world?.within(box),
  show(s) { then = s; world?.update(shownIsland(), company(), decor()); },
  begin() { rooms!.out(); world?.settle(false); }, done() { world?.settle(save.near); document.querySelector<HTMLElement>('.tool[popovertarget=bag]')?.focus({ preventScroll: true }); },
});
/** The first walk round the island. It never touches the timer: the round someone tries is only drawn. */
const tour = setupTour({
  save: () => save, commit, look: (near) => see(near), within: (box) => world?.within(box),
  beat() { beat(save.timer.status === 'running' || !!tour.timer); tick(); },
  rang() { if (!save.settings.muted) chime('focus'); world?.cheer(); },
  begin: () => $('go').click(), tell: toast, guest: () => !account?.user, ...(account && { login: () => $('me').showPopover() }),
});
/** Before all that, for whoever is not signed in and has not begun. An account that is in use needs no walk. */
const door = account && setupDoor({ account, within: (box) => world?.within(box), enter: () => { if (wantsTour(save)) tour.start(); else { see(save.near); greeting(); } } });
/** What people tell us, and what we answered. */
const told = lettersToUs(signedIn, () => { tellUs.paint(); paintBag(); });
const tellUs = setupTell(told, {
  signedIn, closed: () => !!shown.site.off.includes('feedback'),
  island: () => (world && !rooms?.at ? world.snap({ x: 0, y: 0, width: innerWidth, height: innerHeight }, Math.min(1400, innerWidth * 2)) : undefined),
  about: () => [`3D ${world ? 'on' : 'off'} · ${level()} · ${stuffed() ? 'full' : 'plain'} · ${save.rounds} rounds · ${save.timer.status}`],
});
/** What everyone would like the island to have, and our plan next to it. */
const wall = ideaBoard(signedIn, () => { ideas.paint(); paintBag(); });
const ideas = setupBoard(wall, { signedIn, closed: () => shown.site.off.includes('ideas'), login: () => $('me').showPopover(), letter: () => tellUs.open(), report: (kind, ref, words) => report(kind, ref, words), tell: toast });
setupRoad({ idea: (id) => ideas.open(id), go: (door) => into(door) });
/** Everything that happened, in one box. Nothing in it is kept twice. */
const ringing = () => rings({ save, updates: updates.all ?? [], notices: posted(shown.site, dayKey(Date.now())), fest: feast(), answers: told.fresh, ideas: wall.news, asks: social.social?.asks ?? [], mail: newMail(save) + (social.social?.mail ?? 0), notes: social.social?.notes ?? 0, hello: !account ? undefined : !account.user ? 'join' : signedIn() && !save.things[WELCOME] ? 'take' : undefined, english, club: house.state && { gifts: posts(house.state).map((m) => ({ id: m.id, title: ((english && m.en) || m).title })), ready: ripeIn(house.state), day: house.state.day } }, Date.now());
const bell = setupBell({ save: () => save, commit, list: ringing, hello: () => { if (!signedIn() || save.things[WELCOME]) return; commit({ things: put(save.things, WELCOME, 1, Date.now()) }); toast(`ได้ ${RATES.hello} เปลือกหอยแล้ว เอาไปใช้ที่ร้านค้าได้เลย`); }, go: (to) => { if (to.startsWith('idea:')) ideas.open(to.slice(5)); else if (to === 'updates') paper.updates(); else if (to === 'tell') tellUs.open(); else if (to === 'club' || to === 'club:gifts') club.open(to === 'club' ? 'day' : 'gifts'); else $(to).showPopover(); } });
setInterval(() => {
  if (!document.hidden && get(save.things,'planner:reminders')) { bell.paint(); paintBag(); }
},30_000);

/** Shows someone round again. A round comes first. */
const walk = (): void => { if (save.timer.status !== 'idle') { toast('จบรอบนี้ก่อน แล้วค่อยไปเดินเที่ยวกันนะ'); return; } rooms!.out(); tour.start(); };
const DOING: Partial<Record<Door, () => void>> = { tour: walk, build: () => { rooms!.out(); builder!.open(); }, closet: () => closet.open() };
const into = (door: Door): void => { const own = DOING[door]; if (own) own(); else $(door).showPopover(); }, help = setupHelp({ go: into, ask: () => tellUs.open(), retry3d: retryRender });
let reading = 0;
/** On the button for friends: what waits for an answer, or else how many are reading now. */
function paintTool(): void {
  const s = social.social, news = s ? s.asks.length + s.notes : 0, count = $('friends-count');
  count.hidden = !news && !reading; count.classList.toggle('reading', !news); say(count, String(news || reading));
  $('tool-friends').ariaLabel = news ? `เพื่อน ใหม่ ${news}` : reading ? `กลุ่ม มี ${reading} คนกำลังโฟกัส` : 'เพื่อน';
}
/** Whoever wants to hear when there is an app. */
setupWait({ signedIn, closed: () => shown.site.off.includes('waiting'), home: () => $('prefs').showPopover(), tell: toast });
/** Things that are still being tried. None of them writes into the save. */
const face = (): string => $('clock').textContent ?? '';
const float = setupFloat({ time: face, words: () => (save.timer.phase === 'focus' ? workOf(save.things, save.job)?.name || 'โฟกัส' : 'พักสั้น'), running: () => save.timer.status === 'running', press: () => $('go').click() });
const openFloat = (): void => { void float.open().then((ok) => { if (!ok) toast('เปิดนาฬิกาลอยไม่ได้ในเบราว์เซอร์นี้'); }); };
const paintWidget = focusWidget(() => save.timer, face, () => trials.has('float'), pressTimer, openFloat);
setupStorage();
const fromStorage = (go: () => void): void => { $('storage').hidePopover(); go(); };
$('storage-radio').onclick = () => fromStorage(radio.openLibrary);
$('storage-pictures').onclick = () => fromStorage(() => $('album').showPopover());
$('storage-cards').onclick = () => fromStorage(() => plan.open('study'));
$('storage-settings').onclick = () => fromStorage(() => {
  $('prefs').showPopover();
  $('prefs-backup').scrollIntoView({ block: 'center' });
  $('prefs-backup').focus({ preventScroll: true });
});
if (english) ($('showcase-browse') as HTMLAnchorElement).href = '/en/islands';
$('showcase-card').onclick = () => { $('showcase').hidePopover(); $('me').showPopover(); };
const trials = setupTrials({
  joined: () => tries(save.things), join: (on) => commit({ things: join(save.things, on, Date.now()) }), site: () => shown.site,
  can: (t) => t !== 'float' || canFloat, turned: (t, on) => { if (t === 'float') { if (on) openFloat(); else float.close(); } }, open: openFloat, ask: (title) => tellUs.open('other', '', 0, title), tell: toast,
});
const dusk = setupDusk({
  want: () => trials.has('dusk') && save.timer.status === 'running' && save.timer.phase === 'focus' && !tour.on && !document.hidden && !document.querySelector(':popover-open') && !document.body.matches('.build, .photo, .bygone, .away'),
  time: face, dark: (on) => world?.doze(on),
});
/** Straight indoors. Before it is built this says how many rounds are left. */
const goHome = (): void => { void rooms!.go({ room: 'home' }); };
$('tool-home').onclick = goHome;
const paintBag = setupBag([
  ['บ้านและเกาะ', [
    { picture: houseIcon, name: 'บ้านของฉัน', go: goHome },
    { picture: shovelIcon, name: 'แต่งเกาะ', go: () => { rooms!.out(); builder!.open(); }, here: () => !!world },
    { picture: hangerIcon, name: 'ตู้เสื้อผ้า', go: () => closet.open() },
    { picture: canIcon, name: 'สวน', go: 'garden', news: () => bedsOf(save, undefined, debug).filter((b) => b.ripe).length },
    { picture: stallIcon, name: 'ร้านค้า', go: 'shop' },
    { picture: mapIcon, name: 'แผนที่', go: 'places' },
  ]],
  ['การเรียน', [
    { picture: bookIcon, name: 'สมุดงาน', go: 'plan' },
    { picture: alarmIcon, name: 'ตั้งเวลา', go: 'times' },
    { picture: readingIcon, name: 'กลุ่มอ่าน', go: 'group' },
    { picture: chartIcon, name: 'สถิติ', go: 'stats' },
    { picture: diaryIcon, name: 'ไดอารี่', go: 'diary' },
    { picture: afloatIcon, name: 'นาฬิกาโฟกัส', go: 'focus-widget' },
  ]],
  ['เพลง', [
    { picture: radioIcon, name: 'Island Radio', go: radio.open },
    { picture: studioIcon, name: 'Palisle Music Studio', go: () => musicStudio.open() },
  ]],
  ['เพื่อนและข่าว', [
    { picture: friendsIcon, name: 'เพื่อน', go: 'friends', news: () => (social.social ? social.social.asks.length + social.social.notes : 0), told: true },
    { picture: mailIcon, name: 'จดหมาย', go: 'letters', news: () => newMail(save) + (social.social?.mail ?? 0) },
    { picture: showcaseIcon, name: 'เกาะน่าแวะ', go: 'showcase' },
    { picture: paperIcon, name: 'ข่าวเกาะ', go: 'paper', news: () => Number(freshPaper(save, Date.now())) },
  ]],
  ['รางวัลและความทรงจำ', [
    { picture: shellIcon, name: 'Shell Club', go: 'club', news: () => club.news() },
    { picture: presentIcon, name: 'เทศกาล', go: 'feast' },
    { picture: cameraIcon, name: 'ถ่ายรูป##bag', go: photo, here: () => !!world },
    { picture: albumIcon, name: 'อัลบั้ม', go: 'album', news: () => album.news() },
    { picture: scrapIcon, name: 'สมุดสะสม', go: 'collect', news: () => freshFinds(save.things).length },
    { picture: passportIcon, name: 'พาสปอร์ต', go: 'passport', news: () => unseen(save.things) },
    { picture: yearsIcon, name: 'เกาะวันวาน', go: () => past.open() },
    { picture: jarIcon, name: 'แคปซูลเวลา', go: 'capsule', news: () => waiting(save.things, Date.now()).length },
  ]],
  ['บัญชีและช่วยเหลือ', [
    { picture: cardIcon, name: 'บัตรของฉัน', go: 'me' },
    { picture: gearIcon, name: 'ตั้งค่า', go: 'prefs' },
    { picture: kioskIcon, name: 'ช่วยเหลือ', go: 'help' },
    { picture: flagIcon, name: 'พาเที่ยวเกาะ', go: walk },
    { picture: boardIcon, name: 'กระดานไอเดีย', go: () => ideas.open(), news: () => wall.news.length },
    { picture: postboxIcon, name: 'ส่งความเห็น', go: () => tellUs.open(), news: () => told.fresh },
    { picture: flaskIcon, name: 'ของทดลอง', go: 'trials' },
    { picture: updatesIcon, name: 'ข่าวอัปเดต', go: paper.updates },
    { picture: phoneIcon, name: 'ลงชื่อรอแอป', go: 'wait', here: () => !shown.site.off.includes('waiting') },
    { picture: screenIcon, name: 'เต็มจอ', go: full, here: () => document.fullscreenEnabled },
  ]],
], { picture: bellIcon, ...bell }, kept);
const circle = setupGroup(groups, me, name, toast, (n) => { if (n !== reading) { reading = n; paintTool(); } }); paintGroup = () => { circle.paint(); musicStudio.paint(); };
/** Send what is here and fetch what is there. Test mode has nothing to send. */
const matched = async (): Promise<boolean> => (await account?.sync()) ?? false;
const report = setupReport(async (kind, ref, why) => {
  if (kind === 'idea' || kind === 'word') { const snag = await wall.report(kind === 'idea' ? { id: ref } : { word: Number(ref) }, why); return snag && BOARD_SNAGS[snag]; }
  const { error } = await social.ask('report', { kind, ref, why }); return error && SNAGS[error];
}, toast), book = setupGuestbook(social, { tell: toast, report: (ref, words) => report('note', ref, words), changed: (notes) => away?.notes(notes) });
const writing = setupPostcard(social, { save: () => save, friends: () => social.social?.friends ?? [], sync: matched, tell: toast });
cards = setupCards(social, { sync: matched, write: (to) => writing.open(to), report: (ref, words) => report('post', ref, words), place: (g) => { away!.home(true); rooms!.out(); builder!.open(g); }, tell: toast, again: () => post.paint(), join: (code) => { hide(); circle.join(code); } });
away = setupAway(social, {
  ready: () => !flat(), signedIn,
  async show(guest) {
    world?.update(shownIsland(), company(), decor());
    const who = companion(save.pals), came = world?.chum(guest && { who, outfit: outfit(save, who), size: sizeOf(bond(save)), temper: temperOf(save.things, who) }).catch((e: unknown) => console.error(e));
    // It is dressed and beside the other one when the curtain opens, unless the line is slow.
    if (guest) await Promise.race([came, new Promise((r) => setTimeout(r, 2500))]);
    // Two frames draw it, and a moment more lets its larger buildings arrive.
    await Promise.race([new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 420)))), new Promise<void>((r) => setTimeout(r, 2500))]);
  },
  play: (game) => world?.play(PLAYS[game]),
  settle: (near) => world?.settle(near), within: (b) => world?.within(b),
  begin() { past.close(); rooms!.out(); hide(); }, done() { world?.settle(save.near); paint(); $('go').focus({ preventScroll: true }); },
  book: (isle) => book.open(isle), write: (to) => writing.open(to), report: (isle) => report('isle', isle.who.id, isle.town), tell: toast,
  add(code) { away!.home(true); friends.invite(code); },
});
const friends = setupFriends(social, {
  signedIn, alone: debug, species: () => companion(save.pals), login: () => $('me').showPopover(), visit: (to) => { void away!.go(to); }, write: (to) => writing.open(to), book: () => book.open(), holder: () => cardOf(save, account?.user, known()),
  together(who) {
    const c = groups.room?.circles[0];
    if (c) { writing.open(who, `มาอ่านด้วยกันในกลุ่ม ${c.name} ไหม รหัสกลุ่ม ${pretty(c.code)}`); return; }
    $('group').showPopover(); toast('สร้างกลุ่มอ่านก่อน แล้วค่อยกลับมาชวนเพื่อน');
  },
  report: (kind, who) => report(kind, who.id, who.name), tell: toast,
});
paintFriends = () => { friends.paint(); post.paint(); writing.paint(); away!.paint(); rooms?.paint(); paintTool(); paintBag(); };
// Friends and groups are two pages of the same book.
document.addEventListener('click', (e) => { const to = (e.target as Element).closest<HTMLElement>('[data-swap]')?.dataset.swap; if (!to || $(to).matches(':popover-open')) return; const box = $(to), from = (e.target as Element).closest<HTMLElement>('[popover]')!; box.classList.add('swapped'); from.classList.add('swapped'); from.hidePopover(); box.showPopover(); box.querySelector<HTMLElement>(`[data-swap="${to}"]`)?.focus({ preventScroll: true }); setTimeout(() => { box.classList.remove('swapped'); from.classList.remove('swapped'); }, 60); });
const paintSubjects = setupSubjects(() => save, commit, (text, run) => toast(text, { label: 'เอากลับ', run }));
$('places').addEventListener('beforetoggle', () => paintPlaces());
// A finger counts as a tap only once it lifts.
minded(document);
for (const e of ['pointerdown', 'pointerup', 'click', 'keydown'] as const) addEventListener(e, () => { unlock(playSounds); playSounds(); }, { capture: true });
// The song begins with the page wherever the browser allows it: in an installed app, on a page someone comes back to, or when they allowed it themselves.
if (save.settings.sound.song.on) unlock(playSounds);
addEventListener('pageshow', (e) => { if (e.persisted) wake(); });
addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { save = load(); paint(); paintTimes(); } });

/** Test mode can pick an hour. Everyone else gets the real one. */
let picked: number | undefined;
const hour = (): number => picked ?? hourNow();
/** Painted already. The page itself has set the first colour, but not the rest. */
let sky: Part | undefined;
function paintSky(): void {
  const part = partOf(hour()), f = feast();
  playSounds();
  // A festival begins or ends at midnight, also for whoever is still up.
  if (world && feasting !== (f && f.id + f.year)) paint();
  if (sky === part) return;
  document.body.dataset.sky = sky = part;
  document.body.style.setProperty('--veil', `rgb(${VEIL[part].join(' ')})`);
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = { day: '#8fc4e6', evening: '#b99fc4', night: '#1d2857' }[part];
}
/** Deepens the sky behind the clock, so its plain white numbers can be read. The last number is how much. */
const VEIL: Record<Part, readonly [number, number, number, '/', number]> = { day: [30, 112, 184, '/', 0.4], evening: [122, 72, 140, '/', 0.36], night: [16, 24, 74, '/', 0.3] };
/** A phone's browser paints its bars in the colour of whatever lies along the edge of the page: sky above, grass or sea below. */
function paintBars(top: Shade, foot: Shade): void {
  const veil = VEIL[partOf(hour())], rgb = (c: readonly number[]): string => `rgb(${c.map(Math.round).join(' ')})`;
  const sky = rgb(top.map((v, i) => v + ((veil[i] as number) - v) * veil[4]));
  $('bar-top').style.backgroundColor = document.body.style.backgroundColor = sky; $('bar-foot').style.backgroundColor = rgb(foot);
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = sky;
}
paintSky();
setInterval(paintSky, 20_000);

/* While a round runs, everything but the time steps aside. Any movement brings it back. */
function stir(): void {
  document.body.classList.remove('calm');
  clearTimeout(quiet);
  quiet = window.setTimeout(() => {
    if (save.timer.status === 'running' && !document.querySelector(':popover-open, .dock :focus-visible, .tools :focus-visible')) document.body.classList.add('calm'); else stir();
  }, deep() ? 1800 : 4500);
}
for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown'] as const) addEventListener(e, () => { if (e !== 'pointermove' || !deep()) stir(); }, { capture: true, passive: true });
stir();

function wake(): void {
  // Browsers may put a page to sleep, and then it does not hear what another tab stored.
  if (lately() !== undefined) { save = load(); paint(); paintTimes(); }
  const timer = settle(save.timer, Date.now());
  if (timer !== save.timer) commit({ timer });
  paintSky();
  tick();
  void refresh(paint);
  told.glance(); wall.glance(); void house.glance();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); playSounds(); });

/** What the icon on the home screen opens when it is held down (manifest.webmanifest). */
const errand = new URLSearchParams(location.search).get('go');
if (errand) { const to = new URL(location.href); to.searchParams.delete('go'); history.replaceState(null, '', to); }
const newcomer = debug ? new URLSearchParams(location.search).has('tour') : wantsTour(save) && !/[?&](join|friend|open)=/.test(location.search);
paint();
wake();
if (!debug) setAside(Date.now());
if (!debug && save.rounds) holdOn();
far?.follow(save.timer);
/** A new version of the site came while this page was open. It can wait until the round is over. */
offline(() => {
  const say = (): boolean => { if (save.timer.status !== 'idle' || document.hidden || document.querySelector(':popover-open')) return false; toast('เกาะมีรุ่นใหม่แล้ว', { label: 'เปิดรุ่นใหม่', run: () => location.reload() }, 12_000); return true; };
  if (!say()) { const id = setInterval(() => { if (say()) clearInterval(id); }, 15_000); }
});
void refresh(paint);
const leaving = setupMoving(() => save, set);
if (errand === 'start' && save.timer.status !== 'running') $('go').click();
else if (errand === 'plan' || errand === 'stats') $(errand).showPopover();
else if (errand === 'widget') $('focus-widget').showPopover();
// Not before it is known that the island did not just move here with everything on it.
void leaving.then((gone) => { if (gone || !newcomer || document.querySelector(':popover-open')) return; if (door && wantsDoor(save, !!account?.user)) door.open(); else tour.start(stepOf(save.things) ?? 0); });

// /account, /settings, /inventory and /friends lead here with the window they mean (worker/web.ts).
const wanted = new URLSearchParams(location.search).get('open');
if (wanted) { const u = new URL(location.href); u.searchParams.delete('open'); history.replaceState(null, '', u); if (wanted === 'bag' || wanted === 'group' || wanted === 'storage' || wanted === 'showcase') $(wanted).showPopover(); else if (wanted === 'studio') musicStudio.open(); else if (wanted === 'scan') plan.scan(); else if (wanted === 'updates') paper.updates(); else if (Object.hasOwn(DOORS, wanted) && wanted !== 'build') into(wanted as Door); }
if (!wanted && !errand && !location.search && !location.hash && !newcomer) {
  void leaving.then(gone => {
    if (gone || save.timer.status!=='idle' || document.querySelector(':popover-open')) return;
    const { start } = homeOf(save.things);
    if (start==='group') $('group').showPopover();
    else if (start!=='island') document.querySelector<HTMLButtonElement>(`nav.tools :is([popovertarget="${start}"], [data-tool="${start}"])`)?.click();
  });
}


/** What each neighbour says when you tap it. */
const HELLO: Record<Species, readonly string[]> = {
  cat: ['ง่วงจัง แต่อยากอยู่ด้วย', 'ลูบหัวหน่อยสิ'], dog: ['ไปวิ่งเล่นกันไหม', 'วันนี้อากาศดีเนอะ'], rabbit: ['อ๊ะ ตกใจหมดเลย', 'แครอตที่สวนโตแล้วนะ'],
  bear: ['แวะกินคุกกี้ที่บ้านเราไหม', 'กอดหน่อย'], fox: ['เราเจอทางลัดใหม่ล่ะ', 'ทายสิว่าในกระเป๋ามีอะไร'], panda: ['ไม่ต้องรีบหรอกนะ', 'เดินช้าๆ ก็ถึงเหมือนกัน'],
};
/** What my own companion says while it visits. */
function chat(): string {
  const theirs = away?.guest?.save, all = [`${nameOfPal(save.pals)}มาเที่ยวด้วยนะ`, theirs ? `เล่นกับ${nameOfPal(theirs.pals)}สนุกจัง` : '', 'วันหลังมาเล่นกันอีกนะ'].filter(Boolean);
  return all[(said = said + 1) % all.length]!;
}
const play = banter();
/** What the banter needs to know about right now. */
function moment(who: Species, asleep: boolean): Moment {
  const s = away?.guest?.save ?? save, sky = air();
  return { now: Date.now(), hour: hour(), rain: sky.rain > 0.3, snow: sky.snow > 0.3, asleep, temper: temperOf(s.things, who), focusing: !away?.guest && (!!tour.timer || (save.timer.phase === 'focus' && save.timer.status === 'running')) };
}
/** How an animal answers a tap. After a quiet while it says what it always said: something useful or its own greeting. */
function talk(who: Species, asleep: boolean): Act {
  const a = play.tap(who, moment(who, asleep));
  return a.fresh ? { ...a, line: hail(who), gesture: a.mood === 'focus' ? 'nod' : asleep ? 'none' : 'wave' } : a;
}
/** What it does unasked: nothing while a window is open or the page is out of sight. */
const muse = (asleep: boolean): Act | undefined => (document.hidden || away?.guest || document.querySelector(':popover-open, dialog[open]') ? undefined : play.muse(moment(companion(save.pals), asleep)));
/** The companion something about right now, the others something of their own. */
function hail(who: Species): string {
  const guest = away?.guest;
  if (guest) { const { isle, save: theirs } = guest, all = who === isle.who.species ? [`ยินดีต้อนรับสู่${isle.town || `เกาะของ ${isle.who.name}`}`, `เราชื่อ${nameOfPal(theirs.pals)} ดูแลเกาะนี้อยู่`, 'เดินดูได้ตามสบายเลยนะ', isle.friend ? 'เขียนอะไรไว้ในสมุดเยี่ยมด้วยสิ' : 'แวะมาอีกนะ'] : HELLO[who]; return all[(said = said + 1) % all.length]!; }
  if (who !== companion(save.pals)) { const h = HELLO[who]; return h[(said = said + 1) % h.length]!; }
  const { timer, log, things, pals } = save, now = Date.now(), all = lines({
    timer, phase: timer.phase, minutes: timer.up ? Math.floor(passed(timer, now) / 60_000) : Math.ceil(left(timer, now) / 60_000),
    today: daysOf(log)[dayKey(now)]?.minutes ?? 0, together: bond(save).minutes, hour: hour(), things, pals, who, now,
  });
  return all[(said = said + 1) % all.length]!;
}
let said = -1;
/** What the companion says after being stroked. */
const purr = (): string => { const s = away?.guest?.save ?? save, who = companion(s.pals); coo(who); return play.pet(who, PURRS[temperOf(s.things, who)]); };
const tell = (p: Place): void => toast(p.id === 'pal' ? nameOfPal(shownIsland().pals) : p.at && !away?.guest ? `${p.name} ได้มาตอนครบ ${p.at} รอบ` : p.name);
const paintPlaces = setupPlaces(() => save, (p) => { if (flat()) return; rooms!.out(); if (!p || p.id === 'pal') see(!!p); else { world?.visit(p); tell(p); } }, () => nameOfPal(save.pals), (d) => { void rooms!.go(d); }, ({ room }) => { const { by } = room$(room); if ('good' in by) shop!.open(by.good); }, (g) => shop!.open(g), () => !!world, (plot) => { rooms!.out(); builder!.previewPlot(plot); });

/** Two views are kept: close to the companion, or the whole island. */
function see(near: boolean): void { commit({ near }); world?.settle(near); }
$('look').onclick = () => { if (rooms!.at) rooms!.leave(); else see(!save.near); };
function paintLook(): void { const b = $<HTMLButtonElement>('look'), words = rooms?.at ? 'ออกไปข้างนอก' : save.near ? 'ดูทั้งเกาะ' : `กลับไปหา${nameOfPal(save.pals)}`; b.disabled = !world; b.hidden = !still.hidden; if (b.ariaLabel !== words) b.ariaLabel = words; $('look-icon').setAttribute('href', rooms?.at || save.near ? '#i-island' : '#i-paw'); }

/** What is new comes first, so the greeting and the box by the door can tell it. */
const payday = (): void => { const { days, pay } = streak(save.things, Date.now()); toast(`มาต่อเนื่องวันที่ ${days} ได้ ${pay} เปลือกหอย`, { label: 'ดูรางวัล', run: () => $('daily').showPopover() }, 9000); };
/** Marks today for whoever is on the island, also when it was left open past midnight. */
function attend(say = true): void {
  if (document.hidden || tour.on || door?.on) return;
  const things = mark(save.things, Date.now()); if (!things) return;
  commit({ things });
  if (say && save.timer.status === 'idle' && !document.querySelector(':popover-open')) { commit({ things: put(save.things, 'daily:seen', dayKey(Date.now()), Date.now()) }); payday(); }
}
// Once whoever is new stands at the door, or has begun the walk.
setTimeout(() => { attend(false); setInterval(attend, 20_000); }, 1500);
// Now and then, and right away when a part of the club opens. Never while a round runs.
setInterval(() => { if (!document.hidden && !(save.timer.phase === 'focus' && save.timer.status === 'running')) void house.glance(); }, 30_000);
const greeting = (): void => { void updates.load().then(() => { const t = firstTime(save, ringing(), Date.now()); if (t) commit({ things: t }); paintBag(); welcome(); }); };
/** Says once what the office announced, what is new on the site, or that a festival has begun. Never during a round. */
function welcome(): void {
  if (tour.on || door?.on) return;
  if (stranger()) { toast('This site speaks English too', { label: 'English', run: () => speak('en') }, 20_000); return; }
  if (save.timer.status !== 'idle' || document.querySelector(':popover-open')) return;
  attend(false);
  const now = Date.now(), came = streak(save.things, now);
  if (came.pay && get(save.things, 'daily:seen') !== dayKey(now)) {
    commit({ things: put(save.things, 'daily:seen', dayKey(now), now) });
    payday();
    return;
  }
  const news = posted(shown.site, dayKey(Date.now())).find((n) => n.loud);
  if (news && get(save.things, 'note:seen') !== news.id) { const { title, body } = wordsOf(news); commit({ things: put(save.things, 'note:seen', news.id, Date.now()) }); toast(`${title} · ${body}`, undefined, 10_000); return; }
  // Only the large ones, only once, and only while they are new. Whoever turned these off in the box hears nothing.
  const today = dayKey(Date.now()), fresh = save.rounds && !offBells(save.things).has('news') ? updates.all?.find((u) => u.loud && u.day <= today && u.day > dayKey(Date.now() - 14 * 86_400_000)) : undefined;
  if (fresh && get(save.things, 'update:told') !== fresh.id) { commit({ things: put(save.things, 'update:told', fresh.id, Date.now()) }); toast(wordsIn(fresh, english).title, { label: 'อ่านข่าว', run: () => paper.updates() }, 9000); return; }
  const f = feast();
  if (!f || !save.rounds || greeted(save.things, f)) return;
  commit({ things: greet(save.things, f, Date.now()) });
  const first = path(f, save).gifts.find((g) => g.at === undefined), { name, say } = FESTIVALS[f.id];
  toast(`${name}มาถึงแล้ว · ${say}`, first && { label: 'ดูของขวัญ', run: () => $('feast').showPopover() });
}

function paintStill(): void {
  if (still.hidden) return;
  paintIslandPicture($<HTMLImageElement>('island-picture'), scenery(save.rounds));
  const { phase, status } = tour.timer ?? save.timer, who = nameOfPal(save.pals);
  quietly.paint(companion(save.pals), phase !== 'focus' ? (status === 'running' ? `${who}กำลังพักอยู่ข้างๆ` : `${who}รอพักพร้อมคุณ`) : status === 'running' ? `${who}กำลังอ่านหนังสือเป็นเพื่อน` : status === 'paused' ? `${who}พักมือรอคุณ` : `${who}พร้อมแล้ว`, status === 'idle' ? 0 : growth(), status === 'idle' ? 'wave' : status === 'running' && phase === 'focus' ? 'read' : 'sleep');
}
/** On the still picture too it does something by itself now and then. */
const stirStill = (): void => { setTimeout(() => { const a = !still.hidden && muse(false); if (a) quietly.answer(a); stirStill(); }, 35_000 + Math.random() * 50_000); };
stirStill();
function stillThere(): void {
  // The static scene belongs to the page, not the companion's layout or the WebGL canvas.
  quietly.show(level() === 'none');
  paintStill(); paintLook(); paintShore(); dropFirst(true);
}
/** The tree grows with the round, stays grown through the break, and starts over with the next round. */
/** The tree of the round. Once a round has been finished it stays standing until the next one is begun. */
const growth = (): number => (tour.timer ? progress(tour.timer, Date.now()) : away?.guest || save.timer.phase !== 'focus' || (save.timer.status === 'idle' && save.rounds > 0) ? 1 : save.timer.up ? Math.min(1, passed(save.timer, Date.now()) / (save.settings.focus * MINUTE)) : progress(save.timer, Date.now()));
// The timer is ready first. The island arrives a moment later, and the timer works without it.
/** A picture for the next visit, from the place where that begins. */
function remember(): boolean {
  if (!world?.home || document.hidden || rooms?.at || tour.on || document.body.matches('.build, .photo, .bygone, .away, .touring')) return false;
  try {
    keepFirst(world.picture(Math.min(900, Math.round(innerWidth * Math.min(2, devicePixelRatio)))), partOf(hour()), save.near);
    return true;
  } catch { return false; }
}
let view = $<HTMLCanvasElement>('view'), context: WebGL2RenderingContext | undefined;
let candidate: typeof world, drawn = false, initialized = false;
let startup: number | undefined, restore: number | undefined;
let phase = 'loading';
const attempt = new AbortController(), trace: string[] = [];
const renderDebug = $('render-debug');

function renderNote(message: string): void {
  trace.push(`${(performance.now() / 1000).toFixed(1)}s ${message}`);
  if (trace.length > 40) trace.shift();
  if (renderDebug.hidden) return;
  const image = $<HTMLImageElement>('island-picture');
  $('render-log').textContent = [`State: ${phase} · Graphics: ${level()}`,
    `Viewport: ${innerWidth}×${innerHeight} · DPR: ${devicePixelRatio} · Canvas: ${view.width}×${view.height}`,
    `Fallback: ${image.naturalWidth ? 'loaded' : 'bundled background'}`, ...trace].join('\n');
}
const renderMode = (next: string): void => {
  document.body.dataset.render = phase = next;
  if (next !== 'loading') delete document.body.dataset.opening;
  view.classList.toggle('on', next === 'live');
  renderNote(next);
};
/** How far the opening page has come, for as long as it is there. */
const opens = (step: string): void => { if (document.body.dataset.opening) document.body.dataset.opening = step; };
const RETRY_RENDER = 'palisle:light-render-retry';
function retryRender(): void {
  if (level() === 'none') setLevel('auto');
  try { sessionStorage.setItem(RETRY_RENDER, '1'); } catch { /* storage may be blocked */ }
  // A new document also revalidates failed module URLs after a deployment. The timer is timestamp-based.
  location.reload();
}
renderDebug.hidden = !new URLSearchParams(location.search).get('render-debug');
if (!renderDebug.hidden) {
  // On the handle, so text being copied from the log is left alone.
  const handle = renderDebug.querySelector('summary')!; let frames = 0, at = performance.now();
  setInterval(() => { const now = performance.now(), n = world?.frames() ?? 0; handle.textContent = `3D Debug · ${Math.round(Math.max(0, n - frames) * 1000 / (now - at))} FPS`; frames = n; at = now; }, 1000);
}
$('render-retry').onclick = retryRender;
$<HTMLImageElement>('island-picture').addEventListener('load', () => renderNote('2D image loaded'));
$<HTMLImageElement>('island-picture').addEventListener('error', (e) => { (e.currentTarget as HTMLImageElement).hidden = true; renderNote('2D image unavailable; using bundled background'); });
renderMode('loading');

function openCanvas(): { canvas: HTMLCanvasElement; context: WebGL2RenderingContext; light: boolean } {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const touch = matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const pixels = innerWidth * innerHeight * devicePixelRatio ** 2;
  let retryLight = false;
  try { retryLight = sessionStorage.getItem(RETRY_RENDER) === '1'; sessionStorage.removeItem(RETRY_RENDER); } catch { /* use the capability checks */ }
  const light = retryLight || level() === 'low' || level() === 'save' || (level() === 'auto' && memory !== undefined && memory <= 4);
  // So many dots hide the steps along an edge by themselves. All other detail starts full, and the stage takes it away when pictures come late.
  const plainEdges = light || (level() === 'auto' && touch && pixels > 2_500_000);
  let why = '', wasLost = false;
  for (const retry of [false, true]) {
    const canvas = retry ? view.cloneNode() as HTMLCanvasElement : view;
    const note = (e: Event): void => { why = (e as WebGLContextEvent).statusMessage; };
    canvas.addEventListener('webglcontextcreationerror', note);
    let gl: WebGL2RenderingContext | null = null;
    try { gl = canvas.getContext('webgl2', { alpha: true, antialias: !retry && !plainEdges }); }
    catch (error) { why = String(error); }
    finally { canvas.removeEventListener('webglcontextcreationerror', note); }
    wasLost ||= !!gl?.isContextLost();
    if (!gl || gl.isContextLost()) continue;
    if (retry) { view.replaceWith(canvas); view = canvas; }
    context = gl;
    const max = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
    opens('3');
    renderNote(`WebGL2 ${retry ? 'fresh canvas' : 'available'} · MSAA ${gl.getContextAttributes()?.antialias ? 'on' : 'off'} · max buffer ${max}`);
    return { canvas, context: gl, light: light || retry };
  }
  throw new Error(`${wasLost ? 'WebGL2 context already lost' : 'WebGL2 context unavailable'} ${plain(why)}`.trim());
}

function failedRender(error: unknown): void {
  if (phase === 'fallback') return;
  clearTimeout(startup); clearTimeout(restore);
  attempt.abort(); drawn = false; world = candidate = undefined; broken = true;
  renderMode('fallback'); stillThere();
  renderNote(plain(error instanceof Error && error.cause instanceof Error ? `${error.message}: ${error.cause.message}` : String(error)));
  broke(error);
}
function showRendered(): void {
  if (!candidate || !drawn || phase === 'live' || phase === 'fallback' || context?.isContextLost()) return;
  clearTimeout(startup); clearTimeout(restore);
  world = candidate; broken = false;
  still.hidden = true; renderMode('live');
  world.update(save, company(), decor()); paintShore(); world.listen(radio.listening());
  paintLook(); tour.fit(); door?.fit(); musicStudio.paint(); dropFirst();
  if (initialized) return;
  initialized = true;
  world.onCamera((moved) => { $('home-view').hidden = !moved; });
  $('home-view').onclick = () => { if (away?.guest) world?.settle(false); else world?.settle(save.near); };
  if (debug) Object.assign(window, { palisleStruck: () => world?.struck() });
  void rooms!.back().then(() => { if (wanted === 'build' && world) into('build'); }, broke);
  // Once nobody is on the way somewhere.
  const soon = (): void => { setTimeout(() => { if (!remember()) soon(); }, 5000); }; soon();
}
const renderEvents: RenderEvents = {
  frame(width, height, ratio) {
    drawn = true; renderNote(`Frame ready: ${width}×${height} · ratio ${ratio.toFixed(2)}`); showRendered();
  },
  lost() {
    if (phase === 'fallback') return;
    const last = trace.at(-1)?.replace(/^\S+ /, '');
    drawn = false; world = undefined; broken = true;
    renderMode('lost'); stillThere();
    const why = `3D context lost · ${document.hidden ? 'hidden' : 'visible'} · ${view.width}×${view.height} · after ${last}`;
    renderNote(why); broke(new Error(why));
    // Should the page be opened again after this, it starts light.
    try { sessionStorage.setItem(RETRY_RENDER, '1'); } catch { /* storage may be blocked */ }
    clearTimeout(restore);
    restore = window.setTimeout(() => renderNote('Still waiting for WebGL; retry is available'), 3000);
  },
  restored() { if (phase !== 'fallback') renderNote('WebGL restored · preparing a lighter frame'); },
  failed: failedRender,
  note: renderNote,
};
function renderDeadline(): void {
  clearTimeout(startup);
  if (!document.hidden && phase === 'loading') {
    startup = window.setTimeout(() => {
      if (phase !== 'loading') return;
      // A slow network can still finish. Keep the timer and picture usable in the meantime.
      renderMode('waiting'); stillThere(); renderNote('First 3D frame is taking longer than expected');
    }, 15_000);
  }
}
document.addEventListener('visibilitychange', () => { if (!initialized) renderDeadline(); });
void leaving.then(async (gone) => {
  if (gone) return;
  if (level() === 'none') { renderMode('off'); stillThere(); return; }
  renderDeadline();
  renderNote('Loading island code and model'); opens('2');
  hurry(newcomer || !save.near ? undefined : companion(save.pals));
  const { createWorld } = await import('./world/world');
  if (attempt.signal.aborted) return;
  renderNote('Preparing island model');
  const scene = await createWorld(openCanvas, renderEvents, attempt.signal, [$('hud'), $('dock')], $('bubble'), {
    fresh: newcomer, growth, hour, air, talk, muse, chat, purr, visited: tell, pick: (id) => void pickUp(id), music: (instrument) => { setTimeout(() => musicStudio.open(instrument)); },
    // A window opened while the finger is still going up would close again at once.
    tend: (id) => { const g = away?.guest?.beds.find((b) => b.id === id); if (away?.guest) { if (g) toast(plant$(g.plant).name); } else setTimeout(() => garden!.tend(id)); },
    beds: () => (away?.guest ? away.guest.beds : builder!.dream ? [] : bedsOf(save, live(), debug).flatMap((b) => (b.plant && b.out ? [{ id: b.id, plant: b.plant, v: b.v }] : []))),
    mood: () => { const f = away?.guest && away.friend(); return away?.guest ? (f && readingNow(f, Date.now()) ? 'focus' : 'rest') : tour.timer ? 'focus' : save.timer.phase !== 'focus' ? 'rest' : save.timer.status === 'running' ? 'focus' : save.timer.status === 'paused' ? 'paused' : 'idle'; },
    // The camera is on its way to the building. Whoever does something else meanwhile stays outside.
    knock: (door) => { setTimeout(() => { if (!document.querySelector('.sheet:popover-open, .jam:popover-open') && !document.body.matches('.build, .photo, .bygone, .away, .touring')) void rooms!.go(door); }, 620); },
    spot: (s) => rooms!.spot(s),
    calm: () => document.body.classList.contains('calm'),
    edges: paintBars,
  }, opening, company(), ((f) => decorate(opening, false, f && decorates(save.things) ? f.id : undefined))(feast()), save.near);
  if (attempt.signal.aborted) return;
  candidate = scene;
  showRendered();
}).catch(failedRender);
// Audio and timer controls are independent of the renderer and its asset requests.
setTimeout(greeting, 3200);
arrived = true; playSounds(); loaded();
if (save.settings.sound.song.on) hintSong(() => save.settings.sound.song.on);

if (debug) {
  /** Move everything done so far one day back. */
  const tomorrow = (): void => commit({ log: save.log.map((e) => { const d = new Date(e.at); return { ...e, at: d.setDate(d.getDate() - 1) }; }) });
  const add = (n: number) => () => { let text = ''; for (let i = n - 1; i >= 0; i--) text = award(Date.now() - i * (save.settings.focus + 5) * 60_000, save.settings.focus, save.timer); toast(text); };
  setupDebug({ '+1 รอบ': add(1), '+5 รอบ': add(5), 'ข้ามไปพรุ่งนี้': tomorrow, 'ล้างข้อมูล': () => commit(empty()) }, (h) => { picked = h; paintSky(); });
}
