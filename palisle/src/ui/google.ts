import { emailForm } from './email';
import type { Members } from '../account';
import { esc } from './dom';
import { toast } from './toast';

interface CalendarOAuth {
  initTokenClient(o: { client_id: string; scope: string; callback(token: { access_token?: string }): void; error_callback(): void }): { requestAccessToken(): void };
}
interface Google { accounts: { oauth2?: CalendarOAuth; id: { initialize(o: { client_id: string; callback(r: { credential: string }): void }): void; renderButton(el: HTMLElement, o: Record<string, unknown>): void } } }
let script: Promise<Google> | undefined, ready = false;
/** Google's own button. Its script is only fetched once someone is about to sign in. */
export const gis = (): Promise<Google> => (script ??= new Promise<Google>((done, fail) => {
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => { const g = (window as unknown as { google?: Google }).google; if (g) done(g); else s.onerror!(new Event('error')); };
  s.onerror = () => { script = undefined; s.remove(); fail(new Error('gsi')); };
  document.head.append(s);
}));
/** Google refuses to open inside the browsers of these apps. */
const ua = navigator.userAgent;
const line = /\bLine\//i.test(ua);
const inside = line || /FBAN|FBAV|Instagram/i.test(ua);
export const INSIDE = inside ? '<p class="hint">เปิดหน้านี้ใน Safari หรือ Chrome เพื่อเข้าสู่ระบบด้วย Google</p>' : '';

/** LINE supports a handoff link. Android can try Chrome, and any browser can show the address to copy. */
function wayOut(at: HTMLElement): void {
  const here = new URL(location.href);
  here.searchParams.delete('openExternalBrowser');
  // The game consumes its one-time navigation parameter on arrival. Restore sign-in for the new browser.
  if (here.pathname === '/play' && !here.searchParams.has('open')) here.searchParams.set('open', 'me');
  const address = here.href;
  let to = '';
  if (line) {
    here.searchParams.set('openExternalBrowser', '1');
    to = here.href;
  } else if (/Android/i.test(ua) && here.protocol === 'https:') {
    to = `intent://${here.host}${here.pathname}${here.search}#Intent;scheme=https;package=com.android.chrome;end`;
  }
  at.innerHTML = `${INSIDE}<div class="row">${to ? `<a class="btn main" href="${esc(to)}">เปิดในเบราว์เซอร์</a>` : ''}<button type="button" class="btn" data-copy-link>คัดลอกลิงก์</button></div>
<p class="hint">ถ้าไม่เปิด ให้กดปุ่มเมนู ••• ของแอป แล้วเลือกเปิดในเบราว์เซอร์ เกาะที่เล่นในแอปนี้จะอยู่ในแอปนี้เท่านั้น</p>
<label class="browser-link" hidden>ลิงก์สำหรับเปิดในเบราว์เซอร์<input type="url" readonly value="${esc(address)}"></label>`;
  at.querySelector<HTMLButtonElement>('[data-copy-link]')!.onclick = async () => {
    try {
      if (!navigator.clipboard) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(address);
      toast('คัดลอกลิงก์แล้ว');
    } catch {
      const field = at.querySelector<HTMLInputElement>('input')!;
      field.closest('label')!.hidden = false;
      field.focus();
      field.select();
    }
  };
}

/** Who wants to know that someone came in. The button that was drawn last does. */
let entered: (() => void) | undefined;
/** Draws the button in this place, or says there why it cannot be. */
export async function googleButton(account: Members, at: HTMLElement, then?: () => void): Promise<void> {
  const say = (text: string): void => { if (at.isConnected) at.innerHTML = `<p class="hint">${text}</p>`; };
  if (inside) wayOut(at);
  void emailForm(account, at, then);
  try {
    const id = await account.google();
    if (!at.isConnected) return;
    // The cookie was still good, so there is nothing left to do.
    if (account.user && account.state !== 'closed') { then?.(); return; }
    if (inside) return;
    if (!id) { say('ระบบล็อกอินกำลังจะเปิด ตอนนี้เกาะเก็บในเครื่องนี้ตามปกติ'); return; }
    const g = await gis(), made = document.createElement('div');
    if (!at.isConnected) return;
    entered = then;
    if (!ready) {
      g.accounts.id.initialize({ client_id: id, callback: ({ credential }) => void account.login(credential).then(() => { toast(`สวัสดี ${account.user!.name} เกาะของคุณเก็บในบัญชีแล้ว`); entered?.(); }, (e: unknown) => { console.error(e); toast('เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง'); }) });
      ready = true;
    }
    at.replaceChildren(made);
    g.accounts.id.renderButton(made, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: document.documentElement.lang, width: Math.min(320, at.clientWidth) });
  } catch { if (!inside) say('ต่อกับ Google ไม่ได้ ลองเปิดหน้าต่างนี้อีกครั้ง'); }
}
