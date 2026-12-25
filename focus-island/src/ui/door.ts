import type { Members } from '../account';
import { english, PRIVACY, speak, TERMS, THAI } from '../tongue';
import { $, beside, icon } from './dom';
import { googleButton, INSIDE } from './google';
import alarmIcon from './icons/alarm.webp';
import friendsIcon from './icons/friends.webp';
import houseIcon from './icons/shovel.webp';
import { PHOTOS } from './portraits';

interface Hands {
  account: Members;
  /** Keep the island in this part of the screen. */
  within(box: { x: number; y: number; width: number; height: number } | undefined): void;
  /** Through the door: as a guest, or signed in. */
  enter(guest: boolean): void;
}
export interface Door { readonly on: boolean; open(): void; fit(): void }
const WHAT: readonly (readonly [picture: string, name: string])[] = [[alarmIcon, 'จับเวลาแบบสบายๆ'], [houseIcon, 'ครบรอบ เกาะก็โต'], [friendsIcon, 'ชวนเพื่อนมาเที่ยว']];
const GAINS = ['เกาะไม่หาย แม้เปลี่ยนเครื่องหรือล้างเบราว์เซอร์', 'เปิดเครื่องไหนก็เจอเกาะเดิม', 'เพิ่มเพื่อนและไปเที่ยวเกาะกันได้', 'แต่งบัตรชาวเกาะและแชร์เป็นลิงก์ได้'];

/** The page at the door, for someone who is not signed in and has not begun. The real island is behind it. */
export function setupDoor(h: Hands): Door {
  const page = $('door'), body = $('door-body'); let on = false, open = true;
  const guide = `<img class="guide" src="${PHOTOS.cat}" alt="" width="552" height="624">`;
  const hello = (): string => `${guide}<button type="button" class="text tongue" data-tongue lang="${english ? 'th' : 'en'}">${english ? THAI : 'English'}</button>
<div class="saying"><h2 id="door-title" tabindex="-1">เกาะเล็ก ๆ ที่เติบโตไปพร้อมกับความตั้งใจของคุณ</h2><p class="lure">มาอ่านหนังสือ ทำงาน และสร้างโลกใบเล็กไปกับเพื่อนตัวจิ๋วของคุณ</p>
<ul class="lures">${WHAT.map(([src, name]) => `<li><img src="${src}" alt="" width="192" height="192">${name}</li>`).join('')}</ul></div>
<div class="ways"><button type="button" class="btn main" data-to="new">เริ่มสร้างเกาะของคุณ</button>${open ? '<button type="button" class="btn" data-to="back">เข้าสู่ระบบ</button>' : ''}<button type="button" class="btn${open ? '' : ' whole'}" data-guest>ลองเล่นก่อน</button></div>`;
  const signin = (fresh: boolean): string => `${guide}<div class="saying"><button type="button" class="text back" data-to="hello">${icon('left')}<span>ย้อนกลับ</span></button><h2 id="door-title" tabindex="-1">${fresh ? 'เก็บเกาะของคุณไว้กับบัญชี' : 'ยินดีต้อนรับกลับเกาะ'}</h2><p class="lure">${fresh ? 'ใช้บัญชี Google ครั้งเดียวก็พร้อม ไม่ต้องตั้งรหัสผ่านใหม่' : 'เข้าด้วยบัญชี Google เดิม แล้วเกาะจะกลับมาครบ'}</p>
${fresh ? `<ul class="gains">${GAINS.map((g) => `<li>${icon('check')}${g}</li>`).join('')}</ul>` : ''}<div id="door-google" class="google"><p class="hint">กำลังโหลด</p></div>${INSIDE}
<p class="hint">เก็บชื่อ รอบโฟกัส ชื่อวิชา และเกาะ ไม่เก็บอีเมลหรือรูป <a href="${PRIVACY}" target="_blank">ความเป็นส่วนตัว</a> · <a href="${TERMS}" target="_blank">ข้อกำหนดการใช้</a></p></div>
<div class="ways"><button type="button" class="btn whole" data-guest>${fresh ? 'ยังไม่สมัคร ลองเล่นก่อน' : 'เริ่มเกาะใหม่โดยไม่สมัคร'}</button><p class="hint">เล่นแบบไม่สมัคร เกาะจะอยู่ในเครื่องนี้เท่านั้น สมัครทีหลังได้ ของทุกอย่างย้ายตามไปครบ</p></div>`;

  function show(to: 'hello' | 'new' | 'back'): void {
    body.innerHTML = to === 'hello' ? hello() : signin(to === 'new'); body.dataset.page = to; page.scrollTop = 0; fit();
    $('door-title').focus({ preventScroll: true });
    if (to !== 'hello') void googleButton(h.account, $('door-google'), () => leave(false));
  }
  function fit(): void {
    if (!on) return;
    h.within(beside(page));
  }
  function leave(guest: boolean): void {
    if (!on) return;
    on = false; page.hidden = true; document.body.classList.remove('at-door'); h.within(undefined); h.enter(guest);
  }
  body.addEventListener('click', (e) => {
    const d = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset; if (!d) return;
    if ('tongue' in d) speak(english ? 'th' : 'en');
    else if ('guest' in d) leave(true);
    // Where signing in is closed there is only one way in.
    else if (d.to === 'new' && !open) leave(true);
    else if (d.to) show(d.to as 'hello');
  });
  addEventListener('resize', () => requestAnimationFrame(fit));
  return {
    get on() { return on; }, fit,
    open() {
      if (on) return;
      on = true; page.hidden = false; document.body.classList.add('at-door'); show('hello');
      // The server knows whether signing in works at all, and may still know this browser.
      void h.account.google().then((id) => { if (!on) return; if (h.account.user) { leave(false); return; } if (!id && open) { open = false; if (body.dataset.page === 'hello') show('hello'); } }, () => { /* no way to tell without a connection: the button says so */ });
    },
  };
}
