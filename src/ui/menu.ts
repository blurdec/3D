import { lang, LANGS, type Lang } from '../i18n';
import { byId, el } from './dom';
import { icon } from './icons';

/** The list of languages, each written in its own language. */
export function mountLanguages(onChange: (lang: Lang) => void): () => void {
  const button = byId<HTMLButtonElement>('language');
  const menu = byId('languages');
  const items = () => [...menu.querySelectorAll('button')];

  const close = (back: boolean) => {
    if (menu.hidden) return;
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (back) button.focus();
  };
  const fill = () =>
    menu.replaceChildren(...LANGS.map(({ code, name }) => {
      const item = el('button', { type: 'button', lang: code, 'aria-current': code === lang() ? 'true' : false }, name, code === lang() ? icon('check') : null);
      item.addEventListener('click', () => {
        close(true);
        if (code !== lang()) onChange(code);
      });
      return el('li', {}, item);
    }));

  button.addEventListener('click', () => {
    if (!menu.hidden) return close(false);
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    menu.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
  });
  menu.addEventListener('keydown', (e) => {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (next !== undefined) {
      e.preventDefault();
      all[(next + all.length) % all.length]?.focus();
    }
    if (e.key === 'Escape') {
      e.stopPropagation();
      close(true);
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as Element).closest('.language')) close(false);
  });
  menu.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !(e.relatedTarget as Element).closest('.language')) close(false);
  });
  return fill;
}
