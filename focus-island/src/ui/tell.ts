import { ENDS, FITS, NEEDS_DEVICE, PAGES, STEPS, TOPICS, isTopic, mailTo, type Page, type Sent, type Step, type Topic, type Word } from '../feedback';
import { KEY } from '../save';
import { device, plainText, shrink, type Letters, type Snag } from '../tell';
import { $, esc, icon } from './dom';
import account from './icons/fb_account.webp';
import animal from './icons/fb_animal.webp';
import bug from './icons/fb_bug.webp';
import building from './icons/fb_building.webp';
import look from './icons/fb_look.webp';
import other from './icons/fb_other.webp';
import speed from './icons/fb_speed.webp';
import idea from './icons/lamp_idea.webp';
import postbox from './icons/postbox.webp';
import { face } from './moods';

/** What each stamp looks like, and what helps to know about it. */
const STAMPS: Record<Topic, readonly [picture: string, title: string, text: string]> = {
  bug: [bug, 'เช่น กดเริ่มแล้วเวลาไม่เดิน', 'ตอนนั้นทำอะไรอยู่ แล้วเกิดอะไรขึ้น'],
  idea: [idea, 'เช่น อยากตั้งเป้าแยกตามวิชา', 'อยากได้แบบไหน แล้วมันจะช่วยคุณยังไง'],
  look: [look, 'เช่น ตัวหนังสือบนบัตรเล็กไป', 'ตรงไหน แล้วอยากให้เป็นแบบไหน'],
  animal: [animal, 'เช่น อยากได้แคปิบารา', 'นิสัยเป็นยังไง ชอบทำอะไร บ้านหน้าตาแบบไหน'],
  building: [building, 'เช่น อยากได้ร้านไอศกรีม', 'หน้าตาแบบไหน แล้วข้างในทำอะไรได้บ้าง'],
  speed: [speed, 'เช่น หมุนเกาะแล้วกระตุก', 'ช้าตอนไหน เป็นทุกครั้งหรือแค่บางครั้ง'],
  account: [account, 'เช่น ล็อกอินแล้วเกาะไม่ตามมา', 'เกิดอะไรขึ้น ไม่ต้องบอกรหัสผ่านนะ'],
  other: [other, 'เรื่องอะไรดี', 'เขียนได้ตามสบาย'],
};
const PLACED: ReadonlySet<Topic> = new Set(['bug', 'look', 'speed']);
const FEELS = ['ชอบมาก', 'ดี', 'เฉยๆ', 'ยังไม่ค่อยดี', 'แย่'];
const WRONG: Record<Snag, string> = {
  offline: 'ต่ออินเทอร์เน็ตไม่ได้ ที่เขียนไว้ยังอยู่ ลองส่งอีกครั้งตอนมีเน็ต', server: 'ส่งไม่สำเร็จ ที่เขียนไว้ยังอยู่ ลองอีกครั้ง', 'slow down': 'ส่งถี่ไปนิด รอสักนาทีแล้วลองใหม่',
  closed: 'ตอนนี้ตู้พักรับเรื่องใหม่ ลองใหม่วันหลังนะ', enough: 'วันนี้ส่งครบแล้ว พรุ่งนี้ส่งได้อีก', full: 'วันนี้ตู้เต็มแล้ว ล็อกอินก่อนส่ง หรือลองใหม่พรุ่งนี้',
  title: 'ตั้งหัวข้อสั้นๆ ก่อนนะ', text: 'เล่าเพิ่มอีกนิดนะ', email: 'อีเมลนี้ดูไม่ถูก เช็กอีกครั้ง หรือเว้นว่างไว้', pictures: 'รูปนี้แนบไม่ได้ ลองรูปอื่น', shut: 'เรื่องนี้ปิดไปแล้ว ส่งเป็นเรื่องใหม่ได้เลย', gone: 'ไม่พบเรื่องนี้แล้ว',
};
const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }), TIME = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const ROAD: readonly Step[] = ['got', 'look', 'plan', 'doing', 'done'];

interface Draft { topic: Topic; title: string; text: string; score: number; page: Page; email: string; device: boolean; quiet: boolean }
interface Hooks {
  signedIn(): boolean; closed(): boolean;
  /** The island as it looks now, when there is one. */
  island?(): HTMLCanvasElement | undefined;
  /** What the graphics are set to, for the lines about the device. */
  about(): readonly string[];
}

