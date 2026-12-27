/* Makes copying harder, not impossible: whatever a browser can show, someone can save. What is allowed is in the terms. */
export const HOME = 'https://palisle.blurdec.homes';
/** Both addresses, their previews, and a developer's own machine. */
export const ours = (host: string): boolean => /(^|\.)blurdec\.(homes|workers\.dev)$|^(localhost|[\d.]+|\[[\da-f:]+\])$/.test(host);

export function guard(): void {
  // A copy of the site at another address sends people to the real one.
  if (!ours(location.hostname)) location.replace(HOME);
  // The styles say what may be picked up: fields, codes to pass on, and letters with the team.
  const locked = (e: Event): boolean => e.target instanceof Element && !e.target.closest('a') && getComputedStyle(e.target).getPropertyValue('-webkit-user-select') === 'none';
  for (const what of ['contextmenu', 'dragstart']) addEventListener(what, (e) => { if (locked(e)) e.preventDefault(); });
}
