import { qrArt } from './qr';
import type { Species } from '../card';
import { ago, came, codeOf, REACTIONS, doingNow, FOCUS_LENGTHS, GOALS, LIMITS, minutesOn, pretty, ranked, seated, ticking, type Circle, type Mate } from '../group';
import { back, dayKey, long } from '../stats';
import { english } from '../tongue';
import type { Together, Trouble } from '../together';
import { $, esc, icon, say } from './dom';
import { keep } from './keep';
import { BACKS, PHOTOS } from './portraits';

type View = 'room' | 'rank' | 'days' | 'history' | 'edit' | 'new';
const SAYS: Record<Trouble, string> = { '': '', offline: 'ต่ออินเทอร์เน็ตไม่ได้ ลองใหม่อีกครั้ง', code: 'ไม่พบกลุ่มนี้ เช็กรหัสอีกครั้ง หรือขอรหัสใหม่จากเพื่อน', full: `กลุ่มนี้เต็มแล้ว รับได้ ${LIMITS.mates} คน`, groups: `อยู่ได้ครั้งละ ${LIMITS.groups} กลุ่ม ออกจากกลุ่มเก่าก่อนได้`, 'slow down': 'ลองบ่อยไป รอ 1 นาทีแล้วลองใหม่', closed: 'กลุ่มปิดปรับปรุงชั่วคราว รอบที่โฟกัสยังนับให้ครบ', 'focus-running': 'กลุ่มกำลังจับเวลาอยู่', server: 'ระบบกลุ่มขัดข้อง ลองใหม่อีกครั้ง' };
const DAY = new Intl.DateTimeFormat('th-TH', { weekday: 'narrow' }), hours = (g: number): string => `${g / 60} ชม.`;
const face = (s: Species): string => `<img src="${PHOTOS[s] ?? PHOTOS.cat}" alt="" width="552" height="624" style="background:${BACKS[s] ?? BACKS.cat}">`;

