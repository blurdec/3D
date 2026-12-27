/* The switch of an experiment: with it on, every surface shows what it is made of (src/world/stuff.ts). Off is the plain look from before. Kept on this device only. */
import { ID } from './ident';

const KEY = `${ID}:stuff`;
const kept = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };
/** The shaders read this very object. */
export const switched = { value: new URLSearchParams(globalThis.location?.search ?? '').get('stuff') === '0' || kept() === '0' ? 0 : 1 };
export const stuffed = (): boolean => switched.value > 0;
export function setStuffed(on: boolean): void { switched.value = on ? 1 : 0; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* only this visit, then */ } }
