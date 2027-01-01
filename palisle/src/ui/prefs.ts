import { backup, restore, table, unpack } from '../backup';
import { allowNudge, canNudge } from '../nudge';
import type { Save, Settings } from '../save';
import { dayKey } from '../stats';
import { english, PRIVACY, RULES, speak, TERMS, THAI, type Tongue } from '../tongue';
import { decorate, decorates } from '../seasons';
import { isKind, keepSky, KINDS, skyOf } from '../weather';
import { setSnow, snowNow, SNOWS, type Snow } from '../snow';
import { ABOUT, level, LEVELS, setLevel, type Level } from '../gear';
import { setStuffed, stuffed } from '../stuffed';
import { $, icon } from './dom';
import { canFar, type Far, type Snag } from '../far';
import { flip } from './flip';
import { asked, counting, setCounting } from '../count';
import { hand } from './keep';
import { toast } from './toast';

interface Install extends Event { prompt(): Promise<{ outcome: string }> }
let install: Install | undefined;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e as Install; });
const inside = (): boolean => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const apple = (): boolean => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const FAILS: Record<Snag, string> = { refused: 'เบราว์เซอร์ยังไม่อนุญาต เปิดการแจ้งเตือนของเว็บนี้ในการตั้งค่าเบราว์เซอร์ก่อน', offline: 'ต้องต่อเน็ตก่อนถึงจะเปิดได้', closed: 'ตอนนี้พักส่งแจ้งเตือนอยู่ ลองใหม่วันหลังนะ', server: 'เบราว์เซอร์นี้เปิดให้ส่งแจ้งเตือนไม่ได้ ลองอีกครั้งหรือใช้เบราว์เซอร์อื่น' };

