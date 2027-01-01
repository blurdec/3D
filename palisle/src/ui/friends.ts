import { english, RULES } from '../tongue';
import type { Friend, Open, Person, Privacy, Social, Stranger } from '../friends';
import { MOST, SHUT } from '../friends';
import { ago, codeOf, doingNow, pretty, type Doing } from '../group';
import type { Shown, Species } from '../card';
import type { Befriend, Found } from '../social';
import { long } from '../stats';
import { $, esc, icon, swap } from './dom';
import { keep } from './keep';
import { BACKS, PHOTOS, SHADES } from './portraits';
import { theirs } from './holder';
import { cardSvg, type Holder } from './idcard';
import { SNAGS } from './snags';
import { INSIDE, WAITS, wayOut } from './google';

export const face = (s: Species): string => `<img src="${PHOTOS[s] ?? PHOTOS.cat}" alt="" width="552" height="624" style="background:${BACKS[s] ?? BACKS.cat}">`;
const WHO: Record<Open, readonly [string, string]> = { 0: ['ยังไม่ให้ใคร', 'มีแต่คุณที่เห็น'], 1: ['เพื่อน', 'คนที่เป็นเพื่อนกันแล้ว'], 2: ['ทุกคนที่มีรหัส', 'รวมคนที่ยังไม่ได้เป็นเพื่อน'] };
const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long' });

interface Hands {
  /** Someone has an account here and is signed in. */ signedIn(): boolean;
  /** Test mode has no accounts. */ readonly alone: boolean;
  species(): Species;
  login(): void; /** My own card, for the poster. */ holder(): Holder; /** Ask a friend to read together. */ together(who: Person): void;
  visit(who: { id: string; name: string; species: Species } | { code: string; name: string; species: Species }): void; write(to: Person): void; book(): void; report(kind: 'name' | 'isle', who: Person): void;
  tell(text: string, undo?: { label: string; run: () => void }): void;
}
const as = (f: Friend) => ({ ...f, doing: f.doing ?? 'off' as Doing, since: f.since ?? 0, until: f.until ?? 0, seen: f.seen ?? 0, days: {} });
export const stateOf = (f: Friend, now: number): string => { const d = doingNow(as(f), now); return d === 'focus' ? 'กำลังโฟกัส' : d === 'rest' ? 'พักอยู่' : f.seen ? ago(f.seen, now) : ''; };
export const readingNow = (f: Friend, now: number): boolean => doingNow(as(f), now) === 'focus';

