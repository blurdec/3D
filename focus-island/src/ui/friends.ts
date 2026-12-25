import { RULES } from '../tongue';
import type { Friend, Open, Person, Privacy, Social } from '../friends';
import { SHUT } from '../friends';
import { ago, codeOf, doingNow, pretty, type Doing } from '../group';
import type { Species } from '../card';
import { KEY } from '../save';
import type { Befriend, Found } from '../social';
import { long } from '../stats';
import { $, esc, icon, swap } from './dom';
import { BACKS, PHOTOS } from './portraits';
import { SNAGS } from './snags';

export const face = (s: Species): string => `<img src="${PHOTOS[s] ?? PHOTOS.cat}" alt="" width="552" height="624" style="background:${BACKS[s] ?? BACKS.cat}">`;
const WHO: Record<Open, readonly [string, string]> = { 0: ['ยังไม่ให้ใคร', 'มีแต่คุณที่เห็น'], 1: ['เพื่อน', 'คนที่เป็นเพื่อนกันแล้ว'], 2: ['ทุกคนที่มีรหัส', 'รวมคนที่ยังไม่ได้เป็นเพื่อน'] };
const WAITS = `${KEY}:invited`;

interface Hands {
  /** Someone has an account here and is signed in. */ signedIn(): boolean;
  /** Test mode has no accounts. */ readonly alone: boolean;
  species(): Species;
  login(): void; visit(who: { id: string; name: string; species: Species } | { code: string; name: string; species: Species }): void; write(to: Person): void; book(): void; report(kind: 'name' | 'isle', who: Person): void;
  tell(text: string, undo?: { label: string; run: () => void }): void;
}
const as = (f: Friend) => ({ ...f, doing: f.doing ?? 'off' as Doing, since: f.since ?? 0, until: f.until ?? 0, seen: f.seen ?? 0, days: {} });
export const stateOf = (f: Friend, now: number): string => { const d = doingNow(as(f), now); return d === 'focus' ? 'กำลังโฟกัส' : d === 'rest' ? 'พักอยู่' : f.seen ? ago(f.seen, now) : ''; };
export const readingNow = (f: Friend, now: number): boolean => doingNow(as(f), now) === 'focus';

