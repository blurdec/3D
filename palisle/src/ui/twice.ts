/*
 * A quick second tap was meant for the button that was there the first time. Windows are often drawn again right after a tap, and what
 * stands in that place then can be "pay" or "yes, leave the group". So that second tap is dropped, unless it is the very same button,
 * as with + and −. The time runs from when the change could be seen, because on a slow phone people tap again before that.
 */
export interface Tap { /** When it was made, ms. For the first of two: when what it did was on the screen, or Infinity until then. */ at: number; x: number; y: number; /** What the button was, before it was tapped. */ is: string }
/** How soon after that, in ms, and how near, in px, a tap still belongs to the one before. */
export const QUICK = 350, NEAR = 24;
export const slipped = (last: Tap | undefined, now: Tap): boolean => !!last && now.at - last.at < QUICK && Math.hypot(now.x - last.x, now.y - last.y) < NEAR && now.is !== last.is;

const nameOf = (b: Element): string => [b.id, ...Object.entries((b as HTMLElement).dataset).map((x) => x.join('=')), b.getAttribute('popovertarget') ?? '', /[^\d\s]/.test(b.textContent) ? b.textContent.trim() : ''].join('|');
export function minded(page: Document): void {
  let last: Tap | undefined;
  page.addEventListener('click', (e) => {
    // The keyboard and other scripts have no place on the page, and never miss.
    const b = (e.target as Element).closest?.('button, a[href], summary'); if (!b || !e.isTrusted || !e.detail) { if (e.isTrusted && !b) last = undefined; return; }
    const now: Tap = { at: e.timeStamp, x: e.clientX, y: e.clientY, is: nameOf(b) };
    if (slipped(last, now)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    const mine = last = { ...now, at: Infinity };
    requestAnimationFrame(() => setTimeout(() => { mine.at = performance.now(); }));
  }, { capture: true });
}
