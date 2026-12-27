import { $, esc, icon } from './dom';
import { face } from './moods';
import { shells } from './shop';

export interface Act { label: string; run(): void }
export interface Sum {
  /** A picture of what the round brought, as markup. */ picture: string;
  title: string; /** What came with it, one thing a line at most. */ got: readonly string[];
  /** Shells for this round. */ shells: number;
  /** Minutes and rounds today, and today's goal in minutes or 0. */ today: readonly [minutes: number, rounds: number]; goal: number;
  acts: readonly Act[];
  /** Ask how they like it here. */ ask?: (score: number) => void;
}
const LIKES = ['ชอบมาก', 'ดี', 'เฉยๆ', 'ยังไม่ค่อยดี', 'แย่'];

/** What a finished round came to, on a ticket above the buttons. It waits until it is put away, so whoever was elsewhere still sees it. */
export function setupRoundup(): { show(s: Sum): void; hide(): void; readonly on: boolean } {
  const box = $('roundup'); let late = 0;
  const hide = (): void => { clearTimeout(late); if (box.hidden) return; box.classList.remove('on'); late = window.setTimeout(() => { box.hidden = true; box.replaceChildren(); }, 240); };
  return {
    get on() { return !box.hidden && box.classList.contains('on'); }, hide,
    show(s) {
      clearTimeout(late);
      const [minutes, rounds] = s.today, part = s.goal ? Math.min(1, minutes / s.goal) : 0;
      box.innerHTML = `<div class="stub">${s.picture}${s.shells > 0 ? `<b>+${shells(s.shells)}</b>` : ''}</div>
<div class="says"><h2>${esc(s.title)}</h2>${s.got.map((g) => `<p>${esc(g)}</p>`).join('')}
<div class="sum"><p class="now">วันนี้ ${minutes.toLocaleString('th-TH')} นาที · ${rounds} รอบ${s.goal ? `<span class="goal" role="img" aria-label="${Math.round(part * 100)}% ของเป้าหมายวันนี้"><i style="transform:scaleX(${part})"></i></span>` : ''}</p>${s.acts.map((a, i) => `<button type="button" class="btn" data-act="${i}">${esc(a.label)}</button>`).join('')}</div>
${s.ask ? `<div class="moods" role="group" aria-label="เกาะเป็นยังไงบ้าง"><p>เกาะเป็นยังไงบ้าง ไม่ตอบก็ได้</p>${LIKES.map((l, i) => `<button type="button" data-like="${i + 1}" aria-label="${l}" title="${l}">${face(i + 1)}</button>`).join('')}</div>` : ''}</div>
<button type="button" class="close" aria-label="ปิดสรุปรอบนี้">${icon('close')}</button>`;
      box.onclick = (e) => {
        const b = (e.target as Element).closest('button'); if (!b) return;
        hide();
        if (b.dataset.act) s.acts[Number(b.dataset.act)]!.run(); else if (b.dataset.like) s.ask!(Number(b.dataset.like));
      };
      box.hidden = false; void box.offsetWidth; box.classList.add('on');
    },
  };
}
