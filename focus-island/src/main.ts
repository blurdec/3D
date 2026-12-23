import '@fontsource/kodchasan/thai-500.css';
import '@fontsource/kodchasan/thai-700.css';
import '@fontsource/kodchasan/latin-500.css';
import '@fontsource/kodchasan/latin-700.css';
import { chime, unlock } from './chime';
import { pulse } from './pulse';
import { debug, KEY, load, store, type Save } from './save';
import { begin, drop, due, finish, hold, progress, resume, settle, type Phase, type Timer } from './timer';
import { $, icon } from './ui/dom';
import { paintClock, paintPanel, task } from './ui/panel';
import { setupTimes } from './ui/times';
import { hide, toast } from './ui/toast';

let save = load();
let warned = false;

const lengthOf = (phase: Phase): number => (debug ? 5000 : save.settings[phase] * 60_000);
const beat = pulse(tick);

/** The one way anything changes: update the save, store it, show it. */
function commit(next: Partial<Save>): void {
  save = { ...save, ...next };
  if (!store(save) && !warned) { warned = true; toast('เบราว์เซอร์ไม่ให้บันทึกข้อมูล ความคืบหน้าจะหายเมื่อปิดหน้านี้'); }
  paint();
}

function paint(): void {
  const { timer, settings } = save, mute = $('mute');
  paintPanel(timer);
  paintClock(timer, Date.now(), lengthOf(timer.phase));
  if (document.activeElement !== task) task.value = save.task;
  mute.innerHTML = icon(settings.muted ? 'mute' : 'sound');
  mute.ariaLabel = settings.muted ? 'เปิดเสียง' : 'ปิดเสียง';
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
  const focus = ended.phase === 'focus', timer = finish(ended);
  commit({ timer });
  // A round that ended while the page was closed is announced, but not with a late chime.
  const late = now - ended.endsAt > 90_000;
  if (!late && !save.settings.muted) chime(focus ? 'focus' : 'rest');
  const at = late ? ` เมื่อ ${new Date(ended.endsAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.` : '';
  toast(focus ? `โฟกัสครบรอบแล้ว${at} ${timer.phase === 'long' ? 'พักยาวได้เลย' : 'พักสักหน่อย'}` : `หมดเวลาพักแล้ว${at}`);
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
$('mute').onclick = () => {
  commit({ settings: { ...save.settings, muted: !save.settings.muted } });
  if (!save.settings.muted) chime('rest');
};
task.oninput = () => commit({ task: task.value });
task.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) task.blur(); };
const paintTimes = setupTimes(() => save.settings, (phase, v) => commit({ settings: { ...save.settings, [phase]: v } }));

addEventListener('pointerdown', unlock, { capture: true });
addEventListener('keydown', unlock, { capture: true });
addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { save = load(); paint(); paintTimes(); } });

function wake(): void {
  const timer = settle(save.timer, Date.now());
  if (timer !== save.timer) commit({ timer });
  tick();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

document.body.classList.toggle('debug', debug);
paint();
wake();

/** The tree grows with the round, stays grown through the break, and starts over with the next round. */
const growth = (): number => (save.timer.phase === 'focus' ? progress(save.timer, Date.now()) : 1);
// The timer is ready first. The island arrives a moment later, and the timer works without it.
import('./world/world').then(({ createWorld }) => {
  const view = $<HTMLCanvasElement>('view');
  createWorld(view, $('panel'), growth);
  requestAnimationFrame(() => view.classList.add('on'));
}).catch((e: unknown) => {
  console.error(e);
  toast('เครื่องนี้แสดงเกาะ 3D ไม่ได้ แต่ยังจับเวลาได้ตามปกติ');
});
