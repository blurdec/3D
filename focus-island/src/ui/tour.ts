import { SPECIES, type Species } from '../card';
import { once } from '../count';
import { rename, TOWN_NAME, townName } from '../decor';
import { UNLOCKS } from '../island';
import { choose, companion, FOLK, NAMES, PAL_NAME } from '../pal';
import type { Save } from '../save';
import { get, put } from '../things';
import type { Timer } from '../timer';
import { AIMS, isAim, STEPS, type Aim, type Step } from '../tour';
import { goalOf } from '../goals';
import { english, speak, THAI } from '../tongue';
import { $, beside, esc, icon } from './dom';
import bagIcon from './icons/shovel.webp';
import cardIcon from './icons/idcard.webp';
import plantIcon from './icons/can.webp';
import planIcon from './icons/notebook.webp';
import shellIcon from './icons/shell.webp';
import { BACKS, PHOTOS } from './portraits';
import { shot } from './shots';

/** How long the round to try is, in seconds. It gives nothing and is written down nowhere. */
const TRY = 20;
const AIM: Record<Aim, readonly [name: string, words: string]> = {
  exam: ['เตรียมสอบ', 'อ่านยาวหน่อย วันละ\u00a02\u00a0ชม.'], class: ['เรียนกับการบ้าน', 'รอบกำลังดี วันละ\u00a01\u00a0ชม.'],
  work: ['ทำงาน', 'ตั้งใจเป็นช่วงยาว วันละ\u00a01\u00a0ชม.\u00a0ครึ่ง'], habit: ['ค่อยๆ สร้างนิสัย', 'เริ่มจากน้อยๆ วันละ\u00a030\u00a0นาที'],
};
interface Hands {
  save(): Save; commit(next: Partial<Save>): void;
  /** Look at the companion, or the whole island, in this part of the screen. */
  look(near: boolean): void; within(box: { x: number; y: number; width: number; height: number } | undefined): void;
  /** Start or stop drawing the clock every second. */
  beat(): void; rang(): void;
  begin(): void; tell(text: string): void;
  /** For a guest who has an island already. */
  login?(): void; guest(): boolean;
}
export interface Tour {
  readonly on: boolean;
  /** The round someone tries, to be shown in place of the real one. */
  readonly timer: Timer | undefined;
  start(at?: number): void; stop(): void; paint(): void; fit(): void; tick(now: number): void;
}

