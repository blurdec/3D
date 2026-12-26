import type { Species } from '../card';
import { $, icon } from './dom';
import { BACKS, PHOTOS } from './portraits';

export interface Still { /** Take the place of the island, because someone chose that or because it cannot be drawn. */ show(chosen: boolean): void; paint(who: Species, words: string, part: number, pose: 'read' | 'sleep' | 'wave'): void }
/** The companion in a ring that fills with the round, for a device that does not draw the island. */
export function setupStill(open: () => void): Still {
  const box = $('still'), img = box.querySelector('img')!, ring = box.querySelector<SVGCircleElement>('.fills')!, words = box.querySelector('p')!, more = box.querySelector<HTMLButtonElement>('.more')!;
  let observing = false;
  let current = '';
  more.onclick = open;
  /** Between the clock and the buttons, or beside them on a phone held sideways. The ticket of a round gets its room too. */
  function fit(): void {
    const a = $('hud').getBoundingClientRect(), b = $('dock').getBoundingClientRect(), beside = a.right < innerWidth * 0.6, t = $('roundup'), tip = $('song-hint'), low = t.hidden ? b.top - (tip.hidden ? 0 : tip.offsetHeight + 14) : innerHeight - parseFloat(getComputedStyle(t).bottom) - t.offsetHeight - 8;
    const top = beside ? (t.hidden ? 0 : 60) : a.bottom, end = beside && t.hidden ? innerHeight : low, room = end - top;
    box.style.inset = `${top}px 0 ${innerHeight - end}px ${beside ? Math.max(a.right, b.right) : 0}px`;
    // The words and the button leave first, and then the companion, before anything lies on top of anything.
    box.style.setProperty('--room', `${room}px`); box.classList.toggle('tight', !t.hidden || room < 200); box.classList.toggle('full', room < 90);
  }
  return {
    show(chosen) { more.innerHTML = `${icon('island')}<span>${chosen ? 'เปิดเกาะ 3D' : 'ทำไมเกาะเป็นภาพนิ่ง'}</span>`; box.hidden = false; if (observing) { fit(); return; } observing = true; const see = new ResizeObserver(fit); see.observe($('hud')); see.observe($('dock')); see.observe($('roundup')); see.observe($('song-hint')); addEventListener('resize', fit); fit(); },
    paint(who, say, part, pose) {
      if (box.hidden) return;
      const picture = `/i/${who}-${pose}.webp`;
      if (picture !== current) {
        current = picture;
        img.onerror = () => { img.onerror = null; img.src = PHOTOS[who]; };
        img.src = picture;
        img.style.background = BACKS[who];
      }
      if (words.textContent !== say) words.textContent = say;
      ring.style.strokeDashoffset = String(1 - part);
    },
  };
}
