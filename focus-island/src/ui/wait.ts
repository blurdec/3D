import { PRIVACY } from '../tongue';
import { leave, mine, sign, type Snag } from '../waitlist';
import { isPhone, mailOf, PHONES, type Phone, type Waiting } from '../waiting';
import { $, esc, icon, swap } from './dom';
import phone from './icons/phone.webp';

const WRONG: Record<Snag, string> = {
  offline: 'ต่ออินเทอร์เน็ตไม่ได้ ลองอีกครั้งตอนมีเน็ต', server: 'ส่งไม่สำเร็จ ลองอีกครั้งในอีกสักครู่', 'slow down': 'ลองหลายครั้งไปหน่อย รอสักหนึ่งนาทีนะ', closed: 'ตอนนี้พักรับชื่อใหม่ ลองใหม่วันหลังนะ',
  email: 'อีเมลนี้ดูไม่ถูก เช็กอีกครั้งนะ', phone: 'เลือกก่อนว่าใช้เครื่องแบบไหน', yes: 'ติ๊กยอมให้เก็บอีเมลก่อนนะ',
};

/** The postcard for people who want to hear when there is an app. It says plainly that there is none yet. */
export function setupWait(on: { signedIn(): boolean; closed(): boolean; home(): void; tell(text: string): void }): { paint(): void } {
  const box = $('wait'), body = $('wait-body');
  let had: Waiting | undefined, loading = false, busy = false, trouble: Snag | undefined, sure = false, was = '';
  const guess = (): Phone => (/iPhone|iPad/.test(navigator.userAgent) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'both');
  let email = '', kind: Phone = guess(), beta = false, yes = false;

  const head = `<div class="counter"><img src="${phone}" alt="" width="192" height="192"><p><b>ยังไม่มีแอปในสโตร์</b>ลงชื่อไว้ได้ ถ้าทำแอปเสร็จเราจะส่งอีเมลไปบอกครั้งเดียว ตอนนี้ใช้ในเบราว์เซอร์ หรือเพิ่มไว้ที่หน้าจอโฮมได้เลย</p></div>`;
  const says = (): string => (trouble ? `<p class="snag" role="alert">${WRONG[trouble]}</p>` : '');
  const form = (): string => `<form class="card-back" novalidate><div class="inked">
<label class="field">ส่งถึง<input name="email" data-k="email" type="text" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="120" placeholder="you@example.com" value="${esc(email)}"${trouble === 'email' ? ' aria-invalid="true"' : ''}></label>
<div class="pick" role="group" aria-label="ใช้เครื่องแบบไหน">${Object.entries(PHONES).map(([k, name]) => `<button type="button" data-k="p-${k}" data-phone="${k}" aria-pressed="${k === kind}">${name}</button>`).join('')}</div>
<label class="agree"><input type="checkbox" name="beta" data-k="beta"${beta ? ' checked' : ''}><span>อยากช่วยลองรุ่นที่ยังไม่เสร็จ</span></label>
<label class="agree"><input type="checkbox" name="yes" data-k="yes"${yes ? ' checked' : ''}><span>ยอมให้เก็บอีเมลนี้ไว้แจ้งเรื่องแอป<small>ใช้แค่เรื่องนี้ ไม่ส่งต่อให้ใคร และถอนชื่อได้ทุกเมื่อ</small></span></label></div>
<i class="postage" aria-hidden="true"><img src="${phone}" alt="" width="192" height="192"></i></form>${says()}<button type="button" class="btn main wide" data-k="send" data-do="send"${busy ? ' disabled' : ''}>${busy ? 'กำลังส่ง' : 'ลงชื่อ'}</button>`;
  const done = (w: Waiting): string => `<div class="card-back signed"><div class="inked"><small>ลงชื่อไว้แล้ว</small><b>${esc(w.email)}</b><span>${PHONES[w.phone]}${w.beta ? ' · ช่วยลองรุ่นที่ยังไม่เสร็จ' : ''}</span></div><i class="postage" aria-hidden="true"><img src="${phone}" alt="" width="192" height="192"></i></div>
${says()}<div class="row"><button type="button" class="btn" data-k="leave" data-do="leave"${busy ? ' disabled' : ''}>${sure ? 'แน่ใจ ถอนชื่อเลย' : 'ถอนชื่อ'}</button><button type="button" class="btn main" data-k="edit" data-do="edit">แก้ไข</button></div>`;

  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const html = `${head}${loading ? '<p class="none" role="status">กำลังดูว่าลงชื่อไว้หรือยัง</p>' : had ? done(had) : on.closed() ? `<p class="none">${WRONG.closed}</p>` : form()}
<button type="button" class="text wide" data-k="home" data-do="home">${icon('screen')}วิธีเพิ่มไว้ที่หน้าจอโฮม</button><p class="hint small"><a href="${PRIVACY}" target="_blank">ความเป็นส่วนตัว</a></p>`;
    if (html !== was) { was = html; swap(body, html); }
  }
  async function look(): Promise<void> {
    loading = true; trouble = undefined; paint();
    const r = await mine(on.signedIn()); loading = false;
    if (typeof r === 'string') { had = undefined; trouble = r; } else had = r;
    was = ''; paint();
  }
  /** Shows what is wrong and goes to it, instead of asking the server. */
  const stop = (why: Snag, at: string): void => { trouble = why; was = ''; paint(); body.querySelector<HTMLElement>(`[data-k="${at}"]`)?.focus(); };
  async function send(): Promise<void> {
    const to = mailOf(email);
    if (!to) { stop('email', 'email'); return; }
    if (!yes) { stop('yes', 'yes'); return; }
    busy = true; trouble = undefined; paint();
    const no = await sign({ email: to, phone: kind, beta }); busy = false;
    if (no) trouble = no; else { had = { email: to, phone: kind, beta }; on.tell('ลงชื่อแล้ว ถ้ามีแอปเมื่อไหร่จะส่งอีเมลไปบอก'); }
    was = ''; paint();
  }
  async function off(): Promise<void> {
    if (!sure) { sure = true; paint(); return; }
    busy = true; paint();
    const no = await leave(); busy = false; sure = false;
    if (no) trouble = no; else { had = undefined; email = ''; yes = beta = false; trouble = undefined; on.tell('ถอนชื่อแล้ว อีเมลของคุณถูกลบ'); }
    was = ''; paint();
  }
  body.addEventListener('input', (e) => { const f = e.target as HTMLInputElement; if (f.name === 'email') email = f.value; else if (f.name === 'beta') beta = f.checked; else if (f.name === 'yes') yes = f.checked; if (trouble) { trouble = undefined; paint(); } });
  body.addEventListener('submit', (e) => { e.preventDefault(); void send(); });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'), d = b?.dataset; if (!d) return;
    if (isPhone(d.phone)) { kind = d.phone; paint(); }
    else if (d.do === 'send') void send();
    else if (d.do === 'leave') void off();
    else if (d.do === 'edit') { ({ email, phone: kind, beta } = had!); yes = true; had = undefined; paint(); }
    else if (d.do === 'home') { box.hidePopover(); on.home(); }
  });
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') { was = ''; sure = false; void look(); } });
  return { paint };
}
