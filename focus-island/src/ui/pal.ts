import { SPECIES, type Species } from '../card';
import { bondOf, choose, companion, FOLK, LEVELS, memories, nameOfPal, NAMES, neighbours, PAL_NAME, together, WEARS } from '../pal';
import type { Save } from '../save';
import { dayKey, long } from '../stats';
import { noon } from '../jobs';
import { bornOf, isBirthday, NATURE, real, TEMPERS, temperOf, type Temper } from '../temper';
import { put } from '../things';
import { nameOfWear, outfit } from '../wardrobe';
import { homeAt } from '../world/layout';
import { $, esc, say } from './dom';
import { BACKS, PHOTOS } from './portraits';

const face = (who: Species, size = ''): string => `<img src="${PHOTOS[who]}" alt="" width="552" height="624" style="background:${BACKS[who]}"${size}>`;

const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const pick = (id: string, label: string, names: readonly string[], on: number | undefined): string => `<select id="${id}" aria-label="${label}"><option value="">${label}</option>${names.map((n, i) => `<option value="${i + 1}"${on === i + 1 ? ' selected' : ''}>${n}</option>`).join('')}</select>`;

/** The companion: the chip in the corner, and its window to name, dress and change it. */
export function setupPal(current: () => Save, commit: (next: Partial<Save>) => void, dress: (who: Species) => void, visit: () => void): () => void {
  const box = $('pal'), body = $('pal-body'), chip = $('friend'), img = $<HTMLImageElement>('friend-face');
  let was = '';
  const who_ = (): Species => companion(current().pals);

  function journal(s: Save, who: Species): string {
    const { first, rounds } = memories(s.pals, s.log, who);
    const daily = new Map<string, { minutes: number; rounds: number }>();
    for (const r of rounds) {
      const key = dayKey(r.at), day = daily.get(key) ?? { minutes: 0, rounds: 0 };
      day.minutes += r.min; day.rounds++; daily.set(key, day);
    }
    const date = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
    const name = esc(nameOfPal(s.pals, who)), now = Date.now();
    const anniversary = first && new Date(first).getFullYear() < new Date(now).getFullYear() && isBirthday(dayKey(first).slice(5), now);
    return `<details class="pal-journal"><summary>บันทึกของ${name}</summary>
    ${first ? `<p>${`บันทึกแรกที่อยู่ด้วยกัน ${date.format(first)}`}</p>` : '<p>พอเราโฟกัสด้วยกัน จะมีเรื่องมาเขียนในสมุดเล่มนี้</p>'}
    ${anniversary ? '<p>วันนี้ครบรอบวันที่เราเจอกัน</p>' : ''}
    ${daily.size ? `<ul>${[...daily].reverse().slice(0, 7).map(([key, row]) => `<li><time datetime="${key}">${date.format(noon(key))}</time><p>เราอยู่เป็นเพื่อนคุณ ${long(row.minutes)} จาก ${row.rounds} รอบ</p></li>`).join('')}</ul>` : ''}
    </details>`;
  }

  function window_(): string {
    const { pals, log, rounds, things } = current(), temper = temperOf(things, who_()), [bm, bd] = (bornOf(things, who_()) ?? '-').split('-').map(Number), who = companion(pals), all = together(pals, log), b = bondOf(all[who]), on = Object.values(outfit(current(), who)), next = LEVELS[b.level + 1], others = neighbours(pals);
    const home = (k: Species): string => { const i = others.indexOf(k), at = i < 0 ? 0 : homeAt(i); return i < 0 ? 'คู่หูตอนนี้' : rounds >= at ? 'อยู่บนเกาะแล้ว' : `ย้ายมาตอน ${at} รอบ`; };
    return `<div class="pal">${face(who)}<input id="pal-name" maxlength="${PAL_NAME}" autocomplete="off" enterkeyhint="done" aria-label="ชื่อของ${SPECIES[who]}" placeholder="${NAMES[who]}" value="${esc(nameOfPal(pals))}"><p>${NATURE[temper]}</p></div>
<div class="bond"><div><b>${b.name}</b><span>${b.minutes ? `โฟกัสด้วยกัน ${long(b.minutes)}` : 'ยังไม่เคยโฟกัสด้วยกัน'}</span></div><div class="meter"><i style="width:${(b.share * 100).toFixed(1)}%"></i></div>${next ? `<p>อีก ${long(b.togo!)} เป็น${next.name}${next.gift ? ` และได้${WEARS[next.gift]}` : ''}</p>` : '<p>สนิทกันที่สุดแล้ว</p>'}</div>
${journal(current(), who)}
<h3 class="part">แต่งตัว</h3><button type="button" class="btn wide dressed" data-go="closet">${on.length ? `ใส่${on.map((w) => nameOfWear(w.id)).join(' กับ ')}อยู่` : 'ยังไม่ได้ใส่อะไร'}<b>เปิดตู้เสื้อผ้า</b></button>
${rounds >= 5 ? '<button type="button" class="btn wide" data-go="home">ไปที่บ้าน</button>\n' : ''}<h3 class="part">นิสัย</h3><div class="wears">${(Object.keys(TEMPERS) as Temper[]).map((t) => `<button type="button" data-temper="${t}" aria-pressed="${t === temper}">${TEMPERS[t]}</button>`).join('')}</div>
<h3 class="part">วันเกิด</h3><div class="born">${pick('born-day', 'วันที่', Array.from({ length: 31 }, (_, i) => String(i + 1)), bd)}${pick('born-month', 'เดือน', MONTHS, bm)}</div>
<h3 class="part">เปลี่ยนคู่หู</h3><div class="folk">${FOLK.map((k) => `<button type="button" data-who="${k}" aria-pressed="${k === who}">${face(k)}<b>${esc(nameOfPal(pals, k))}</b><small>${home(k)}</small></button>`).join('')}</div>
<p class="hint">เปลี่ยนได้ทุกเมื่อ ความผูกพันของแต่ละตัวไม่หาย</p>`;
  }
  function paint(): void {
    const { pals, log } = current(), who = companion(pals), b = bondOf(together(pals, log)[who]), name = nameOfPal(pals);
    say($('friend-name'), name); say($('friend-bond'), b.name);
    if (img.dataset.who !== who) { img.dataset.who = who; img.src = PHOTOS[who]; img.style.background = BACKS[who]; }
    chip.style.setProperty('--share', String(b.share)); chip.ariaLabel = `${name} ${b.name}`;
    if (!box.matches(':popover-open')) return;
    const html = window_();
    // Never redrawn under someone who is typing the name.
    if (html === was || document.activeElement?.id === 'pal-name') return;
    const had = document.activeElement instanceof HTMLElement && body.contains(document.activeElement) ? document.activeElement.dataset : undefined;
    was = html; body.innerHTML = html;
    if (had?.who) body.querySelector<HTMLElement>(`[data-who="${had.who}"]`)?.focus(); else if (had?.temper) body.querySelector<HTMLElement>(`[data-temper="${had.temper}"]`)?.focus(); else if (had?.go) body.querySelector<HTMLElement>('[data-go]')?.focus();
  }
  function rename(input: HTMLInputElement): void {
    const { pals } = current(), who = companion(pals), text = input.value.trim(), names = { ...pals.names };
    if (text && text !== NAMES[who]) names[who] = text; else delete names[who];
    if (names[who] !== pals.names[who]) commit({ pals: { ...pals, names } });
  }
  /** Kept once both are chosen, and taken away when either is cleared. A day the month does not have becomes its last. */
  function born(): void {
    const [d, m] = ['born-day', 'born-month'].map((id) => Number($<HTMLSelectElement>(id).value)) as [number, number], { things } = current(), name = `pal:${who_()}:born`;
    if (!d || !m) { if (bornOf(things, who_())) commit({ things: put(things, name, null, Date.now()) }); return; }
    const two = (n: number): string => String(n).padStart(2, '0');
    let day = d; while (!real(`${two(m)}-${two(day)}`)) day--;
    commit({ things: put(things, name, `${two(m)}-${two(day)}`, Date.now()) });
  }
  body.addEventListener('change', (e) => { if (e.target instanceof HTMLInputElement) rename(e.target); else if (e.target instanceof HTMLSelectElement) born(); });
  // A moment later, so a tap that ended the typing still lands on its button.
  body.addEventListener('focusout', (e) => { if (!e.relatedTarget) setTimeout(paint, 300); });
  body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.target instanceof HTMLInputElement) e.target.blur(); });
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'), { pals, log } = current();
    if (b?.dataset.who) { commit({ pals: choose(pals, b.dataset.who as Species, Date.now(), log.at(-1)?.at ?? 0) }); body.scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (b?.dataset.temper) commit({ things: put(current().things, `pal:${companion(pals)}:temper`, b.dataset.temper, Date.now()) });
    else if (b?.dataset.go) { box.hidePopover(); if (b.dataset.go === 'home') visit(); else dress(companion(pals)); }
  });
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') { was = ''; paint(); } });
  return paint;
}
