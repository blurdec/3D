import { $ } from './dom';

const box = $('toast');
let id = 0;
// It lives in the window that is open, so tapping it does not count as tapping outside. When that window closes it moves out.
document.addEventListener('beforetoggle', (e) => {
  if ((e as ToggleEvent).newState === 'open' || e.target === box || !(e.target as Element).contains(box)) return;
  const on = box.matches(':popover-open');
  document.body.append(box); if (!on) return;
  // A window that closes because another one is opening cannot show anything yet.
  try { box.showPopover(); } catch { setTimeout(() => { if (box.classList.contains('on')) stand(); }); }
}, true);

/** Puts it over the window that is open now. */
function stand(): void {
  if (box.matches(':popover-open')) box.hidePopover();
  const home = [...document.querySelectorAll<HTMLElement>('[popover]:popover-open')].filter((x) => x.popover === 'auto').at(-1) ?? document.body;
  if (box.parentElement !== home) home.append(box);
  box.showPopover();
}

/** A short message above the buttons, and above any open window, with an optional button. */
export function toast(text: string, action?: { label: string; run(): void }, ms = action ? 7000 : 5000): void {
  clearTimeout(id);
  stand();
  const p = document.createElement('p');
  // Its parts stay whole where they fit: a browser does not know where to break the name of a flower.
  p.append(...text.split(' · ').flatMap((t, i, all) => { const s = document.createElement('span'); s.textContent = i < all.length - 1 ? `${t} ·` : t; return [s, ' ']; }));
  box.replaceChildren(p);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = action.label;
    b.onclick = () => { hide(); action.run(); };
    box.append(b);
  }
  void box.offsetWidth; // so it fades in
  box.classList.add('on');
  id = window.setTimeout(hide, ms);
}
export function hide(): void { clearTimeout(id); box.classList.remove('on'); id = window.setTimeout(() => { if (box.matches(':popover-open')) box.hidePopover(); }, 250); }
