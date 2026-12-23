import '@fontsource/mitr/thai-400.css';
import '@fontsource/mitr/thai-500.css';
import '@fontsource/mitr/latin-400.css';
import '@fontsource/mitr/latin-500.css';
import { members } from './account';
import { chime, unlock } from './chime';
import { pulse } from './pulse';
import { hear, sources } from './sound';
import { hourNow, partOf } from './daylight';
import { setupDebug } from './debug';
import { builtBy, earn, KINDS, UNLOCKS } from './island';
import { debug, empty, KEY, load, store, type Save } from './save';
import { dayKey, daysOf, note } from './stats';
import { begin, drop, due, finish, hold, left, progress, resume, settle, type Phase, type Timer } from './timer';
import { $ } from './ui/dom';
import { paintClock, paintNext, paintPanel, task } from './ui/panel';
import { setupStats } from './ui/stats';
import { setupSubjects } from './ui/subjects';
import { setupSounds } from './ui/sounds';
import { setupTimes } from './ui/times';
import { hide, toast } from './ui/toast';
import { setupPlaces } from './ui/places';
import { CASTLE, nameOf } from './world/layout';
import type { Place } from './world/places';
import type { World } from './world/world';

const opening = load();
let save = opening;
let world: World | undefined;
let warned = false;

const lengthOf = (phase: Phase): number => (debug ? 5000 : save.settings[phase] * 60_000);
const beat = pulse(tick);

function set(next: Save): void {
  save = next;
  if (!store(save) && !warned) { warned = true; toast('เบราว์เซอร์ไม่ให้บันทึกข้อมูล ความคืบหน้าจะหายเมื่อปิดหน้านี้'); }
  paint();
}
/** The one way anything changes here: update the save, store it, show it, and tell the account. */
function commit(next: Partial<Save>): void { set({ ...save, ...next }); account?.soon(); }

/** Test mode has no account, so its rounds never reach a real one. */
const account = debug ? undefined : members(() => save, (next) => { set(next); paintTimes(); }, () => paintMe());
let paintMe = (): void => {};
let card: Promise<void> | undefined;
$('me').addEventListener('beforetoggle', () => {
  // This fails after a new version came out while the page was open: the old file is gone.
  card ??= import('./ui/me').then(({ setupMe }) => { paintMe = setupMe(() => save, account); }, (e: unknown) => { card = undefined; console.error(e); toast('เปิดบัตรไม่ได้ รีเฟรชหน้านี้แล้วลองอีกครั้ง'); });
});

function paint(): void {
  const { timer } = save;
  paintPanel(timer);
  paintNext(save.rounds);
  paintStats();
  paintSubjects();
  paintMe();
  world?.update(save);
  paintClock(timer, Date.now(), lengthOf(timer.phase));
  if (document.activeElement !== task) task.value = save.task;
  paintSounds();
  playSounds();
  beat(timer.status === 'running');
}

function tick(): void {
  const now = Date.now();
  if (due(save.timer, now)) {
    // Another tab may have finished this round already, so look at what is stored first.
    save = load();
    if (due(save.timer, now)) complete(save.timer, now); else paint();
  }
  paintClock(save.timer, now, lengthOf(save.timer.phase));
}

function complete(ended: Timer, now: number): void {
  stir();
  const focus = ended.phase === 'focus', timer = finish(ended), gift = focus ? award(ended.endsAt, ended.minutes, timer) : '';
  if (!focus) commit({ timer });
  // A round that ended while the page was closed is announced, but not with a late chime.
  const late = now - ended.endsAt > 90_000;
  if (!late && !save.settings.muted) chime(focus ? 'focus' : 'rest');
  if (focus) world?.cheer();
  const at = late ? `ตอน ${new Date(ended.endsAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.` : 'แล้ว';
  toast(focus ? (late || !gift.startsWith('ปลด') ? `ครบรอบ${at} ${gift}` : gift) : `หมดเวลาพัก${at}`);
}

/** Give the reward for a finished focus round, and say what it was. */
function award(ended: number, minutes: number, timer: Timer): string {
  const r = earn(save), { rounds, items } = r.island, { name, unit } = KINDS[items[r.index]!.kind], unlock = UNLOCKS.find((u) => u.at === rounds);
  commit({ timer, rounds, items, log: note(save.log, ended, minutes, save.subject) });
  const got = r.grew ? `เกาะเต็มแล้ว ${name}จึงสูงขึ้นแทน` : `ได้${name} 1\u00a0${unit}`;
  if (unlock) return `ปลดล็อก${unlock.name} และ${got}`;
  const b = builtBy(rounds);
  if ((CASTLE as readonly number[]).includes(rounds)) return `ปราสาทต่อเติมขึ้นอีกส่วน และ${got}`;
  return b ? `${got} กับ${nameOf(b)}ในหมู่บ้าน` : got;
}

$('go').onclick = () => {
  const { timer } = save, now = Date.now();
  hide();
  commit({ timer: timer.status === 'running' ? hold(timer, now) : timer.status === 'paused' ? resume(timer, now) : begin(timer, save.settings[timer.phase], lengthOf(timer.phase), now) });
};
$('drop').onclick = () => {
  const before = save.timer;
  commit({ timer: drop(before) });
  // The round is just an end time, so taking the cancel back puts it exactly where it would be.
  if (before.phase === 'focus') toast('ยกเลิกรอบนี้แล้ว', { label: 'ทำต่อ', run: () => { if (save.timer.status === 'idle' && save.timer.phase === 'focus') commit({ timer: before }); } });
};
task.oninput = () => commit({ task: task.value });
task.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) task.blur(); };
const paintTimes = setupTimes(() => save.settings, (phase, v) => commit({ settings: { ...save.settings, [phase]: v } }));