/** The letter box to us: choose a stamp, write, and see what came of it. */
export function setupTell(post: Letters, on: Hooks): { paint(): void; open(topic?: Topic, page?: Page, score?: number, title?: string): void; read(id: string): void } {
  const box = $('tell'), body = $('tell-body'), HOME = `${KEY}:draft`;
  let view: 'home' | 'write' | 'sent' | 'one' = 'home', one = '', page: Page = '', trouble: Snag | undefined, was = '', sending = false, sure = false;
  let pictures: { blob: Blob; url: string }[] = [];
  const shown = new Map<string, string>();
  const blank = (topic: Topic): Draft => ({ topic, title: '', text: '', score: 0, page: PLACED.has(topic) ? page : '', email: '', device: NEEDS_DEVICE.has(topic), quiet: false });
  let draft: Draft | undefined = (() => { try { const d = JSON.parse(localStorage.getItem(HOME) ?? 'null') as Draft | null; return d && isTopic(d.topic) ? { ...blank(d.topic), ...d } : undefined; } catch { return undefined; } })();
  const store = (): void => { try { if (draft && (draft.title || draft.text)) localStorage.setItem(HOME, JSON.stringify(draft)); else localStorage.removeItem(HOME); } catch { /* it stays for as long as the page does */ } };
  const back = (text: string): string => `<button type="button" class="text back" data-go="home">${icon('left')}${text}</button>`;
  const state = (s: Sent): string => (s.fresh ? '<i>มีคำตอบ</i>' : `<i class="step">${STEPS[s.step]}</i>`);

  function home(): string {
    const list = post.sent, closed = on.closed();
    return `<div class="counter"><img src="${postbox}" alt="" width="192" height="192"><p><b>เขียนถึงคนทำเกาะได้ทุกเรื่อง</b>${closed ? 'ตอนนี้ตู้พักรับเรื่องใหม่ เรื่องที่ส่งไว้ยังเปิดอ่านได้' : 'เลือกแสตมป์ให้ตรงเรื่อง แล้วเขียนได้เลย'}</p></div>
${closed ? '' : `${draft?.title || draft?.text ? `<button type="button" class="btn wide" data-go="write">เขียนต่อจากที่ค้างไว้</button>` : ''}<ul class="stamps">${(Object.keys(TOPICS) as Topic[]).map((t) => `<li><button type="button" data-k="t-${t}" data-topic="${t}"><img src="${STAMPS[t][0]}" alt="" width="192" height="192"><span>${TOPICS[t]}</span></button></li>`).join('')}</ul>`}
${list?.length ? `<h3 class="part">เรื่องที่ส่งไป</h3><ul class="post told">${list.map((s) => `<li><button type="button" data-k="s-${s.id}" data-one="${s.id}"${s.fresh ? ' class="new-mail"' : ''}><img src="${STAMPS[s.kind][0]}" alt="" width="192" height="192"><span><b>${esc(s.title)}</b><small>${TOPICS[s.kind]} · ${DAY.format(s.at)}</small></span>${state(s)}</button></li>`).join('')}</ul>` : trouble === 'offline' ? '<p class="hint">ตอนนี้ไม่มีเน็ต เลยยังไม่เห็นเรื่องที่เคยส่ง</p>' : ''}`;
  }
  const tick = (name: 'device' | 'quiet', checked: boolean, text: string, more: string): string => `<label class="ask"><input type="checkbox" name="${name}"${checked ? ' checked' : ''}><i>${icon('check')}</i><span>${text}<small>${more}</small></span></label>`;
  function write(d: Draft): string {
    const [picture, title, text] = STAMPS[d.topic], about = device(on.about());
    return `${back('เปลี่ยนเรื่อง')}<form class="letter tell" novalidate><span class="stamp"><img src="${picture}" alt="" width="192" height="192"></span><h3 tabindex="-1">${TOPICS[d.topic]}</h3>
<label class="field">หัวข้อ<input name="title" type="text" maxlength="${FITS.title}" autocomplete="off" placeholder="${title}" value="${esc(d.title)}"></label>
<label class="field">รายละเอียด<textarea name="text" rows="5" maxlength="${FITS.text}" placeholder="${text}">${esc(d.text)}</textarea></label>
${PLACED.has(d.topic) ? `<label class="field">หน้าไหน<select name="page">${Object.entries(PAGES).map(([v, n]) => `<option value="${v}"${v === d.page ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
<fieldset><legend>รูปประกอบ</legend><div class="pics"></div></fieldset>
<fieldset><legend>ตอนนี้รู้สึกกับเกาะยังไง ไม่ตอบก็ได้</legend><div class="moods" role="group">${FEELS.map((f, i) => `<button type="button" data-score="${i + 1}" aria-pressed="${d.score === i + 1}">${face(i + 1)}<span>${f}</span></button>`).join('')}</div></fieldset>
${tick('device', d.device, 'แนบข้อมูลเครื่องไปด้วย', 'ช่วยให้หาสาเหตุเจอเร็วขึ้น')}<details class="exact"><summary>ดูว่าส่งอะไรบ้าง</summary><pre>${esc(about)}</pre></details>
${on.signedIn() ? tick('quiet', d.quiet, 'ส่งแบบไม่บอกชื่อ', 'เราจะไม่รู้ว่ามาจากใคร และเห็นคำตอบได้ในเครื่องนี้เท่านั้น') : ''}
<label class="field">อีเมล ไม่ใส่ก็ได้<input name="email" type="email" maxlength="${FITS.email}" autocomplete="email" inputmode="email" value="${esc(d.email)}"></label>
<p class="hint">${on.signedIn() ? 'คำตอบจะอยู่ในหน้านี้ ใส่อีเมลเฉพาะตอนอยากให้ติดต่อกลับทางนั้น' : 'คำตอบจะอยู่ในหน้านี้ของเครื่องนี้ ถ้าล็อกอินก่อนส่งจะเห็นได้ทุกเครื่อง'}</p>
<p class="wrong" role="alert" hidden></p><button class="btn main wide" type="submit">หย่อนลงตู้</button></form><p class="hint">อย่าใส่รหัสผ่านหรือข้อมูลส่วนตัวของคนอื่นนะ</p>`;
  }
  const thanks = (): string => `<div class="posted"><img src="${postbox}" alt="" width="192" height="192"><span class="mark" aria-hidden="true">${DAY.format(Date.now())}</span><h3 tabindex="-1">ถึงตู้แล้ว ขอบคุณนะ</h3><p>มีคำตอบเมื่อไหร่ จะมีตัวเลขขึ้นที่กระเป๋า</p><div class="stack"><button type="button" class="btn main" data-one="${one}">ดูเรื่องที่ส่ง</button><button type="button" class="btn" data-go="home">กลับไปที่ตู้</button></div></div>`;
  function road(s: Sent): string {
    if (s.step === 'shut') return '<p class="shut">ปิดเรื่องนี้แล้ว</p>';
    const at = ROAD.indexOf(s.step);
    return `<ol class="road" aria-label="เรื่องนี้ถึงไหนแล้ว">${ROAD.map((x, i) => `<li${i <= at ? ' class="past"' : ''}${i === at ? ' aria-current="step"' : ''}>${STEPS[x]}</li>`).join('')}</ol>`;
  }
  const word = (w: Word): string => `<li class="${w.side}"><p>${esc(w.text)}</p><small>${w.side === 'us' ? 'คนทำเกาะ' : 'คุณ'} · ${TIME.format(w.at)}</small></li>`;
  function read(s: Sent): string {
    return `${back('ตู้รับความเห็น')}<article class="letter told"><span class="stamp"><img src="${STAMPS[s.kind][0]}" alt="" width="192" height="192"></span><time datetime="${new Date(s.at).toISOString()}">${DAY.format(s.at)}</time><h3 tabindex="-1">${esc(s.title)}</h3><p>${esc(s.text)}</p>${s.pictures ? `<div class="pics">${Array.from({ length: s.pictures }, (_, n) => `<a data-pic="${n}" target="_blank" rel="noopener"><img alt="รูปที่แนบไว้ ${n + 1}"${shown.has(`${s.id} ${n}`) ? ` src="${shown.get(`${s.id} ${n}`)}"` : ''}></a>`).join('')}</div>` : ''}${s.page ? `<footer>หน้า${PAGES[s.page]}</footer>` : ''}</article>
${road(s)}${s.talk.length ? `<ol class="talk">${s.talk.map(word).join('')}</ol>` : ENDS.has(s.step) ? '' : '<p class="hint">ยังไม่มีคำตอบ ตอบแล้วจะขึ้นตรงนี้</p>'}
${s.step === 'shut' ? '' : `<form class="answer"><label class="field">${s.talk.length ? 'ตอบกลับ' : 'เล่าเพิ่ม'}<textarea name="more" data-k="more" rows="2" maxlength="${FITS.say}"></textarea></label><p class="wrong" role="alert" hidden></p><button class="btn main wide" type="submit">ส่ง</button></form>`}
<button type="button" class="text wide" data-drop>${sure ? 'แน่ใจ ลบเรื่องนี้เลย' : 'ลบเรื่องนี้'}</button>`;
  }

  /** Pictures come one by one, and only for the letter that is open. */
  function fetchPictures(s: Sent): void {
    for (const a of body.querySelectorAll<HTMLAnchorElement>('[data-pic]')) {
      const key = `${s.id} ${a.dataset.pic}`, put = (url: string): void => { a.href = url; a.querySelector('img')!.src = url; };
      if (shown.has(key)) put(shown.get(key)!);
      else void post.picture(s.id, Number(a.dataset.pic)).then((b) => { if (!b) return; const url = URL.createObjectURL(b); shown.set(key, url); if (a.isConnected) put(url); });
    }
  }
  function paintPictures(): void {
    const row = body.querySelector('.pics'); if (!row) return;
    const more = pictures.length < FITS.pictures;
    row.innerHTML = `${pictures.map((p, i) => `<span><img src="${p.url}" alt="รูปที่ ${i + 1}"><button type="button" data-off="${i}" aria-label="เอารูปที่ ${i + 1} ออก">${icon('close')}</button></span>`).join('')}${more ? `<label class="add">${icon('plus')}เลือกรูป<input type="file" accept="image/*" multiple></label>${on.island?.() ? `<button type="button" class="add" data-island>${icon('island')}ภาพเกาะตอนนี้</button>` : ''}` : ''}`;
  }
  async function add(from: readonly (Blob | HTMLCanvasElement)[]): Promise<void> {
    fail(undefined);
    for (const f of from.slice(0, FITS.pictures - pictures.length)) { const blob = await shrink(f).catch(() => undefined); if (blob) pictures.push({ blob, url: URL.createObjectURL(blob) }); else fail('pictures'); }
    paintPictures();
  }
  const clear = (): void => { for (const p of pictures) URL.revokeObjectURL(p.url); pictures = []; };
  function fail(snag: Snag | undefined): void { const p = body.querySelector<HTMLElement>('.wrong'); if (!p) return; p.hidden = !snag; p.textContent = snag ? WRONG[snag] : ''; if (snag === 'title' || snag === 'text' || snag === 'email') body.querySelector<HTMLElement>(`[name="${snag}"]`)?.focus(); }

  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const s = view === 'one' ? post.sent?.find((x) => x.id === one) : undefined;
    if (view === 'one' && !s && post.sent) view = 'home';
    // What is being written is never drawn again under the fingers.
    if (view === 'write' && was.startsWith('<button') && body.querySelector('form.tell')) return;
    const html = view === 'write' ? write(draft!) : view === 'sent' ? thanks() : s ? read(s) : view === 'one' ? '<p class="hint">กำลังเปิดเรื่องนี้</p>' : home();
    if (html === was) return;
    const typed = body.querySelector<HTMLTextAreaElement>('.answer textarea')?.value;
    was = html; body.innerHTML = html;
    if (view === 'write') paintPictures();
    if (s) { fetchPictures(s); const t = body.querySelector<HTMLTextAreaElement>('.answer textarea'); if (t && typed) t.value = typed; }
  }
  function go(to: typeof view, id = one): void {
    view = to; one = id; was = ''; sure = false;
    if (to === 'one') post.seen(id);
    paint(); body.scrollTop = 0; (body.querySelector<HTMLElement>('h3[tabindex]') ?? body.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true });
  }

  body.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    if (!draft || view !== 'write' || (t instanceof HTMLInputElement && t.type === 'file')) return;
    if (t instanceof HTMLInputElement && t.type === 'checkbox') draft = { ...draft, [t.name]: t.checked };
    else draft = { ...draft, [t.name]: t.value };
    store();
  });
  body.addEventListener('change', (e) => { const t = e.target as HTMLInputElement; if (t.type === 'file' && t.files) { const all = [...t.files]; void add(all); } });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b) return;
    const d = b.dataset;
    if (d.go) { go(d.go as typeof view); return; }
    if (d.one) { go('one', d.one); return; }
    if (d.topic) {
      // Changing the stamp keeps what was written already.
      const topic = d.topic as Topic; draft = draft ? { ...draft, topic, device: draft.device || NEEDS_DEVICE.has(topic) } : blank(topic);
      if (page && PLACED.has(topic) && !draft.page) draft = { ...draft, page };
      go('write'); return;
    }
    if (d.score && draft) { const n = Number(d.score); draft = { ...draft, score: draft.score === n ? 0 : n }; for (const x of body.querySelectorAll<HTMLElement>('[data-score]')) x.ariaPressed = String(Number(x.dataset.score) === draft.score); store(); return; }
    if (d.off) { const [p] = pictures.splice(Number(d.off), 1); if (p) URL.revokeObjectURL(p.url); paintPictures(); return; }
    if ('island' in d) { const c = on.island?.(); if (c) void add([c]); return; }
    if ('drop' in d) {
      if (!sure) { sure = true; b.textContent = 'แน่ใจ ลบเรื่องนี้เลย'; return; }
      b.disabled = true; void post.gone(one).then((snag) => { b.disabled = false; if (snag) fail(snag); else go('home'); });
    }
  });
  body.addEventListener('submit', (e) => {
    e.preventDefault();
    if (sending) return;
    const form = e.target as HTMLFormElement, b = form.querySelector<HTMLButtonElement>('[type=submit]')!, busy = (now: boolean, text: string): void => { sending = now; b.disabled = now; b.textContent = text; };
    if (view === 'one') {
      const field = form.querySelector('textarea')!, text = field.value.trim();
      if (!text) { field.focus(); return; }
      busy(true, 'กำลังส่ง');
      void post.say(one, text).then((snag) => { busy(false, 'ส่ง'); if (snag) fail(snag); else { field.value = ''; paint(); } });
      return;
    }
    const d = draft!;
    if (d.title.trim().length < 3) { fail('title'); return; }
    if (d.text.trim().length < 5) { fail('text'); return; }
    if (d.email.trim() && !mailTo(d.email)) { fail('email'); return; }
    busy(true, 'กำลังส่ง');
    void Promise.all(pictures.map((p) => plainText(p.blob))).then((all) => post.send({ topic: d.topic, title: d.title, text: d.text, score: d.score, page: PLACED.has(d.topic) ? d.page : '', email: d.email.trim(), about: d.device ? device(on.about()) : '', quiet: d.quiet, pictures: all })).then((r) => {
      busy(false, 'หย่อนลงตู้');
      if (typeof r === 'string') { fail(r); return; }
      draft = undefined; store(); clear(); go('sent', r.id);
    });
  });
  box.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState !== 'open') { for (const url of shown.values()) URL.revokeObjectURL(url); shown.clear(); return; }
    was = ''; paint();
    void post.load().then((snag) => { trouble = snag; if (view === 'one') post.seen(one); paint(); });
  });
  box.addEventListener('beforetoggle', (e) => { if ((e as ToggleEvent).newState === 'open' && view === 'sent') view = 'home'; });
  const show = (): void => { if (box.matches(':popover-open')) go(view); else box.showPopover(); };
  return {
    paint,
    open(topic, where = '', score = 0, title = '') { page = where; if (topic) { draft = draft ? { ...draft, topic } : blank(topic); if (title && !draft.title) draft.title = title; if (score) draft.score = score; view = 'write'; } else view = 'home'; show(); },
    read(id) { view = 'one'; one = id; show(); },
  };
}
