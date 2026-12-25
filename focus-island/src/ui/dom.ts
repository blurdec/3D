export const $ = <T extends Element = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} is missing from index.html`);
  return el as unknown as T;
};
/** Set text only when it differs, so nothing is laid out again for no reason. */
export const say = (el: Element, text: string): void => { if (el.textContent !== text) el.textContent = text; };
export const icon = (id: string): string => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
/** Text the user wrote, made safe to put inside markup. */
export const esc = (text: string): string => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Put new markup in, and leave the keyboard, what is being typed, and the scroll of anything with a `data-k` where they were. */
export function swap(el: HTMLElement, html: string): void {
  const on = document.activeElement, k = on instanceof HTMLElement && el.contains(on) ? on.dataset.k : undefined, find = (name: string): HTMLElement | null => el.querySelector<HTMLElement>(`[data-k="${CSS.escape(name)}"]`);
  const field = (x: Element | null): x is HTMLInputElement | HTMLTextAreaElement => x instanceof HTMLTextAreaElement || (x instanceof HTMLInputElement && x.type === 'text'), typed = k && field(on) ? [on.value, on.selectionStart, on.selectionEnd] as const : undefined;
  const slid = [...el.querySelectorAll<HTMLElement>('[data-k]')].flatMap((x) => (x.scrollLeft ? [[x.dataset.k!, x.scrollLeft] as const] : []));
  el.innerHTML = html;
  for (const [name, left] of slid) find(name)?.scrollTo({ left });
  const next = k ? find(k) : null;
  next?.focus({ preventScroll: true });
  if (typed && field(next)) { next.value = typed[0]; next.setSelectionRange(typed[1], typed[2]); }
}
