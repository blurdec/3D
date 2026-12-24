import { $ } from './dom';

const box = $('toast');
let id = 0;

/** A short message above the buttons, and above any open window, with an optional button. */
export function toast(text: string, action?: { label: string; run(): void }): void {
  clearTimeout(id);
  // Showing it again puts it over a window that opened since.
  if (box.matches(':popover-open')) box.hidePopover();
  box.showPopover();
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
  id = window.setTimeout(hide, action ? 7000 : 5000);
}
export function hide(): void { clearTimeout(id); box.classList.remove('on'); id = window.setTimeout(() => { if (box.matches(':popover-open')) box.hidePopover(); }, 250); }
