/* How much snow falls on this screen. Kept on this device only, like the picture settings. No Three.js here. */
import { KEY } from './save';

export const SNOWS = { normal: 'ปกติ', light: 'บางเบา', off: 'ปิด' } as const;
export type Snow = keyof typeof SNOWS;
/** The share of the flakes that fall. */
export const SHARE: Readonly<Record<Snow, number>> = { normal: 1, light: 0.45, off: 0 };

const HOME = `${KEY}:snow`, isSnow = (v: unknown): v is Snow => typeof v === 'string' && Object.hasOwn(SNOWS, v);
let now: Snow = 'normal';
try { const v = localStorage.getItem(HOME); if (isSnow(v)) now = v; } catch { /* the usual */ }
export const snowNow = (): Snow => now;
export function setSnow(v: Snow): void { now = v; try { if (v === 'normal') localStorage.removeItem(HOME); else localStorage.setItem(HOME, v); } catch { /* only this visit */ } }