/** The first walk round the island, led by the companion. Nothing waits for it: the timer works all along. */
export function setupTour(h: Hands): Tour {
  const page = $('tour'), body = $('tour-body');
  let on = false, back = true, at = 0, was = '', timer: Timer | undefined, tried = false;
  const who = (): Species => companion(h.save().pals), step = (): Step => STEPS[at]!;
  const keep = (value: number | 'done'): void => { const { things } = h.save(); if (get(things, 'tour') !== value) h.commit({ things: put(things, 'tour', value, Date.now()) }); };
  const row = (picture: string, name: string, text: string): string => `<li>${picture}<span><b>${name}</b>${text}</span></li>`, img = (src: string): string => `<img src="${src}" alt="" width="192" height="192">`;

  const PAGES: Record<Step, () => readonly [title: string, text: string, more?: string]> = {
    hello: () => ['ยินดีต้อนรับสู่เกาะเล็กๆ ของคุณ', 'ทุกครั้งที่คุณตั้งใจทำอะไรสักอย่าง เกาะนี้จะโตขึ้นอีกนิด เดี๋ยวเราพาเดินดูรอบๆ นะ', `<div class="turnoff">${h.login && h.guest() ? '<button type="button" class="text" data-k="login" data-login>มีเกาะอยู่แล้ว ล็อกอิน</button>' : ''}<button type="button" class="text" data-k="tongue" data-tongue lang="${english ? 'th' : 'en'}">${english ? THAI : 'English'}</button></div>`],
    animal: () => ['ใครจะอยู่เป็นเพื่อนคุณ', 'เพื่อนคนนี้จะอ่านหนังสือไปพร้อมกับคุณ เปลี่ยนได้ทุกเมื่อ', `<div class="folk">${FOLK.map((k) => `<button type="button" data-k="w-${k}" data-who="${k}" aria-pressed="${k === who()}"><img src="${PHOTOS[k]}" alt="" width="552" height="624" style="background:${BACKS[k]}"><b>${SPECIES[k]}</b></button>`).join('')}</div>`],
    names: () => ['ตั้งชื่อให้หน่อยสิ', 'เว้นไว้ก่อนก็ได้ ตั้งทีหลังได้', `<label class="field">ชื่อของเรา<input name="pal" type="text" data-k="pal" maxlength="${PAL_NAME}" autocomplete="off" placeholder="${NAMES[who()]}" value="${esc(h.save().pals.names[who()] ?? '')}"></label><label class="field">ชื่อเกาะ<input name="town" type="text" data-k="town" maxlength="${TOWN_NAME}" autocomplete="off" placeholder="Focus Island" value="${esc(townName(h.save().things))}"></label>`],
    aim: () => {
      const { settings, things } = h.save(), day = goalOf(things, 'day');
      return ['ช่วงนี้อยากใช้เกาะทำอะไร', 'เราจะตั้งเวลาต่อรอบกับเป้าหมายต่อวันให้ เปลี่ยนทีหลังได้ทุกอย่าง', `<div class="aims">${(Object.keys(AIMS) as Aim[]).map((k) => { const a = AIMS[k]; return `<button type="button" data-k="a-${k}" data-aim="${k}" aria-pressed="${day === a.day && settings.focus === a.focus && settings.short === a.short}"><b>${AIM[k][0]}</b><span>${AIM[k][1]}</span><small>${a.focus}/${a.short} นาที</small></button>`; }).join('')}</div>`];
    },
    timer: () => {
      if (timer) return ['ชู่ว กำลังตั้งใจอยู่', 'เราอ่านหนังสือไปด้วยนะ ระหว่างนี้ต้นอ่อนบนเกาะก็โตขึ้นเรื่อยๆ', '<button type="button" class="btn wide" data-try="stop">พอแค่นี้</button>'];
      if (tried) return ['เก่งมาก', 'ถ้าเป็นรอบจริง ตอนนี้จะมีของใหม่มาวางบนเกาะแล้ว รอบเมื่อกี้แค่ลอง เลยยังไม่นับนะ'];
      const { focus, short, long } = h.save().settings;
      return [`โฟกัส ${focus} นาที แล้วพัก ${short} นาที`, `ครบ 4 รอบได้พักยาว ${long} นาที อยากเปลี่ยนเวลาก็แตะที่ตัวเลขข้างบน`, `<button type="button" class="btn wide" data-try="go">${icon('play')}ลองจับเวลา ${TRY} วินาที</button>`];
    },
    grow: () => ['ยิ่งโฟกัส เกาะยิ่งโต', 'ครบ 1 รอบได้ต้นไม้ ดอกไม้ หรือหินมา 1 ชิ้น ยกเลิกกลางคันรอบนั้นจะไม่ได้ของ แต่ของเดิมไม่หาย', `<ul class="miles">${UNLOCKS.slice(0, 4).map((u) => `<li>${shot(`mark_${u.id}`)}<b>${u.name}</b><small>${u.at} รอบ</small></li>`).join('')}</ul><ul class="things">${row(img(shellIcon), 'เปลือกหอย', 'ได้จากทุกรอบ เก็บไว้ซื้อของแต่งเกาะ')}</ul>`],
    menu: () => ['วันนี้อยากเริ่มตรงไหนดี', 'เปิดสมุดวางแผน ชวนเพื่อนอ่าน หรือเริ่มจับเวลาได้เลย', `<div class="study-links"><button class="btn" type="button" data-visit="plan">สมุดงาน</button><button class="btn" type="button" data-visit="group">กลุ่มอ่าน</button></div><ul class="things">${row(img(planIcon), 'สมุดงาน', 'จดงานแล้วโฟกัสทีละอย่าง')}${row(img(plantIcon), 'สวน', 'ปลูกแล้วโตตามเวลาที่โฟกัส')}${row(img(bagIcon), 'แต่งเกาะ', 'จัดบ้านจัดสวนได้ตามใจ')}${row(img(cardIcon), 'บัตรของฉัน', 'ล็อกอินไว้ เกาะจะตามไปทุกเครื่อง')}</ul>`],
  };
  const LIT: Partial<Record<Step, string>> = { timer: '#clock', menu: '.tools' };

  function paint(): void {
    if (!on) return;
    if (h.save().timer.status !== 'idle') { stop(); return; }
    const [title, text, more = ''] = PAGES[step()](), last = at === STEPS.length - 1, face = who();
    const html = `<img class="guide" src="${PHOTOS[face]}" alt="" width="552" height="624"><button type="button" class="text skip" data-k="skip" data-skip>${last ? 'ปิด' : 'ข้าม'}</button>
<div class="saying"><h2 id="tour-title" tabindex="-1">${title}</h2><p>${text}</p>${more}</div>
<div class="walk">${at ? `<button type="button" class="btn back" data-k="back" data-to="-1" >ย้อน</button>` : ''}<ol class="paws" aria-label="หน้า ${at + 1} จาก ${STEPS.length}">${STEPS.map((_, i) => `<li${i === at ? ' class="now"' : i < at ? ' class="past"' : ''}></li>`).join('')}</ol>${last ? `<button type="button" class="btn main" data-k="next" data-first>${h.save().rounds ? 'เริ่มโฟกัส' : 'เริ่มโฟกัสรอบแรก'}</button>` : `<button type="button" class="btn main" data-k="next" data-to="1">${at ? 'ต่อไป' : 'ไปกันเลย'}</button>`}</div>`;
    if (html === was || body.querySelector('input:focus')) return;
    const k = document.activeElement instanceof HTMLElement && body.contains(document.activeElement) ? document.activeElement.dataset.k : undefined;
    was = html; body.innerHTML = html; if (k) body.querySelector<HTMLElement>(`[data-k="${k}"]`)?.focus({ preventScroll: true });
    fit();
  }
  function light(): void { for (const x of document.querySelectorAll('.lit')) x.classList.remove('lit'); const q = on && LIT[step()]; if (q) document.querySelector(q)?.classList.add('lit'); }
  function fit(): void {
    if (!on) return;
    h.within(beside(page));
  }
  /** Keeps what was typed, whether or not the field was left first. */
  function named(): void {
    const field = (n: string): string | undefined => body.querySelector<HTMLInputElement>(`input[name="${n}"]`)?.value.trim(), pal = field('pal'), town = field('town'), { pals, things } = h.save(), k = who();
    if (pal !== undefined && pal !== (pals.names[k] ?? '')) { const names = { ...pals.names }; if (pal && pal !== NAMES[k]) names[k] = pal; else delete names[k]; h.commit({ pals: { ...pals, names } }); }
    if (town !== undefined && town !== townName(things)) h.commit({ things: rename(h.save().things, town, Date.now()) });
  }
  function go(to: number): void {
    named(); halt(); at = Math.max(0, Math.min(STEPS.length - 1, to)); was = ''; tried = false;
    (document.activeElement as HTMLElement | null)?.blur();
    keep(at); paint(); light(); h.look(step() !== 'grow' && step() !== 'menu');
    page.scrollTop = 0; $('tour-title').focus({ preventScroll: true });
  }
  function halt(): void { if (timer) { timer = undefined; h.beat(); } }
  function stop(): void {
    if (!on) return;
    once(at < STEPS.length - 1 ? 'tour:skip' : 'tour:done');
    named(); halt(); on = false; page.hidden = true; document.body.classList.remove('touring'); light(); h.within(undefined); keep('done');
    if (h.save().near !== back) h.look(back);
  }
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b) return;
    const d = b.dataset;
    if (d.to) go(at + Number(d.to));
    else if (d.who) { const { pals, log } = h.save(); h.commit({ pals: choose(pals, d.who as Species, Date.now(), log.at(-1)?.at ?? 0) }); }
    else if (isAim(d.aim)) { const { day, ...times } = AIMS[d.aim], { settings, things } = h.save(); h.commit({ settings: { ...settings, ...times }, things: put(things, 'goal:day', day, Date.now()) }); }
    else if (d.try === 'go') { const now = Date.now(); timer = { ...h.save().timer, phase: 'focus', status: 'running', minutes: 0, length: TRY * 1000, endsAt: now + TRY * 1000, held: 0 }; h.beat(); paint(); }
    else if (d.try === 'stop') { halt(); paint(); }
    else if ('tongue' in d) { keep(at); speak(english ? 'th' : 'en'); }
    else if ('login' in d) { stop(); h.login?.(); }
    else if (d.visit === 'plan' || d.visit === 'group') { stop(); $(d.visit).showPopover(); }
    else if ('first' in d) { stop(); h.begin(); }
    else if ('skip' in d) { const early = at < STEPS.length - 1; stop(); if (early) h.tell('ข้ามแล้ว อยากดูอีกเมื่อไหร่ แตะพาเที่ยวเกาะในกระเป๋าได้เลย'); $('go').focus({ preventScroll: true }); }
  });
  body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.target instanceof HTMLInputElement) { e.preventDefault(); const all = [...body.querySelectorAll('input')], next = all[all.indexOf(e.target) + 1]; if (next) next.focus(); else go(at + 1); } });
  body.addEventListener('focusout', () => setTimeout(() => { if (on && step() === 'names' && !body.querySelector('input:focus')) { named(); paint(); } }));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && on && !document.querySelector(':popover-open')) stop(); });
  addEventListener('resize', () => requestAnimationFrame(fit));
  // Whoever opens another window has found the way alone. Setting the times is part of the walk.
  document.addEventListener('beforetoggle', (e) => { const w = e.target as HTMLElement; if (on && (e as ToggleEvent).newState === 'open' && w.popover === 'auto' && w.id !== 'times') stop(); }, true);
  return {
    get on() { return on; }, get timer() { return timer; }, stop, paint, fit,
    start(from = 0) { if (on || h.save().timer.status !== 'idle') return; on = true; back = from ? true : h.save().near; page.hidden = false; document.body.classList.add('touring'); once('tour:begin'); go(from); },
    tick(now) { if (!timer || now < timer.endsAt) return; timer = undefined; tried = true; h.beat(); h.rang(); paint(); $('tour-title').focus({ preventScroll: true }); },
  };
}
