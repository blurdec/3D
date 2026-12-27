/*
 * What the browser keeps is filed under this name. The site had two addresses before this one, and things that were
 * begun there still lie under the older name, so there it is read as it was until the island has moved (move.ts).
 * play.html, shell.html and i18n/plugin.ts ask the same question before any other code has come. No page here.
 */
export const OLDHOSTS: readonly string[] = ['island.blurdec.homes', 'focus-island.blurdec.workers.dev'];
/** What files and storage were called there. Backup files from then can still be read. */
export const WAS = 'focus-island';
const host = (globalThis as { location?: { hostname?: string } }).location?.hostname ?? '';
export const nameAt = (hostname: string): string => (OLDHOSTS.includes(hostname) ? WAS : 'palisle');
export const ID = nameAt(host);
