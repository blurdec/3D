/* Friends: what each may see of the other, and what goes through the post. The server and the page share this. No page here. */
import type { Species } from './card';
import economy from './economy.json';
import type { Doing } from './group';
import type { GoodId } from './goods';

export const MOST = {
  friends: 100, /** Letters of a postcard. */ text: 160, /** Letters of a line in a guestbook. */ note: 100,
  /** Lines and cards that are shown at once. */ notes: 40, mail: 60,
  /** How many a search shows, and how many letters it needs. */ found: 8, find: 2,
  /** In one day: cards to one person, cards in all, gifts among them, and lines in one guestbook. */ pair: 5, cards: 30, gifts: 10, lines: 3,
  /** Cards that wait unopened with one person. */ waiting: 80,
} as const;

/** Who may visit an island. */
export const OPEN = [0, 1, 2] as const;
export type Open = (typeof OPEN)[number];
export interface Privacy {
  island: Open; stats: boolean; status: boolean;
  /** Can be found by handle and by the name of the island. */ find: boolean;
  /** Takes new requests. */ requests: boolean;
}
export const SHUT: Privacy = { island: 0, stats: false, status: false, find: false, requests: true };

/** A short name that only one person has: small letters, digits and _, with a letter in it. Nothing when it cannot be one. */
export function handleOf(text: string): string {
  const h = text.trim().replace(/^@/, '').toLowerCase();
  return /^(?=.*[a-z])[a-z0-9_]{3,16}$/.test(h) && !KEPT.test(h) ? h : '';
}
/** Names that would pass for the people behind the island. */
const KEPT = /^(admin|administrator|official|support|staff|help|moderator|mod|root|system|security|focus_?island|blurdec)\d*_?$/;

export interface Person { id: string; name: string; species: Species }
/** Someone who asked, or who was found: enough to know who it is. */
export interface Stranger extends Person { town: string; handle?: string; /** When they asked. */ at?: number; is?: '' | 'me' | 'friend' | 'blocked' | 'sent' | 'asks'; /** Takes no requests. */ shut?: true }
export interface Friend extends Person {
  /** May I visit? */ isle: boolean; town: string;
  /** Only when they show it. */ doing?: Doing; since?: number; until?: number; seen?: number;
  /** Minutes today and in seven days, only when they show it. */ today?: number; week?: number;
}
export interface Social extends Privacy {
  /** Nothing while friends are not opened. */ code: string; /** Empty until chosen. */ handle: string;
  friends: Friend[]; /** They asked me. */ asks: Stranger[]; /** I asked them. */ sent: Stranger[]; blocked: Person[];
  /** Cards nobody opened yet, hearts of the island, and new lines in the guestbook. */ mail: number; likes: number; notes: number;
  /** The office stopped me from writing. */ muted?: true;
}

export interface Note { id: string; name: string; species: Species; text: string; at: number; /** Written by whoever is looking. */ mine?: true; /** Only for the one whose book it is. */ from?: string }
/** An island as a visitor gets it: what stands on it, and nothing about when it was earned or what was paid. */
export interface Isle {
  who: Person; town: string;
  island: { seed: number; rounds: number; items: unknown };
  /** What the owner calls the animals, and how close they are, as minutes at the start of that step. */
  names: Partial<Record<Species, string>>; bonds: Partial<Record<Species, number>>;
  /** How things were arranged and what the animals wear: small things of the owner, by name. */
  looks: [name: string, value: unknown][];
  /** How many there are of each thing that can be seen: bought, and come by in other ways. */
  bought: Record<string, number>; got: Record<string, number>;
  /** What grows in each planter, 0 to 1. */
  beds: [n: number, plant: string, v: number][];
  friend: boolean; likes: number; liked: boolean;
  /** The guestbook, for friends only. */ notes: Note[];
}

/** The pictures on the postcards. */
export const ARTS = ['morning', 'village', 'castle', 'lighthouse', 'sunset', 'night', 'snow', 'sakura', 'garden', 'moon'] as const;
export type Art = (typeof ARTS)[number];
export const isArt = (v: unknown): v is Art => (ARTS as readonly unknown[]).includes(v);
export interface Mail { id: string; from: Person; art: Art; text: string; at: number; opened: boolean; /** What is tied to it. */ good?: GoodId; taken?: boolean }

/* ---- gifts ---- */
/** Receipts of what was given away, and what came in the post. Only the server writes these two. */
export const GAVE = 'gave:', GIFT = 'gift:';
const GOODS: ReadonlySet<string> = new Set(economy.gifts.goods), SWEET: ReadonlySet<string> = new Set(economy.gifts.sweets), GROW: Readonly<Record<string, number>> = economy.grow;
/** How a gift is paid for: with shells, or with the thing itself out of the bag, whose counter has this name. Nothing when it cannot be given. */
export function payment(good: string): { with: 'shells' } | { with: 'bag'; name: string } | undefined {
  if (GOODS.has(good)) return { with: 'shells' };
  if (SWEET.has(good)) return { with: 'bag', name: `bake:${good}` };
  const plant = /^pot_([a-z]+)$/.exec(good)?.[1];
  return plant && Object.hasOwn(GROW, plant) ? { with: 'bag', name: `crop:${plant}` } : undefined;
}
export const GIVEN = economy.gifts.goods as readonly GoodId[];

/* ---- reports ---- */
export const WHYS = { rude: 'หยาบคายหรือรังแกกัน', unsafe: 'ไม่ปลอดภัยหรือขอข้อมูลส่วนตัว', spam: 'ก่อกวนหรือโฆษณา', other: 'อย่างอื่น' } as const;
export type Why = keyof typeof WHYS;
export const isWhy = (v: unknown): v is Why => typeof v === 'string' && Object.hasOwn(WHYS, v);
export const KINDS = ['name', 'isle', 'note', 'post'] as const;
/** The last two are on the idea board (worker/ideas.ts). */
export type Kind = (typeof KINDS)[number] | 'idea' | 'word';
