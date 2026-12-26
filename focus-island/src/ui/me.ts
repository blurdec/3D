import type { Members, Spot, State } from '../account';
import { COLORS, line, NAME_LONG, SPECIES, type Card, type Species } from '../card';
import { companion } from '../pal';
import type { Save } from '../save';
import { daysOf, streak, total } from '../stats';
import type { Me } from '../sync';
import { cardFonts } from './cardfonts';
import { $, esc, icon } from './dom';
import { keep } from './keep';
import { cardSvg, MONTHS, TINTS, type Holder } from './idcard';
import { BACKS, PHOTOS } from './portraits';
import { ago } from '../group';
import { PRIVACY, TERMS } from '../tongue';
import { toast } from './toast';

interface Google { accounts: { id: { initialize(o: { client_id: string; callback(r: { credential: string }): void }): void; renderButton(el: HTMLElement, o: Record<string, unknown>): void } } }
let script: Promise<Google> | undefined;
/** Google's own button. Its script is only fetched once someone opens this window without being signed in. */
const gis = (): Promise<Google> => (script ??= new Promise<Google>((done, fail) => {
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => done((window as unknown as { google: Google }).google); s.onerror = () => { script = undefined; s.remove(); fail(new Error('gsi')); };
  document.head.append(s);
}));
/** Google refuses to open inside the browsers of these apps. */
const inside = /\bLine\/|FBAN|FBAV|Instagram/.exec(navigator.userAgent)?.[0];

const SAYS: Record<State, string> = { guest: '', saved: 'เก็บในบัญชีแล้ว', waiting: 'กำลังเก็บ', offline: 'ยังเก็บไม่ได้ จะลองใหม่เองเมื่อต่อเน็ต', closed: 'หมดเวลาเข้าสู่ระบบ เข้าอีกครั้งเพื่อเก็บต่อ' };

