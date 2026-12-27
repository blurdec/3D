/* The list of people who want to hear when there is an app. Both the page and the server read it with this. No page here. */
export const PHONES = { ios: 'iPhone หรือ iPad', android: 'Android', both: 'ทั้งสองแบบ' } as const;
export type Phone = keyof typeof PHONES;
export const isPhone = (v: unknown): v is Phone => typeof v === 'string' && Object.hasOwn(PHONES, v);
export interface Waiting { email: string; phone: Phone; beta: boolean }
/** An address as it is kept, or nothing when it cannot be one. */
export function mailOf(v: unknown): string | undefined {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : '';
  return s.length <= 120 && /^[^\s@<>"',;:\\]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s) ? s : undefined;
}
