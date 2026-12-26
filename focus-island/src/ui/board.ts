import type { Board, Sift, Snag, Told } from '../board';
import type { Kind } from '../friends';
import { ago } from '../group';
import { ABOUT, isAbout, plantOf, readIdea, ROOM, SORTS, STAGES, STEPS, wordsOf, type About, type Idea, type Put, type Sort, type Stage, type Step, type Word } from '../ideas';
import { KEY } from '../save';
import { $, esc, icon, swap } from './dom';
import boardPic from './icons/board.webp';
import { shot } from './shots';

export const BOARD_SNAGS: Record<Snag, string> = {
  offline: 'ต่ออินเทอร์เน็ตไม่ได้ ลองใหม่อีกครั้ง', server: 'ทำไม่สำเร็จ ลองใหม่อีกครั้ง', 'slow down': 'กดถี่ไปนิด รอสักนาทีแล้วลองใหม่', closed: 'ตอนนี้กระดานพักรับเรื่องใหม่ ยังเปิดอ่านได้',
  'signed out': 'ต้องล็อกอินก่อน เปิดได้ที่บัตรของฉัน', muted: 'ตอนนี้บัญชีนี้เขียนบนกระดานไม่ได้', enough: 'วันนี้เขียนครบแล้ว พรุ่งนี้เขียนได้อีก', full: 'ใต้ไอเดียนี้คุยกันเต็มแล้ว',
  title: 'ตั้งชื่อไอเดียให้ยาวขึ้นอีกนิดนะ', text: 'เล่าเพิ่มอีกนิดนะ', private: 'มีอีเมลหรือเบอร์โทรอยู่ในข้อความ ทุกคนอ่านกระดานนี้ได้ เอาออกก่อนนะ', gone: 'ไม่พบเรื่องนี้แล้ว',
};
const ASKS: Record<About, string> = { idea: 'เช่น อยากตั้งเป้าแยกตามวิชา', look: 'เช่น อยากได้ธีมสีม่วง', animal: 'เช่น อยากได้แคปิบารา', building: 'เช่น อยากได้ร้านไอศกรีม', other: 'เรื่องอะไรดี' };
const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
const FIRST: Sift = { sort: 'top', kind: '', step: 'on', q: '' };
interface Hooks { signedIn(): boolean; closed(): boolean; login(): void; /** Something only for us goes to the letter box. */ letter(): void; report(kind: Kind, ref: string, words: string): void; tell(text: string, action?: { label: string; run(): void }): void }

