/*
 * What my companion and the companion of a friend do together when I visit. Only my own picture of the island plays it:
 * nothing is sent, nothing on the island changes and nothing is earned. No page here.
 */
import type { Clip } from './world/pals';

export type Step = Clip | 'Stroll';
export const GAMES = ['hello', 'snack', 'read', 'dance', 'walk'] as const;
export type Game = (typeof GAMES)[number];
export interface Play { name: string; /** What theirs and mine do at the same time, one after the other. */ steps: readonly (readonly [theirs: Step, mine: Step])[]; /** How long each of them takes, in seconds. */ each: number; /** What one of them says meanwhile. */ words: readonly string[] }
export const PLAYS: Readonly<Record<Game, Play>> = {
  hello: { name: 'โบกมือ', steps: [['Waving', 'Waving']], each: 3, words: ['ดีใจที่มาหานะ', 'คิดถึงจัง มาเล่นกัน'] },
  snack: { name: 'กินขนม', steps: [['Snacking', 'Snacking']], each: 9, words: ['แบ่งกันคนละครึ่งนะ', 'กินด้วยกันอร่อยกว่า'] },
  read: { name: 'อ่านหนังสือ', steps: [['Reading', 'Reading']], each: 9, words: ['เล่มนี้สนุก อ่านด้วยกันนะ', 'ชู่ว์ ถึงตอนสำคัญแล้ว'] },
  dance: { name: 'เต้น', steps: [['Celebrating', 'Special'], ['Special', 'Celebrating'], ['Celebrating', 'Celebrating']], each: 2.6, words: ['ตาเราแล้ว', 'เต้นเก่งจัง'] },
  walk: { name: 'เดินเล่น', steps: [['Stroll', 'Stroll']], each: 12, words: ['ไปเดินเล่นกัน', 'เดินข้างๆ กันนะ'] },
};
export const isGame = (v: unknown): v is Game => typeof v === 'string' && (GAMES as readonly string[]).includes(v);