/** The window of friends: who they are, my own code, and who may see what. */
export function setupFriends(us: Befriend, h: Hands): { paint(): void; open(id?: string): void; /** Add whoever has this code. */ invite(code: string): void } {
  const box = $('friends'), body = $('friends-body');
  type View = 'list' | 'person' | 'privacy';
  let view: View = 'list', one = '', was = '', busy = false, wrong = '', sure = '', tried = '', invited = '', found: Found | undefined, draft: Privacy = { ...SHUT }, beat = 0, away = false;

  const problem = (): string => (wrong ? `<p class="wrong" role="alert">${wrong}</p>` : '');
  const off = (): string => (busy ? ' disabled' : '');
  const toggle = (name: 'stats' | 'status', on: boolean, id: string, title: string, about: string): string => `<button class="switch" type="button" role="switch" data-k="${name}" data-turn="${name}" aria-checked="${on}"><i class="dot">${icon(id)}</i><span>${title}<small>${about}</small></span><i class="flip"></i></button>`;
  const choices = (p: Privacy): string => `<fieldset class="access" role="radiogroup"><legend>ใครมาเที่ยวเกาะได้</legend>${([0, 1, 2] as const).map((n) => `<button type="button" role="radio" data-k="isle${n}" data-isle="${n}" aria-checked="${p.island === n}"><i></i><span>${WHO[n][0]}<small>${WHO[n][1]}</small></span></button>`).join('')}</fieldset>
<p class="hint flat">คนที่มาเที่ยวเห็นของบนเกาะกับจำนวนรอบ แต่ไม่เห็นวิชา งาน หรือไดอารี่</p>
${toggle('stats', p.stats, 'stats', 'ให้เพื่อนเห็นเวลาโฟกัส', 'ของวันนี้และ 7 วันล่าสุด')}${toggle('status', p.status, 'clock', 'ให้เพื่อนเห็นตอนกำลังโฟกัส', 'บอกแค่ว่าจับเวลาอยู่ ไม่บอกว่าอ่านอะไร')}`;

  function outside(): string {
    const who = found && `<h3>${esc(found.name)} ชวนเป็นเพื่อน</h3>`;
    const about = h.alone ? '<p>โหมดทดสอบไม่มีบัญชี เปิดเว็บแบบปกติเพื่อเพิ่มเพื่อน</p>' : '<p>ล็อกอินแล้วเพิ่มเพื่อน ไปเที่ยวเกาะกัน และส่งโปสการ์ดหากันได้</p>';
    return `<div class="door"><div class="crowd">${found ? face(found.species) : (['bear', h.species(), 'rabbit'] as const).map(face).join('')}</div>${who ?? '<h3>มีเพื่อนอยู่เกาะข้างๆ</h3>'}${about}
<div class="row">${found?.isle ? `<button class="btn" type="button" data-act="peek">${icon('island')}ไปเที่ยวเกาะ</button>` : ''}${h.alone ? '' : '<button class="btn main" type="button" data-act="login">ไปหน้าล็อกอิน</button>'}</div></div>${problem()}`;
  }
  const begin = (): string => `<div class="door"><div class="crowd">${found ? face(found.species) : (['bear', h.species(), 'rabbit'] as const).map(face).join('')}</div><h3>${found ? `${esc(found.name)} ชวนเป็นเพื่อน` : 'มีเพื่อนอยู่เกาะข้างๆ'}</h3><p>เลือกก่อนว่าจะให้เพื่อนเห็นอะไร เปลี่ยนทีหลังได้ตลอด</p></div>
${choices(draft)}${problem()}<p class="hint">เริ่มใช้แล้วถือว่ารับ<a href="${RULES}" target="_blank">กติกาชุมชน</a></p><button class="btn main wide" type="button" data-act="start"${off()}>${found ? 'เริ่มใช้และเพิ่มเพื่อน' : 'เริ่มใช้'}</button>`;

  /** Someone came in by a link, or typed a code. */
  function meet(f: Found): string {
    const say = { '': 'เพิ่มเป็นเพื่อนแล้วจะไปเที่ยวเกาะ และเขียนถึงกันได้', me: 'นี่คือรหัสของคุณเอง ส่งให้เพื่อนได้เลย', friend: 'เป็นเพื่อนกันอยู่แล้ว', blocked: 'คุณบล็อกคนนี้ไว้ เลิกบล็อกก่อนถึงจะเพิ่มได้', sent: 'ส่งคำขอไปแล้ว รอเพื่อนกดรับ', asks: 'เพื่อนคนนี้ส่งคำขอมาหาคุณเหมือนกัน' }[f.is];
    return `<div class="door"><div class="crowd">${face(f.species)}</div><h3>${esc(f.name)}</h3><p>${say}</p>${problem()}<div class="row"><button class="btn" type="button" data-act="later">${f.is === '' || f.is === 'asks' ? 'ไว้ทีหลัง' : 'กลับ'}</button>${f.isle && f.is !== 'me' ? '<button class="btn" type="button" data-act="peek">ไปเที่ยวเกาะ</button>' : ''}${f.is === '' || f.is === 'asks' ? `<button class="btn main" type="button" data-act="add"${off()}>เพิ่มเพื่อน</button>` : ''}</div></div>`;
  }
  function list(s: Social, now: number): string {
    const rank = (f: Friend): number => ({ focus: 0, rest: 1, off: 2 })[doingNow(as(f), now)], all = [...s.friends].sort((a, b) => rank(a) - rank(b) || (b.seen ?? 0) - (a.seen ?? 0));
    const asks = s.asks.length ? `<h3 class="part first">อยากเป็นเพื่อนกับคุณ</h3><ul class="kin">${s.asks.map((p) => `<li><span class="mug">${face(p.species)}</span><span class="says"><b>${esc(p.name)}</b></span><button type="button" class="text" data-k="no${p.id}" data-no="${p.id}"${off()}>ไม่รับ</button><button type="button" class="btn main small" data-k="yes${p.id}" data-yes="${p.id}"${off()}>รับ</button></li>`).join('')}</ul>` : '';
    const people = all.map((f) => { const st = stateOf(f, now), say = [st, f.town].filter(Boolean).map(esc).join(' · '); return `<li><button type="button" class="kin-go" data-k="p${f.id}" data-person="${f.id}"><span class="mug ${doingNow(as(f), now)}">${face(f.species)}</span><span class="says"><b>${esc(f.name)}</b>${say ? `<small>${say}</small>` : ''}</span></button>${f.isle ? `<button type="button" class="btn small" data-k="v${f.id}" data-visit="${f.id}" aria-label="ไปเที่ยวเกาะของ ${esc(f.name)}">ไปเที่ยว</button>` : ''}</li>`; }).join('');
    return `${asks}${people ? `${asks ? '<h3 class="part">เพื่อน</h3>' : ''}<ul class="kin">${people}</ul>` : asks ? '' : `<div class="door"><div class="crowd">${(['bear', h.species(), 'rabbit'] as const).map(face).join('')}</div><h3>ยังไม่มีเพื่อนบนเกาะนี้</h3><p>ส่งรหัสของคุณให้เพื่อน หรือใส่รหัสที่เพื่อนส่งมา</p></div>`}
<div class="ticket"><small>รหัสเพื่อนของคุณ</small><b>${pretty(s.code)}</b><button class="btn main" type="button" data-act="invite">${icon('share')}ชวนเพื่อน</button></div>
<form data-do="code"><label class="field">มีรหัสของเพื่อนแล้ว<span class="new"><input name="code" data-k="code" type="text" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-EFGH" value="${esc(tried)}"><button class="btn" type="submit"${off()}>เพิ่ม</button></span></label></form>${problem()}
${s.sent.length ? `<h3 class="part">รอเพื่อนกดรับ</h3><ul class="kin">${s.sent.map((p) => `<li><span class="mug">${face(p.species)}</span><span class="says"><b>${esc(p.name)}</b></span><button type="button" class="text" data-k="c${p.id}" data-cancel="${p.id}"${off()}>ยกเลิกคำขอ</button></li>`).join('')}</ul>` : ''}
<div class="ends"><button type="button" class="text" data-act="book">สมุดเยี่ยมของฉัน${s.notes ? ` <i class="count">${s.notes}</i>` : ''}</button><button type="button" class="text" data-view="privacy">ใครเห็นอะไรบ้าง</button></div>`;
  }
  const back = '<button type="button" class="text back" data-view="list">' + icon('left') + 'เพื่อนทั้งหมด</button>';
  function person(f: Friend, now: number): string {
    const st = stateOf(f, now), facts = [...(f.today === undefined ? [] : [['วันนี้', long(f.today)], ['7 วัน', long(f.week ?? 0)]])] as [string, string][];
    return `${back}<div class="door"><span class="mug big ${doingNow(as(f), now)}">${face(f.species)}</span><h3 tabindex="-1">${esc(f.name)}</h3>${st || f.town ? `<p>${[st, f.town].filter(Boolean).map(esc).join(' · ')}</p>` : ''}</div>
${facts.length ? `<dl class="tally">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}
<div class="row"><button class="btn" type="button" data-write="${f.id}">เขียนโปสการ์ด</button>${f.isle ? `<button class="btn main" type="button" data-visit="${f.id}">ไปเที่ยวเกาะ</button>` : ''}</div>${f.isle ? '' : '<p class="hint">เพื่อนยังไม่เปิดเกาะให้เที่ยว</p>'}${problem()}
<div class="ends"><button type="button" class="text" data-act="remove"${off()}>${sure === 'remove' ? 'แน่ใจ ลบเลย' : 'ลบเพื่อน'}</button><button type="button" class="text" data-act="block"${off()}>${sure === 'block' ? 'แน่ใจ บล็อกเลย' : 'บล็อก'}</button><button type="button" class="text" data-act="report">แจ้งปัญหา</button></div>${sure === 'block' ? '<p class="hint flat">โปสการ์ดกับข้อความของคนนี้จะหายไป และเขาจะหาคุณไม่เจอ</p>' : ''}`;
  }
  function privacy(s: Social): string {
    return `${back}${choices(s)}${problem()}
<h3 class="part">รหัสเพื่อน</h3><p class="hint flat">ถ้ารหัสหลุดไปหาคนอื่น เปลี่ยนใหม่ได้ เพื่อนเดิมยังอยู่ครบ</p><button class="btn wide" type="button" data-act="renew"${off()}>เปลี่ยนรหัส</button>
${s.blocked.length ? `<h3 class="part">ที่บล็อกไว้</h3><ul class="kin">${s.blocked.map((p) => `<li><span class="mug">${face(p.species)}</span><span class="says"><b>${esc(p.name)}</b></span><button type="button" class="text" data-k="u${p.id}" data-unblock="${p.id}"${off()}>เลิกบล็อก</button></li>`).join('')}</ul>` : ''}
<h3 class="part">เลิกใช้หน้าเพื่อน</h3><p class="hint flat">รายชื่อเพื่อน สมุดเยี่ยม และโปสการ์ดจะถูกลบ ส่วนเกาะกับของขวัญที่รับแล้วยังอยู่</p><button class="btn wide${sure === 'stop' ? ' danger' : ''}" type="button" data-act="stop"${off()}>${sure === 'stop' ? 'แน่ใจ ลบเลย' : 'เลิกใช้และลบ'}</button>`;
  }

  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const now = Date.now(), s = us.social, f = s?.friends.find((x) => x.id === one);
    if (view === 'person' && !f) view = 'list';
    const html = !h.signedIn() ? outside() : !s ? (us.snag ? `<p class="none">${SNAGS[us.snag]}</p><button class="btn wide" type="button" data-act="again">ลองใหม่</button>` : '<p class="none">กำลังโหลด</p>')
      : !s.code ? begin() : found ? meet(found) : `${s.muted ? `<p class="wrong">${SNAGS.muted}</p>` : ''}${view === 'privacy' ? privacy(s) : view === 'person' ? person(f!, now) : list(s, now)}`;
    if (html === was) return;
    was = html; swap(body, html);
  }
  const again = (): void => { was = ''; paint(); };
  function show(v: View, id = ''): void { view = v; one = id; wrong = sure = ''; again(); body.scrollTop = 0; body.querySelector<HTMLElement>('h3[tabindex]')?.focus({ preventScroll: true }); }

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
    forget(); show('list'); h.tell(now ? `เป็นเพื่อนกับ ${name} แล้ว` : `ส่งคำขอถึง ${name} แล้ว รอเพื่อนกดรับ`);
  }
  async function pass(code: string): Promise<void> {
    const url = `${location.origin}/?friend=${code}`, text = 'มาเป็นเพื่อนกันบน Focus Island';
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Focus Island', text, url }); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); h.tell('คัดลอกลิงก์ชวนเพื่อนแล้ว ส่งให้เพื่อนได้เลย'); } catch { prompt('คัดลอกลิงก์นี้ส่งให้เพื่อน', url); }
  }
  const change = (next: Partial<Privacy>): void => {
    const s = us.social;
    if (!s?.code) { draft = { ...draft, ...next }; paint(); return; }
    void run('privacy', { island: s.island, stats: s.stats, status: s.status, ...next }).then((ok) => { if (ok && us.social?.status) us.report(); });
  };

  body.addEventListener('submit', (e) => { e.preventDefault(); void invite(String(new FormData(e.target as HTMLFormElement).get('code') ?? '')); });
  body.addEventListener('input', (e) => { if (e.target instanceof HTMLInputElement) tried = e.target.value; });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button[type="button"]'), s = us.social;
    if (!b) return;
    const d = b.dataset, once = sure, friend = (id: string | undefined): Friend | undefined => s?.friends.find((f) => f.id === id), who = friend(one);
    sure = '';
    const go = (f: Friend): void => { box.hidePopover(); h.visit(f); };
    if (d.view) show(d.view as View);
    else if (d.person) show('person', d.person);
    else if (d.visit) go(friend(d.visit)!);
    else if (d.write) { box.hidePopover(); h.write(friend(d.write)!); }
    else if (d.yes) { const p = s?.asks.find((x) => x.id === d.yes); void run('yes', { id: d.yes }).then((ok) => { if (ok) h.tell(`เป็นเพื่อนกับ ${p?.name ?? 'เพื่อน'} แล้ว`); }); }
    else if (d.no || d.cancel) void run('no', { id: d.no ?? d.cancel });
    else if (d.unblock) void run('unblock', { id: d.unblock });
    else if (d.isle) change({ island: Number(d.isle) as Open });
    else if (d.turn === 'stats' || d.turn === 'status') change({ [d.turn]: b.ariaChecked !== 'true' });
    else if (d.act === 'login') { away = !!found; box.hidePopover(); h.login(); }
    else if (d.act === 'again') void us.ask('now');
    else if (d.act === 'start') void run('start', { ...draft }).then((ok) => { if (ok) { if (found) void add(); else show('list'); } });
    else if (d.act === 'later') { forget(); wrong = ''; again(); }
    else if (d.act === 'peek' && found) { const f = found, code = invited; if (h.signedIn()) forget(); box.hidePopover(); h.visit({ code, name: f.name, species: f.species }); }
    else if (d.act === 'add') void add();
    else if (d.act === 'invite' && s) void pass(s.code);
    else if (d.act === 'book') { box.hidePopover(); h.book(); }
    else if (d.act === 'renew') void run('renew').then((ok) => { if (ok) h.tell('เปลี่ยนรหัสเพื่อนแล้ว'); });
    else if (d.act === 'report' && who) { box.hidePopover(); h.report('name', who); }
    else if ((d.act === 'remove' || d.act === 'block') && who) {
      if (once !== d.act) { sure = d.act; paint(); return; }
      const what = d.act; void run(what, { id: who.id }).then((ok) => { if (ok) { show('list'); h.tell(what === 'block' ? `บล็อก ${who.name} แล้ว` : `ลบ ${who.name} ออกจากเพื่อนแล้ว`); } });
    } else if (d.act === 'stop') { if (once !== 'stop') { sure = 'stop'; paint(); return; } void run('stop').then((ok) => { if (ok) { draft = { ...SHUT }; show('list'); h.tell('ลบข้อมูลในหน้าเพื่อนแล้ว'); } }); }
  });
  box.addEventListener('toggle', (e) => {
    const open = (e as ToggleEvent).newState === 'open';
    us.watch('friends', open); clearInterval(beat);
    if (open) { again(); body.scrollTop = 0; beat = window.setInterval(() => { if (!document.hidden) paint(); }, 15_000); } else { sure = wrong = ''; view = 'list'; }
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