/** The settings window: what happens during a round, copies of everything, and putting it on the home screen. */
export function setupPrefs(current: () => Save, commit: (next: Partial<Save>) => void, kept: () => string, tune: (l: Level) => void, far: Far | undefined, app: { closed(): boolean; joined(): boolean }): () => void {
  const box = $('prefs'), body = $('prefs-body'), change = (next: Partial<Settings>): void => { commit({ settings: { ...current().settings, ...next } }); paint(); };
  body.innerHTML = `<h3 class="part first">ระหว่างจับเวลา</h3><ul class="sounds"></ul>
<h3 class="part">อากาศบนเกาะ</h3><div id="prefs-sky" class="pick" role="group" aria-label="อากาศบนเกาะ"><button type="button" value="">ตามเกาะ</button>${Object.entries(KINDS).map(([k, name]) => `<button type="button" value="${k}">${name}</button>`).join('')}</div><p class="hint flat">“ตามเกาะ” เปลี่ยนเองตามเดือนและเวลา ไม่ใช้ตำแหน่งของคุณ</p>
<h3 class="part">หิมะตอนตก</h3><div id="prefs-snow" class="pick" role="group" aria-label="หิมะตอนตก">${Object.entries(SNOWS).map(([k, name]) => `<button type="button" value="${k}">${name}</button>`).join('')}</div><ul class="sounds"></ul>
<h3 class="part">ภาพบนเกาะ</h3><div id="prefs-gear" class="pick three" role="group" aria-label="ภาพบนเกาะ">${Object.entries(LEVELS).map(([k, name]) => `<button type="button" value="${k}">${name}</button>`).join('')}</div><p id="prefs-gear-say" class="hint flat"></p><ul class="sounds"></ul>
<div id="prefs-app"><h3 class="part">ใช้เป็นแอป</h3><p id="prefs-how" class="hint flat"></p><ol id="prefs-steps"><li><span>เปิดหน้านี้ใน Safari แล้วกดปุ่มแชร์ ${icon('share')}</span></li><li>เลื่อนหา “เพิ่มไปยังหน้าจอโฮม” แล้วกดเพิ่ม</li><li>เปิดจากไอคอนเกาะ ถ้ามีเกาะอยู่แล้วให้ล็อกอินทั้งสองที่</li></ol><button id="prefs-install" class="btn main wide" type="button">ติดตั้ง Palisle</button><button id="prefs-wait" class="btn wide" type="button">ลงชื่อรอแอปในสโตร์</button></div>
<h3 class="part">ของทดลอง</h3><button id="prefs-trials" class="btn wide" type="button"></button>
<h3 class="part">ข้อมูลของคุณ</h3><p id="prefs-kept" class="hint flat"></p><div class="stack"><button id="prefs-storage" class="btn wide" type="button">พื้นที่จัดเก็บ</button><button id="prefs-backup" class="btn wide" type="button" data-act="save">สำรองลงไฟล์</button><button class="btn wide" type="button" data-act="load">กู้คืนจากไฟล์</button><button class="btn wide" type="button" data-act="table">ส่งออกเป็นตาราง</button></div>
<p class="hint">กู้คืนแล้วรอบโฟกัสจากไฟล์จะรวมกับที่มีอยู่</p><p class="hint">เพลงนำเข้าและรูปในอัลบั้มเก็บเฉพาะในเบราว์เซอร์นี้ รูปแฟลชการ์ดขึ้นไปอยู่ในบัญชีด้วยถ้าล็อกอิน ไฟล์สำรองเกาะจะไม่มีไฟล์เหล่านี้</p><input id="prefs-file" type="file" accept="application/json,.json" hidden>
<h3 class="part">ช่วยให้เกาะดีขึ้น</h3><ul id="prefs-count" class="sounds"></ul>
<h3 class="part">ภาษา</h3><div id="prefs-tongue" class="pick" role="group" aria-label="ภาษา"><button type="button" value="th" lang="th" aria-pressed="${!english}">${THAI}</button><button type="button" value="en" lang="en" aria-pressed="${english}">English</button></div>
<p class="hint small"><a href="${PRIVACY}">ความเป็นส่วนตัว</a> · <a href="${TERMS}">ข้อกำหนดการใช้</a> · <a href="${RULES}">กติกาชุมชน</a> · <a href="/status">เว็บปกติไหม</a></p>`;
  let busy = false;
  const list = body.querySelector('ul')!, file = $<HTMLInputElement>('prefs-file');
  const awake = 'wakeLock' in navigator ? flip(list, 'screen', 'จอไม่ดับตอนโฟกัส', 'เปิดหน้านี้ค้างไว้ได้ทั้งรอบ', () => change({ awake: !current().settings.awake })) : undefined;
  const nudge = canNudge ? flip(list, 'bell', 'แจ้งเตือนเมื่อครบรอบ', 'ตอนเปิดหน้าอื่นอยู่', () => {
    if (current().settings.nudge) { change({ nudge: false }); if (far?.on) void far.turn(false).then(paint); return; }
    void allowNudge().then((ok) => { if (ok) change({ nudge: true }); else toast('เบราว์เซอร์ยังไม่อนุญาต เปิดการแจ้งเตือนของเว็บนี้ในการตั้งค่าเบราว์เซอร์ก่อน'); });
  }) : undefined;
  /** On an iPhone only an app on the home screen may do this, so there the line says how to get it. */
  const beyond = far && canFar ? flip(list, 'moon', 'บอกแม้ปิดหน้านี้ไปแล้ว', 'เว็บจะจำเวลาจบรอบกับที่อยู่ส่งไว้จนครบรอบ แล้วลบทันที', () => {
    if (busy) return;
    if (far.on) { void far.turn(false).then(paint); return; }
    busy = true;
    void allowNudge().then(async (ok) => {
      const no = ok ? await far.turn(true) : 'refused'; busy = false;
      if (no) toast(FAILS[no]); else { change({ nudge: true }); toast('เปิดแล้ว ครบรอบเมื่อไหร่จะบอก ถึงปิดหน้านี้ไปแล้ว'); }
      paint();
    });
  }) : undefined;
  if (far && !canFar && apple() && !inside()) list.insertAdjacentHTML('afterend', '<p class="hint">อยากให้บอกตอนปิดจอด้วย เพิ่มเว็บไว้ที่หน้าจอโฮมก่อน แล้วเปิดจากไอคอนนั้น วิธีอยู่ด้านล่าง</p>');
  const party = flip(body.querySelectorAll('ul')[1]!, 'gift', 'ตกแต่งตามเทศกาล', 'ของตกแต่งชั่วคราว และหมวกของเพื่อนบ้าน', () => { const { things } = current(); commit({ things: decorate(things, !decorates(things), Date.now()) }); paint(); }), skies = $('prefs-sky');
  $('prefs-gear').onclick = (e) => { const to = (e.target as Element).closest('button')?.value as Level | undefined; if (!to || to === level()) return; const turn = to === 'none' || level() === 'none'; setLevel(to); if (turn) location.reload(); else { tune(to); paint(); } };
  $('prefs-tongue').onclick = (e) => { const to = (e.target as Element).closest('button')?.value as Tongue | undefined; if (to && (to === 'en') !== english) speak(to); };
  $('prefs-snow').onclick = (e) => { const b = (e.target as Element).closest('button'); if (!b) return; setSnow(b.value as Snow); paint(); };
  skies.onclick = (e) => { const b = (e.target as Element).closest('button'); if (!b) return; commit({ things: keepSky(current().things, isKind(b.value) ? b.value : undefined, Date.now()) }); paint(); };
  const feel = flip(body.querySelectorAll('ul')[2]!, 'brush', 'ผิววัสดุหลายแบบ', 'ขนฟู ไม้ หิน ไหมพรม และเซรามิก ปิดได้ถ้าเครื่องช้า', () => { setStuffed(!stuffed()); commit({}); paint(); });
  const helps = flip($('prefs-count'), 'heart', 'นับการใช้งานรวม', asked() ? 'เบราว์เซอร์ของคุณขอไม่ให้นับ เราจึงปิดไว้ให้' : 'เช่น วันนี้มีกี่คนเปิดเว็บ ไม่บอกว่าเป็นใคร และไม่มีสิ่งที่คุณเขียน', () => { setCounting(!counting()); paint(); });
  $('prefs-storage').onclick = () => { box.hidePopover(); $('storage').showPopover(); };
  $('prefs-wait').onclick = () => { box.hidePopover(); $('wait').showPopover(); }; $('prefs-trials').onclick = () => { box.hidePopover(); $('trials').showPopover(); };
  if (!awake && !nudge) { list.previousElementSibling!.remove(); list.remove(); }

  $('prefs-install').onclick = () => { void install?.prompt().then(({ outcome }) => { if (outcome === 'accepted') install = undefined; paint(); }); };
  body.addEventListener('click', (e) => {
    const act = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act, now = Date.now(), day = dayKey(now);
    if (act === 'save') void hand(new File([backup(current(), now)], `palisle-${day}.json`, { type: 'application/json' })).then((ok) => { if (ok) toast('สำรองข้อมูลแล้ว เก็บไฟล์นี้ไว้ในที่ปลอดภัย'); });
    if (act === 'table') void hand(new File([table(current())], `palisle-${day}.csv`, { type: 'text/csv' }));
    if (act === 'load') file.click();
  });
  file.onchange = async () => {
    const f = file.files?.[0]; file.value = '';
    if (!f) return;
    const got = f.size < 20_000_000 ? unpack(await f.text()) : undefined;
    if (!got) { toast('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ Palisle'); return; }
    const before = current(), next = restore(before, got), more = next.log.length - before.log.length;
    commit(next);
    toast(more ? `กู้คืนแล้ว ได้รอบโฟกัสเพิ่ม ${more.toLocaleString('th-TH')} รอบ` : 'กู้คืนแล้ว รอบโฟกัสในไฟล์มีอยู่ครบแล้ว');
  };

  function paint(): void {
    const { settings, things } = current(), sky = skyOf(things) ?? '';
    feel(stuffed()); helps(counting()); party(decorates(things)); for (const b of skies.querySelectorAll('button')) b.ariaPressed = String(b.value === sky);
    for (const b of $('prefs-snow').querySelectorAll('button')) b.ariaPressed = String(b.value === snowNow());
    for (const b of $('prefs-gear').querySelectorAll('button')) b.ariaPressed = String(b.value === level());
    $('prefs-gear-say').textContent = ABOUT[level()]; $('prefs-kept').textContent = kept();
    awake?.(settings.awake); nudge?.(settings.nudge && Notification.permission === 'granted'); beyond?.(!!far?.on);
    const phone = apple();
    $('prefs-install').hidden = !install; $('prefs-steps').hidden = !phone || inside(); $('prefs-wait').hidden = app.closed();
    $('prefs-how').textContent = inside() ? 'คุณเปิดจากหน้าจอโฮมอยู่แล้ว ใช้ได้แม้ไม่มีเน็ต' : install || phone ? 'เพิ่มไว้ที่หน้าจอโฮม แล้วเปิดเต็มจอเหมือนแอป ใช้ได้แม้ไม่มีเน็ต' : 'ในเมนูของเบราว์เซอร์มี “ติดตั้ง” หรือ “เพิ่มไปยังหน้าจอโฮม” ถ้าเครื่องนี้ทำได้';
    $('prefs-trials').textContent = app.joined() ? 'ดูของทดลอง' : 'ลองของใหม่ก่อนใคร';
  }
  box.addEventListener('beforetoggle', paint);
  return paint;
}
