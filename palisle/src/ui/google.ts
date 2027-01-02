import { KEY } from '../save';
import { emailForm } from './email';
import type { Members } from '../account';
import { toast } from './toast';

interface OAuth {
  revoke(token: string): void;
  initTokenClient(o: { client_id: string; scope: string; include_granted_scopes?: boolean; callback(token: { access_token?: string; error?: string; scope?: string }): void; error_callback(e?: { type?: string }): void }): { requestAccessToken(): void };
}
interface Google { accounts: { oauth2?: OAuth; id: { initialize(o: { client_id: string; callback(r: { credential: string }): void }): void; renderButton(el: HTMLElement, o: Record<string, unknown>): void } } }
let script: Promise<Google> | undefined, ready = false;
/** Google's own button. Its script is only fetched once someone is about to sign in. */
export const gis = (): Promise<Google> => (script ??= new Promise<Google>((done, fail) => {
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => { const g = (window as unknown as { google?: Google }).google; if (g) done(g); else s.onerror!(new Event('error')); };
  s.onerror = () => { script = undefined; s.remove(); fail(new Error('gsi')); };
  document.head.append(s);
}));
/** Leave to read one thing of theirs, for an hour and only in this page. Call it from a tap. Fails with the reason: 'again' when Google took so long to load that the browser wants another tap. */
export async function leave(client: string, scope: string, asking: () => void): Promise<string> {
  const loaded = !!(window as unknown as { google?: Google }).google, oauth = (await gis()).accounts.oauth2;
  if (!oauth) throw new Error('no oauth2');
  if (!loaded && !navigator.userActivation?.isActive) throw new Error('again');
  asking();
  return new Promise((done, fail) => {
    const no = (why: string): void => fail(new Error(why));
    try {
      oauth.initTokenClient({
        client_id: client, scope, include_granted_scopes: false, error_callback: (e) => no(e?.type ?? 'unknown'),
        // Google lets people leave the box empty and still go on.
        callback: (t) => { if (!t.access_token) no(t.error ?? 'no token'); else if (t.scope !== undefined && !t.scope.split(' ').includes(scope)) no('access_denied'); else done(t.access_token); },
      }).requestAccessToken();
    } catch { no('request'); }
  });
}
export const giveBack = (token: string): void => (window as unknown as { google?: Google }).google?.accounts.oauth2?.revoke(token);
/** Google refuses to open inside the browsers of these apps. */
const inside = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|musical_ly|BytedanceWebview|MicroMessenger/.exec(navigator.userAgent)?.[0];
/** Where a friend's code waits for whoever has not signed in yet. */
export const WAITS = `${KEY}:invited`;
export const INSIDE = inside ? `<p class="hint">Google ไม่ให้เข้าสู่ระบบในแอป${inside.startsWith('Line') ? ' LINE' : 'นี้'} เปิดหน้านี้ใน Safari หรือ Chrome ก่อน</p>` : '';

/** Buttons that take this page to the phone's own browser. LINE and Android can be asked; on an iPhone the others only have their menu. */
export function wayOut(at: HTMLElement): void {
  const line = inside!.startsWith('Line'), android = /Android/.test(navigator.userAgent), here = new URL(location.href);
  if (line) here.searchParams.set('openExternalBrowser', '1');
  // The code of whoever invited them has already left the address, and the other browser knows nothing of this one.
  try { const code = localStorage.getItem(WAITS); if (code) here.searchParams.set('friend', code); } catch { /* the code is on screen to be typed */ }
  const to = line ? here.href : android ? `intent://${here.host}${here.pathname}${here.search}#Intent;scheme=https;package=com.android.chrome;end` : '';
  at.innerHTML = `${INSIDE}<div class="row">${to ? `<a class="btn main" href="${to.replace(/"/g, '%22')}">เปิดในเบราว์เซอร์</a>` : ''}<button type="button" class="btn" data-copy-link>คัดลอกลิงก์</button></div>
<p class="hint">ถ้าไม่เปิด ให้กดปุ่มเมนู ••• ของแอป แล้วเลือกเปิดในเบราว์เซอร์ เกาะที่เล่นในแอปนี้จะอยู่ในแอปนี้เท่านั้น</p>`;
  const copy = at.querySelector<HTMLButtonElement>('[data-copy-link]')!;
  copy.onclick = () => void (navigator.clipboard?.writeText(here.href) ?? Promise.reject()).then(() => toast('คัดลอกลิงก์แล้ว'), () => toast(here.href));
}

/** Who wants to know that someone came in. The button that was drawn last does. */
let entered: (() => void) | undefined;
/** Draws the button in this place, or says there why it cannot be. */
export async function googleButton(account: Members, at: HTMLElement, then?: () => void): Promise<void> {
  const say = (text: string): void => { if (at.isConnected) at.innerHTML = `<p class="hint">${text}</p>`; };
  try {
    const id = await account.google();
    if (!at.isConnected) return;
    void emailForm(account, at, then);
    // The cookie was still good, so there is nothing left to do.
    if (account.user && account.state !== 'closed') { then?.(); return; }
    if (inside) { wayOut(at); return; }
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
  } catch { say('ต่อกับ Google ไม่ได้ ลองเปิดหน้าต่างนี้อีกครั้ง'); }
}
