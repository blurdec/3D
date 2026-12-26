/*
 * Which island a name belongs to. What was arranged on the first island keeps the names it always had. The second
 * island puts "two:" in front of the same names, and a dream of either one adds "dream:". No page here.
 */
import { OPENS, type Isle } from './world/layout';

export type Where = '' | 'dream:' | 'two:' | 'two:dream:';
export const whereOf = (isle: Isle, dream = false): Where => `${isle ? 'two:' : ''}${dream ? 'dream:' : ''}` as Where;
export const isleAt = (w: Where): Isle => (w.startsWith('two:') ? 1 : 0);
export const dreamy = (w: Where): boolean => w.endsWith('dream:');
/** Where the next round after this many goes. */
export const isleFor = (rounds: number): Isle => (rounds >= OPENS ? 1 : 0);
