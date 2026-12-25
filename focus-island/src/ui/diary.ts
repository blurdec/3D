import { workOf, pagesOn } from '../books';
import { inkOf, sheetsOf } from '../desk';
import { keepLeaf, keepNote, leafOf, leaves, MOODS, noteOf, PAGE, roundsOn, type Leaf } from '../diary';
import type { GoodId } from '../goods';
import { count, finished, noon, plus } from '../jobs';
import { INKS, nameOfSticker, SHEET_IDS, SHEETS, type SheetId, type StickerId } from '../paper';
import { debug, type Entry, type Save } from '../save';
import { dayKey, long } from '../stats';
import { look } from './charts';
import type { Desk } from './desk';
import { $, esc, icon, swap } from './dom';
import book from './icons/diary.webp';
import { face, moodRow } from './moods';
import { sticker } from './shots';

const th = (o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat('th-TH', o);
const WHOLE = th({ weekday: 'long', day: 'numeric', month: 'long' }), NAMED = th({ weekday: 'long' }), MONTH = th({ month: 'long', year: 'numeric' }), NARROW = th({ weekday: 'narrow' }), HOUR = th({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** The first of February 2026 is a Sunday. */
const SUNDAY = '2026-02-01', WEEK = [1, 2, 3, 4, 5, 6, 0];
/** Where the next sticker lands: around the edges, clear of the first words. */
const LANDS = [[84, 14], [70, 40], [16, 52], [48, 58], [88, 60], [30, 38]] as const;
const num = (n: number): string => n.toLocaleString('th-TH');

interface Hands { save(): Save; commit(next: Partial<Save>): void; undo(text: string, run: () => void): void; desk: Desk; shop(g: GoodId): void }
export interface Diary { paint(): void; /** Open at a day, at the note of one of its rounds, or with a sheet of stickers out. */ open(at?: { day?: string; round?: number; sheet?: SheetId; dress?: true }): void }

/** The diary: how the day was, stickers, and a line for each round. */
export function setupDiary(h: Hands): Diary {
  const box = $('diary'), body = $('diary-body');
  let day = '', view: 'day' | 'month' | 'dress' = 'day', month = '', tray = false, sheet: SheetId = 'basic', held: number | undefined, drag = false, quiet = false, was = '', later = 0;
  const today = (): string => dayKey(Date.now()), leaf = (): Leaf => leafOf(h.save().things, day);
  /** Write the page down. What was typed or moved is on the page already, so `still` leaves it as it is. */
  function keep(next: Partial<Leaf>, still = false): void {
    const s = h.save(), things = keepLeaf(s.things, day, { ...leaf(), ...next }, Date.now());
    if (things === s.things) return;
    quiet = still; if (still) was = '.';
    h.commit({ things }); quiet = false;
  }
  const field = (): HTMLTextAreaElement | null => body.querySelector('textarea');
  /** Words are kept a moment after the last letter, and at once when the page is left. */
  function flush(): void { clearTimeout(later); later = 0; const f = field(); if (f && f.value !== leaf().text) keep({ text: f.value }, true); }
  const grow = (): void => { const f = field(); if (f) { f.style.height = 'auto'; f.style.height = `${f.scrollHeight}px`; } };

  function line(e: Entry): string {
    const s = h.save(), l = look(s.subjects, e.sub), w = workOf(s.things, e.job ?? ''), name = w?.name ?? (e.sub ? l.name : 'โฟกัส');
    return `<li style="--c:${l.color}"><small>${HOUR.format(e.at - e.min * (debug ? 0 : 60_000))}<br>${HOUR.format(e.at)}</small><div><b>${esc(name)}</b><span>${w && e.sub ? `${esc(l.name)} · ` : ''}${long(e.min)}</span><input type="text" data-k="n-${e.at}" data-note="${e.at}" maxlength="${PAGE.note}" autocomplete="off" enterkeyhint="done" aria-label="บันทึกของรอบ ${HOUR.format(e.at)}" placeholder="จดสั้นๆ ว่าได้อะไร" value="${esc(noteOf(s.things, e.at))}"></div></li>`;
  }
  function dayPage(): string {
    const s = h.save(), now = today(), l = leaf(), rounds = roundsOn(s.log, day), known = rounds.filter((e) => !e.vague), blur = rounds.length - known.length, ink = inkOf(s.things), have = sheetsOf(s.things), pages = pagesOn(s.things, day), done = finished(s.things, day, day), d = noon(day);
    const facts = [rounds.length ? `โฟกัส ${long(rounds.reduce((n, e) => n + e.min, 0))}` : '', pages ? `อ่าน ${num(pages)} หน้า` : '', done ? `เสร็จ ${num(done)} งาน` : ''].filter(Boolean);
    const low = Math.max(0, ...l.stuck.map((x) => x.y)) + 12, on = held === undefined ? undefined : l.stuck[held];
    if (!on) held = undefined;
    return `<header class="day-top"><button type="button" data-k="d-" data-go="-1" aria-label="วันก่อน">${icon('left')}</button><button type="button" class="big-day" data-k="month" data-view="month" aria-label="${WHOLE.format(d)} เปิดดูทั้งเดือน"><b>${d.getDate()}</b><span>${day === now ? `วันนี้ ${NAMED.format(d)}##day` : NAMED.format(d)}<small>${MONTH.format(d)}</small></span></button><button type="button" data-k="d+" data-go="1" aria-label="วันถัดไป"${day >= now ? ' disabled' : ''}>${icon('right')}</button></header>
${moodRow(l.mood)}
<div class="leaf" style="--ink:${ink ? INKS[ink][2] : '#4a4048'}"><textarea data-k="text" rows="6" maxlength="${PAGE.text}" aria-label="เขียนบันทึก" placeholder="${day === now ? 'วันนี้เป็นยังไงบ้าง' : 'วันนั้นเป็นยังไงบ้าง'}" style="--low:${low}">${esc(l.text)}</textarea>${l.stuck.map((x, i) => `<button type="button" class="stuck" data-k="s-${i}" data-stuck="${i}" aria-pressed="${i === held}" aria-label="สติกเกอร์${nameOfSticker(x.s)} ใช้ลูกศรเพื่อเลื่อน" style="--l:${x.x};--t:${x.y};--r:${x.r}deg">${sticker(x.s)}</button>`).join('')}</div>
${on ? `<div class="turners" role="group" aria-label="สติกเกอร์${nameOfSticker(on.s)}"><button type="button" class="btn" data-k="r-" data-turn="-15" aria-label="หมุนซ้าย">${icon('undo')}</button><button type="button" class="btn" data-k="r+" data-turn="15" aria-label="หมุนขวา">${icon('redo')}</button><button type="button" class="btn" data-k="peel" data-peel>ลอกออก</button><button type="button" class="btn main" data-k="stay" data-stay>แปะตรงนี้</button></div>`
      : `<button type="button" class="fold" data-k="tray" data-tray aria-expanded="${tray}"><span>สติกเกอร์</span>${icon('right')}</button>${tray ? `<div class="packs-row slide" data-k="packs" role="group" aria-label="แผ่นสติกเกอร์">${SHEET_IDS.map((k) => `<button type="button" data-k="pk-${k}" data-sheet="${k}" aria-pressed="${k === sheet}">${have.includes(k) ? '' : icon('lock')}${SHEETS[k][0]}</button>`).join('')}</div><div class="six">${[0, 1, 2, 3, 4, 5].map((n) => { const id = `${sheet}${n}` as StickerId; return `<button type="button" data-k="st-${id}" ${have.includes(sheet) ? `data-stick="${id}"` : 'disabled'} aria-label="แปะ${nameOfSticker(id)}">${sticker(id)}</button>`; }).join('')}</div>${have.includes(sheet) ? '' : `<button type="button" class="btn wide" data-k="buy" data-buy="${sheet}">ดูแผ่นนี้ในร้าน</button>`}` : ''}`}
<h3 class="part">รอบของ${day === now ? 'วันนี้' : 'วันนั้น'}${facts.length ? `<small>${facts.join(' · ')}</small>` : ''}</h3>
${known.length ? `<ol class="thread">${known.map(line).join('')}</ol>` : blur ? '' : `<p class="hint flat">${day === now ? 'โฟกัสครบแต่ละรอบแล้วจะมาเรียงตรงนี้ จดไว้ได้ว่ารอบนั้นได้อะไร' : 'วันนั้นไม่ได้จับเวลา'}</p>`}${blur ? `<p class="hint flat">มีอีก ${num(blur)} รอบที่ไม่ได้เก็บเวลาไว้</p>` : ''}`;
  }
  function monthPage(): string {
    const now = today(), all = leaves(h.save().things), first = noon(`${month}-01`), size = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), days = Array.from({ length: size }, (_, i) => plus(`${month}-01`, i)), told = days.filter((d) => all.has(d)).reverse();
    return `<div class="when"><button type="button" data-k="m-" data-month="-1" aria-label="เดือนก่อน">${icon('left')}</button><h3>${MONTH.format(first)}</h3><button type="button" data-k="m+" data-month="1" aria-label="เดือนถัดไป"${month >= now.slice(0, 7) ? ' disabled' : ''}>${icon('right')}</button></div>
<div class="mood-month">${WEEK.map((n) => `<span class="head">${NARROW.format(noon(plus(SUNDAY, n)))}</span>`).join('')}${'<span></span>'.repeat((first.getDay() + 6) % 7)}${days.map((d, i) => { const l = all.get(d); return `<button type="button" data-k="c-${d}" data-day="${d}"${d > now ? ' disabled' : ''}${d === now ? ' class="now"' : ''} aria-label="${WHOLE.format(noon(d))}${l?.mood ? ` ${MOODS[l.mood - 1]}` : l ? ' มีบันทึก' : ''}">${l?.mood ? face(l.mood) : `<i${l ? ' class="ink"' : ''}></i>`}<small>${i + 1}</small></button>`; }).join('')}</div>
${told.length ? `<ul class="snips">${told.map((d) => { const l = all.get(d)!, words = l.text.trim().split('\n')[0]!; return `<li><button type="button" data-k="sn-${d}" data-day="${d}"><b>${noon(d).getDate()}</b><span>${words ? esc(words) : l.mood ? MOODS[l.mood - 1] : 'แปะสติกเกอร์ไว้'}</span>${l.stuck.slice(0, 2).map((x) => sticker(x.s)).join('')}</button></li>`; }).join('')}</ul>` : `<div class="none"><img src="${book}" alt="" width="192" height="192"><p><b>เดือนนี้ยังไม่มีบันทึก</b>แตะวันไหนก็ได้ เพื่อเขียนของวันนั้น</p></div>`}`;
  }

  function paint(showing = box.matches(':popover-open')): void {
    if (!showing || quiet || drag) return;
    const html = view === 'dress' ? h.desk.page('diary') : view === 'month' ? monthPage() : dayPage();
    if (html === was) return;
    was = html; swap(body, html); grow();
  }
  function turn(next: { day?: string; view?: typeof view }): void {
    flush(); held = undefined;
    if (next.day) { day = next.day; view = 'day'; }
    if (next.view) { view = next.view; month = day.slice(0, 7); }
    paint(); body.scrollTop = 0;
  }
  const move = (i: number, by: Partial<Leaf['stuck'][number]>, still = false): void => keep({ stuck: leaf().stuck.map((x, n) => (n === i ? { ...x, ...by } : x)) }, still);

  body.addEventListener('click', (e) => {
    const d = (e.target as Element).closest<HTMLElement>('button')?.dataset;
    if (!d) { if (held !== undefined) { held = undefined; paint(); } return; }
    if (d.stuck !== undefined) return;
    if (view === 'dress' && h.desk.pick('diary', d)) return;
    if (d.undress !== undefined) turn({ view: 'day' });
    else if (d.go) turn({ day: plus(day, +d.go) });
    else if (d.day) turn({ day: d.day });
    else if (d.view) turn({ view: d.view as typeof view });
    else if (d.month) { const m = noon(`${month}-01`); month = dayKey(new Date(m.getFullYear(), m.getMonth() + +d.month, 1, 12).getTime()).slice(0, 7); paint(); }
    else if (d.mood) { flush(); keep({ mood: leaf().mood === +d.mood ? 0 : +d.mood }); }
    else if (d.tray !== undefined) { tray = !tray; paint(); }
    else if (d.sheet) { sheet = d.sheet as SheetId; paint(); }
    else if (d.buy) h.shop(`sticker_${d.buy}` as GoodId);
    else if (d.stick) {
      flush();
      const { stuck } = leaf(), n = stuck.length, [x, y] = LANDS[n % LANDS.length]!;
      if (n >= PAGE.stickers) { h.undo(`หน้านี้แปะได้ ${PAGE.stickers} แผ่น`, () => {}); return; }
      held = n; keep({ stuck: [...stuck, { s: d.stick as StickerId, x, y, r: ((n * 37) % 25) - 12 }] });
      body.querySelector('.leaf')?.scrollIntoView({ block: 'nearest' });
    }
    else if (d.turn) { const s = leaf().stuck[held!]!; move(held!, { r: ((s.r + +d.turn + 540) % 360) - 180 }); }
    else if (d.peel !== undefined) { const i = held!; held = undefined; keep({ stuck: leaf().stuck.filter((_, n) => n !== i) }); }
    else if (d.stay !== undefined) { held = undefined; paint(); }
  });
  /* Stickers are pushed around with a finger, or with the arrow keys. */
  body.addEventListener('pointerdown', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.stuck'), page = b?.parentElement?.getBoundingClientRect();
    if (!b || !page || e.button) return;
    flush();
    const i = +b.dataset.stuck!, s = leaf().stuck[i]!, from = [e.clientX, e.clientY] as const, high = (page.height / page.width) * 100; let x = s.x, y = s.y;
    drag = true; b.setPointerCapture(e.pointerId); b.classList.add('up');
    const slide = (m: PointerEvent): void => { x = Math.min(97, Math.max(3, s.x + ((m.clientX - from[0]) / page.width) * 100)); y = Math.min(high - 3, PAGE.low, Math.max(3, s.y + ((m.clientY - from[1]) / page.width) * 100)); b.style.setProperty('--l', String(x)); b.style.setProperty('--t', String(y)); };
    const drop = (): void => { b.removeEventListener('pointermove', slide); b.removeEventListener('lostpointercapture', drop); drag = false; held = i; was = '.'; if (Math.round(x) !== s.x || Math.round(y) !== s.y) move(i, { x, y }); else paint(); };
    b.addEventListener('pointermove', slide); b.addEventListener('lostpointercapture', drop);
  });
  body.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement, i = t.dataset.stuck;
    if (e.key === 'Enter' && !e.isComposing && t.dataset.note) t.blur();
    if (i === undefined) return;
    const by = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key], s = leaf().stuck[+i]!;
    if (by) { e.preventDefault(); held = +i; move(+i, { x: Math.min(97, Math.max(3, s.x + by[0]!)), y: Math.min(PAGE.low, Math.max(3, s.y + by[1]!)) }); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { held = undefined; keep({ stuck: leaf().stuck.filter((_, n) => n !== +i) }); field()?.focus({ preventScroll: true }); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); held = held === +i ? undefined : +i; paint(); }
  });
  body.addEventListener('input', (e) => { if (e.target === field()) { grow(); clearTimeout(later); later = window.setTimeout(flush, 700); } });
  body.addEventListener('change', (e) => {
    const f = e.target as HTMLInputElement, at = +(f.dataset.note ?? 0);
    if (f instanceof HTMLTextAreaElement) flush();
    if (!at) return;
    const s = h.save(), things = keepNote(s.things, at, f.value, Date.now());
    if (things !== s.things) { quiet = true; was = '.'; h.commit({ things }); quiet = false; }
  });
  $('diary-dress').onclick = () => turn({ view: view === 'dress' ? 'day' : 'dress' });
  let first: Parameters<Diary['open']>[0];
  box.addEventListener('beforetoggle', (e) => {
    if ((e as ToggleEvent).newState !== 'open') { flush(); if (document.activeElement instanceof HTMLElement && body.contains(document.activeElement)) document.activeElement.blur(); return; }
    day = first?.day ?? today(); view = first?.dress ? 'dress' : 'day'; sheet = first?.sheet ?? sheet; tray = !!first?.sheet; held = undefined; was = ''; paint(true);
  });
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState !== 'open') return; grow(); body.scrollTop = 0; const f = first?.round && body.querySelector<HTMLElement>(`[data-note="${first.round}"]`); if (f) { f.scrollIntoView({ block: 'center' }); f.focus({ preventScroll: true }); } first = undefined; });
  for (const e of ['pagehide', 'visibilitychange'] as const) addEventListener(e, () => { if (box.matches(':popover-open')) flush(); }, { capture: true });
  return { paint: () => paint(), open(at) { first = at?.day && count(at.day) > count(today()) ? { ...at, day: today() } : at; if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); } };
}
