import { nextUnlock } from '../island';
import { CYCLE, left, type Phase, type Timer } from '../timer';
import { $, icon, say } from './dom';

export const NAME: Record<Phase, string> = { focus: 'โฟกัส', short: 'พักสั้น', long: 'พักยาว' };
const TONE: Record<Phase, string> = { focus: 'mint', short: 'pink', long: 'lemon' };
const panel = $('panel'), clock = $('clock'), cycle = $('cycle'), go = $('go'), stop = $('drop');
export const task = $<HTMLInputElement>('task');

for (let i = 0; i < CYCLE; i++) { const li = document.createElement('li'); li.innerHTML = `<b>${i + 1}</b>${icon('check')}`; cycle.append(li); }
// One box per character keeps the digits still while they change.
const digits = Array.from({ length: 6 }, () => clock.appendChild(document.createElement('span')));

export function paintClock(t: Timer, now: number, idle: number): void {
  const s = Math.ceil((t.status === 'idle' ? idle : left(t, now)) / 1000);
  const text = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  digits.forEach((d, i) => say(d, text[i] ?? ''));
  clock.classList.toggle('long', text.length > 5);
  const words = `เหลือ ${Math.floor(s / 60)} นาที ${s % 60} วินาที`;
  if (clock.ariaLabel !== words) clock.ariaLabel = words;
  const title = t.status === 'idle' ? 'Focus Island' : `${text} ${NAME[t.phase]}${t.status === 'paused' ? ' (หยุดอยู่)' : ''} · Focus Island`;
  if (document.title !== title) document.title = title;
}

export function paintPanel(t: Timer): void {
  const rest = t.phase !== 'focus';
  panel.dataset.tone = TONE[t.phase]; panel.dataset.status = t.status;
  say($('phase'), NAME[t.phase]);
  [...cycle.children].forEach((li, i) => { li.classList.toggle('done', i < t.cycle); li.classList.toggle('now', !rest && i === t.cycle); });
  cycle.ariaLabel = `ครบแล้ว ${t.cycle} จาก ${CYCLE} รอบก่อนพักยาว`;
  say(go, t.status === 'running' ? 'หยุดชั่วคราว' : t.status === 'paused' ? 'ทำต่อ' : rest ? 'เริ่มพัก' : 'เริ่มโฟกัส');
  go.classList.toggle('main', t.status !== 'running');
  stop.hidden = !rest && t.status === 'idle';
  say(stop, rest ? 'ข้ามพัก' : 'ยกเลิก');
}

/** What the next rounds lead to. */
export function paintNext(rounds: number): void {
  const n = nextUnlock(rounds), bar = $('next-bar');
  say($('next'), n ? `อีก ${n.togo} รอบ ได้${n.name}` : `ปลดล็อกครบแล้ว สะสม ${rounds.toLocaleString('th-TH')} รอบ`);
  bar.style.transform = `scaleX(${n ? (rounds - n.from) / (n.at - n.from) : 1})`;
}
