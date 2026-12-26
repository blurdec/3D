/* Things that are not finished, for people who said they want to try them. Which ones there are and who has them on. A
 * trial never writes into the save: what it has to remember goes under trialKey() on this device, so turning it off
 * leaves the island as it was. The office can close one or give it to everyone (site.ts). No page here. */
import { get, put, type Things } from './things';

export const TRIALS = {
  dusk: { name: 'หรี่จอตอนโฟกัส', say: 'เริ่มรอบได้ 20 วินาที จอจะมืดลงเหลือแค่เวลา แตะที่ไหนก็ได้เพื่อสว่างขึ้น', known: ['หรี่ได้แค่ในหน้าเว็บ ความสว่างของเครื่องไม่เปลี่ยน', 'ถ้าจอดับเองระหว่างรอบ เปิด “จอไม่ดับตอนโฟกัส” ในตั้งค่า'] },
  float: { name: 'นาฬิกาลอย', say: 'เอาเวลาไปไว้ในหน้าต่างเล็กที่อยู่บนสุด แม้เปิดโปรแกรมอื่นอยู่', known: ['ใช้ได้เฉพาะ Chrome และ Edge บนคอมพิวเตอร์', 'หน้าต่างเล็กจะปิดไปด้วยเมื่อปิดหน้านี้'] },
} as const satisfies Record<string, { name: string; say: string; known: readonly string[] }>;
export type Trial = keyof typeof TRIALS;
/** `test` is for people who joined, `all` for everyone, and `off` for nobody. */
export type Reach = 'off' | 'test' | 'all';
export const isTrial = (v: unknown): v is Trial => typeof v === 'string' && Object.hasOwn(TRIALS, v);
export const isReach = (v: unknown): v is Reach => v === 'off' || v === 'test' || v === 'all';

/** Did they join? It is a small thing of the island, so it follows them to their other devices. */
export const tries = (things: Things): boolean => get(things, 'tester') === true;
export const join = (things: Things, on: boolean, now: number): Things => put(things, 'tester', on || null, now);
export const trialKey = (key: string, trial: Trial): string => `${key}:trial:${trial}`;