/** The window of the groups: who is reading now, who read most, and who came each day. */
export function setupGroup(us: Together, me: () => { name: string; species: Species }, named: (name: string) => void, tell: (text: string, undo?: { label: string; run: () => void }) => void, /** How many others are at it now. */ reading: (others: number) => void): { paint(): void; /** Ask to join whoever has this code. */ join(code: string): void } {
  const box = $('group'), body = $('group-body');
  let view: View = 'room', which = '', span: 'day' | 'week' = 'day', was = '', busy = false, wrong = '', invited = '', tried = '', guest: { name: string; count: number; goal: number } | undefined, sure = '', beat = 0;

  const week = (now: number): string[] => [6, 5, 4, 3, 2, 1, 0].map((n) => dayKey(back(now, n).getTime()));
  const circle = (): Circle | undefined => us.room?.circles.find((c) => c.id === which) ?? us.room?.circles[0];
  const state = (m: Mate, now: number): string => { const d = doingNow(m, now); return d === 'focus' ? 'กำลังโฟกัส' : d === 'rest' ? 'พักอยู่' : ago(m.seen, now); };
  const problem = (): string => (wrong ? `<p class="wrong" role="alert">${wrong}</p>` : '');
  const goals = (g: number): string => `<fieldset class="goal"><legend>เป้าต่อวันของกลุ่ม</legend><div class="wears">${GOALS.map((x) => `<label><input type="radio" name="goal" value="${x}"${x === g ? ' checked' : ''}>${hours(x)}</label>`).join('')}</div></fieldset>`;
  const called = (): string => `<label class="field">ชื่อที่เพื่อนเห็น<input name="who" maxlength="20" autocomplete="nickname" required value="${esc(me().name)}" placeholder="เช่น มิน"></label>`;

  function door(): string {
    if (invited) return `<form data-do="join" class="door"><div class="crowd">${face(me().species)}</div><h3>${guest ? `ชวนเข้ากลุ่ม ${esc(guest.name)}` : 'กำลังหากลุ่ม'}</h3>${guest ? `<p>มี ${guest.count} คน เป้าวันละ ${hours(guest.goal)}</p>` : ''}${called()}${problem()}<div class="row"><button class="btn" type="button" data-act="no">ไม่เข้า</button><button class="btn main" type="submit"${busy || !guest ? ' disabled' : ''}>เข้ากลุ่ม</button></div></form>${shared}`;
    return `<div class="door"><div class="crowd">${(['rabbit', 'cat', 'bear'] as const).map(face).join('')}</div><h3>อ่านด้วยกันกับเพื่อน</h3><p>เห็นว่าใครกำลังโฟกัสอยู่ เทียบเวลาของวัน และส่งกำลังใจให้กันได้</p></div>
<form data-do="new" class="stack">${called()}<label class="field">ชื่อกลุ่ม<input name="name" maxlength="${LIMITS.name}" autocomplete="off" required placeholder="เช่น เตรียมสอบ ม.6"></label>${goals(180)}<button class="btn main" type="submit"${busy ? ' disabled' : ''}>สร้างกลุ่ม</button></form>
<form data-do="code" class="stack or"><label class="field">มีรหัสจากเพื่อนแล้ว<span class="new"><input name="code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-EFGH" required value="${esc(tried)}"><button class="btn" type="submit"${busy ? ' disabled' : ''}>เข้ากลุ่ม</button></span></label></form>${problem()}${shared}`;
  }
  const shared = '<p class="hint">เพื่อนในกลุ่มเห็นชื่อนี้ สัตว์คู่หู เวลาโฟกัส และตอนที่กำลังจับเวลา แต่ไม่เห็นวิชาหรืองาน</p>';

  let scene = 'sea';
  function groupClock(c: Circle, leads: boolean): string {
    const active = (c.focusUntil ?? 0) > us.clock;
    const ready = !!c.mates.find(m => m.id === us.room!.me)?.ready;
    return `<section class="group-clock" ><h3>เวลาร่วมของกลุ่ม</h3>
      ${active ? `<time data-shared-clock>${ticking(((c.focusUntil ?? 0) - us.clock) / 60_000)}</time>` : '<p>กลุ่มยังไม่ได้เริ่มจับเวลา</p>'}
      ${active ? '' : `<button type="button" class="btn" data-ready aria-pressed="${ready}">${ready ? 'ยกเลิกความพร้อม' : 'พร้อมอ่าน'} · ${c.mates.filter(m => m.ready).length}/${c.mates.length}</button><small>สถานะพร้อมอยู่ได้ 10 นาที</small>`}
      ${leads ? active ? '<button type="button" class="text" data-focus-length="0">หยุดเวลาร่วม</button>' :
        `<div class="pick" role="group" aria-label="เริ่มเวลาร่วม">${FOCUS_LENGTHS.map((n) => `<button type="button" data-focus-length="${n}">${n} นาที</button>`).join('')}</div>` : ''}
      <p class="hint">เวลาร่วมแยกจากตัวจับเวลาของเกาะ ตัวจับเวลาเดิมใช้บันทึกรอบของคุณ</p>
    </section>`;
  }
  async function groupPhoto(c: Circle, story: boolean): Promise<void> {
    const mates = seated(c.mates, dayKey(Date.now()), Date.now());
    const canvas = document.createElement('canvas'), cols = Math.min(5, mates.length), rows = Math.ceil(mates.length / Math.max(1, cols));
    canvas.width = 1080; canvas.height = story ? 1920 : 260 + 260 * rows;
    const pen = canvas.getContext('2d');
    if (!pen || !mates.length) return;
    pen.fillStyle = scene === 'night' ? '#e6e3fa' : scene === 'garden' ? '#e4f1d7' : '#dceff6'; pen.fillRect(0, 0, canvas.width, canvas.height);
    const shared = (c.focusUntil ?? 0) > us.clock;
    const top = story ? 960 - rows * 110 : 204;
    if (story) {
      pen.fillStyle = '#fff9eb';
      pen.beginPath(); pen.roundRect(36, 106, 1008, 1708, 72); pen.fill();
      pen.fillStyle = scene === 'garden' ? '#bddfa9' : scene === 'night' ? '#cdc6ee' : '#aedfeb';
      for (const y of [150, 1770]) for (let x = 100; x < 1040; x += 55) {
        pen.beginPath(); pen.arc(x, y, 9, 0, Math.PI * 2); pen.fill();
      }
    }
    pen.textAlign = 'center'; pen.fillStyle = '#28434c'; pen.font = 'bold 52px Mitr, sans-serif';
    pen.fillText(story ? 'Study Together' : c.name, 540, story ? 255 : 106, 945);
    pen.font = '28px Mitr, sans-serif';
    pen.fillText('Palisle · ' + new Date().toLocaleDateString(), 540, story ? 1660 : 168);
    await Promise.all(mates.map(async (m, i) => {
      const img = new Image(), row = Math.floor(i / cols);
      const count = Math.min(cols, mates.length - row * cols);
      const x = 540 + (i % cols + .5 - count / 2) * (story ? 920 : 1080) / cols;
      const y = top + row * (story ? 220 : 260);
      const species = Object.hasOwn(PHOTOS, m.species) ? m.species : 'cat';
      img.src = `/i/${species}-${shared || doingNow(m, Date.now()) === 'focus' ? 'read' : doingNow(m, Date.now()) === 'rest' ? 'sleep' : 'wave'}.webp`;
      await img.decode();
      const width = story && rows === 1 ? Math.min(420, 920 / cols) : 156;
      pen.drawImage(img, x - width / 2, y + 104 - width * 2 / 3, width, width * 4 / 3);
      if (!story) pen.fillText(m.name, x, y + 233, canvas.width / cols - 12);
    }));
    const picture = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
    if (!picture) throw new Error('PNG');
    await keep(picture, story ? 'palisle-story.png' : 'palisle-group.png');
  }
  function seats(c: Circle, now: number): string {
    const today = dayKey(now), mine = us.room!.me;
    return `<div class="scenery" role="group" aria-label="ฉากห้องอ่าน">
      <button type="button" data-scene="sea" aria-pressed="${scene === 'sea'}">ริมทะเล</button>
      <button type="button" data-scene="garden" aria-pressed="${scene === 'garden'}">สวน</button>
      <button type="button" data-scene="night" aria-pressed="${scene === 'night'}">ใต้แสงดาว</button>
    </div><ul class="seats" data-place="${scene}">${seated(c.mates, today, now).map((m) => {
      const d = doingNow(m, now), sent = us.room!.sent.includes(m.id);
      const species = Object.hasOwn(PHOTOS, m.species) ? m.species : 'cat';
      const pose = (c.focusUntil ?? 0) > us.clock || d === 'focus' ? 'read' : d === 'rest' ? 'sleep' : 'wave';
      return `<li class="${d}"><span class="seat"><img loading="lazy" width="300" height="400" src="/i/${species}-${pose}.webp" alt=""></span><b>${esc(m.name)}${m.id === mine ? ' <small>(คุณ)</small>' : ''}</b>${m.ready ? '<small>พร้อมอ่าน</small>' : ''}<time data-live="${m.id}">${ticking(minutesOn(m, today, today, now))}</time><small data-state="${m.id}">${state(m, now)}</small>${m.id === mine ? '' : `<button type="button" class="heart" data-cheer="${m.id}" aria-label="${sent ? `ส่งกำลังใจให้ ${esc(m.name)} แล้ววันนี้` : `ส่งกำลังใจให้ ${esc(m.name)}`}" aria-pressed="${sent}"${sent ? ' disabled' : ''}>${icon('heart')}</button>`}</li>`;
    }).join('')}</ul>${c.mates.length === 1 ? '<p class="none">ยังมีแค่คุณ กดชวนเพื่อนแล้วส่งลิงก์ไปได้เลย</p>' : ''}`;
  }
  function ranks(c: Circle, now: number): string {
    const days = span === 'day' ? [dayKey(now)] : week(now), list = ranked(c.mates, days, now), most = Math.max(1, list[0]?.minutes ?? 1);
    return `<div class="pick small" role="group" aria-label="ช่วงเวลา"><button type="button" data-span="day" aria-pressed="${span === 'day'}">วันนี้</button><button type="button" data-span="week" aria-pressed="${span === 'week'}">7 วัน</button></div><ol class="ranks">${list.map((p) => `<li${p.mate.id === us.room!.me ? ' class="mine"' : ''}><i data-place="${p.place}">${p.place || '–'}</i><span class="seat">${face(p.mate.species)}</span><b>${esc(p.mate.name)}</b><span>${p.minutes ? long(p.minutes) : 'ยังไม่เริ่ม'}</span><i class="share"><i style="width:${((p.minutes / most) * 100).toFixed(1)}%"></i></i></li>`).join('')}</ol>`;
  }
  function attendance(c: Circle, now: number): string {
    const days = week(now), today = days.at(-1)!, words = ['ไม่ได้อ่าน', 'อ่าน', 'ถึงเป้า'];
    return `<table class="roll"><thead><tr><th scope="col"><span class="sr">ชื่อ</span></th>${days.map((d, i) => `<th scope="col">${d === today ? 'วันนี้' : DAY.format(back(now, 6 - i))}</th>`).join('')}</tr></thead><tbody>${c.mates.map((m) => `<tr><th scope="row">${esc(m.name)}</th>${days.map((d) => { const min = minutesOn(m, d, today, now), k = came(min, c.goal); return `<td><i data-came="${k}" title="${min ? long(min) : ''}">${k === 2 ? icon('check') : ''}<span class="sr">${words[k]}</span></i></td>`; }).join('')}</tr>`).join('')}</tbody></table><p class="key roll-key"><i data-came="1"></i>อ่านแล้ว <i data-came="2">${icon('check')}</i>ถึงเป้า ${hours(c.goal)}</p>`;
  }
  function edit(c: Circle): string {
    const others = c.mates.filter((m) => m.id !== us.room!.me);
    return `<form data-do="edit" class="stack"><label class="field">ชื่อกลุ่ม<input name="name" maxlength="${LIMITS.name}" autocomplete="off" required value="${esc(c.name)}"></label><label class="field">ประกาศ<textarea name="note" maxlength="${LIMITS.note}" rows="3" placeholder="เช่น คืนนี้ 2 ทุ่มอ่านพร้อมกัน">${esc(c.note)}</textarea></label>${goals(c.goal)}${problem()}<div class="row"><button class="btn" type="button" data-view="room">กลับ</button><button class="btn main" type="submit"${busy ? ' disabled' : ''}>บันทึก</button></div></form>
${others.length ? `<h3 class="part">สมาชิก</h3><ul class="kick">${others.map((m) => `<li>${esc(m.name)}<button type="button" class="text" data-kick="${m.id}">${sure === m.id ? 'แน่ใจ เอาออก' : 'เอาออก'}</button></li>`).join('')}</ul>` : ''}
<h3 class="part">รหัสเชิญ</h3><p class="hint flat">ถ้ารหัสหลุดไปหาคนอื่น เปลี่ยนใหม่ได้ ลิงก์เก่าจะใช้ไม่ได้</p><button class="btn wide" type="button" data-act="renew">เปลี่ยนรหัส</button>`;
  }
  function activity(c: Circle): string {
    const format = new Intl.DateTimeFormat(english ? 'en' : 'th', { dateStyle:'medium', timeStyle:'short' });
    const rows = c.history;
    if (!rows) return '<p role="status">กำลังโหลด</p>';
    return rows.length ? `<ul class="room-rounds">${rows.map(r => `<li><time datetime="${new Date(r.starts).toISOString()}">${format.format(r.starts)}</time>
      <small>${r.stopped ? 'หยุดก่อนกำหนด' : r.ends <= us.clock ? 'ครบเวลา' : 'กำลังจับเวลา'} · ${Math.round((r.ends-r.starts)/60000)} นาที</small></li>`).join('')}</ul>` : '<p>ห้องนี้ยังไม่มีประวัติจับเวลาร่วม</p>';
  }
  function stickers(c: Circle): string {
    const faces = {wave:'👋',heart:'💛',clap:'👏'}, labels = {wave:'โบกมือ',heart:'ส่งหัวใจ',clap:'ปรบมือ'};
    return `<div class="pick" role="group" aria-label="ส่งสติกเกอร์">${REACTIONS.map(kind => `<button type="button" data-react="${kind}" aria-label="${labels[kind]}">${faces[kind]} <span>${c.reactions?.find(x=>x.kind===kind)?.count ?? 0}</span></button>`).join('')}</div>`;
  }
  function inside(c: Circle, now: number): string {
    const all = us.room!.circles, leads = c.mates[0]?.id === us.room!.me, on = c.mates.filter((m) => doingNow(m, now) === 'focus').length;
    const pick = `<div class="wears clubs" role="group" aria-label="กลุ่มของฉัน">${all.map((x) => `<button type="button" data-which="${x.id}" aria-pressed="${view !== 'new' && x.id === c.id}">${esc(x.name)}</button>`).join('')}${all.length < LIMITS.groups ? `<button type="button" data-view="new" aria-pressed="${view === 'new'}" aria-label="เพิ่มกลุ่ม">${icon('plus')}</button>` : ''}</div>`;
    if (view === 'new') return `${pick}${door()}`;
    if (view === 'edit' && leads) return `${pick}${edit(c)}`;
    return `${pick}<div class="club"><p><b>${on ? `กำลังโฟกัส ${on} จาก ${c.mates.length} คน` : `${c.mates.length} คน ยังไม่มีใครโฟกัสอยู่`}</b><span>เป้าวันละ ${hours(c.goal)}</span></p><button class="btn main" type="button" data-act="invite">${icon('share')}ชวนเพื่อน</button></div>${c.note ? `<p class="board">${esc(c.note)}</p>` : ''}
<div class="pick" role="group" aria-label="มุมมอง">${([['room', 'ห้องอ่าน'], ['rank', 'อันดับ'], ['days', 'เช็กชื่อ']] as const).map(([v, n]) => `<button type="button" data-view="${v}" aria-pressed="${view === v}">${n}</button>`).join('')}</div>
<button class="text" type="button" data-view="history" aria-pressed="${view === 'history'}">ประวัติห้อง</button>
${view === 'rank' ? ranks(c, now) : view === 'days' ? attendance(c, now) : view === 'history' ? activity(c) : groupClock(c, leads) + seats(c, now) + stickers(c) + '<button class="btn wide" type="button" data-act="photo">บันทึกรูปหมู่</button><button class="btn main wide" type="button" data-act="story">แชร์สตอรีแบบซ่อนชื่อ</button>'}
${view === 'room' ? roomQr(c) : ''}<div class="ends"><span>รหัส <b>${pretty(c.code)}</b></span>${leads ? '<button type="button" class="text" data-view="edit">ตั้งค่ากลุ่ม</button>' : ''}<button type="button" class="text" data-act="leave">${sure === 'leave' ? 'แน่ใจ ออกเลย' : 'ออกจากกลุ่ม'}</button></div>${problem()}`;
  }

  function paint(): void {
    const now = Date.now(), room = us.room, others = new Set((room?.circles ?? []).flatMap((c) => c.mates).filter((m) => m.id !== room!.me && doingNow(m, now) === 'focus').map((m) => m.id)).size;
    reading(others);
    if (!box.matches(':popover-open')) return;
    const c = circle();
    us.listen(c?.id ?? '');
    us.history(view === 'history' && !invited ? c?.id ?? '' : '');
    if (c && !which) which = c.id;
    const html = invited ? door() : c ? `${us.trouble ? `<p class="wrong">${SAYS[us.trouble]}</p>` : ''}${inside(c, now)}` : room ? door() : us.trouble ? `<p class="none">${SAYS[us.trouble]}</p><button class="btn wide" type="button" data-act="again">ลองใหม่</button>` : '<p class="none">กำลังโหลด</p>';
    // The running times are written every second on their own, so they never count as a change.
    const still = html.replace(/(data-(?:live|state)="[^"]*">)[^<]*/g, '$1').replace(/(<time data-shared-clock>)[^<]*/, '$1');
    const on = document.activeElement;
    if (still === was || (on instanceof HTMLElement && body.contains(on) && on.matches('input:not([type=radio]), textarea') && was)) return tick();
    const key = on instanceof HTMLElement && body.contains(on) ? Object.entries(on.dataset)[0] : undefined;
    // What was typed stays when the window is drawn again, for example after a call that failed.
    const typed = fields().map((f) => [`[data-do="${f.form!.dataset.do}"] [name="${f.name}"]${f.type === 'radio' ? `[value="${f.value}"]` : ''}`, f] as const);
    was = still; body.innerHTML = html;
    for (const [at, f] of typed) { const now = body.querySelector<HTMLInputElement>(at); if (now) { if (f.type === 'radio') now.checked = (f as HTMLInputElement).checked; else now.value = f.value; } }
    if (key) body.querySelector<HTMLElement>(`[data-${key[0]}="${key[1]}"]`)?.focus();
  }
  const fields = (): (HTMLInputElement | HTMLTextAreaElement)[] => [...body.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('form input[name], form textarea[name]')];
  function tick(): void {
    const now = Date.now(), today = dayKey(now), c = circle();
    if (!c || view !== 'room') return;
    const clock = body.querySelector('[data-shared-clock]');
    if (clock) say(clock, ticking(Math.max(0, (c.focusUntil ?? 0) - us.clock) / 60_000));
    for (const m of c.mates) {
      const t = body.querySelector(`[data-live="${m.id}"]`), s = body.querySelector(`[data-state="${m.id}"]`);
      if (t) say(t, ticking(minutesOn(m, today, today, now)));
      if (s) say(s, state(m, now));
    }
  }

  async function run(work: () => Promise<Trouble>, then: () => void = () => {}): Promise<void> {
    if (busy) return;
    busy = true; wrong = ''; paint();
    const r = await work();
    busy = false; wrong = SAYS[r];
    if (!r) then();
    was = ''; (document.activeElement as HTMLElement | null)?.blur?.(); paint();
  }
  async function invite(code: string): Promise<void> {
    tried = code;
    invited = codeOf(code); guest = undefined; wrong = '';
    if (!invited) { wrong = SAYS.code; was = ''; paint(); return; }
    if (us.room?.circles.some((c) => c.code === invited)) { which = us.room.circles.find((c) => c.code === invited)!.id; invited = ''; view = 'room'; was = ''; paint(); return; }
    was = ''; paint();
    const r = await us.look(invited);
    if (typeof r === 'string') { invited = ''; wrong = SAYS[r]; } else guest = r;
    was = ''; paint();
  }
  const inviteUrl = (c: Circle): string => `${location.origin}${english ? '/en' : ''}/g/${c.code}`;
  let qrCode = '', qrImage = '', qrOpen = false;
  body.addEventListener('toggle', e => {
    const el=e.target;
    if(el instanceof HTMLDetailsElement && el.classList.contains('room-qr') && body.contains(el))qrOpen=el.open;
  },true);
  function roomQr(c: Circle): string {
    const url=inviteUrl(c);
    if(qrCode!==url){qrCode=url;qrImage=qrArt(url,168,'#153750');qrOpen=false;}
    return `<details class="room-qr"${qrOpen?' open':''}><summary>QR สำหรับเข้าห้อง</summary><svg role="img" aria-label="QR สำหรับเข้าห้อง" width="168" height="168" viewBox="-12 -12 192 192" style="background:#fff">${qrImage}</svg>
      <a href="${esc(url)}" target="_blank" rel="noopener">เปิดตัวอย่างลิงก์เชิญ</a></details>`;
  }
  async function pass(c: Circle): Promise<void> {
    const url = inviteUrl(c), text = `มาอ่านด้วยกันในกลุ่ม ${c.name}`;
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Palisle', text, url }); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); tell('คัดลอกลิงก์เชิญแล้ว ส่งให้เพื่อนได้เลย'); } catch { prompt('คัดลอกลิงก์นี้ส่งให้เพื่อน', url); }
  }

  body.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement, d = new FormData(form), get = (k: string): string => String(d.get(k) ?? '').trim(), goal = Number(d.get('goal'));
    if (d.has('who')) named(get('who'));
    if (form.dataset.do === 'code') void invite(get('code'));
    else if (form.dataset.do === 'new') void run(() => us.act('new', { name: get('name'), goal }), () => { which = us.room!.circles.at(-1)?.id ?? ''; view = 'room'; });
    else if (form.dataset.do === 'join') { const code = invited; void run(() => us.act('join', { code }), () => { invited = tried = ''; which = us.room!.circles.find((c) => c.code === code)?.id ?? ''; view = 'room'; }); }
    else if (form.dataset.do === 'edit') void run(() => us.act('edit', { id: which, name: get('name'), note: get('note'), goal }), () => { view = 'room'; });
  });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button[type="button"]'), c = circle();
    if (!b) return;
    const { act, cheer, kick } = b.dataset, once = sure;
    sure = '';
    if (c && b.dataset.react) { void run(() => us.act('react', { id:c.id,kind:b.dataset.react })); return; }
    if (c && b.hasAttribute('data-ready')) { void run(() => us.act('ready', { id: c.id, ready: b.getAttribute('aria-pressed') !== 'true' })); return; }
    if (c && b.dataset.focusLength !== undefined) { void run(() => us.act('focus', { id: c.id, minutes: Number(b.dataset.focusLength) })); return; }
    if ((act === 'photo' || act === 'story') && c) {
      b.disabled = true;
      void groupPhoto(c, act === 'story').catch(() => tell('บันทึกรูปหมู่ไม่ได้ ลองอีกครั้ง')).finally(() => { b.disabled = false; });
      return;
    }
    if (b.dataset.scene) scene = b.dataset.scene;
    else if (b.dataset.view) { view = b.dataset.view as View; wrong = ''; }
    else if (b.dataset.which) { which = b.dataset.which; view = 'room'; wrong = ''; }
    else if (b.dataset.span) span = b.dataset.span as typeof span;
    else if (act === 'no') { invited = ''; wrong = ''; }
    else if (act === 'again') { void us.act('now'); return; }
    else if (act === 'invite' && c) { void pass(c); return; }
    else if (act === 'renew' && c) { void run(() => us.act('edit', { id: c.id, renew: true }), () => { tell('เปลี่ยนรหัสแล้ว'); }); return; }
    else if (act === 'leave' && c) { if (once !== 'leave') sure = 'leave'; else { void run(() => us.act('leave', { id: c.id }), () => { which = ''; view = 'room'; tell(`ออกจากกลุ่ม ${c.name} แล้ว`); }); return; } }
    else if (kick && c) { if (once !== kick) sure = kick; else { void run(() => us.act('kick', { id: c.id, mate: kick })); return; } }
    else if (cheer) { const m = c?.mates.find((x) => x.id === cheer); b.disabled = true; b.ariaPressed = 'true'; void us.act('cheer', { mate: cheer }).then((r) => { if (r) { was = ''; paint(); } tell(r ? SAYS[r] : `ส่งกำลังใจให้ ${m?.name ?? 'เพื่อน'} แล้ว`); }); return; }
    paint();
  });
  box.addEventListener('toggle', (e) => {
    const open = (e as ToggleEvent).newState === 'open';
    us.watch(open); clearInterval(beat);
    if (open) { was = ''; beat = window.setInterval(() => (document.hidden ? undefined : paint()), 1000); } else { sure = wrong = ''; if (view === 'edit' || view === 'new') view = 'room'; }
    paint();
  });

  // Someone came in by an invitation. The link is used up, so refreshing does not ask again.
  const link = new URLSearchParams(location.search).get('join');
  if (link !== null) { const u = new URL(location.href); u.searchParams.delete('join'); history.replaceState(null, '', u); box.showPopover(); void invite(link); }
  return { paint, join(code) { box.showPopover(); void invite(code); } };
}
