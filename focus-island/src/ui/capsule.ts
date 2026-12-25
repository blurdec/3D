import { ahead, bury, JAR, jars, reach, ripe, toss, unseal, untoss, type Jar } from '../capsule';
import type { Save } from '../save';
import { until } from '../jobs';
import { dayKey, long } from '../stats';
import { $, esc, icon, swap } from './dom';
import jarIcon from './icons/jar.webp';
import { toast } from './toast';

const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }), WHOLE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
const noon = (day: string): Date => { const [y, m, d] = day.split('-').map(Number) as [number, number, number]; return new Date(y, m - 1, d, 12); };
const WAITS = [[1, '1 เดือน'], [3, '3 เดือน'], [12, '1 ปี']] as const;
const ASK = ['ตอนนี้กำลังพยายามเรื่องอะไรอยู่', 'อยากให้ตัวเองในวันนั้นรู้อะไร', 'วันนี้มีเรื่องอะไรที่ไม่อยากลืม', 'ถ้าวันนั้นเหนื่อยอยู่ อยากบอกตัวเองว่าอะไร'];

/** Notes to oneself, in jars on a shelf. */
export function setupCapsule(h: { save(): Save; commit(next: Partial<Save>): void }): { paint(): void } {
  const box = $('capsule'), body = $('capsule-body'), uid = (): string => crypto.randomUUID().slice(0, 13);
  let view: 'shelf' | 'write' | { id: string; popped: boolean } = 'shelf', was = '', wait: number | 'day' = 3, day = '', text = '', ask = 0;
  const to = (now: number): string => (wait === 'day' ? day : ahead(now, wait));

  function shelf(all: readonly Jar[], now: number): string {
    const today = dayKey(now), shut = all.filter((j) => !j.seen), open = all.filter((j) => j.seen).sort((a, b) => b.seen! - a.seen!);
    if (!all.length) return `<div class="none"><img src="${jarIcon}" alt="" width="192" height="192"><p><b>เขียนถึงตัวเองในอนาคต</b>เลือกวันที่อยากเปิด แล้วปิดฝาไว้ ก่อนถึงวันนั้นจะแอบอ่านไม่ได้</p><button type="button" class="btn main" data-do="write">เขียนใบแรก</button></div>`;
    return `<ul class="jars">${shut.map((j) => { const ready = ripe(j, now); return `<li><button type="button" data-jar="${j.id}"${ready ? ' class="ready"' : ''}><img src="${jarIcon}" alt="" width="192" height="192"><b>${ready ? 'เปิดได้แล้ว' : until(j.to, today)}</b><small>${DATE.format(noon(j.to))}</small></button></li>`; }).join('')}<li><button type="button" class="add" data-do="write"><i>${icon('plus')}</i><b>เขียนใบใหม่</b></button></li></ul>
${open.length ? `<h3 class="part">เปิดแล้ว</h3><ul class="notes">${open.map((j) => `<li><button type="button" data-jar="${j.id}"><b>${esc(j.text.split('\n')[0]!.slice(0, 80))}</b><small>เขียนเมื่อ ${DATE.format(j.at)}</small></button></li>`).join('')}</ul>` : ''}`;
  }
  function form(now: number): string {
    const [first, last] = reach(now), when = to(now);
    return `<button type="button" class="text back" data-do="shelf">${icon('left')}กลับไปที่ชั้น</button>
<form class="field-notes"><label class="ruled"><span>ถึงตัวเราในอนาคต</span><textarea id="capsule-text" data-k="text" maxlength="${JAR.text}" rows="7" placeholder="${ASK[ask % ASK.length]}">${esc(text)}</textarea></label>
<h3 id="capsule-in" class="part">เปิดอ่านได้อีก</h3><div class="pick" role="group" aria-labelledby="capsule-in">${WAITS.map(([m, words]) => `<button type="button" data-k="w${m}" data-wait="${m}" aria-pressed="${wait === m}">${words}</button>`).join('')}<button type="button" data-k="wd" data-wait="day" aria-pressed="${wait === 'day'}">เลือกวัน</button></div>
${wait === 'day' ? `<label class="field"><span>วันที่เปิด</span><input id="capsule-day" data-k="day" type="date" min="${first}" max="${last}" value="${day}"></label>` : ''}<p id="capsule-when" class="hint flat">${when ? `จะเปิดได้วันที่ ${WHOLE.format(noon(when))}` : 'เลือกวันตั้งแต่พรุ่งนี้เป็นต้นไป'}</p>
<button class="btn main wide">ปิดฝาไว้</button></form>`;
  }
  function one(j: Jar, popped: boolean): string {
    const since = h.save().log.filter((e) => e.at > j.at), min = since.reduce((n, e) => n + e.min, 0);
    return `<button type="button" class="text back" data-do="shelf">${icon('left')}กลับไปที่ชั้น</button>
<div class="uncork${popped ? ' pop' : ''}" aria-hidden="true"><img src="${jarIcon}" alt="" width="192" height="192"><img class="lid" src="${jarIcon}" alt="" width="192" height="192"></div>
<article class="letter oldnote"><time datetime="${new Date(j.at).toISOString()}">${WHOLE.format(j.at)}</time><h3 tabindex="-1">จากเราในวันนั้น</h3>${j.text.split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join('')}</article>
<p class="hint">${since.length ? `ตั้งแต่วันที่เขียน คุณโฟกัสไปอีก ${since.length.toLocaleString('th-TH')} รอบ รวม ${long(min)}` : 'ตั้งแต่วันที่เขียนยังไม่มีรอบใหม่ แต่คุณก็กลับมาเปิดอ่านแล้ว'}</p>
<div class="row"><button type="button" class="btn" data-do="toss">ลบใบนี้</button><button type="button" class="btn main" data-do="reply">เขียนตอบ</button></div>`;
  }
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const now = Date.now(), all = jars(h.save().things), j = typeof view === 'object' ? all.find((x) => x.id === (view as { id: string }).id && x.seen) : undefined;
    if (typeof view === 'object' && !j) view = 'shelf';
    const html = j ? one(j, (view as { popped: boolean }).popped) : view === 'write' ? form(now) : shelf(all, now);
    if (html !== was) { was = html; swap(body, html); }
  }
  const show = (v: typeof view, focus?: string): void => { view = v; was = ''; paint(); body.scrollTop = 0; if (focus) body.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true }); };
  body.oninput = (e) => {
    const f = e.target as HTMLTextAreaElement | HTMLInputElement;
    if (f.id === 'capsule-text') text = f.value;
    else if (f.id === 'capsule-day') { day = f.value; $('capsule-when').textContent = day ? `จะเปิดได้วันที่ ${WHOLE.format(noon(day))}` : 'เลือกวันตั้งแต่พรุ่งนี้เป็นต้นไป'; }
  };
  body.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'), d = b?.dataset, now = Date.now();
    if (!d) return;
    if (d.wait) { wait = d.wait === 'day' ? 'day' : Number(d.wait); if (wait === 'day' && !day) day = ahead(now, 6); paint(); }
    else if (d.jar) {
      const j = jars(h.save().things).find((x) => x.id === d.jar), next = j && unseal(h.save().things, j.id, now);
      if (!j) return;
      if (!next) { toast(`ใบนี้เปิดได้วันที่ ${WHOLE.format(noon(j.to))}`); b!.classList.remove('nudge'); void b!.offsetWidth; b!.classList.add('nudge'); return; }
      if (next !== h.save().things) h.commit({ things: next });
      show({ id: j.id, popped: !j.seen }, 'h3');
    } else if (d.do === 'write') { ask++; show('write', 'textarea'); }
    else if (d.do === 'shelf') show('shelf', '[data-jar], [data-do]');
    else if (d.do === 'reply') { ask++; text = ''; show('write', 'textarea'); }
    else if (d.do === 'toss' && typeof view === 'object') {
      const j = jars(h.save().things).find((x) => x.id === (view as { id: string }).id);
      if (!j) return;
      h.commit({ things: toss(h.save().things, j.id, now) }); show('shelf', '[data-do]');
      toast('ลบแล้ว', { label: 'เอากลับ', run: () => h.commit({ things: untoss(h.save().things, j, Date.now()) }) });
    }
  };
  body.addEventListener('submit', (e) => {
    e.preventDefault();
    const now = Date.now(), when = to(now);
    if (!text.trim()) { toast('ยังไม่ได้เขียนอะไรเลย'); $('capsule-text').focus(); return; }
    if (jars(h.save().things).length >= JAR.count) { toast(`ชั้นเต็มแล้ว (${JAR.count} ใบ) ลบใบเก่าที่เปิดแล้วก่อน`); return; }
    const things = bury(h.save().things, uid(), text, when, now);
    if (!things) { toast('เลือกวันตั้งแต่พรุ่งนี้ ไม่เกิน 10 ปี'); $('capsule-day').focus(); return; }
    text = ''; h.commit({ things }); show('shelf', '[data-jar]');
    toast(`ปิดฝาแล้ว เจอกันวันที่ ${WHOLE.format(noon(when))}`);
  });
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') { if (typeof view === 'object') view = 'shelf'; was = ''; paint(); } });
  return { paint };
}
