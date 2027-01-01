/* Going over cards with the companion: it holds them, and only the buttons are on top of the picture.
 * Where there is no 3D, the same card lies under the companion's photo. */
import { cards, review, type Flashcard } from '../academic';
import { loadFlashImage } from '../flash-images';
import { put, type Things } from '../things';
import type { World } from '../world/world';
import { $ } from './dom';

export interface Hands {
  save(): Things; write(next: Things): void; today(): string;
  /** The island, where it can be drawn. */ world(): World | undefined;
  /** A photo of the companion, for where it cannot. */ photo(): string;
  /** What the focus timer shows while a round runs. It goes on by itself: nothing here counts time. */ clock(): string | undefined;
}
type Card = Flashcard & { id: string };
const GAP = [1, 2, 4, 8, 16];

export function shuffled<T>(list: readonly T[], random = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}

export function setupReview(h: Hands): { open(ids: readonly string[], title: string): void } {
  const box = $('review'), name = $('review-name'), count = $('review-count'), done = $<HTMLProgressElement>('review-done'), time = $('review-time'), flipper = $<HTMLButtonElement>('review-flip'), flat = $('review-flat'), said = $('review-said'), bar = $('review-bar'), spoken = $('review-spoken');
  let queue: string[] = [], at = 0, over = false, right = 0, marked = 0, busy = 0, beat = 0, token = 0;
  const card = (): Card | undefined => { const id = queue[at]; return id ? cards(h.save()).find((c) => c.id === id) : undefined; };
  const shown = (): boolean => box.matches(':popover-open');

  function fit(): void {
    const world = h.world();
    if (!shown() || !world) return;
    const y = $('review-top').getBoundingClientRect().bottom, side = bar.offsetLeft > innerWidth / 2;
    world.study({ x: 0, y, width: side ? bar.offsetLeft : innerWidth, height: Math.max(120, (side ? innerHeight : bar.offsetTop) - y) });
  }
  function buttons(): void {
    const c = card();
    count.textContent = c ? `${at + 1} / ${queue.length}` : '';
    done.value = queue.length ? at / queue.length : 0;
    $('review-mix').hidden = !c || queue.length - at < 2;
    flipper.hidden = !c;
    bar.innerHTML = !c
      ? `<p class="review-end"><b>จบรอบแล้ว เก่งมาก</b><span>${marked ? `จำได้ ${right} จาก ${marked} ใบ` : 'ไม่มีบัตรให้ทบทวนตอนนี้'}</span></p><button type="button" class="ok" data-review="close">กลับไปที่เกาะ</button>`
      : !over ? '<button type="button" data-review="flip">พลิกการ์ด</button>'
      : `<button type="button" class="no" data-review="no">จำไม่ได้<small>เจอกันพรุ่งนี้</small></button><button type="button" class="ok" data-review="yes">จำได้<small>อีก ${GAP[Math.min(c.box + 1, 4)]} วัน</small></button>`;
  }
  /** The side that shows, for who cannot see the picture, and for the flat card. */
  function words(): void {
    const c = card(), text = c ? (over ? c.back : c.front) : '';
    spoken.textContent = text;
    flat.querySelector('p')!.textContent = text;
    flat.classList.toggle('back', over);
  }
  async function present(): Promise<void> {
    const c = card(), mine = ++token, world = h.world();
    over = false; buttons(); words();
    const img = flat.querySelector<HTMLImageElement>('.review-picture')!;
    img.hidden = true;
    let picture: ImageBitmap | undefined;
    if (c) {
      try { const blob = await loadFlashImage(c.id); if (blob) picture = await createImageBitmap(blob); if (blob && mine === token && !world) { URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(blob); img.hidden = false; } }
      catch { /* the words are enough */ }
    }
    if (mine !== token || !shown()) return;
    world?.hand.show(c && { front: c.front, back: c.back, ...(picture && { picture }) });
  }
  function flip(): void {
    if (!card() || Date.now() < busy) return;
    over = !over; h.world()?.hand.flip(over); words(); buttons();
  }
  function grade(ok: boolean): void {
    const c = card();
    if (!c || !over || Date.now() < busy) return;
    const now = Date.now(), day = h.today();
    // As in the quiz: a card that was not due keeps its day unless it was missed.
    let next = c.due <= day || !ok ? put(h.save(), 'flash:' + c.id, review(c, day, ok), now) : h.save();
    next = put(next, 'miss:' + c.id, ok ? null : true, now);
    h.write(next);
    marked++; if (ok) right++;
    said.textContent = ok ? 'เก่งมาก จำได้แล้ว' : 'ไม่เป็นไรนะ เดี๋ยวก็จำได้';
    h.world()?.hand.answer(ok);
    // Long enough to see how the companion took it.
    busy = now + 900; bar.inert = true;
    setTimeout(() => { bar.inert = false; if (!shown()) return; said.textContent = ''; at++; void present(); }, 900);
  }
  const tick = (): void => { const t = h.clock(); time.hidden = !t; time.textContent = t ? `โฟกัส ${t}` : ''; };

  box.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-review]');
    if (!b) return;
    const what = b.dataset.review;
    if (what === 'flip') flip();
    else if (what === 'yes' || what === 'no') grade(what === 'yes');
    else if (what === 'mix') { queue = [...queue.slice(0, at), ...shuffled(queue.slice(at))]; void present(); }
    else box.hidePopover();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && shown()) box.hidePopover(); });
  addEventListener('resize', () => requestAnimationFrame(fit));
  box.addEventListener('toggle', (e) => {
    clearInterval(beat);
    if ((e as ToggleEvent).newState === 'open') { tick(); beat = window.setInterval(tick, 1000); return; }
    token++; queue = []; said.textContent = ''; bar.inert = false; h.world()?.study();
  });
  return {
    open(ids, title) {
      queue = [...ids]; at = right = marked = 0; busy = 0;
      name.textContent = title;
      const world = h.world();
      flat.hidden = !!world;
      flat.querySelector<HTMLImageElement>('.review-pal')!.src = h.photo();
      box.showPopover(); buttons(); fit(); void present();
    },
  };
}
