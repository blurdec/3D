import { broughtBy } from '../island';
import { companion } from '../pal';
import { recap, type Recap, type Term } from '../recap';
import type { Save } from '../save';
import { dayKey, within } from '../stats';
import { $ } from './dom';
import garden from './garden.webp';
import { keep } from './keep';
import { pages, saved, shown, titleOf, type Told } from './story';
import { cardFonts } from './cardfonts';
import { toast } from './toast';

let told: Told | undefined, list: ReturnType<typeof pages> = [], at = 0, ready = false;
function show(n: number): void {
  if (!told || n < 0) return;
  if (n >= list.length) { $('recap').hidePopover(); return; }
  at = n;
  $('recap-bars').innerHTML = list.map((_, i) => `<i${i <= n ? ' class="on"' : ''}></i>`).join('');
  $('recap-page').innerHTML = shown(list[n]!, garden);
  $('recap-page').firstElementChild?.setAttribute('role', 'img');
  $('recap-page').firstElementChild?.setAttribute('aria-label', `${titleOf(told.recap)} หน้า ${n + 1} จาก ${list.length} ${[...$('recap-page').querySelectorAll('text')].map((x) => x.textContent).filter((x) => x!.length > 2).slice(0, 14).join(' ')}`);
  $<HTMLButtonElement>('recap-prev').disabled = !n;
}
/** Open a month or a year as a story. Nothing plays by itself: a tap on the right goes on, on the left goes back. */
export function openRecap(save: Save, span: Recap['span'], ago: number, town: string, term?: Term): void {
  const r = recap(save, span, ago, Date.now(), term), { log, rounds } = save, first = rounds - log.length;
  told = { recap: r, who: r.pals[0]?.[0] ?? companion(save.pals), pals: save.pals, town, subjects: save.subjects, log: within(log, r.from, r.to), kindOf: (e) => broughtBy(save, first + log.indexOf(e)), plants: garden };
  list = pages(told);
  if (!ready) {
    ready = true; void cardFonts();
    $('recap-prev').onclick = () => show(at - 1); $('recap-next').onclick = () => show(at + 1);
    $('recap').addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') show(at + 1); else if (e.key === 'ArrowLeft') show(at - 1); });
    const b = $<HTMLButtonElement>('recap-keep');
    b.onclick = async () => {
      // Not `disabled`: that would drop the keyboard's place, and the arrow keys with it.
      if (!told || b.ariaBusy === 'true') return;
      b.ariaBusy = 'true';
      try { await keep(await saved(list[at]!, told), `focus-island-${told.recap.span}-${dayKey(told.recap.from.getTime())}-${at + 1}.png`); } catch (e) { console.error(e); toast('ทำรูปไม่สำเร็จ ลองอีกครั้ง'); } finally { b.ariaBusy = null; }
    };
  }
  show(0); $('recap').showPopover(); $('recap-next').focus({ preventScroll: true });
}