/** The window of friends: who they are, my own code, and who may see what. */
export function setupFriends(us: Befriend, h: Hands): { paint(): void; open(id?: string): void; /** Add whoever has this code. */ invite(code: string): void } {
  const box = $('friends'), body = $('friends-body');
  type View = 'list' | 'add' | 'asks' | 'sent' | 'blocked' | 'person' | 'guest' | 'privacy';
  let view: View = 'list', one = '', was = '', busy = false, wrong = '', sure = '', tried = '', invited = '', found: Found | undefined, draft: Privacy = { ...SHUT }, beat = 0, away = false, look: Stranger[] | undefined, sought = '', qr = '', handle: string | undefined;
  const cards = new Map<string, Shown | null>();

  const problem = (): string => (wrong ? `<p class="wrong" role="alert">${wrong}</p>` : '');
  const off = (): string => (busy ? ' disabled' : '');
  const toggle = (name: 'stats' | 'status' | 'find' | 'requests', on: boolean, id: string, title: string, about: string): string => `<button class="switch" type="button" role="switch" data-k="${name}" data-turn="${name}" aria-checked="${on}"><i class="dot">${icon(id)}</i><span>${title}<small>${about}</small></span><i class="flip"></i></button>`;
  const choices = (p: Privacy): string => `<fieldset class="access" role="radiogroup"><legend>ใครมาเที่ยวเกาะได้</legend>${([0, 1, 2] as const).map((n) => `<button type="button" role="radio" data-k="isle${n}" data-isle="${n}" aria-checked="${p.island === n}"><i></i><span>${WHO[n][0]}<small>${WHO[n][1]}</small></span></button>`).join('')}</fieldset>
<p class="hint flat">คนที่มาเที่ยวเห็นของบนเกาะกับจำนวนรอบ แต่ไม่เห็นวิชา งาน หรือไดอารี่</p>
${toggle('stats', p.stats, 'stats', 'ให้เพื่อนเห็นเวลาโฟกัส', 'ของวันนี้และ 7 วันล่าสุด')}${toggle('status', p.status, 'clock', 'ให้เพื่อนเห็นตอนกำลังโฟกัส', 'บอกแค่ว่าจับเวลาอยู่ ไม่บอกว่าอ่านอะไร')}${toggle('find', p.find, 'search', 'ให้ค้นเจอด้วยชื่อ', 'จากชื่อผู้ใช้หรือชื่อเกาะ คนค้นเห็นแค่สองอย่างนี้กับชื่อบนบัตร')}${toggle('requests', p.requests, 'people', 'รับคำขอเป็นเพื่อน', 'ปิดแล้วไม่มีใครส่งคำขอมาได้ แต่คุณยังส่งหาคนอื่นได้')}`;

  function outside(): string {
    const who = found && `<h3>${esc(found.name)} ชวนเป็นเพื่อน</h3>`;
    const about = h.alone ? '<p>โหมดทดสอบไม่มีบัญชี เปิดเว็บแบบปกติเพื่อเพิ่มเพื่อน</p>' : '<p>ล็อกอินแล้วเพิ่มเพื่อน ไปเที่ยวเกาะกัน และส่งโปสการ์ดหากันได้</p>';
    // Inside a chat app nobody can sign in with Google, so the way to the browser is right here, with the code in case it does not carry over.
    if (INSIDE && found && !h.alone) return `<div class="door"><div class="crowd">${face(found.species)}${face(h.species())}</div><h3>${esc(found.name)} รออยู่ที่เกาะ</h3><p>อีกนิดเดียวก็ได้เป็นเพื่อนกันแล้ว</p><div class="way-out" data-way-out></div><p class="hint flat">หรือพิมพ์รหัสนี้ในหน้าเพิ่มเพื่อน</p><b class="code">${pretty(invited)}</b><button class="text" type="button" data-act="login">เข้าสู่ระบบด้วยอีเมล</button></div>${problem()}`;
    return `<div class="door"><div class="crowd">${found ? face(found.species) : (['bear', h.species(), 'rabbit'] as const).map(face).join('')}</div>${who ?? '<h3>มีเพื่อนอยู่เกาะข้างๆ</h3>'}${about}
<div class="row">${found?.isle ? `<button class="btn" type="button" data-act="peek">${icon('island')}ไปเที่ยวเกาะ</button>` : ''}${h.alone ? '' : '<button class="btn main" type="button" data-act="login">ไปหน้าล็อกอิน</button>'}</div></div>${problem()}`;
  }
  const begin = (): string => `<div class="door"><div class="crowd">${found ? face(found.species) : (['bear', h.species(), 'rabbit'] as const).map(face).join('')}</div><h3>${found ? `${esc(found.name)} ชวนเป็นเพื่อน` : 'มีเพื่อนอยู่เกาะข้างๆ'}</h3><p>เลือกก่อนว่าจะให้เพื่อนเห็นอะไร เปลี่ยนทีหลังได้ตลอด</p></div>
${choices(draft)}${problem()}<p class="hint">เริ่มใช้แล้วถือว่ารับ<a href="${RULES}" target="_blank">กติกาชุมชน</a></p><button class="btn main wide" type="button" data-act="start"${off()}>${found ? 'เริ่มใช้และเพิ่มเพื่อน' : 'เริ่มใช้'}</button>`;

  /** Someone came in by a link, or typed a code. */
  function meet(f: Found): string {
    const say = { '': 'เพิ่มเป็นเพื่อนแล้วจะไปเที่ยวเกาะ และเขียนถึงกันได้', me: 'นี่คือรหัสของคุณเอง ส่งให้เพื่อนได้เลย', friend: 'เป็นเพื่อนกันอยู่แล้ว', blocked: 'คุณบล็อกคนนี้ไว้ เลิกบล็อกก่อนถึงจะเพิ่มได้', sent: 'ส่งคำขอไปแล้ว รอเพื่อนกดรับ', asks: 'เพื่อนคนนี้ส่งคำขอมาหาคุณเหมือนกัน' }[f.is], may = (f.is === '' && !f.shut) || f.is === 'asks';
    return `<div class="door"><div class="crowd">${face(f.species)}</div><h3>${esc(f.name)}</h3><p>${f.shut ? SNAGS['closed to requests'] : say}</p>${problem()}<div class="row"><button class="btn" type="button" data-act="later">${may ? 'ไว้ทีหลัง' : 'กลับ'}</button>${f.isle && f.is !== 'me' ? '<button class="btn" type="button" data-act="peek">ไปเที่ยวเกาะ</button>' : ''}${may ? `<button class="btn main" type="button" data-act="add"${off()}>เพิ่มเพื่อน</button>` : ''}</div></div>`;
  }
  const TABS = [['list', 'เพื่อนของฉัน'], ['add', 'เพิ่มเพื่อน'], ['asks', 'คำขอ'], ['sent', 'ที่ส่งไป'], ['blocked', 'ที่บล็อก']] as const;
  const tabs = (s: Social): string => `<div class="slips" role="group" aria-label="เพื่อน" data-k="slips">${TABS.map(([v, name]) => { const n = { list: s.friends.length, add: 0, asks: s.asks.length, sent: s.sent.length, blocked: s.blocked.length }[v]; return `<button type="button" data-k="tab-${v}" data-view="${v}" aria-pressed="${view === v || (view === 'guest' && v === 'asks')}">${name}${n ? ` <i class="${v === 'asks' ? 'count' : 'many'}">${n}</i>` : ''}</button>`; }).join('')}</div>`;
  const nobody = (title: string, say: string, more = ''): string => `<div class="door"><div class="crowd">${(['bear', h.species(), 'rabbit'] as const).map(face).join('')}</div><h3>${title}</h3><p>${say}</p>${more}</div>`;
  /** One line of what is known about someone who is not a friend yet. */
  const about = (p: Stranger): string => [p.town, p.handle ? `@${p.handle}` : ''].filter(Boolean).map(esc).join(' · ');
  const row = (p: Stranger, buttons: string, go = ''): string => { const inner = `<span class="mug">${face(p.species)}</span><span class="says"><b>${esc(p.name)}</b>${about(p) ? `<small>${about(p)}</small>` : ''}</span>`; return `<li>${go ? `<button type="button" class="kin-go" data-k="g${p.id}" data-guest="${p.id}">${inner}</button>` : inner}${buttons}</li>`; };

  function list(s: Social, now: number): string {
    const rank = (f: Friend): number => ({ focus: 0, rest: 1, off: 2 })[doingNow(as(f), now)], all = [...s.friends].sort((a, b) => rank(a) - rank(b) || (b.seen ?? 0) - (a.seen ?? 0));
    const people = all.map((f) => { const st = stateOf(f, now), say = [st, f.town].filter(Boolean).map(esc).join(' · '); return `<li><button type="button" class="kin-go" data-k="p${f.id}" data-person="${f.id}"><span class="mug ${doingNow(as(f), now)}">${face(f.species)}</span><span class="says"><b>${esc(f.name)}</b>${say ? `<small>${say}</small>` : ''}</span></button>${f.isle ? `<button type="button" class="btn small" data-k="v${f.id}" data-visit="${f.id}" aria-label="ไปเที่ยวเกาะของ ${esc(f.name)}">ไปเที่ยว</button>` : ''}</li>`; }).join('');
    return `${s.asks.length ? `<button type="button" class="slip" data-view="asks"><span class="mug">${face(s.asks[0]!.species)}</span><span class="says"><b>${s.asks.length === 1 ? `${esc(s.asks[0]!.name)} อยากเป็นเพื่อนกับคุณ` : `มี ${s.asks.length} คนอยากเป็นเพื่อนกับคุณ`}</b><small>แตะเพื่อดูคำขอ</small></span></button>` : ''}${people ? `<ul class="kin">${people}</ul>` : nobody('ยังไม่มีเพื่อนบนเกาะนี้', 'ชวนเพื่อนด้วยลิงก์หรือ QR แล้วไปเที่ยวเกาะกัน', '<button type="button" class="btn main" data-view="add">เพิ่มเพื่อนคนแรก</button>')}${problem()}
<div class="ends"><button type="button" class="text" data-act="book">สมุดเยี่ยมของฉัน${s.notes ? ` <i class="count">${s.notes}</i>` : ''}</button><button type="button" class="text" data-view="privacy">ใครเห็นอะไรบ้าง</button></div>`;
  }
  function adding(s: Social): string {
    const hits = look === undefined ? '' : look.length ? `<ul class="kin hits">${look.map((p) => row(p, p.is === '' && !p.shut ? `<button type="button" class="btn main small" data-k="a${p.id}" data-add="${p.id}"${off()}>เพิ่ม</button>` : `<small class="is">${p.shut ? 'ปิดรับคำขอ' : { '': '', me: 'คุณเอง', friend: 'เป็นเพื่อนแล้ว', sent: 'ส่งคำขอแล้ว', asks: 'ขอมาแล้ว', blocked: 'บล็อกไว้' }[p.is ?? '']}</small>`)).join('')}</ul>` : '<p class="hint flat">ไม่พบใคร คนที่ยังไม่เปิดให้ค้นเจอจะไม่ขึ้นตรงนี้ ลองขอรหัสหรือลิงก์จากเพื่อนแทน</p>';
    return `<form data-do="find" role="search"><label class="field">หาจากชื่อผู้ใช้ ชื่อเกาะ หรือรหัสเพื่อน<span class="new"><input name="q" data-k="q" type="search" maxlength="24" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search" placeholder="@peachy หรือ ABCD-EFGH" value="${esc(tried)}"><button class="btn" type="submit"${off()}>ค้นหา</button></span></label></form>${problem()}${hits}
<div class="poster"><div class="qr" role="img" aria-label="QR สำหรับเพิ่มเป็นเพื่อน">${qr}</div><p>ให้เพื่อนส่องด้วยกล้องมือถือ</p><b class="code">${pretty(s.code)}</b>${s.handle ? `<small>@${esc(s.handle)}</small>` : ''}<div class="row"><button class="btn" type="button" data-act="copy">${icon('link')}คัดลอกรหัส</button><button class="btn" type="button" data-act="poster">${icon('save')}บันทึก QR</button></div><button class="btn main wide" type="button" data-act="invite">${icon('share')}ส่งลิงก์ชวนเพื่อน</button></div>
${s.requests ? '' : '<p class="hint">ตอนนี้คุณปิดรับคำขออยู่ คนที่เปิดลิงก์นี้จะส่งคำขอมาไม่ได้ <button type="button" class="text" data-view="privacy">เปลี่ยน</button></p>'}`;
  }
  const asking = (s: Social): string => (s.asks.length ? `<ul class="kin">${s.asks.map((p) => row(p, `<button type="button" class="text" data-k="no${p.id}" data-no="${p.id}"${off()}>ไม่รับ</button><button type="button" class="btn main small" data-k="yes${p.id}" data-yes="${p.id}"${off()}>รับ</button>`, 'go')).join('')}</ul>${problem()}` : nobody('ยังไม่มีคำขอใหม่', s.requests ? 'เมื่อมีคนขอเป็นเพื่อน จะขึ้นตรงนี้และในกล่องแจ้งเตือน' : 'ตอนนี้คุณปิดรับคำขออยู่'));
  const sent = (s: Social): string => (s.sent.length ? `<p class="hint flat">รอเพื่อนกดรับ บอกเพื่อนให้เปิดหน้าเพื่อน แล้วกดรับในแท็บคำขอนะ</p><ul class="kin">${s.sent.map((p) => row(p, `<button type="button" class="text" data-k="c${p.id}" data-cancel="${p.id}"${off()}>ยกเลิกคำขอ</button>`)).join('')}</ul>${problem()}` : nobody('ไม่มีคำขอที่รออยู่', 'คำขอที่ส่งไปและเพื่อนยังไม่กดรับจะอยู่ตรงนี้'));
  const shutOut = (s: Social): string => (s.blocked.length ? `<p class="hint flat">คนเหล่านี้หาคุณไม่เจอ ส่งอะไรมาไม่ได้ และไม่รู้ว่าถูกบล็อก</p><ul class="kin">${s.blocked.map((p) => row({ ...p, town: '' }, `<button type="button" class="text" data-k="u${p.id}" data-unblock="${p.id}"${off()}>เลิกบล็อก</button>`)).join('')}</ul>${problem()}` : nobody('ไม่ได้บล็อกใครไว้', 'บล็อกได้จากหน้าของเพื่อน หรือจากคำขอที่ส่งมา'));
  /** Who is asking, before saying yes. */
  function guest(p: Stranger): string {
    return `<button type="button" class="text back" data-view="asks">${icon('paw')}คำขอทั้งหมด</button><div class="door"><span class="mug big">${face(p.species)}</span><h3 tabindex="-1">${esc(p.name)}</h3>${about(p) ? `<p>${about(p)}</p>` : ''}${p.at ? `<p class="hint flat">ส่งคำขอเมื่อ ${DAY.format(p.at)}</p>` : ''}${problem()}<div class="row"><button type="button" class="btn" data-no="${p.id}"${off()}>ไม่รับ</button><button type="button" class="btn main" data-yes="${p.id}"${off()}>รับเป็นเพื่อน</button></div></div>
<div class="ends"><button type="button" class="text" data-act="block"${off()}>${sure === 'block' ? 'แน่ใจ บล็อกเลย' : 'บล็อก'}</button><button type="button" class="text" data-act="report">แจ้งปัญหา</button></div>`;
  }
  const back = '<button type="button" class="text back" data-view="list">' + icon('paw') + 'เพื่อนทั้งหมด</button>';
  function person(f: Friend, now: number): string {
    const st = stateOf(f, now), facts = [...(f.today === undefined ? [] : [['วันนี้', long(f.today)], ['7 วัน', long(f.week ?? 0)]])] as [string, string][];
    const card = cards.get(f.id);
    return `${back}<div class="door"><span class="mug big ${doingNow(as(f), now)}">${face(f.species)}</span><h3 tabindex="-1">${esc(f.name)}</h3>${st || f.town ? `<p>${[st, f.town].filter(Boolean).map(esc).join(' · ')}</p>` : ''}</div>
${facts.length ? `<dl class="sums">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}
<div class="row"><button class="btn" type="button" data-write="${f.id}">เขียนโปสการ์ด</button>${f.isle ? `<button class="btn main" type="button" data-visit="${f.id}">ไปเที่ยวเกาะ</button>` : ''}</div><button type="button" class="btn wide" data-act="together">${icon('book')}ชวนมาโฟกัสด้วยกัน</button>${f.isle ? '' : '<p class="hint">เพื่อนยังไม่เปิดเกาะให้เที่ยว</p>'}${problem()}${card ? `<h3 class="part">บัตรของ ${esc(f.name)}</h3><div class="show">${cardSvg(theirs(card))}</div>` : ''}
<div class="ends"><button type="button" class="text" data-act="remove"${off()}>${sure === 'remove' ? 'แน่ใจ ลบเลย' : 'ลบเพื่อน'}</button><button type="button" class="text" data-act="block"${off()}>${sure === 'block' ? 'แน่ใจ บล็อกเลย' : 'บล็อก'}</button><button type="button" class="text" data-act="report">แจ้งปัญหา</button></div>${sure === 'block' ? '<p class="hint flat">โปสการ์ดกับข้อความของคนนี้จะหายไป และเขาจะหาคุณไม่เจอ</p>' : ''}`;
  }
  function privacy(s: Social): string {
    return `${back}${choices(s)}${wrong && handle === undefined ? problem() : ''}
<form data-do="handle"><h3 class="part">ชื่อผู้ใช้</h3><label class="field"><span class="new"><input name="handle" data-k="handle" type="text" maxlength="17" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="เช่น peachy_fa" aria-label="ชื่อผู้ใช้" value="${esc(handle ?? s.handle)}"><button class="btn" type="submit"${off()}>บันทึก</button></span></label>${wrong && handle !== undefined ? problem() : `<p class="hint flat">${s.handle && !s.find ? `เปิด “ให้ค้นเจอด้วยชื่อ” ก่อน เพื่อนถึงจะหา @${esc(s.handle)} เจอ` : 'มีได้คนเดียวบนเกาะทั้งหมด ไม่ควรใช้ชื่อจริงหรืออีเมล'}</p>`}</form>
<h3 class="part">รหัสเพื่อน</h3><p class="hint flat">ถ้ารหัสหลุดไปหาคนอื่น เปลี่ยนใหม่ได้ เพื่อนเดิมยังอยู่ครบ</p><button class="btn wide" type="button" data-act="renew"${off()}>เปลี่ยนรหัส</button>
<h3 class="part">เลิกใช้หน้าเพื่อน</h3><p class="hint flat">รายชื่อเพื่อน สมุดเยี่ยม และโปสการ์ดจะถูกลบ ส่วนเกาะกับของขวัญที่รับแล้วยังอยู่</p><button class="btn wide${sure === 'stop' ? ' danger' : ''}" type="button" data-act="stop"${off()}>${sure === 'stop' ? 'แน่ใจ ลบเลย' : 'เลิกใช้และลบ'}</button>`;
  }

  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const now = Date.now(), s = us.social, f = s?.friends.find((x) => x.id === one);
    if (view === 'person' && !f) view = 'list';
    const asker = s?.asks.find((x) => x.id === one); if (view === 'guest' && !asker) view = 'asks';
    if (view === 'add' && s?.code) drawQr(s.code);
    const html = !h.signedIn() ? outside() : !s ? (us.snag ? `<p class="none">${SNAGS[us.snag]}</p><button class="btn wide" type="button" data-act="again">ลองใหม่</button>` : '<p class="none">กำลังโหลด</p>')
      : !s.code ? begin() : found ? meet(found) : `${s.muted ? `<p class="wrong">${SNAGS.muted}</p>` : ''}${view === 'privacy' ? privacy(s) : view === 'person' ? person(f!, now) : view === 'guest' ? guest(asker!) : tabs(s) + { list: () => list(s, now), add: () => adding(s), asks: () => asking(s), sent: () => sent(s), blocked: () => shutOut(s) }[view]()}`;
    if (html === was) return;
    was = html; swap(body, html);
    const out = body.querySelector<HTMLElement>('[data-way-out]');
    if (out) wayOut(out);
  }
  /** The square code is made once for each code. */
  let drawn = '';
  function drawQr(code: string): void {
    const now = `${code} ${h.species()}`; if (drawn === now) return;
    drawn = now; void import('./qr').then(({ qrArt }) => { qr = `<svg viewBox="0 0 200 200" aria-hidden="true">${qrArt(linkTo(code), 200, '#4a3340', { src: PHOTOS[h.species()], back: SHADES[h.species()][0] })}</svg>`; paint(); });
  }
  const linkTo = (code: string): string => `${location.origin}${english ? '/en' : ''}/f/${code}`;
  /** A friend's card comes from the server, which knows what may be on it. */
  async function meetCard(id: string): Promise<void> { const r = await us.ask('person', { id }); cards.set(id, r.shown ?? null); if (one === id) paint(); }
  async function search(text: string): Promise<void> {
    tried = sought = text.trim(); wrong = '';
    if (!sought) return;
    // Eight letters of the kind codes are made of are a code. Everything else is a name.
    if (codeOf(sought)) { await invite(sought); if (found || !/^[A-Za-z0-9]+$/.test(sought)) return; wrong = ''; }
    if ([...sought.replace(/^@/, '')].length < MOST.find) { wrong = `พิมพ์อย่างน้อย ${MOST.find} ตัว`; paint(); return; }
    busy = true; paint();
    const r = await us.ask('find', { q: sought });
    busy = false; if (r.error) wrong = SNAGS[r.error]; else look = r.found ?? []; paint();
  }
  const again = (): void => { was = ''; paint(); };
  function show(v: View, id = ''): void { view = v; one = id; wrong = sure = ''; look = handle = undefined; if (v === 'person') void meetCard(id); again(); body.scrollTop = 0; const tab = body.querySelector<HTMLElement>('.slips [aria-pressed=true]'); tab?.parentElement!.scrollTo({ left: tab.offsetLeft - 60 }); body.querySelector<HTMLElement>('h3[tabindex]')?.focus({ preventScroll: true }); }

  async function run(what: Parameters<Befriend['ask']>[0], more: Record<string, unknown> = {}): Promise<boolean> {
    if (busy) return false;
    busy = true; wrong = ''; paint();
    const r = await us.ask(what, more);
    busy = false; wrong = r.error ? SNAGS[r.error] : ''; paint();
    return !r.error;
  }
  const forget = (): void => { invited = ''; found = undefined; tried = ''; try { localStorage.removeItem(WAITS); } catch { /* it was never kept */ } };
  /** Look up whose code this is. A friend's link waits here until someone signed in. */
  async function invite(text: string): Promise<void> {
    tried = text; invited = codeOf(text); found = undefined; wrong = '';
    if (!invited) { wrong = SNAGS.code; paint(); return; }
    const r = await us.ask('look', { code: invited });
    if (r.error || !r.name) { wrong = SNAGS[r.error ?? 'server']; if (r.error === 'code') forget(); else invited = ''; tried = text; paint(); return; }
    found = { name: r.name, species: r.species ?? 'cat', is: r.is ?? '', isle: !!r.isle };
    try { if (h.signedIn()) localStorage.removeItem(WAITS); else localStorage.setItem(WAITS, invited); } catch { /* they can open the link again */ }
    paint();
  }
  async function add(): Promise<void> {
    const name = found?.name ?? '';
    if (!(await run('add', { code: invited }))) return;
    const now = us.social?.friends.some((f) => f.name === name);
    forget(); show(now ? 'list' : 'sent'); h.tell(now ? `เป็นเพื่อนกับ ${name} แล้ว` : `ส่งคำขอถึง ${name} แล้ว รอเพื่อนกดรับ`);
  }
  async function pass(code: string): Promise<void> {
    const url = linkTo(code), text = 'มาเป็นเพื่อนกันบน Palisle';
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Palisle', text, url }); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); h.tell('คัดลอกลิงก์ชวนเพื่อนแล้ว ส่งให้เพื่อนได้เลย'); } catch { prompt('คัดลอกลิงก์นี้ส่งให้เพื่อน', url); }
  }
  const change = (next: Partial<Privacy>): void => {
    const s = us.social;
    if (!s?.code) { draft = { ...draft, ...next }; paint(); return; }
    void run('privacy', { island: s.island, stats: s.stats, status: s.status, find: s.find, requests: s.requests, ...next }).then((ok) => { if (ok && us.social?.status) us.report(); });
  };

  body.addEventListener('submit', (e) => { e.preventDefault(); const form = e.target as HTMLFormElement, d = new FormData(form);
    if (form.dataset.do === 'handle') { handle = String(d.get('handle') ?? ''); const to = handle; void run('handle', { handle: to }).then((ok) => { if (ok) { handle = undefined; paint(); h.tell(to.trim() ? 'บันทึกชื่อผู้ใช้แล้ว' : 'เอาชื่อผู้ใช้ออกแล้ว'); } }); }
    else void search(String(d.get('q') ?? ''));
  });
  body.addEventListener('input', (e) => { if (!(e.target instanceof HTMLInputElement)) return; if (e.target.name === 'handle') handle = e.target.value; else { tried = e.target.value; if (!tried && look) { look = undefined; paint(); } } });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button[type="button"]'), s = us.social;
    if (!b) return;
    const d = b.dataset, once = sure, friend = (id: string | undefined): Friend | undefined => s?.friends.find((f) => f.id === id), who: Person | undefined = friend(one) ?? s?.asks.find((x) => x.id === one);
    sure = '';
    const go = (f: Friend): void => { box.hidePopover(); h.visit(f); };
    if (d.view) show(d.view as View);
    else if (d.person) show('person', d.person);
    else if (d.guest) show('guest', d.guest);
    else if (d.add) { const p = look?.find((x) => x.id === d.add); void run('add', { id: d.add }).then((ok) => { if (ok && p) { look = look?.map((x) => (x.id === p.id ? { ...x, is: 'sent' as const } : x)); paint(); h.tell(`ส่งคำขอถึง ${p.name} แล้ว รอเพื่อนกดรับ`); } }); }
    else if (d.visit) go(friend(d.visit)!);
    else if (d.write) { box.hidePopover(); h.write(friend(d.write)!); }
    else if (d.yes) { const p = s?.asks.find((x) => x.id === d.yes); void run('yes', { id: d.yes }).then((ok) => { if (ok) h.tell(`เป็นเพื่อนกับ ${p?.name ?? 'เพื่อน'} แล้ว`); }); }
    else if (d.no || d.cancel) void run('no', { id: d.no ?? d.cancel });
    else if (d.unblock) void run('unblock', { id: d.unblock });
    else if (d.isle) change({ island: Number(d.isle) as Open });
    else if (d.turn) change({ [d.turn]: b.ariaChecked !== 'true' });
    else if (d.act === 'login') { away = !!found; box.hidePopover(); h.login(); }
    else if (d.act === 'again') void us.ask('now');
    else if (d.act === 'start') void run('start', { ...draft }).then((ok) => { if (ok) { if (found) void add(); else show('list'); } });
    else if (d.act === 'later') { forget(); wrong = ''; again(); }
    else if (d.act === 'peek' && found) { const f = found, code = invited; if (h.signedIn()) forget(); box.hidePopover(); h.visit({ code, name: f.name, species: f.species }); }
    else if (d.act === 'add') void add();
    else if (d.act === 'invite' && s) void pass(s.code);
    else if (d.act === 'copy' && s) void navigator.clipboard.writeText(pretty(s.code)).then(() => h.tell('คัดลอกรหัสเพื่อนแล้ว'), () => prompt('คัดลอกรหัสนี้ส่งให้เพื่อน', pretty(s.code)));
    else if (d.act === 'poster' && s) { b.disabled = true; void import('./picture').then(async ({ invitePicture }) => keep(await invitePicture(h.holder(), linkTo(s.code), pretty(s.code)), 'palisle-friend.png')).catch((e: unknown) => { console.error(e); h.tell('ทำรูปไม่สำเร็จ ลองอีกครั้ง'); }).finally(() => { b.disabled = false; }); }
    else if (d.act === 'together' && who) { box.hidePopover(); h.together(who); }
    else if (d.act === 'book') { box.hidePopover(); h.book(); }
    else if (d.act === 'renew') void run('renew').then((ok) => { if (ok) h.tell('เปลี่ยนรหัสเพื่อนแล้ว ลิงก์กับ QR เก่าใช้ไม่ได้แล้ว'); });
    else if (d.act === 'report' && who) { box.hidePopover(); h.report('name', who); }
    else if ((d.act === 'remove' || d.act === 'block') && who) {
      if (once !== d.act) { sure = d.act; paint(); return; }
      const what = d.act; void run(what, { id: who.id }).then((ok) => { if (ok) { show(view === 'guest' ? 'asks' : 'list'); h.tell(what === 'block' ? `บล็อก ${who.name} แล้ว` : `ลบ ${who.name} ออกจากเพื่อนแล้ว`); } });
    } else if (d.act === 'stop') { if (once !== 'stop') { sure = 'stop'; paint(); return; } void run('stop').then((ok) => { if (ok) { draft = { ...SHUT }; show('list'); h.tell('ลบข้อมูลในหน้าเพื่อนแล้ว'); } }); }
  });
  box.addEventListener('toggle', (e) => {
    const open = (e as ToggleEvent).newState === 'open';
    us.watch('friends', open); clearInterval(beat);
    if (open) { again(); body.scrollTop = 0; beat = window.setInterval(() => { if (!document.hidden) paint(); }, 15_000); } else { sure = wrong = ''; look = undefined; view = 'list'; }
  });

  // A friend's link. It is used up, so refreshing does not ask again, but it waits for whoever has to sign in first.
  const link = new URLSearchParams(location.search).get('friend');
  if (link !== null) { const u = new URL(location.href); u.searchParams.delete('friend'); history.replaceState(null, '', u); box.showPopover(); void invite(link); }
  return {
    paint() {
      paint();
      // They only went to sign in, so they come back to whoever invited them.
      if (away && h.signedIn()) { away = false; setTimeout(() => { document.querySelectorAll<HTMLElement>('.win:popover-open').forEach((w) => w.hidePopover()); box.showPopover(); }, 400); }
      // Signed in since: the friend who sent the link is still waiting.
      if (!invited && h.signedIn()) { let code: string | null = null; try { code = localStorage.getItem(WAITS); if (code) localStorage.removeItem(WAITS); } catch { /* nothing waits */ } if (code) { void invite(code).then(() => { if (found && !box.matches(':popover-open')) box.showPopover(); }); } }
      else if (invited && found && h.signedIn()) { try { localStorage.removeItem(WAITS); } catch { /* fine */ } }
    },
    open(id) { box.showPopover(); if (id) show('person', id); },
    invite(code) { box.showPopover(); void invite(code); },
  };
}
