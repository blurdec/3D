/* The page that says whether the site works. It asks the server each minute, and when the server does not answer, that is what it says. */
import './status.css';
import { answered, dayState, KEEP, overall, PARTS, stateOf, type Health, type Part, type State } from './health';
import { english } from './tongue';
import { $, esc, say, swap } from './ui/dom';
import bear from './ui/animals/bear.webp';
import cat from './ui/animals/cat.webp';
import dog from './ui/animals/dog.webp';
import panda from './ui/animals/panda.webp';

const TIME = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), CLOCK = new Intl.DateTimeFormat('th-TH', { hour: '2-digit', minute: '2-digit' }), DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const IS: Record<State, string> = { ok: 'ปกติ', slow: 'ช้ากว่าเคย', bad: 'มีปัญหา', off: 'ปิดไว้ชั่วคราว', unknown: 'ยังไม่รู้' };
const MOOD = {
  ok: [cat, 'เกาะปกติดี', 'ทุกอย่างที่เราเช็กตอบกลับมาตามปกติ'],
  slow: [bear, 'เกาะช้าหน่อยนะ', 'ยังใช้ได้ทุกอย่าง แต่บางส่วนตอบช้ากว่าเคย'],
  bad: [dog, 'มีบางอย่างไม่ปกติ', 'ตัวจับเวลายังใช้ได้ และรอบที่ทำไว้เก็บอยู่ในเครื่องของคุณ'],
  unknown: [panda, 'ตอนนี้ยังบอกไม่ได้', 'ไม่มีผลเช็กล่าสุด เราจึงไม่ขอเดาว่าปกติ'],
  away: [dog, 'ติดต่อเซิร์ฟเวอร์ไม่ได้', 'อาจเป็นที่เซิร์ฟเวอร์ หรือเน็ตของคุณ ตัวจับเวลายังใช้ได้ และรอบที่ทำไว้เก็บอยู่ในเครื่องของคุณ'],
} as const;

function mood(k: keyof typeof MOOD): void {
  const [face, title, about] = MOOD[k], img = $<HTMLImageElement>('mood');
  if (img.getAttribute('src') !== face) img.src = face;
  document.querySelector<HTMLElement>('.mood')!.dataset.state = k === 'away' ? 'bad' : k;
  // The page is read aloud when these change, so they only change when there is something new.
  if ($('title').textContent !== title) { say($('title'), title); say($('about'), about); }
}
const dayBefore = (now: number, n: number): string => new Date(now - n * 86_400_000).toISOString().slice(0, 10);
function row(h: Health, part: Part): string {
  const is = stateOf(h, part), days = h.parts.find((p) => p.part === part)?.days ?? [], all = Array.from({ length: KEEP }, (_, i) => dayBefore(h.now, KEEP - 1 - i)), share = answered(days);
  const text = share === undefined ? 'ยังไม่มีผลเช็ก' : `ตอบกลับ ${share}% ของที่เช็กใน ${KEEP} วัน`;
  return `<li><div class="head"><b>${PARTS[part].name}</b><span class="is" data-is="${is}">${IS[is]}</span></div><small>${PARTS[part].say}</small>
<div class="month" aria-hidden="true">${all.map((d) => { const s = dayState(days.find((x) => x.day === d)); return `<i data-is="${s}" title="${DAY.format(new Date(d))} ${s === 'unknown' ? 'ไม่มีผลเช็ก' : IS[s]}"></i>`; }).join('')}</div><small>${text}</small></li>`;
}
function paint(h: Health): void {
  mood(overall(h));
  $('now').hidden = false; swap($('parts'), (Object.keys(PARTS) as Part[]).map((p) => row(h, p)).join(''));
  const last = Math.max(0, ...h.parts.map((p) => p.at));
  say($('when'), last ? `เช็กล่าสุด ${CLOCK.format(last)} เราเช็กเองทุก 5 นาที ช่องสีเทาคือวันที่ไม่มีผลเช็ก` : 'ยังไม่เคยเช็ก');
  $('news').hidden = !h.incidents.length;
  swap($('list'), h.incidents.map((i) => { const w = (english && i.en) || i; return `<li><b>${esc(w.title)}</b><p>${esc(w.body)}</p><small>${i.part ? `${PARTS[i.part].name} · ` : ''}${i.ended ? `${TIME.format(i.began)} – ${TIME.format(i.ended)} แก้แล้ว` : `ตั้งแต่ ${TIME.format(i.began)} กำลังแก้อยู่`}</small></li>`; }).join(''));
}
let busy = false;
async function ask(): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    const r = await fetch('/api/status', { signal: AbortSignal.timeout(12_000), credentials: 'omit' });
    if (!r.ok) throw new Error(String(r.status));
    paint((await r.json()) as Health); $('again').hidden = true;
  } catch { mood('away'); $('now').hidden = $('news').hidden = true; $('again').hidden = false; } finally { busy = false; }
}
$('again').onclick = () => void ask();
void ask();
setInterval(() => { if (!document.hidden) void ask(); }, 60_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) void ask(); });
