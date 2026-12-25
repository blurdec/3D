import { backup, restore, table, unpack } from '../backup';
import { allowNudge, canNudge } from '../nudge';
import type { Save, Settings } from '../save';
import { dayKey } from '../stats';
import { english, PRIVACY, RULES, speak, TERMS, THAI, type Tongue } from '../tongue';
import { decorate, decorates } from '../seasons';
import { isKind, keepSky, KINDS, skyOf } from '../weather';
import { ABOUT, level, LEVELS, setLevel, type Level } from '../gear';
import { setStuffed, stuffed } from '../stuffed';
import { $ } from './dom';
import { flip } from './flip';
import { hand } from './keep';
import { toast } from './toast';

interface Install extends Event { prompt(): Promise<{ outcome: string }> }
let install: Install | undefined;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e as Install; });
const inside = (): boolean => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const apple = (): boolean => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** The settings window: what happens during a round, copies of everything, and putting it on the home screen. */
export function setupPrefs(current: () => Save, commit: (next: Partial<Save>) => void, kept: () => string, tune: (l: Level) => void): () => void {
  const box = $('prefs'), body = $('prefs-body'), change = (next: Partial<Settings>): void => { commit({ settings: { ...current().settings, ...next } }); paint(); };
  body.innerHTML = `<h3 class="part first">ระหว่างจับเวลา</h3><ul class="sounds"></ul>
<h3 class="part">อากาศบนเกาะ</h3><div id="prefs-sky" class="pick" role="group" aria-label="อากาศบนเกาะ"><button type="button" value="">ตามเกาะ</button>${Object.entries(KINDS).map(([k, name]) => `<button type="button" value="${k}">${name}</button>`).join('')}</div><p class="hint flat">“ตามเกาะ” เปลี่ยนเองตามเดือนและเวลา ไม่ใช้ตำแหน่งของคุณ</p><ul class="sounds"></ul>
<h3 class="part">ภาพบนเกาะ</h3><div id="prefs-gear" class="pick three" role="group" aria-label="ภาพบนเกาะ">${Object.entries(LEVELS).map(([k, name]) => `<button type="button" value="${k}">${name}</button>`).join('')}</div><p id="prefs-gear-say" class="hint flat"></p><ul class="sounds"></ul>
<div id="prefs-app"><h3 class="part">ใช้เป็นแอป</h3><p id="prefs-how" class="hint flat"></p><button id="prefs-install" class="btn main wide" type="button">ติดตั้ง Focus Island</button></div>
<h3 class="part">ข้อมูลของคุณ</h3><p id="prefs-kept" class="hint flat"></p><div class="stack"><button class="btn wide" type="button" data-act="save">สำรองลงไฟล์</button><button class="btn wide" type="button" data-act="load">กู้คืนจากไฟล์</button><button class="btn wide" type="button" data-act="table">ส่งออกเป็นตาราง</button></div>
<p class="hint">กู้คืนแล้วรอบโฟกัสจากไฟล์กับที่มีอยู่จะรวมกัน ไม่มีอะไรหาย</p><input id="prefs-file" type="file" accept="application/json,.json" hidden>
<h3 class="part">ภาษา</h3><div id="prefs-tongue" class="pick" role="group" aria-label="ภาษา"><button type="button" value="th" lang="th" aria-pressed="${!english}">${THAI}</button><button type="button" value="en" lang="en" aria-pressed="${english}">English</button></div>
<p class="hint small"><a href="${PRIVACY}">ความเป็นส่วนตัว</a> · <a href="${TERMS}">ข้อกำหนดการใช้</a> · <a href="${RULES}">กติกาชุมชน</a></p>`;
  const list = body.querySelector('ul')!, file = $<HTMLInputElement>('prefs-file');
  const awake = 'wakeLock' in navigator ? flip(list, 'screen', 'จอไม่ดับตอนโฟกัส', 'เปิดหน้านี้ค้างไว้ได้ทั้งรอบ', () => change({ awake: !current().settings.awake })) : undefined;
  const nudge = canNudge ? flip(list, 'bell', 'แจ้งเตือนเมื่อครบรอบ', 'ตอนเปิดหน้าอื่นอยู่ บนมือถืออาจไม่เด้งถ้าปิดจอ', () => {
    if (current().settings.nudge) { change({ nudge: false }); return; }
    void allowNudge().then((ok) => { if (ok) change({ nudge: true }); else toast('เบราว์เซอร์ยังไม่อนุญาต เปิดการแจ้งเตือนของเว็บนี้ในการตั้งค่าเบราว์เซอร์ก่อน'); });
  }) : undefined;
  const party = flip(body.querySelectorAll('ul')[1]!, 'gift', 'ตกแต่งตามเทศกาล', 'ของตกแต่งชั่วคราว และหมวกของเพื่อนบ้าน', () => { const { things } = current(); commit({ things: decorate(things, !decorates(things), Date.now()) }); paint(); }), skies = $('prefs-sky');
  $('prefs-gear').onclick = (e) => { const to = (e.target as Element).closest('button')?.value as Level | undefined; if (!to || to === level()) return; const turn = to === 'none' || level() === 'none'; setLevel(to); if (turn) location.reload(); else { tune(to); paint(); } };
  $('prefs-tongue').onclick = (e) => { const to = (e.target as Element).closest('button')?.value as Tongue | undefined; if (to && (to === 'en') !== english) speak(to); };
  skies.onclick = (e) => { const b = (e.target as Element).closest('button'); if (!b) return; commit({ things: keepSky(current().things, isKind(b.value) ? b.value : undefined, Date.now()) }); paint(); };
  const feel = flip(body.querySelectorAll('ul')[2]!, 'brush', 'ผิววัสดุหลายแบบ', 'ขนฟู ไม้ หิน ไหมพรม และเซรามิก ปิดได้ถ้าเครื่องช้า', () => { setStuffed(!stuffed()); commit({}); paint(); });
  if (!awake && !nudge) { list.previousElementSibling!.remove(); list.remove(); }

  $('prefs-install').onclick = () => { void install?.prompt().then(({ outcome }) => { if (outcome === 'accepted') install = undefined; paint(); }); };
  body.addEventListener('click', (e) => {
    const act = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act, now = Date.now(), day = dayKey(now);
    if (act === 'save') void hand(new File([backup(current(), now)], `focus-island-${day}.json`, { type: 'application/json' })).then((ok) => { if (ok) toast('สำรองข้อมูลแล้ว เก็บไฟล์นี้ไว้ในที่ปลอดภัย'); });
    if (act === 'table') void hand(new File([table(current())], `focus-island-${day}.csv`, { type: 'text/csv' }));
    if (act === 'load') file.click();
  });
  file.onchange = async () => {
    const f = file.files?.[0]; file.value = '';
    if (!f) return;
    const got = f.size < 20_000_000 ? unpack(await f.text()) : undefined;
    if (!got) { toast('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ Focus Island'); return; }
    const before = current(), next = restore(before, got), more = next.log.length - before.log.length;
    commit(next);
    toast(more ? `กู้คืนแล้ว ได้รอบโฟกัสเพิ่ม ${more.toLocaleString('th-TH')} รอบ` : 'กู้คืนแล้ว รอบโฟกัสในไฟล์มีอยู่ครบแล้ว');
  };

  function paint(): void {
    const { settings, things } = current(), sky = skyOf(things) ?? '';
    feel(stuffed()); party(decorates(things)); for (const b of skies.querySelectorAll('button')) b.ariaPressed = String(b.value === sky);
    for (const b of $('prefs-gear').querySelectorAll('button')) b.ariaPressed = String(b.value === level());
    $('prefs-gear-say').textContent = ABOUT[level()]; $('prefs-kept').textContent = kept();
    awake?.(settings.awake); nudge?.(settings.nudge && Notification.permission === 'granted');
    const phone = apple();
    $('prefs-app').hidden = inside() || (!install && !phone); $('prefs-install').hidden = !install;
    $('prefs-how').textContent = install ? 'เปิดจากหน้าจอโฮมได้เลย และใช้ได้แม้ไม่มีเน็ต' : 'ใน Safari กดปุ่มแชร์ แล้วเลือก “เพิ่มไปยังหน้าจอโฮม”';
  }
  box.addEventListener('beforetoggle', paint);
  return paint;
}
