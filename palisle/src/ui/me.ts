import type { Members, Spot, State } from '../account';
import { COLORS, HIDES, line, LOOKS, NAME_LONG, POSES, SPECIES, type Card, type Hide, type Look, type Pose, type Species } from '../card';
import { rename, TOWN_NAME, townName } from '../decor';
import type { Save } from '../save';
import type { Me } from '../sync';
import type { Outfit } from '../wardrobe';
import { avatar, bare } from './avatar';
import { cardFonts, inline } from './cardfonts';
import { $, esc, icon } from './dom';
import { googleButton, INSIDE } from './google';
import { keep } from './keep';
import { dropHere, here, holderOf, keepHere, untouched, whose } from './holder';
import { cardSvg, LOOK_COLORS, LOOK_NAMES, MONTHS, TINTS, type Holder } from './idcard';
import { BACKS, photoOf, PHOTOS } from './portraits';
import { ago } from '../group';
import { PRIVACY, TERMS } from '../tongue';
import { POSE_NAMES } from './studio';
import { RATES } from '../economy';
import { toast } from './toast';

const SAYS: Record<State, string> = { guest: '', saved: 'เก็บในบัญชีแล้ว', waiting: 'กำลังเก็บ', offline: 'ยังเก็บไม่ได้ จะลองใหม่เองเมื่อต่อเน็ต', closed: 'หมดเวลาเข้าสู่ระบบ เข้าอีกครั้งเพื่อเก็บต่อ' };