/** The window of the card: signing in, the card itself, changing and sharing it. */
export function setupMe(current: () => Save, account: Members | undefined): () => void {
  const box = $('me'), face = $('me-card'), body = $('me-body');
  let view: 'card' | 'edit' | 'remove' | 'spots' = 'card', spots: Spot[] | 'late' | undefined, draft: { name: string; card: Card } | undefined, was = '', button: HTMLElement | undefined;

  const holder = (user: Me | undefined): Holder => {
    const { log, rounds } = current(), days = daysOf(log), now = Date.now();
    return { name: user?.name ?? 'ชื่อของคุณ', card: user?.card ?? { species: companion(current().pals), month: 0, color: 'pink', sign: '' }, created: user?.created ?? now, rounds, streak: streak(days, now), minutes: total(Object.values(days)).minutes, ...draft };
  };
  const link = (user: Me): string => `${location.origin}/c/${user.slug}`;
  /** Say it when something did not work. Nothing here is worth more than a try again. */
  const attempt = async (b: HTMLButtonElement | undefined, run: () => Promise<void>): Promise<void> => {
    if (b) b.disabled = true;
    try { await run(); } catch (e) { console.error(e); toast('ทำไม่สำเร็จ ลองอีกครั้งเมื่อต่อเน็ตแล้ว'); } finally { if (b) b.disabled = false; }
  };

  function guest(): string {
    if (!account) return '<p class="hint">โหมดทดสอบไม่เชื่อมกับบัญชี</p>';
    return `<h3 class="lead">${account.state === 'closed' ? 'เข้าสู่ระบบอีกครั้ง' : 'เก็บเกาะไว้กับบัญชี'}</h3><p class="note">เปิดเครื่องไหนก็เจอเกาะเดิม แต่งบัตรของตัวเอง และแชร์ให้เพื่อนดูได้</p>
<div id="me-google" class="google"><p class="hint">กำลังโหลด</p></div>${inside ? `<p class="hint">Google ไม่ให้เข้าสู่ระบบในแอป${inside.startsWith('Line') ? ' LINE' : 'นี้'} เปิดหน้านี้ใน Safari หรือ Chrome ก่อน</p>` : ''}
<p class="hint">เก็บชื่อ รอบโฟกัส ชื่อวิชา และเกาะ ไม่เก็บอีเมลหรือรูป <a href="${PRIVACY}" target="_blank">ความเป็นส่วนตัว</a></p>
<p class="hint">ล็อกอินแล้วถือว่ารับ<a href="${TERMS}" target="_blank">ข้อกำหนดการใช้</a></p>`;
  }
  const mine = (user: Me): string => `<div class="row"><button class="btn" type="button" data-do="edit">${icon('pencil')}แต่งบัตร</button></div><div class="row"><button class="btn" type="button" data-do="picture">${icon('save')}บันทึกรูป</button><button class="btn" type="button" data-do="story">${icon('save')}รูป Story</button></div>
<button class="switch" type="button" role="switch" data-do="share" aria-checked="${!!user.slug}"><i class="dot">${icon('link')}</i><span>แชร์ด้วยลิงก์<small>คนที่มีลิงก์เห็นบัตรกับเวลาโฟกัสแต่ละวัน ไม่เห็นวิชาหรืองาน</small></span><i class="flip"></i></button>
${user.slug ? `<div class="row"><button class="btn main" type="button" data-do="send">ส่งลิงก์</button><a class="btn" href="${esc(link(user))}" target="_blank">เปิดดู</a></div>` : ''}
<button class="text wide" type="button" data-do="spots">เครื่องที่ล็อกอินอยู่</button>${user.role ? '<a class="text wide" href="/office">ไปหลังบ้าน</a>' : ''}<div class="foot"><span>${SAYS[account!.state]}</span><button class="text" type="button" data-do="logout">ออกจากระบบ</button><button class="text" type="button" data-do="ask">ลบบัญชี</button></div>`;
  const sure = '<h3 class="lead">ลบบัญชีนี้ไหม</h3><p class="note">ข้อมูลบนเซิร์ฟเวอร์และลิงก์บัตรจะหายถาวร เกาะในเครื่องนี้ยังอยู่</p><div class="row"><button class="btn" type="button" data-do="back">ไม่ลบ</button><button class="btn danger" type="button" data-do="remove">ลบบัญชี</button></div>';
  /** Where the account is open, so a phone that is lost or lent can be signed out from here. */
  function places(): string {
    const back = `<button class="text back" type="button" data-do="back">${icon('left')}<span>บัตรของฉัน</span></button><h3 class="lead" tabindex="-1">เครื่องที่ล็อกอินอยู่</h3>`;
    if (!spots) return `${back}<p class="none">กำลังโหลด</p>`;
    if (spots === 'late') return `${back}<p class="none">โหลดไม่ได้ ลองอีกครั้งเมื่อต่อเน็ตแล้ว</p><button class="btn wide" type="button" data-do="spots">ลองอีกครั้ง</button>`;
    const now = Date.now(), others = spots.length - 1;
    return `${back}<ul class="spots">${spots.map((s) => `<li>${icon('screen')}<span>${esc(s.kind && !s.kind.startsWith('?') ? s.kind : 'ไม่รู้ชนิดเครื่อง')}<small>${s.here ? 'เครื่องนี้' : s.seen ? `ใช้ล่าสุด ${ago(s.seen, now)}` : 'ไม่ได้ใช้มาสักพัก'}</small></span>${s.here ? '' : `<button class="btn small" type="button" data-do="end" data-id="${esc(s.id)}">ให้ออก</button>`}</li>`).join('')}</ul>
${others > 1 ? `<button class="btn wide" type="button" data-do="end">ให้ออกทั้ง ${others} เครื่อง</button>` : ''}<p class="hint">${others ? 'เครื่องที่ถูกให้ออกยังมีเกาะเก็บอยู่ในเครื่องนั้น แต่จะไม่ได้รับและไม่ส่งข้อมูลกับบัญชีอีก' : 'ตอนนี้มีแค่เครื่องนี้'}</p>`;
  }
  async function look(): Promise<void> {
    spots = undefined; go('spots');
    try { spots = await account!.spots(); } catch (e) { console.error(e); spots = 'late'; }
    if (view === 'spots') { was = ''; paint(); }
  }
  function edit({ name, card }: { name: string; card: Card }): string {
    const kinds = (Object.keys(SPECIES) as Species[]).map((k) => `<label><input type="radio" name="species" value="${k}"${k === card.species ? ' checked' : ''}><img src="${PHOTOS[k]}" alt="" width="138" height="138" style="background:${BACKS[k]}"><span class="sr">${SPECIES[k]}</span></label>`);
    const tints = COLORS.map((c) => `<label style="--c:${TINTS[c].hot}"><input type="radio" name="color" value="${c}"${c === card.color ? ' checked' : ''}><span class="sr">สี${TINTS[c].name}</span></label>`);
    return `<form id="me-form" class="form"><label class="field">ชื่อบนบัตร<input name="name" maxlength="40" autocomplete="nickname" value="${esc(name)}"></label>
<fieldset class="kinds"><legend>ชนิด</legend>${kinds.join('')}</fieldset><fieldset class="tints"><legend>สี</legend>${tints.join('')}</fieldset>
<div class="pair"><label class="field">เดือนเกิด<select name="month"><option value="0">ไม่บอก</option>${MONTHS.map((m, i) => `<option value="${i + 1}"${card.month === i + 1 ? ' selected' : ''}>${m}</option>`).join('')}</select></label>
<label class="field">ลายเซ็น<input name="sign" maxlength="40" autocomplete="off" placeholder="เหมือนชื่อ" value="${esc(card.sign)}"></label></div>
<div class="row"><button class="btn" type="button" data-do="back">ยกเลิก</button><button class="btn main" type="submit">บันทึก</button></div></form>`;
  }

  async function google(): Promise<void> {
    const at = $('me-google');
    if (button) { at.replaceChildren(button); return; }
    const say = (text: string): void => { if (at.isConnected) at.innerHTML = `<p class="hint">${text}</p>`; };
    try {
      const id = await account!.google();
      if (!id) { say('ระบบล็อกอินกำลังจะเปิด ตอนนี้เกาะเก็บในเครื่องนี้ตามปกติ'); return; }
      const g = await gis(), made = document.createElement('div');
      if (!at.isConnected) return;
      g.accounts.id.initialize({ client_id: id, callback: ({ credential }) => void account!.login(credential).then(() => toast(`สวัสดี ${account!.user!.name} เกาะของคุณเก็บในบัญชีแล้ว`), (e: unknown) => { console.error(e); toast('เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง'); }) });
      at.replaceChildren(made);
      g.accounts.id.renderButton(made, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: document.documentElement.lang, width: Math.min(320, at.clientWidth) });
      button = made;
    } catch { say('ต่อกับ Google ไม่ได้ ลองเปิดหน้าต่างนี้อีกครั้ง'); }
  }

  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const user = account?.state === 'closed' ? undefined : account?.user;
    if (!user) { view = 'card'; draft = undefined; }
    const art = cardSvg(holder(account?.user));
    if (face.dataset.was !== art) { face.innerHTML = art; face.dataset.was = art; }
    // The form is drawn once, so typing in it is never interrupted.
    const html = !user ? guest() : view === 'edit' ? 'edit' : view === 'remove' ? sure : view === 'spots' ? places() : mine(user);
    if (html === was) return;
    was = html;
    body.innerHTML = view === 'edit' && user ? edit(draft ?? user) : html;
    if (!user && account) void google();
  }
  const read = (form: HTMLFormElement): { name: string; card: Card } => {
    const f = new FormData(form), text = (k: string): string => line(f.get(k), NAME_LONG);
    return { name: text('name') || account!.user!.name, card: { species: f.get('species') as Species, color: f.get('color') as Card['color'], month: Number(f.get('month')), sign: text('sign') } };
  };
  const go = (v: typeof view): void => { view = v; draft = undefined; was = ''; paint(); };

  body.addEventListener('input', () => { const form = document.getElementById('me-form') as HTMLFormElement | null; if (form) { draft = read(form); paint(); } });
  body.addEventListener('submit', (e) => { e.preventDefault(); const form = e.target as HTMLFormElement, { name, card } = read(form); void attempt(form.querySelector<HTMLButtonElement>('[type=submit]')!, async () => { await account!.edit(name, card); go('card'); }); });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-do]'), user = account?.user;
    if (!b || !user) return;
    const act: Record<string, () => void> = {
      edit: () => go('edit'), back: () => go('card'), ask: () => go('remove'), spots: () => void look(),
      end: () => void attempt(b, async () => { await account!.end(b.dataset.id); toast('ให้ออกจากระบบแล้ว'); await look(); }),
      share: () => void attempt(b, async () => { await account!.share(!user.slug); }),
      send: () => void attempt(b, () => send(user)),
      picture: () => void attempt(b, () => save(false)), story: () => void attempt(b, () => save(true)),
      logout: () => void attempt(b, async () => { if (await account!.logout()) { button = undefined; toast('ออกจากระบบแล้ว'); } else toast('รอบล่าสุดยังไม่ได้เก็บในบัญชี ต่อเน็ตแล้วออกอีกครั้ง'); }),
      remove: () => void attempt(b, async () => { await account!.remove(); button = undefined; toast('ลบบัญชีแล้ว เกาะยังอยู่ในเครื่องนี้'); }),
    };
    act[b.dataset.do!]?.();
  });

  const dropped = (e: unknown): boolean => e instanceof DOMException && e.name === 'AbortError';
  async function send(user: Me): Promise<void> {
    const url = link(user);
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: `บัตรชาวเกาะของ ${user.name}`, url }); return; } catch (e) { if (dropped(e)) return; } }
    await navigator.clipboard.writeText(url);
    toast('คัดลอกลิงก์แล้ว');
  }
  async function save(story: boolean): Promise<void> {
    const { picture } = await import('./picture');
    await keep(await picture(holder(account!.user), story), story ? 'focus-island-story.png' : 'focus-island-card.png');
  }

  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') paint(); else { view = 'card'; draft = undefined; was = ''; } });
  void cardFonts();
  paint();
  return paint;
}