const paintSounds = setupSounds(() => save.settings, (next) => {
  commit({ settings: { ...save.settings, ...next } });
  if (next.muted === false) chime('rest');
});
/** Sounds play while a round runs, and while their window is open so they can be tried. */
function playSounds(): void {
  const { timer, settings } = save, open = $('sounds').matches(':popover-open');
  hear(open || timer.status === 'running' ? sources(settings.sound, open || timer.phase === 'focus', partOf(hour())) : {});
}
$('sounds').addEventListener('toggle', playSounds);

const paintStats = setupStats(() => save);
const paintSubjects = setupSubjects(() => save, commit, (text, run) => toast(text, { label: 'เอากลับ', run }));
$('places').addEventListener('beforetoggle', () => paintPlaces());
for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => { unlock(); playSounds(); }, { capture: true });
addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { save = load(); paint(); paintTimes(); } });

/** Test mode can pick an hour. Everyone else gets the real one. */
let picked: number | undefined;
const hour = (): number => picked ?? hourNow();
function paintSky(): void {
  const part = partOf(hour());
  playSounds();
  if (document.body.dataset.sky === part) return;
  document.body.dataset.sky = part;
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = { day: '#a5d5ee', evening: '#c3b3dd', night: '#1d2857' }[part];
}
paintSky();
setInterval(paintSky, 20_000);

/* While a round runs, everything but the time steps aside. Any movement brings it back. */
let quiet = 0;
function stir(): void {
  document.body.classList.remove('calm');
  clearTimeout(quiet);
  quiet = window.setTimeout(() => {
    if (save.timer.status === 'running' && !document.querySelector(':popover-open, .task:focus, .dock :focus-visible, .tools :focus-visible')) document.body.classList.add('calm'); else stir();
  }, 4500);
}
for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown'] as const) addEventListener(e, stir, { capture: true, passive: true });
stir();

function wake(): void {
  const timer = settle(save.timer, Date.now());
  if (timer !== save.timer) commit({ timer });
  paintSky();
  tick();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

paint();
wake();

/** What the cat says: something about right now. */
function talk(): string {
  const { timer, log } = save, now = Date.now(), min = Math.ceil(left(timer, now) / 60_000), today = daysOf(log)[dayKey(now)]?.minutes ?? 0;
  const lines = timer.phase !== 'focus' ? ['ลุกไปยืดเส้นก่อนนะ', 'ดื่มน้ำหรือยัง', 'มองไกลๆ พักสายตาหน่อย']
    : timer.status === 'running' ? [min > 1 ? `อีก ${min} นาที ไหวอยู่แล้ว` : 'ใกล้ครบแล้ว สู้ๆ', 'เราอ่านเป็นเพื่อนนะ', 'ต้นไม้กำลังโตเลย']
    : timer.status === 'paused' ? ['เรารออยู่ตรงนี้นะ', 'พร้อมแล้วกดทำต่อได้เลย']
    : [today ? `วันนี้โฟกัสไป ${today} นาทีแล้ว เก่งมาก` : 'วันนี้เริ่มสักรอบไหม', 'พร้อมเมื่อไหร่กดเริ่มได้เลย', 'เดี๋ยวเราอ่านเป็นเพื่อน'];
  return lines[(said = (said + 1) % lines.length)]!;
}
let said = -1;
const tell = (p: Place): void => toast(p.at ? `${p.name} ได้มาตอนครบ ${p.at} รอบ` : p.name);
const paintPlaces = setupPlaces(() => save.rounds, (p) => { world?.visit(p); if (p) tell(p); });

/** The tree grows with the round, stays grown through the break, and starts over with the next round. */
const growth = (): number => (save.timer.phase === 'focus' ? progress(save.timer, Date.now()) : 1);
// The timer is ready first. The island arrives a moment later, and the timer works without it.
import('./world/world').then(({ createWorld }) => {
  const view = $<HTMLCanvasElement>('view');
  world = createWorld(view, [$('hud'), $('dock')], $('bubble'), {
    growth, hour, talk, visited: tell,
    mood: () => (save.timer.phase !== 'focus' ? 'rest' : save.timer.status === 'running' ? 'focus' : 'idle'),
  }, opening);
  world.update(save);
  requestAnimationFrame(() => view.classList.add('on'));
}).catch((e: unknown) => {
  console.error(e);
  toast('เครื่องนี้แสดงเกาะ 3D ไม่ได้ แต่ยังจับเวลาได้ตามปกติ');
});

if (debug) {
  /** Move everything done so far one day back. */
  const tomorrow = (): void => commit({ log: save.log.map((e) => { const d = new Date(e.at); return { ...e, at: d.setDate(d.getDate() - 1) }; }) });
  const add = (n: number) => () => { let text = ''; for (let i = n - 1; i >= 0; i--) text = award(Date.now() - i * (save.settings.focus + 5) * 60_000, save.settings.focus, save.timer); toast(text); };
  setupDebug({ '+1 รอบ': add(1), '+5 รอบ': add(5), 'ข้ามไปพรุ่งนี้': tomorrow, 'ล้างข้อมูล': () => commit(empty()) }, (h) => { picked = h; paintSky(); });
}