const HIDE_NAMES: Record<Hide, readonly [string, string]> = { time: ['เวลาและจำนวนรอบ', 'หน้าลิงก์จะไม่มีเวลาแต่ละวันด้วย'], stamps: ['ตราที่ได้', 'จากพาสปอร์ต'], joined: ['วันที่มาอยู่เกาะ', ''], code: ['รหัสเพื่อน', 'คนที่เห็นบัตรขอเป็นเพื่อนได้'] };
type Draft = { name: string; card: Card; town: string };
export interface MeHands { /** Codes can be used now. */ codes(): boolean; save(): Save; things(next: Save['things']): void; story(): void; /** How friends find this person, when that is known. */ known(): { handle?: string; code?: string }; /** What an animal wears, where there is 3D to show it. */ wears(who: Species): Outfit }
/** The window of the card: signing in, the card itself, changing and sharing it. */
export function setupMe({ save: current, things, story, known, codes, wears }: MeHands, account: Members | undefined): () => void {
  const box = $('me'), face = $('me-card'), body = $('me-body'), town = $('me-town');
  const sheet = box.querySelector<HTMLElement>(':scope > .body')!;
  let naming = false, view: 'card' | 'edit' | 'remove' | 'spots' = 'card', spots: Spot[] | 'late' | undefined, draft: Draft | undefined, was = '', shot: { of: string; src: string } | undefined, taking = '';

  const mineNow = (user = account?.user): { name: string; card: Card; created: number } => whose(current(), user);
  const holder = (): Holder => {
    const h = holderOf(current(), { ...mineNow(), ...known(), ...(draft && { name: draft.name, card: draft.card }) });
    return draft?.town ? { ...h, town: draft.town } : h;
  };
  const link = (user: Me): string => `${location.origin}/c/${user.slug}`;
  /** Say it when something did not work. Nothing here is worth more than a try again. */
  const attempt = async (b: HTMLButtonElement | undefined, run: () => Promise<void>): Promise<void> => {
    if (b) b.disabled = true;
    try { await run(); } catch (e) { console.error(e); toast('ทำไม่สำเร็จ ลองอีกครั้งเมื่อต่อเน็ตแล้ว'); } finally { if (b) b.disabled = false; }
  };

  const tools = `<div class="row"><button class="btn" type="button" data-do="edit">${icon('pencil')}แต่งบัตร</button><button class="btn" type="button" data-do="picture">${icon('save')}บันทึกรูป</button></div><button class="btn main wide" type="button" data-do="story">${icon('camera')}ทำรูป Story</button>`;
  function guest(): string {
    if (!account) return `${tools}<p class="hint">โหมดทดสอบไม่เชื่อมกับบัญชี</p>`;
    return `${tools}<h3 class="lead">${account.state === 'closed' ? 'เข้าสู่ระบบอีกครั้ง' : 'กำลังเล่นแบบผู้เยี่ยมชม'}</h3><p class="note">เข้าสู่ระบบเพื่อเก็บความคืบหน้าและเล่นต่อบนอุปกรณ์อื่น</p>${account.state === 'closed' ? '' : `<p class="note">สมัครครั้งแรกรับ ${RATES.hello} เปลือกหอย แตะรับได้ในกล่องแจ้งเตือน</p>`}
<div id="me-google" class="google"><p class="hint">กำลังโหลด</p></div>${INSIDE}
<p class="hint">เก็บชื่อ รอบโฟกัส ชื่อวิชา และเกาะ ไม่เก็บอีเมลหรือรูป <a href="${PRIVACY}" target="_blank">ความเป็นส่วนตัว</a></p>
<p class="hint">ล็อกอินแล้วถือว่ารับ<a href="${TERMS}" target="_blank">ข้อกำหนดการใช้</a></p>`;
  }
  const mine = (user: Me): string => `${user.earlyIslander ? '<p class="early-islander"><b>Early Islander</b><small>ที่ระลึกผู้เล่นสองเดือนแรก</small></p>' : ''}${tools}
<button class="switch" type="button" role="switch" data-do="share" aria-checked="${!!user.slug}"><i class="dot">${icon('link')}</i><span>แชร์ด้วยลิงก์<small>คนที่มีลิงก์เห็นเท่าที่คุณเปิดไว้บนบัตร ไม่เห็นวิชาหรืองาน</small></span><i class="flip"></i></button>
${user.slug ? `<div class="row"><button class="btn main" type="button" data-do="send">ส่งลิงก์</button><a class="btn" href="${esc(link(user))}" target="_blank">เปิดดู</a></div><button class="switch" type="button" role="switch" data-do="show" aria-checked="${!!user.shown}"><i class="dot">${icon('people')}</i><span>ขึ้นหน้าเกาะน่าแวะ<small>ทุกคนเปิดเจอบัตรนี้จากหน้าเว็บได้ ปิดได้ทุกเมื่อ</small></span><i class="flip"></i></button>` : ''}
<button class="btn wide" type="button" data-club="${codes() ? 'gifts' : 'day'}">${codes() ? 'โค้ดของขวัญและ Shell Club' : 'Shell Club'}</button><button class="text wide" type="button" data-do="spots">เครื่องที่ล็อกอินอยู่</button>${user.role ? '<a class="text wide" href="/office">ไปหลังบ้าน</a>' : ''}<div class="foot"><span role="status">${SAYS[account!.state]}</span><button class="text" type="button" data-do="sync">ซิงก์ตอนนี้</button><button class="text" type="button" data-do="logout">ออกจากระบบ</button><button class="text" type="button" data-do="ask">ลบบัญชี</button></div>`;
  const sure = '<h3 class="lead">ลบบัญชีนี้ไหม</h3><p class="note">ข้อมูลบนเซิร์ฟเวอร์และลิงก์บัตรจะหายถาวร เกาะในเครื่องนี้ยังอยู่</p><div class="row"><button class="btn" type="button" data-do="back">ไม่ลบ</button><button class="btn danger" type="button" data-do="remove">ลบบัญชี</button></div>';
  /** Where the account is open, so a phone that is lost or lent can be signed out from here. */
  function places(): string {
    const back = `<button class="text back" type="button" data-do="back">${icon('paw')}<span>บัตรของฉัน</span></button><h3 class="lead" tabindex="-1">เครื่องที่ล็อกอินอยู่</h3>`;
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
  function edit({ name, card, town }: Draft): string {
    const kinds = (Object.keys(SPECIES) as Species[]).map((k) => `<label><input type="radio" name="species" value="${k}"${k === card.species ? ' checked' : ''}><img src="${PHOTOS[k]}" alt="" width="138" height="138" style="background:${BACKS[k]}"><span class="sr">${SPECIES[k]}</span></label>`);
    const looks = LOOKS.map((look) => {
      const tone = TINTS[LOOK_COLORS[look]];
      return `<label class="card-choice" data-look="${look}" style="--sample:${tone.soft};--sample-ink:${tone.ink}"><input type="radio" name="look" value="${look}"${look === card.look ? ' checked' : ''}><span class="card-choice-body"><i aria-hidden="true"></i><span>${LOOK_NAMES[look]}</span></span></label>`;
    });
    const poses = POSES.map((k) => `<label><input type="radio" name="pose" value="${k}"${k === card.pose ? ' checked' : ''}><img data-pose="${k}" src="${photoOf(card.species, k)}" alt="" width="96" height="96" style="background:${BACKS[card.species]}"><span>${POSE_NAMES[k]}</span></label>`);
    const tints = COLORS.map((c) => `<label style="--c:${TINTS[c].hot}"><input type="radio" name="color" value="${c}"${c === card.color ? ' checked' : ''}><span class="sr">สี${TINTS[c].name}</span></label>`);
    const shows = HIDES.map((k) => `<label class="showit"><input type="checkbox" name="show" value="${k}"${card.hide.includes(k) ? '' : ' checked'}><i>${icon('check')}</i><span>${HIDE_NAMES[k][0]}${HIDE_NAMES[k][1] ? `<small>${HIDE_NAMES[k][1]}</small>` : ''}</span></label>`);
    return `<form id="me-form" class="form"><fieldset class="card-looks"><legend>แบบบัตร</legend><div class="card-choices">${looks.join('')}</div></fieldset>
<div class="pair"><label class="field">ชื่อเกาะ<input name="town" maxlength="${TOWN_NAME}" autocomplete="off" placeholder="ตั้งชื่อเกาะ" value="${esc(town)}"></label><label class="field">ชื่อบนบัตร<input name="name" maxlength="40" autocomplete="nickname" value="${esc(name)}"></label></div>
<fieldset class="kinds"><legend>ชนิด</legend>${kinds.join('')}</fieldset><fieldset class="poses"><legend>ท่าทาง</legend>${poses.join('')}</fieldset><fieldset class="tints"><legend>สี</legend>${tints.join('')}</fieldset>
<div class="pair"><label class="field">เดือนเกิด<select name="month"><option value="0">ไม่บอก</option>${MONTHS.map((m, i) => `<option value="${i + 1}"${card.month === i + 1 ? ' selected' : ''}>${m}</option>`).join('')}</select></label>
<label class="field">ลายเซ็น<input name="sign" maxlength="40" autocomplete="off" placeholder="เหมือนชื่อ" value="${esc(card.sign)}"></label></div>
<fieldset class="ticks"><legend>แสดงบนบัตร</legend>${shows.join('')}</fieldset>
<div class="row"><button class="btn" type="button" data-do="back">ยกเลิก</button><button class="btn main" type="submit">บันทึก</button></div></form>`;
  }

  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const user = account?.state === 'closed' ? undefined : account?.user, kept = user && here();
    // A card that was dressed before there was an account goes along, unless the account has one of its own.
    if (kept) { dropHere(); if (untouched(user.card)) void account!.edit(kept.name || user.name, kept.card).then(paint, (e: unknown) => { console.error(e); keepHere(kept.name, kept.card); }); }
    if (!user && view !== 'edit') { view = 'card'; draft = undefined; }
    box.classList.toggle('dressing', view === 'edit');
    const h = holder(), dress = wears(h.card.species), look = `${h.card.species} ${h.card.pose} ${JSON.stringify(dress)}`, art = cardSvg(h, shot?.of === look ? shot.src : undefined);
    if (!bare(dress) && shot?.of !== look && taking !== look) { taking = look; void avatar(h.card.species, h.card.pose, dress).then((src) => { if (taking === look) { taking = ''; shot = { of: look, src }; paint(); } }); }
    if (face.dataset.was !== art) { face.innerHTML = art; face.dataset.was = art; }
    paintTown();
    // The form is drawn once, so typing in it is never interrupted.
    const html = view === 'edit' ? 'edit' : !user ? guest() : view === 'remove' ? sure : view === 'spots' ? places() : mine(user);
    if (html === was) return;
    was = html;
    body.innerHTML = view === 'edit' ? edit(draft ?? { ...mineNow(user), town: townName(current().things) }) : html;
    if (!user && account && view !== 'edit') void googleButton(account, $('me-google'));
  }
  /** The name of the island, right below the card. Without one the field is open already. */
  function paintTown(): void {
    const name = townName(current().things), open = naming || !name, html = view !== 'card' ? '' : open
      ? `<form class="town-name"><label class="field">${name ? 'ชื่อเกาะ' : 'เกาะนี้ยังไม่มีชื่อ'}<input name="town" maxlength="${TOWN_NAME}" autocomplete="off" enterkeyhint="done" placeholder="พิมพ์ชื่อเกาะ" value="${esc(name)}"></label><button class="btn main" type="submit">${name ? 'บันทึก' : 'ตั้งชื่อ'}</button></form>`
      : `<div class="town-name"><p>ชื่อเกาะ<b>${esc(name)}</b></p><button class="btn small" type="button">${icon('pencil')}เปลี่ยนชื่อ</button></div>`;
    if (town.dataset.was !== html) { town.innerHTML = html; town.dataset.was = html; }
  }
  town.addEventListener('click', (e) => { if (!(e.target as Element).closest('button[type=button]')) return; naming = true; paintTown(); town.querySelector('input')?.select(); });
  town.addEventListener('submit', (e) => { e.preventDefault();
    const name = line(new FormData(e.target as HTMLFormElement).get('town'), TOWN_NAME).slice(0, TOWN_NAME), old = townName(current().things);
    if (!name && !old) { town.querySelector('input')!.focus(); return; }
    naming = false; if (name !== old) things(rename(current().things, name, Date.now()));
    paint(); town.querySelector<HTMLElement>('button')?.focus();
    if (name !== old) toast(name ? `เกาะนี้ชื่อ ${name} แล้ว` : 'เอาชื่อเกาะออกแล้ว');
  });
  const read = (form: HTMLFormElement): Draft => {
    const f = new FormData(form), text = (k: string): string => line(f.get(k), NAME_LONG), shown = f.getAll('show');
    return { name: text('name') || mineNow().name, town: line(f.get('town'), TOWN_NAME).slice(0, TOWN_NAME), card: { species: f.get('species') as Species, color: f.get('color') as Card['color'], month: Number(f.get('month')), sign: text('sign'), look: f.get('look') as Look, pose: f.get('pose') as Pose, hide: HIDES.filter((k) => !shown.includes(k)) } };
  };
  const go = (v: typeof view): void => {
    view = v; draft = undefined; was = ''; paint();
    sheet.scrollTop = 0;
    if (v === 'edit') body.querySelector<HTMLInputElement>('input[name=look]:checked')?.focus({ preventScroll: true });
    else if (v === 'card') body.querySelector<HTMLButtonElement>('[data-do=edit]')?.focus({ preventScroll: true });
  };

  body.addEventListener('input', () => { const form = document.getElementById('me-form') as HTMLFormElement | null; if (!form) return;
    draft = read(form);
    for (const i of form.querySelectorAll<HTMLImageElement>('[data-pose]')) { const src = photoOf(draft.card.species, i.dataset.pose as Pose); if (i.getAttribute('src') !== src) { i.src = src; i.style.background = BACKS[draft.card.species]; } }
    paint();
  });
  body.addEventListener('submit', (e) => { e.preventDefault(); const form = e.target as HTMLFormElement, { name, card, town } = read(form);
    void attempt(form.querySelector<HTMLButtonElement>('[type=submit]')!, async () => {
      if (account?.user && account.state !== 'closed') await account.edit(name, card); else keepHere(name, card);
      if (town !== townName(current().things)) things(rename(current().things, town, Date.now()));
      go('card');
    });
  });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-do]'), user = account?.user;
    if (!b) return;
    const open: Record<string, () => void> = { edit: () => go('edit'), back: () => go('card'), picture: () => void attempt(b, save), story };
    if (open[b.dataset.do!]) { open[b.dataset.do!]!(); return; }
    if (!user) return;
    const act: Record<string, () => void> = {
      ask: () => go('remove'), spots: () => void look(),
      end: () => void attempt(b, async () => { await account!.end(b.dataset.id); toast('ให้ออกจากระบบแล้ว'); await look(); }),
      share: () => void attempt(b, async () => { await account!.share(!user.slug); }),
      show: () => void attempt(b, async () => { await account!.share(true, !user.shown); }),
      send: () => void attempt(b, () => send(user)),
      sync: () => void attempt(b, async () => { await account!.sync(); }),
      logout: () => void attempt(b, async () => { if (await account!.logout()) toast('ออกจากระบบแล้ว'); else toast('รอบล่าสุดยังไม่ได้เก็บในบัญชี ต่อเน็ตแล้วออกอีกครั้ง'); }),
      remove: () => void attempt(b, async () => { await account!.remove(); toast('ลบบัญชีแล้ว เกาะยังอยู่ในเครื่องนี้'); }),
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
  async function save(): Promise<void> {
    const { cardPicture } = await import('./picture');
    const h = holder(), dress = wears(h.card.species);
    await keep(await cardPicture(h, bare(dress) ? undefined : await inline(await avatar(h.card.species, h.card.pose, dress))), 'islander-card.png');
  }

  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') paint(); else { naming = false; view = 'card'; draft = undefined; was = ''; } });
  void cardFonts().then(() => { face.dataset.was = ''; paint(); });
  paint();
  return paint;
}
