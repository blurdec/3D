import { ARTS, BADGES, holds, isBadge, paid, posts, ripe, waiting, type Daily, type Fete, type Gift, type Post, type State, type Task, type Weekly } from '../club';
import type { Clubhouse, Oops } from '../clubhouse';
import { streak } from '../daily';
import { RATES, type Line } from '../economy';
import { good$, isGood } from '../goods';
import { companion, nameOfPal } from '../pal';
import { purse } from '../purse';
import type { Save } from '../save';
import { live } from '../site';
import { dayKey } from '../stats';
import { temperOf, type Temper } from '../temper';
import { english } from '../tongue';
import type { Art as Drawn } from '../road';
import { artOf } from './arts';
import { $, esc, icon, swap } from './dom';
import present from './icons/present.webp';
import shell from './icons/shell.webp';
import { PHOTOS, BACKS } from './portraits';
import { ledger, shells, whatFor } from './shop';
import { shot } from './shots';

export type Side = 'day' | 'gifts' | 'more' | 'purse';
const SIDES: Record<Side, string> = { day: 'วันนี้', gifts: 'ของขวัญ##club', more: 'พิเศษ##club', purse: 'เปลือกหอย' };
const n$ = (n: number): string => n.toLocaleString('th-TH');
/** What stands on the board. */
const DAILY: Record<Daily, (need: number) => string> = {
  f25: (n) => `โฟกัสให้ครบ ${n} นาที`, f50: (n) => `โฟกัสให้ครบ ${n} นาที`, r2: (n) => `โฟกัส ${n} รอบ`, sub: () => 'เลือกวิชาแล้วโฟกัสหนึ่งรอบ', task: () => 'ทำงานในสมุดงานเสร็จหนึ่งงาน', cards: (n) => `ทบทวนแฟลชการ์ด ${n} ใบ`, friend: () => 'อ่านพร้อมเพื่อนหนึ่งรอบ',
};
const WEEKLY: Record<Weekly, (need: number) => string> = { hours: (n) => `โฟกัสรวม ${Math.round(n / 60)} ชั่วโมง`, rounds: (n) => `โฟกัสครบ ${n} รอบ`, days: (n) => `มาโฟกัส ${n} วัน`, tasks: (n) => `ทำงานเสร็จ ${n} งาน`, lessons: (n) => `ทบทวนบทเรียน ${n} ใบ` };
const COUNT: Record<string, (need: number) => string> = { min: (n) => `โฟกัสรวม ${n$(n)} นาที`, rounds: WEEKLY.rounds, days: WEEKLY.days, tasks: WEEKLY.tasks, cards: WEEKLY.lessons, friend: (n) => `อ่านพร้อมเพื่อน ${n} รอบ` };
const ONCE: Record<string, readonly [name: string, art: Drawn]> = {
  tour: ['เดินเที่ยวเกาะจบครั้งแรก', 'flag'], names: ['ตั้งชื่อเกาะและเพื่อนคู่ใจ', 'notebook'], plant: ['ปลูกต้นไม้ต้นแรก', 'can'], decor: ['แต่งเกาะครั้งแรก', 'shovel'], pals: ['มีเพื่อนคนแรก', 'friends'], together: ['อ่านพร้อมเพื่อนครั้งแรก', 'reading'],
  goods10: ['สะสมของครบ 10 แบบ', 'scrapbook'], goods50: ['สะสมของครบ 50 แบบ', 'scrapbook'], d30: ['อยู่บนเกาะครบ 30 วัน', 'years'], d100: ['อยู่บนเกาะครบ 100 วัน', 'years'],
};
/** What counts towards it, where that is not plain. */
const FINE: Record<string, string> = { task: 'นับงานที่ใช้เวลาโฟกัสไปแล้วอย่างน้อย 10 นาที', friend: 'โฟกัสช่วงเดียวกับเพื่อนหรือคนในกลุ่มอย่างน้อย 10 นาที', sub: 'รอบละ 10 นาทีขึ้นไป', r2: 'รอบละ 10 นาทีขึ้นไป' };
/** Where to do it. */
const WAY: Record<string, string> = { task: 'plan', cards: 'plan', tasks: 'plan', lessons: 'plan', friend: 'group', sub: 'subjects', plant: 'garden', pals: 'friends', together: 'group', names: 'me', goods10: 'shop', goods50: 'shop' };
const OOPS: Record<Oops, string> = {
  done: 'รับไปแล้ว', cap: 'วันนี้รับรางวัลเล็กๆ ครบแล้ว พรุ่งนี้มาใหม่นะ', wait: 'ยังไม่ครบเงื่อนไข', gone: 'รางวัลนี้หมดเวลาแล้ว', closed: 'ส่วนนี้ปิดอยู่ตอนนี้', code: 'ไม่พบโค้ดนี้ ลองดูตัวอักษรอีกครั้ง', early: 'โค้ดนี้ยังไม่ถึงวันเริ่มใช้', over: 'หมดอายุแล้ว', used: 'บัญชีนี้ใช้โค้ดนี้ไปแล้ว', empty: 'โค้ดนี้มีคนใช้ครบจำนวนแล้ว',
  'not you': 'โค้ดนี้ให้เฉพาะบางบัญชี บัญชีนี้ใช้ไม่ได้', 'slow down': 'ลองบ่อยเกินไป รอหนึ่งนาทีแล้วลองใหม่', 'signed out': 'เข้าสู่ระบบอีกครั้งเพื่อรับรางวัล', offline: 'ตอนนี้ไม่มีเน็ต รางวัลยังรออยู่ กลับมารับได้เมื่อต่อเน็ต', server: 'รับไม่สำเร็จ ลองใหม่อีกครั้ง',
};
const BRINGS: Record<Temper, readonly ((name: string) => string)[]> = {
  cuddly: [(n) => `${n}เก็บอะไรบางอย่างมาฝากคุณด้วย!`, () => 'วันนี้ตั้งใจมากเลยนะ เก่งที่สุดเลย ♡'], cheerful: [(n) => `${n}วิ่งไปหามาให้เลยนะ!`, () => 'เก่งมากเลย รอบหน้าเอาอีกไหม'], shy: [() => 'คือว่า อันนี้ให้นะ', (n) => `${n}แอบเก็บไว้ให้คุณคนเดียวเลย`],
  warm: [() => 'เหนื่อยไหม นี่ของฝากเล็กๆ จากเรา', (n) => `${n}ภูมิใจในตัวคุณนะ`], witty: [() => 'ทายสิว่าในกล่องมีอะไร', (n) => `${n}ใช้ทางลัดไปเอามาเลยนะ`], calm: [() => 'ค่อยๆ เปิดดูนะ ไม่ต้องรีบ', (n) => `${n}เจอของดีระหว่างรอคุณ`],
};
export const bringWords = (s: Save, turn: number): string => { const who = companion(s.pals), all = BRINGS[temperOf(s.things, who)]; return all[turn % all.length]!(nameOfPal(s.pals)); };
const DAY = new Intl.DateTimeFormat(english ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short' }), LONG = new Intl.DateTimeFormat(english ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
const dates = (from: string, to: string): string => (from === to ? DAY.format(new Date(`${from}T12:00:00`)) : `${DAY.format(new Date(`${from}T12:00:00`))} – ${DAY.format(new Date(`${to}T12:00:00`))}`);
/** How long until then, in the largest two units. */
function until(ms: number): string { const m = Math.max(1, Math.ceil(ms / 60_000)), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? `${d} วัน ${h % 24} ชม.` : h ? `${h} ชม. ${m % 60} นาที` : `${m} นาที`; }

export interface ClubHands {
  save(): Save; club: Clubhouse; loose: boolean; /** Someone could sign in, and has not. */ guest(): boolean; go(window: string): void; tell(text: string): void; coin(): void; cheer(): void;
}
export interface ClubWindow { open(side?: Side): void; paint(): void; /** How many things wait to be taken or read. */ news(): number; /** The present the companion holds. */ gift(): Promise<void>; /** Says what went wrong. */ oops(e: Oops): void }

/** Shell Club: today's rewards, presents and codes, what is paid once, and where every shell came from. */
export function setupClub(h: ClubHands): ClubWindow {
  const box = $('club'), body = $('club-body');
  let side: Side = 'day', letter: string | undefined, loot: (Gift & { title: string; by?: string; read?: string }) | undefined, busy = '', wrong = '', typed = '', days = 7, was = '', next: Side | undefined, clock = 0, turn = 0;
  const on = (p: (typeof live.site.club.on)[number]): boolean => live.site.club.on.includes(p), left = (): number => purse(h.save(), Date.now(), h.loose).left;
  const parts = (): Side[] => (['day', 'gifts', 'more', 'purse'] as const).filter((s) => s === 'day' || s === 'purse' || (s === 'gifts' ? on('codes') || on('mail') || badges().length > 0 : on('once') || on('fest')));
  const badges = (): { badge: keyof typeof BADGES; at: number }[] => [...new Map(paid(h.save().things).flatMap((p) => (isBadge(p.badge) ? [[p.badge, { badge: p.badge, at: p.at }] as const] : []))).values()];
  const news = (s: Side): number => { const st = h.club.state; if (!st) return 0; const m = posts(st).length, more = [...(st.once ?? []), ...(st.fests ?? []).flatMap((f) => f.tasks)].filter(ripe).length; return s === 'gifts' ? m : s === 'more' ? more : s === 'day' ? waiting(st) - more : 0; };

  /* One line of the board. */
  const nameOf = (t: Task): string => (t.key === 'all' ? (t.source === 'day' ? 'ทำครบทั้งสามข้อ' : 'ทำครบทุกข้อ') : t.source === 'day' ? DAILY[t.key as Daily](t.need) : t.source === 'week' ? WEEKLY[t.key as Weekly](t.need) : t.source === 'fest' ? COUNT[t.key]!(t.need) : /^y\d+$/.test(t.ref) ? `ครบรอบ ${t.ref.slice(1)} ปีบนเกาะ` : ONCE[t.ref]?.[0] ?? '');
  const count = (t: Task): string => { const mins = t.key === 'f25' || t.key === 'f50' || t.key === 'hours' || t.key === 'min'; return mins && t.need >= 120 ? `${n$(Math.floor(t.have / 6) / 10)} / ${n$(t.need / 60)} ชม.` : `${n$(t.have)} / ${n$(t.need)}${mins ? ' นาที' : ''}`; };
  const prize = (g: { pay?: number; shells?: number; good?: string; goods?: readonly string[]; badge?: string }): string => { const s = g.pay ?? g.shells ?? 0, all = g.goods ?? (g.good ? [g.good] : []); return `<span class="prize">${s ? shells(s) : ''}${all.map((x) => `<span class="ware1">${shot(x)}<i class="sr">${isGood(x) ? good$(x).name : ''}</i></span>`).join('')}${g.badge && isBadge(g.badge) ? `<span class="ware1">${artOf(BADGES[g.badge].art)}<i class="sr">${BADGES[g.badge].name}</i></span>` : ''}</span>`; };
  function line(t: Task, old = false): string {
    const id = `${t.source}/${t.ref}/${t.key}`, full = ripe(t), name = nameOf(t), way = !t.got && !full ? WAY[t.source === 'once' ? t.ref : t.key] : undefined, fine = FINE[t.key], art = t.source === 'once' ? artOf(ONCE[t.ref]?.[1] ?? 'years') : '';
    return `<li class="${[t.got && 'got', full && 'ripe', t.key === 'all' && 'all'].filter(Boolean).join(' ')}">${art}<div><b>${name}</b>${prize(t)}${old ? `<small>${t.source === 'week' ? 'ทำครบเมื่อสัปดาห์ก่อน ยังรับได้' : 'ทำเสร็จเมื่อวาน ยังรับได้'}</small>` : t.got ? '' : `<span class="far"><i style="--p:${Math.min(1, t.have / t.need)}" role="progressbar" aria-label="${name}" aria-valuemin="0" aria-valuemax="${t.need}" aria-valuenow="${t.have}"></i><small>${count(t)}</small></span>${fine ? `<small>${fine}</small>` : ''}`}</div>
${t.got ? `<span class="taken">${icon('check')}<i class="sr">รับแล้ว</i></span>` : full ? `<button type="button" class="btn main" data-k="${id}" data-take="${id}"${busy === id ? ' aria-busy="true"' : ''} aria-label="รับรางวัล ${name}">รับ##club</button>` : way ? `<button type="button" class="btn" data-k="${id}" data-way="${way}" aria-label="ไปที่ ${name}">ไปทำ</button>` : ''}</li>`;
  }
  const board = (title: string, list: readonly Task[] | undefined, end?: string, old = false): string => (list?.length ? `<section class="plankboard"><header><h3>${title}</h3>${end ? `<small>${end}</small>` : ''}</header><ul class="quests">${list.map((t) => line(t, old)).join('')}</ul></section>` : '');
  const ask = (): string => (live.site.club.on.length && h.guest() ? `<div class="none"><img src="${present}" alt="" width="192" height="192"><p><b>เข้าสู่ระบบเพื่อรับรางวัลเพิ่ม</b>ภารกิจ ของขวัญ และโค้ดผูกกับบัญชี จึงไม่หายและไม่ซ้ำเมื่อเปลี่ยนเครื่อง</p><button type="button" class="btn main" data-way="me">เข้าสู่ระบบ</button></div>` : '');
  const wait = (): string => (h.club.on && !h.club.state ? (h.club.snag ? `<div class="none"><p>${OOPS[h.club.snag]}</p><button type="button" class="btn" data-again>ลองอีกครั้ง</button></div>` : '<p class="none" role="status">กำลังดูรางวัลของวันนี้</p>') : '');

  function today(s: State | undefined): string {
    const c = streak(h.save().things, Date.now()), who = companion(h.save().pals), p = s?.pal, wait_ = p ? p.ready + Number(!!p.born) : 0, sea = s?.sea, found = sea?.filter((x) => x.shells !== undefined).length ?? 0;
    return `<section class="stripe"><img src="${shell}" alt="" width="192" height="192"><div><b>มาต่อเนื่อง ${c.days} วัน</b><small>${c.pay ? `วันนี้ได้ ${c.pay} เปลือกหอยแล้ว` : 'เปิดเกาะก็ได้รางวัลของวันนั้นเลย'}</small></div><button type="button" class="btn" data-way="daily">ดูบัตร</button></section>
${p && wait_ ? `<section class="stripe pal"><img class="face" src="${PHOTOS[who]}" style="background:${BACKS[who]}" alt="" width="552" height="624"><div><b>${p.born ? `วันนี้วันเกิด${esc(nameOfPal(h.save().pals))}` : `${esc(nameOfPal(h.save().pals))}มีของมาฝาก`}</b><small>${p.born ? 'มีขนมเค้กเก็บไว้ให้คุณด้วย' : `รออยู่ ${wait_} กล่อง`}</small></div><button type="button" class="btn main" data-k="pal" data-pal${busy === 'pal' ? ' aria-busy="true"' : ''}>เปิด</button></section>` : ''}
${board('ยังรอให้รับ', s?.late, undefined, true)}${board('ภารกิจวันนี้', s?.day3, s && `เริ่มใหม่ในอีก ${until(s.next - now())}`)}
${sea ? `<section class="stripe"><img src="${shell}" alt="" width="192" height="192"><div><b>${found < sea.length ? `เปลือกหอยบนชายหาดเหลือ ${sea.length - found} จุด` : 'เก็บเปลือกหอยบนชายหาดครบแล้ว'}</b><small>${found < sea.length ? `เก็บแล้ว ${found} จาก ${sea.length} แตะที่เปลือกหอยเรืองแสงบนเกาะ` : 'พรุ่งนี้คลื่นจะพามาใหม่'}</small></div>${found < sea.length ? '<button type="button" class="btn" data-beach>ไปหา</button>' : ''}</section>` : ''}
${board('ความท้าทายสัปดาห์นี้', s?.week3, s && `เหลืออีก ${until(s.monday - now())}`)}${s && (s.day3 || s.sea || s.pal) ? `<p class="hint">รางวัลเล็กๆ ของวันนี้รับแล้ว ${s.cap.got} จากไม่เกิน ${s.cap.most} เปลือกหอย เวลาโฟกัสได้เต็มเสมอ ไม่นับรวมในนี้</p>` : ''}${wait()}${ask()}`;
  }
  const words = (m: Post): { title: string; body: string } => (english && m.en) || m;
  const stateOf = (m: Post): string => (m.got ? 'รับแล้ว' : m.ends <= now() ? 'หมดอายุ' : !m.read ? 'ยังไม่อ่าน' : holds(m) ? 'ยังไม่ได้รับ' : 'อ่านแล้ว');
  const now = (): number => h.club.now();
  function gifts(s: State | undefined): string {
    const mail = s?.mail ?? [], open = mail.filter((m) => holds(m) && !m.got && m.ends > now()), mine = badges();
    return `${on('codes') && !h.guest() ? `<form class="codebox"><label class="field">ใส่โค้ดของขวัญ<input name="code" data-k="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="32" enterkeyhint="go" placeholder="ISLAND2027" value="${esc(typed)}"></label><button type="submit" class="btn main" data-k="use"${busy === 'code' ? ' aria-busy="true"' : ''}>เปิดของขวัญ</button>${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}</form>` : ''}
${s?.mail ? `<header class="heading"><h3>กล่องของขวัญ</h3>${open.length > 1 ? `<button type="button" class="btn" data-k="all" data-all${busy === 'mail' ? ' aria-busy="true"' : ''}>รับทั้งหมด ${open.length}</button>` : ''}</header>${mail.length ? `<ul class="post">${mail.map((m) => { const old = m.ends <= now() && !m.got, fresh = !m.read && !old; return `<li><button type="button" data-k="m-${m.id}" data-mail="${m.id}" class="${[fresh && 'new-mail', old && 'old'].filter(Boolean).join(' ')}">${artOf(ARTS[m.art])}<span><b>${esc(words(m).title)}</b><small>${DAY.format(m.at)}${holds(m) && !m.got && !old ? ` · รับได้ถึง ${DAY.format(m.ends)}` : ''}</small></span><i>${stateOf(m)}</i></button></li>`; }).join('')}</ul>` : `<div class="none"><img src="${present}" alt="" width="192" height="192"><p><b>ยังไม่มีของขวัญ</b>จดหมายจากทีมเกาะจะมาอยู่ตรงนี้</p></div>`}` : ''}
${s?.codes?.length ? `<h3 class="part">โค้ดที่ใช้แล้ว</h3><ul class="usedcodes">${s.codes.map((c) => `<li><span><b>${esc(c.name)}</b><small>${LONG.format(c.at)}</small></span>${prize(c)}</li>`).join('')}</ul>` : ''}
${mine.length ? `<h3 class="part">เหรียญของฉัน</h3><ul class="medals">${mine.map(({ badge, at }) => `<li>${artOf(BADGES[badge].art)}<b>${BADGES[badge].name}</b><small>${BADGES[badge].say}</small><small>${LONG.format(at)}</small></li>`).join('')}</ul>` : ''}${wait()}${ask()}`;
  }
  const sheet = (m: Post): string => { const w = words(m), can = holds(m) && !m.got && m.ends > now(); return `<button type="button" class="text back" data-back>${icon('paw')}ของขวัญทั้งหมด</button>
<article class="letter fromus" style="--stamp:var(--tone)"><span class="stamp">${artOf(ARTS[m.art])}</span><time datetime="${new Date(m.at).toISOString()}">${LONG.format(m.at)}</time><h3 tabindex="-1">${esc(w.title)}</h3>${w.body.split('\n').filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('')}<footer>จากทีม Focus Island</footer></article>
${holds(m) ? `<div class="parcel2">${prize(m)}${m.got ? '<b>รับแล้ว</b>' : can ? `<button type="button" class="btn main" data-k="get" data-get="${m.id}"${busy === 'mail' ? ' aria-busy="true"' : ''}>เปิดกล่อง</button>` : '<b>หมดเวลารับแล้ว</b>'}</div>${can ? `<p class="hint">รับได้ถึง ${LONG.format(m.ends)}</p>` : ''}` : ''}`; };
  function fest(f: Fete): string { const w = (english && f.en) || f; return `<section class="feastcard"><h3>${esc(w.title)}</h3><p>${esc(w.body)}</p><small>${dates(f.from, f.to)}</small></section>${board('ภารกิจเทศกาล', f.tasks)}`; }
  const more = (s: State | undefined): string => `${(s?.fests ?? []).map(fest).join('')}${s?.soon?.length ? `<h3 class="part">ปฏิทินกิจกรรม</h3><ul class="calendar">${s.soon.map((e) => { const w = (english && e.en) || e; return `<li><time>${dates(e.from, e.to)}</time><span><b>${esc(w.title)}</b><small>${esc(w.body)}</small></span></li>`; }).join('')}</ul>` : ''}${s?.fests && !s.fests.length && !s.soon?.length ? '<p class="none">ช่วงนี้ยังไม่มีกิจกรรม</p>' : ''}
${board('รับได้ครั้งเดียว', s?.once && [...s.once].filter((t) => !t.got).sort((a, b) => Number(ripe(b)) - Number(ripe(a))))}${s?.once?.some((t) => t.got) ? `<details class="done"><summary>รับไปแล้ว ${s.once.filter((t) => t.got).length} อย่าง</summary><ul class="quests">${s.once.filter((t) => t.got).map((t) => line(t)).join('')}</ul></details>` : ''}${wait()}${ask()}`;
  function till(s: State | undefined): string {
    const { lines } = purse(h.save(), Date.now(), h.loose), day = dayKey(Date.now()), mine = lines.filter((l) => dayKey(l.at) === day), into = mine.filter((l) => l.shells > 0).reduce((n, l) => n + l.shells, 0), out = mine.reduce((n, l) => n + Math.max(0, -l.shells), 0), from = new Map<string, number>();
    for (const l of lines) if (l.shells > 0) { const k = kindOf(l); from.set(k, (from.get(k) ?? 0) + l.shells); }
    const all = [...from.values()].reduce((a, b) => a + b, 0), open = s ? waiting(s) + (s.mail ?? []).filter((m) => holds(m) && !m.got && m.ends > now()).length : 0;
    return `<dl class="till3"><div><dt>มีอยู่</dt><dd>${shells(left())}</dd></div><div><dt>วันนี้ได้</dt><dd>+${n$(into)}</dd></div><div><dt>วันนี้ใช้</dt><dd>${n$(out)}</dd></div></dl>
${open ? `<button type="button" class="btn main wide" data-side="${s!.mail?.some((m) => holds(m) && !m.got && m.ends > now()) && !waiting(s!) ? 'gifts' : news('day') ? 'day' : 'more'}">มีรางวัลรอรับ ${open} อย่าง</button>` : ''}
${all ? `<h3 class="part">ได้มาจากไหน</h3><ul class="sources">${[...from].sort((a, b) => b[1] - a[1]).map(([name, n]) => `<li><span>${name}</span><i style="--p:${n / all}"></i><b>${n$(n)}</b></li>`).join('')}</ul>` : ''}
<h3 class="part">หาเพิ่มได้อย่างไร</h3><ul class="howto"><li>โฟกัส 1 นาทีได้ ${RATES.minute} เปลือกหอย เป็นทางหลักและไม่ต้องรับเอง</li><li>ครบเป้าหมายรายวันได้เพิ่ม ${RATES.goal.day} รายสัปดาห์ได้เพิ่ม ${RATES.goal.week}</li><li>เปิดเกาะทุกวันได้รางวัลมาต่อเนื่อง</li>${live.site.club.on.length ? '<li>ทำภารกิจ เปิดของขวัญ และเก็บเปลือกหอยเป็นรางวัลเสริม</li>' : ''}</ul>
<h3 class="part">รายการทั้งหมด</h3>${ledger(lines, days)}`;
  }
  const kindOf = (l: Line): string => (l.what === 'round' ? 'เวลาโฟกัส' : l.what === 'club' || l.what === 'hello' ? whatFor(l) : l.what === 'visit' ? 'มาต่อเนื่องทุกวัน' : l.what === 'day' || l.what === 'week' ? 'เป้าหมายที่ทำครบ' : 'ตราและจำนวนรอบ');
  /** The box opens, and what was in it comes out one after the other. */
  function opened(l: NonNullable<typeof loot>): string {
    const all = [...(l.shells ? [`<li class="big1"><img src="${shell}" alt="" width="192" height="192"><b>+${n$(l.shells)}</b><small>เปลือกหอย</small></li>`] : []), ...l.goods.map((g) => `<li>${shot(g)}<b>${isGood(g) ? good$(g).name : ''}</b></li>`), ...(isBadge(l.badge) ? [`<li>${artOf(BADGES[l.badge].art)}<b>${BADGES[l.badge].name}</b><small>เหรียญ</small></li>`] : [])], who = companion(h.save().pals);
    return `<div class="unbox" role="status"><div class="lid"><i class="rays"></i><img src="${present}" alt="" width="192" height="192"></div>${l.by ? `<p class="quoted"><img class="face" src="${PHOTOS[who]}" style="background:${BACKS[who]}" alt="" width="552" height="624"><q>${esc(l.by)}</q></p>` : ''}<h3 tabindex="-1">${esc(l.title)}</h3><ul class="loot">${all.join('')}</ul>${l.goods.length ? '<p class="soft mid">ของอยู่ในกระเป๋าแล้ว วางได้ในหน้าแต่งเกาะ</p>' : ''}<button type="button" class="btn main wide" data-k="keep" data-keep>เก็บไว้เลย</button></div>`;
  }
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const s = h.club.state, sides = parts(); if (!sides.includes(side)) side = 'day';
    const m = letter ? s?.mail?.find((x) => x.id === letter) : undefined;
    const html = loot ? opened(loot) : m ? sheet(m) : `<div class="till">${shells(left())}</div><div class="pick" role="group" aria-label="ส่วนของ Shell Club">${sides.map((k) => { const n = news(k); return `<button type="button" data-k="s-${k}" data-side="${k}" aria-pressed="${k === side}">${SIDES[k]}${n ? ` <i class="count">${n}</i>` : ''}</button>`; }).join('')}</div>${side === 'day' ? today(s) : side === 'gifts' ? gifts(s) : side === 'more' ? more(s) : till(s)}`;
    if (html !== was) { was = html; swap(body, html); }
  }
  function show(l: NonNullable<typeof loot>): void { loot = l; was = ''; paint(); body.scrollTop = 0; body.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true }); h.coin(); }
  async function run(key: string, what: Parameters<Clubhouse['act']>[0], send: Record<string, unknown>, title: string, by?: string): Promise<boolean> {
    if (busy) return false;
    busy = key; wrong = ''; paint();
    const { got, error } = await h.club.act(what, send); busy = '';
    if (got) { if (!box.matches(':popover-open')) box.showPopover(); show({ ...got, title, ...(by && { by }) }); if (by) h.cheer(); return true; }
    if (what === 'code') wrong = OOPS[error ?? 'server']; else h.tell(OOPS[error ?? 'server']);
    was = ''; paint(); return false;
  }
  async function gift(): Promise<void> { const p = h.club.state?.pal; if (!p) return; const name = nameOfPal(h.save().pals); await run('pal', 'pal', p.born ? { born: true } : {}, p.born ? `วันเกิดของ${name}` : `ของฝากจาก${name}`, p.born ? 'วันนี้วันเกิดเราล่ะ แบ่งเค้กให้นะ' : bringWords(h.save(), turn++)); }
  body.addEventListener('submit', (e) => { e.preventDefault(); const f = e.target as HTMLFormElement; typed = String(new FormData(f).get('code') ?? ''); if (typed.replace(/[^\p{L}\p{N}]/gu, '').length < 4) { wrong = OOPS.code; paint(); return; } void run('code', 'code', { code: typed }, 'โค้ดใช้ได้ เย้!').then((ok) => { if (ok) typed = ''; }); });
  body.addEventListener('input', (e) => { typed = (e.target as HTMLInputElement).value; });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.type === 'submit') return; const d = b.dataset;
    if (d.side) { side = d.side as Side; wrong = ''; paint(); body.scrollTop = 0; body.querySelector<HTMLElement>(`[data-k="s-${side}"]`)?.focus({ preventScroll: true }); }
    else if (d.take) { const [source, ref, key] = d.take.split('/') as [string, string, string]; void run(d.take, 'take', { source, ref, key }, 'เก่งมาก ทำครบแล้ว'); }
    else if (d.way) { box.hidePopover(); h.go(d.way); }
    else if ('beach' in d) { box.hidePopover(); h.go('beach'); }
    else if ('pal' in d) void gift();
    else if (d.mail) { letter = d.mail; paint(); body.scrollTop = 0; body.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true }); if (!h.club.state?.mail?.find((m) => m.id === d.mail)?.read) void h.club.act('read', { id: d.mail }); }
    else if (d.get) void run('mail', 'mail', { id: d.get }, 'เปิดของขวัญแล้ว');
    else if ('all' in d) void run('mail', 'mail', { all: true }, 'เปิดของขวัญครบทุกกล่อง');
    else if ('back' in d) { const id = letter; letter = undefined; paint(); body.querySelector<HTMLElement>(`[data-mail="${id}"]`)?.focus(); }
    else if ('keep' in d) { loot = undefined; letter = undefined; was = ''; paint(); body.scrollTop = 0; body.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true }); }
    else if ('again' in d) void h.club.glance(true);
    else if (d.do === 'more') { days += 14; paint(); }
  });
  box.addEventListener('toggle', (e) => {
    const isOn = (e as ToggleEvent).newState === 'open'; clearInterval(clock); if (!isOn) { loot = letter = undefined; return; }
    if (next) side = next; next = undefined; was = ''; wrong = ''; days = 7; paint(); if (!loot) body.scrollTop = 0; void h.club.glance(true); clock = window.setInterval(() => { if (h.club.state && now() >= h.club.state.next) void h.club.glance(true); paint(); }, 30_000);
  });
  return { open(to) { if (to) side = next = to; if (box.matches(':popover-open')) paint(); else box.showPopover(); }, paint, news: () => (h.club.state ? waiting(h.club.state) + posts(h.club.state).length : 0), gift, oops: (e) => h.tell(OOPS[e]) };
}
