import { $ } from './dom';

const box = $('toast');
let id = 0;

/** A short message at the top of the screen, with an optional button. */
export function toast(text: string, action?: { label: string; run(): void }): void {
  clearTimeout(id);
  const p = document.createElement('p');
  p.textContent = text;
  box.replaceChildren(p);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = action.label;
    b.onclick = () => { hide(); action.run(); };
    box.append(b);
  }
  box.classList.add('on');
  id = window.setTimeout(hide, action ? 7000 : 5000);
}
export function hide(): void { clearTimeout(id); box.classList.remove('on'); }