/** The notice board of the village: what people would like, who wants it too, and what became of it. */
export function setupBoard(wall: Board, on: Hooks): { paint(): void; open(id?: string): void } {
  const box = $('board'), body = $('board-body'), HOME = `${KEY}:idea`;
  let view: 'home' | 'write' | 'one' = 'home', one = '', sift: Sift = { ...FIRST }, trouble: Snag | undefined, was = '', busy = false, sure = '', from = 0, wait = 0, near: readonly Idea[] = [];
  const blank = (): Put => ({ kind: 'idea', title: '', text: '', named: false });
  let draft: Put = (() => { try { const d = JSON.parse(localStorage.getItem(HOME) ?? 'null') as Partial<Put> | null; return d && isAbout(d.kind) ? { kind: d.kind, title: String(d.title ?? ''), text: String(d.text ?? ''), named: d.named === true } : blank(); } catch { return blank(); } })();
  const store = (): void => { try { if (draft.title || draft.text) localStorage.setItem(HOME, JSON.stringify(draft)); else localStorage.removeItem(HOME); } catch { /* it stays for as long as the page does */ } };
  const back = (text: string): string => `<button type="button" class="text back" data-k="back" data-home>${icon('left')}<span>${text}</span></button>`;
  const ended = (i: Idea): boolean => i.step === 'done' || i.step === 'shut';

  /** The heart of an idea: how many want it, and whether I do. */
  const heart = (i: Idea): string => `<button type="button" class="want" data-k="w-${i.id}" data-want="${i.id}" aria-pressed="${!!i.want}" aria-label="อยากได้ด้วย ตอนนี้ ${i.votes} คน"${ended(i) || on.closed() ? ' disabled' : ''}>${icon('heart')}<b>${i.votes}</b></button>`;
  const row = (i: Idea): string => `<li>${`<button type="button" class="idea" data-k="i-${i.id}" data-one="${i.id}">${shot(plantOf(i))}<span><b>${esc(i.title)}</b><small><i data-step="${i.step}">${STEPS[i.step]}</i>${i.words ? ` ${i.words} ความเห็น` : ''}</small></span></button>`}${heart(i)}</li>`;
  const moved = (t: Told): string => `<li><button type="button" data-k="n-${t.id}" data-one="${t.id}"><span>${esc(t.title)}<small>${STEPS[t.step]}</small></span>${icon('right')}</button></li>`;
  const choice = (name: 'kind' | 'step', label: string, all: readonly (readonly [string, string])[]): string => `<label class="field">${label}<select name="${name}" data-k="${name}">${all.map(([v, n]) => `<option value="${v}"${sift[name] === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;

  function home(): string {
    const all = wall.ideas ?? [], pinned = all.filter((i) => i.pinned || i.kind === 'team'), rest = all.filter((i) => !pinned.includes(i)), plain = !sift.q && !sift.kind && (sift.step === 'on' || !sift.step), closed = on.closed();
    return `<div class="counter"><img src="${boardPic}" alt="" width="192" height="192"><p><b>อยากให้เกาะมีอะไรอีก</b>${closed ? 'ตอนนี้กระดานพักรับเรื่องใหม่ ยังเปิดอ่านได้' : 'กดหัวใจให้เรื่องที่อยากได้เหมือนกัน ยิ่งหลายคนต้นยิ่งโต'}</p></div>
${pinned.length ? `<ul class="pins" data-k="pins">${pinned.map((i) => `<li><button type="button" data-one="${i.id}" data-k="p-${i.id}"><b>${esc(i.title)}</b><small>${i.kind === 'team' ? 'จากคนทำเกาะ' : STEPS[i.step]}</small></button></li>`).join('')}</ul>` : ''}
${closed ? '' : `<button type="button" class="btn main wide" data-k="write" data-write>${icon('pencil')}<span>${draft.title || draft.text ? 'เขียนต่อจากที่ค้างไว้' : 'ปักไอเดียใหม่'}</span></button>`}
${wall.news.length ? `<h3 class="part">เรื่องที่ติดตามขยับแล้ว</h3><ul class="leaves">${wall.news.map(moved).join('')}</ul>` : ''}
<h3 class="part">ไอเดียจากทุกคน</h3><label class="seek">${icon('search')}<span class="sr">ค้นหาไอเดีย</span><input type="text" data-k="q" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="ค้นหาไอเดีย" value="${esc(sift.q)}"></label>
<div class="pick three" role="group" aria-label="เรียงตาม">${(Object.keys(SORTS) as Sort[]).map((s) => `<button type="button" data-k="o-${s}" data-sort="${s}" aria-pressed="${sift.sort === s}">${SORTS[s]}</button>`).join('')}</div>
<div class="sorter">${choice('kind', 'เรื่อง', [['', 'ทุกเรื่อง'], ...Object.entries(ABOUT)])}${choice('step', 'ถึงขั้นไหน', [['on', 'ที่ยังไม่เสร็จ'], ...Object.entries(STEPS), ['', 'ทุกขั้น']])}</div>
${wall.ideas ? `${rest.length ? `<ul class="ideas">${rest.map(row).join('')}</ul>` : `<p class="none">${plain ? 'ยังไม่มีไอเดียบนกระดาน ปักใบแรกได้เลย' : 'ยังไม่มีเรื่องแบบนี้ ลองค้นคำอื่น หรือเปลี่ยนตัวเลือกด้านบน'}</p>`}${wall.more ? '<button type="button" class="btn wide" data-k="more" data-more>ดูเพิ่ม</button>' : ''}${trouble ? `<p class="wrong" role="alert">${BOARD_SNAGS[trouble]}</p>` : ''}`
      : trouble ? `<p class="none">${BOARD_SNAGS[trouble]}</p><button type="button" class="btn wide" data-k="again" data-again>ลองอีกครั้ง</button>` : `<ul class="ideas ghost" aria-hidden="true">${'<li></li>'.repeat(4)}</ul><p class="sr" role="status">กำลังเปิดกระดาน</p>`}`;
  }
  const alike = (): string => (near.length ? `<div class="alike"><p>มีคนคิดคล้ายกันแล้ว กดหัวใจให้เรื่องเดิมจะไปได้ไกลกว่า</p><ul class="ideas">${near.map(row).join('')}</ul></div>` : '');
  const named = (checked: boolean): string => `<label class="ask"><input type="checkbox" name="named"${checked ? ' checked' : ''}><i>${icon('check')}</i><span>บอกชื่อของฉันด้วย<small>ถ้าไม่ติ๊ก คนอื่นจะเห็นแค่ว่ามาจากชาวเกาะคนหนึ่ง</small></span></label>`;
  function write(): string {
    if (!on.signedIn()) return `${back('กระดานไอเดีย')}<div class="none"><img src="${boardPic}" alt="" width="192" height="192"><p><b>ล็อกอินก่อนปักไอเดีย</b>จะได้รู้ว่าเรื่องไหนมีคนอยากได้จริงๆ กี่คน อ่านกระดานได้โดยไม่ต้องล็อกอิน</p></div><button type="button" class="btn main wide" data-k="login" data-login>ไปล็อกอิน</button>`;
    return `${back('กระดานไอเดีย')}<form class="letter tell" novalidate><h3 tabindex="-1">ปักไอเดียใหม่</h3>
<fieldset><legend>เรื่องอะไร</legend><div class="wears" role="group">${(Object.keys(ABOUT) as About[]).map((k) => `<button type="button" data-kind="${k}" aria-pressed="${draft.kind === k}">${ABOUT[k]}</button>`).join('')}</div></fieldset>
<label class="field">ไอเดียสั้นๆ<input name="title" type="text" maxlength="${ROOM.title}" autocomplete="off" placeholder="${ASKS[draft.kind]}" value="${esc(draft.title)}"></label><div id="board-near" aria-live="polite">${alike()}</div>
<label class="field">รายละเอียด<textarea name="text" rows="5" maxlength="${ROOM.text}" placeholder="อยากได้แบบไหน แล้วมันจะช่วยคุณยังไง">${esc(draft.text)}</textarea></label>
${named(draft.named)}<p class="wrong" role="alert" hidden></p><button class="btn main wide" type="submit">ปักขึ้นกระดาน</button></form>
<div class="asked"><p>ทุกคนอ่านกระดานนี้ได้ ถ้าเป็นปัญหาการใช้งานหรือเรื่องส่วนตัว ส่งถึงเราโดยตรงดีกว่า</p><button type="button" class="btn" data-k="letter" data-letter>ตู้รับความเห็น</button></div>`;
  }
  const by = (name: string | undefined): string => (name ? esc(name) : 'ชาวเกาะคนหนึ่ง');
  function word(w: Word, now: number): string {
    const act = w.own ? `<button type="button" data-k="x-${w.id}" data-off="${w.id}">${sure === `w${w.id}` ? 'แน่ใจ ลบเลย' : 'ลบ'}</button>` : w.team || !on.signedIn() ? '' : `<button type="button" data-k="x-${w.id}" data-flag="${w.id}">แจ้ง</button>`;
    return `<li class="${w.team ? 'us' : w.own ? 'them' : 'desk'}"><p>${esc(w.text)}</p><small><span>${w.team ? 'คนทำเกาะ' : w.own ? 'คุณ' : by(w.name)}</span> · <span>${ago(w.at, now)}</span>${act}</small></li>`;
  }
  function road(step: Step): string {
    if (step === 'shut') return '<p class="shut">เรื่องนี้ยังไม่ทำตอนนี้</p>';
    if (step === 'open') return '';
    const all = Object.keys(STAGES) as Stage[], at = all.indexOf(step);
    return `<ol class="road" aria-label="เรื่องนี้ถึงไหนแล้ว">${all.map((x, i) => `<li${i <= at ? ' class="past"' : ''}${i === at ? ' aria-current="step"' : ''}>${STAGES[x]}</li>`).join('')}</ol>`;
  }
  function read({ idea: i, talk }: NonNullable<Board['one']>): string {
    const team = i.kind === 'team', now = Date.now(), shut = on.closed();
    return `${back('กระดานไอเดีย')}<article class="letter told">${team ? `<span class="stamp"><img src="${boardPic}" alt="" width="192" height="192"></span>` : `<span class="sprig">${shot(plantOf(i))}</span>`}<time datetime="${new Date(i.at).toISOString()}">${DAY.format(i.at)}</time><h3 tabindex="-1">${esc(i.title)}</h3><p>${esc(i.text)}</p><footer>${team ? 'จากคนทำเกาะ' : `<span>${i.own ? 'คุณ' : by(i.name)}</span> · <span>${ABOUT[i.kind as About]}</span>`}</footer></article>
${team ? '' : `<div class="wanted"><p><b>${i.votes}</b> <span>คนอยากได้</span></p>${ended(i) || shut ? '' : `<button type="button" class="btn${i.want ? '' : ' main'}" data-k="w-${i.id}" data-want="${i.id}" aria-pressed="${!!i.want}">${icon('heart')}<span>${i.want ? 'อยากได้แล้ว' : 'อยากได้ด้วย'}</span></button>`}</div>${road(i.step)}
${on.signedIn() && !shut ? `<button class="switch" type="button" role="switch" data-k="follow" data-follow aria-checked="${!!i.follow}"><i class="dot">${icon('bell')}</i><span>บอกฉันเมื่อเรื่องนี้ขยับ<small>จะมีตัวเลขขึ้นที่กระเป๋า</small></span><i class="flip"></i></button>` : ''}
<h3 class="part">คุยกันเรื่องนี้</h3>${talk.length ? `<ol class="talk">${talk.map((w) => word(w, now)).join('')}</ol>` : '<p class="hint flat">ยังไม่มีใครพูดถึง เล่าเพิ่มได้เลยว่าอยากได้แบบไหน</p>'}
${shut || talk.length >= ROOM.words ? '' : on.signedIn() ? `<form class="answer"><label class="field">ความเห็นของคุณ<textarea name="more" data-k="more" rows="2" maxlength="${ROOM.say}"></textarea></label>${named(draft.named)}<p class="wrong" role="alert" hidden></p><button class="btn main wide" type="submit">ส่งความเห็น</button></form>` : '<button type="button" class="btn wide" data-k="login" data-login>ล็อกอินเพื่อคุยด้วย</button>'}
${i.own ? `<button type="button" class="text wide" data-k="drop" data-drop>${sure === 'idea' ? 'แน่ใจ ลบไอเดียนี้เลย' : 'ลบไอเดียนี้'}</button>` : on.signedIn() ? '<button type="button" class="text wide" data-k="flag" data-flag="">แจ้งว่าไม่เหมาะสม</button>' : ''}`}`;
  }

  function paint(): void {
    if (!box.matches(':popover-open')) return;
    // What is being written is never drawn again under the fingers.
    if (view === 'write' && was && body.querySelector('form.tell')) return;
    const html = view === 'write' ? write() : view === 'home' ? home() : wall.one ? read(wall.one) : trouble ? `${back('กระดานไอเดีย')}<p class="none">${BOARD_SNAGS[trouble]}</p>${trouble === 'gone' ? '' : '<button type="button" class="btn wide" data-k="again" data-again>ลองอีกครั้ง</button>'}` : `${back('กระดานไอเดีย')}<p class="none" role="status">กำลังเปิดไอเดียนี้</p>`;
    if (html === was) return;
    const tick = body.querySelector<HTMLTextAreaElement>('.answer textarea')?.value;
    was = html; swap(body, html);
    const t = body.querySelector<HTMLTextAreaElement>('.answer textarea'); if (t && tick) t.value = tick;
  }
  const fetchList = (more = false): void => { trouble = undefined; void wall.list(sift, more).then((snag) => { trouble = snag; paint(); }); };
  const fetchOne = (): void => { const id = one; trouble = undefined; void wall.open(id).then((snag) => { if (one !== id || view !== 'one') return; trouble = snag; paint(); }); };
  function go(to: typeof view, id = ''): void {
    if (view === 'home') from = body.scrollTop;
    view = to; one = id; was = ''; sure = ''; trouble = undefined; wall.close();
    if (to === 'one') fetchOne(); else if (to === 'home' && !wall.ideas) fetchList();
    paint(); body.scrollTop = to === 'home' ? from : 0;
    (body.querySelector<HTMLElement>('h3[tabindex]') ?? body.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true });
  }
  const login = (text: string): void => on.tell(text, { label: 'ล็อกอิน', run: () => { box.hidePopover(); on.login(); } });
  /** What went wrong with something that was pressed. A form says it where the button is. */
  function fail(snag: Snag, form?: HTMLElement): void {
    const p = form?.querySelector<HTMLElement>('.wrong');
    if (!p) { if (snag === 'signed out') login('ล็อกอินก่อน แล้วกดอีกครั้งนะ'); else on.tell(BOARD_SNAGS[snag]); return; }
    p.hidden = false; p.textContent = BOARD_SNAGS[snag];
    if (snag === 'title' || snag === 'text') form!.querySelector<HTMLElement>(`[name="${snag}"], [name="more"]`)?.focus();
  }

  body.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    if (view === 'home' && t.dataset.k === 'q') { sift.q = t.value.trim(); clearTimeout(wait); wait = window.setTimeout(fetchList, 320); return; }
    if (view === 'home' && (t.name === 'kind' || t.name === 'step')) { sift = { ...sift, [t.name]: t.value }; fetchList(); return; }
    if (t.name === 'named') { draft = { ...draft, named: (t as HTMLInputElement).checked }; store(); return; }
    if (view !== 'write') return;
    draft = { ...draft, [t.name]: t.value }; store();
    if (t.name !== 'title') return;
    clearTimeout(wait);
    wait = window.setTimeout(() => { void wall.near(wordsOf(draft.title)).then((all) => { if (view !== 'write') return; near = all; const at = document.getElementById('board-near'); if (at) at.innerHTML = alike(); }); }, 500);
  });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b) return;
    const d = b.dataset;
    if ('home' in d) go('home');
    else if (d.one) go('one', d.one);
    else if ('write' in d) go('write');
    else if ('again' in d) { if (view === 'one') fetchOne(); else fetchList(); paint(); }
    else if ('more' in d) { b.disabled = true; fetchList(true); }
    else if ('login' in d) { box.hidePopover(); on.login(); }
    else if ('letter' in d) { box.hidePopover(); on.letter(); }
    else if (d.sort) { sift = { ...sift, sort: d.sort as Sort }; paint(); fetchList(); }
    else if (d.kind) { draft = { ...draft, kind: d.kind as About }; store(); for (const x of body.querySelectorAll<HTMLElement>('[data-kind]')) x.ariaPressed = String(x.dataset.kind === d.kind); body.querySelector<HTMLInputElement>('[name="title"]')!.placeholder = ASKS[draft.kind]; }
    else if (d.want) {
      if (!on.signedIn()) { login('ล็อกอินก่อน แล้วหัวใจจะนับให้'); return; }
      const id = d.want, want = b.ariaPressed !== 'true';
      // In the list of similar ideas nothing is drawn again, so the heart itself shows it.
      if (view === 'write') { near = near.map((i) => (i.id === id ? { ...i, votes: i.votes + (want ? 1 : -1), ...(want ? { want: true as const } : {}) } : i)); if (!want) near = near.map((i) => { if (i.id !== id) return i; const { want: _, ...rest } = i; return rest; }); $('board-near').innerHTML = alike(); }
      void wall.want(id, want).then((snag) => { if (snag) fail(snag); });
    } else if ('follow' in d) void wall.follow(one, b.ariaChecked !== 'true').then((snag) => { if (snag) fail(snag); });
    else if (d.off) { if (sure !== `w${d.off}`) { sure = `w${d.off}`; paint(); return; } sure = ''; void wall.erase({ word: Number(d.off) }).then((snag) => { if (snag) fail(snag); }); }
    else if ('drop' in d) { if (sure !== 'idea') { sure = 'idea'; paint(); return; } b.disabled = true; void wall.erase({ id: wall.one?.idea.id ?? one }).then((snag) => { b.disabled = false; if (snag) fail(snag); else { on.tell('ลบไอเดียแล้ว'); go('home'); } }); }
    else if (d.flag !== undefined && wall.one) { const w = wall.one.talk.find((x) => String(x.id) === d.flag); if (w) on.report('word', String(w.id), w.text); else on.report('idea', wall.one.idea.id, wall.one.idea.title); }
  });
  body.addEventListener('submit', (e) => {
    e.preventDefault();
    if (busy) return;
    const form = e.target as HTMLFormElement, b = form.querySelector<HTMLButtonElement>('[type=submit]')!, words = b.textContent, hold = (now: boolean): void => { busy = now; b.disabled = now; b.textContent = now ? 'กำลังส่ง' : words; };
    if (view === 'one') {
      const field = form.querySelector('textarea')!, text = field.value.trim();
      if (text.length < 2) { field.focus(); return; }
      hold(true);
      void wall.say(wall.one?.idea.id ?? one, text, draft.named).then((snag) => { hold(false); if (snag) fail(snag, form); else { const t = body.querySelector<HTMLTextAreaElement>('.answer textarea'); if (t) t.value = ''; } });
      return;
    }
    const put = readIdea({ ...draft });
    if (typeof put === 'string') { fail(put === 'kind' ? 'title' : put, form); return; }
    hold(true);
    void wall.send(put).then((r) => {
      hold(false);
      if (typeof r === 'string') { fail(r, form); return; }
      draft = { ...blank(), named: draft.named }; near = []; store(); sift = { ...FIRST }; go('one', r.id); on.tell('ปักขึ้นกระดานแล้ว ขอบคุณสำหรับไอเดียนะ');
    });
  });
  box.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState !== 'open') { clearTimeout(wait); return; }
    was = ''; if (view === 'one') fetchOne(); else fetchList(); paint();
  });
  return {
    paint,
    open(id = '') { view = id ? 'one' : 'home'; one = id; sure = ''; from = 0; wall.close(); if (box.matches(':popover-open')) go(view, id); else box.showPopover(); },
  };
}
