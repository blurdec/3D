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
