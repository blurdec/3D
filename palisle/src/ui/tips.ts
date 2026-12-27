/** The small label over whatever is pointed at, for anything with `data-tip` inside `page`. */
export function tips(page: HTMLElement, tip: HTMLElement): void {
  const show = (e: Event): void => {
    const on = (e.target as Element).closest<HTMLElement | SVGElement>('[data-tip]');
    // A finger on a day that opens something gets that instead of a label.
    tip.hidden = !on || (e instanceof PointerEvent && e.pointerType === 'touch' && !!on.dataset.day && !page.hasAttribute('data-still'));
    if (tip.hidden || !on) return;
    const strong = document.createElement('b'); strong.textContent = on.dataset.tip!;
    tip.replaceChildren(strong, on.dataset.sub!);
    const a = on.getBoundingClientRect(), b = tip.offsetParent!.getBoundingClientRect(), half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(b.width - half, Math.max(half, a.left + a.width / 2 - b.left))}px`;
    tip.style.top = `${a.top - b.top - 8}px`;
  };
  for (const e of ['pointerover', 'pointerdown', 'focusin'] as const) page.addEventListener(e, show);
  for (const e of ['pointerleave', 'focusout'] as const) page.addEventListener(e, () => { tip.hidden = true; });
}
