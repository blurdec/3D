export const $ = <T extends Element = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} is missing from play.html`);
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
/** Where the island can be seen while this card is open: beside it, or between the clock and the card. */
export function beside(card: Element): { x: number; y: number; width: number; height: number } {
  const p = card.getBoundingClientRect(), y = Math.min(document.getElementById('clock')!.getBoundingClientRect().bottom - 12, p.top - 120);
  // On a phone on its side the card is wider than half, and still stands beside.
  return p.left > innerWidth * (innerHeight <= 520 ? 0.35 : 0.45) ? { x: 0, y: 0, width: p.left, height: innerHeight } : { x: 0, y: Math.max(0, y), width: innerWidth, height: p.top + 14 - Math.max(0, y) };
}
