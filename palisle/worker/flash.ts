/* The pictures on flashcards. What is written on a card travels with the small things (sync in index.ts); its picture is too large for that. */
import { pictureType } from '../src/feedback';
import { FLASH_FITS, isCard } from '../src/flash-sync';
import { bodyOf, Refused, type Env, type User } from './http';

/** For everyone together. Past this the database could no longer keep the rounds, which matter more. */
const ROOM = 300_000_000;

/** A card that was taken away takes its picture along. */
export const torn = (db: D1Database, user: string): D1PreparedStatement => db.prepare("DELETE FROM flash_pictures WHERE user = ?1 AND EXISTS (SELECT 1 FROM things WHERE user = ?1 AND name = 'flash:' || flash_pictures.card AND value = 'null')").bind(user);

export async function flash(request: Request, env: Env, call: string, user: User): Promise<unknown> {
  const db = env.DB, b = await bodyOf(request);
  if (call === 'POST /flash/list') {
    const { results } = await db.prepare('SELECT card FROM flash_pictures WHERE user = ?').bind(user.id).all<{ card: string }>();
    return { cards: results.map((r) => r.card) };
  }
  const { card } = b;
  if (!isCard(card)) throw new Refused(400, 'card');
  if (call === 'POST /flash/get') {
    const p = await db.prepare('SELECT data FROM flash_pictures WHERE user = ? AND card = ?').bind(user.id, card).first<{ data: number[] | ArrayBuffer }>();
    if (!p) throw new Refused(404, 'picture');
    return new Response(new Uint8Array(p.data), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
  }
  if (call !== 'POST /flash/put') throw new Refused(404, 'path');
  if (typeof b.data !== 'string' || b.data.length > FLASH_FITS.picture * 1.4) throw new Refused(413, 'picture');
  let data: Uint8Array;
  try { data = Uint8Array.from(atob(b.data), (c) => c.charCodeAt(0)); } catch { throw new Refused(400, 'picture'); }
  if (data.length > FLASH_FITS.picture || pictureType(data) !== 'image/jpeg') throw new Refused(400, 'picture');
  // Only for a card the account has, so this is no place to leave other files.
  if (!(await db.prepare("SELECT 1 FROM things WHERE user = ? AND name = ? AND value <> 'null'").bind(user.id, `flash:${card}`).first())) throw new Refused(409, 'no card');
  // Counted in the same step as it is kept, so two tabs cannot both take the last place.
  const { meta } = await db.prepare(`INSERT OR IGNORE INTO flash_pictures (user, card, size, data) SELECT ?1, ?2, ?3, ?4
    WHERE (SELECT COUNT(*) < ?5 AND COALESCE(SUM(size), 0) + ?3 <= ?6 FROM flash_pictures WHERE user = ?1) AND (SELECT COALESCE(SUM(size), 0) + ?3 <= ?7 FROM flash_pictures)`)
    .bind(user.id, card, data.length, data, FLASH_FITS.many, FLASH_FITS.room, ROOM).run();
  if (!meta.changes && !(await db.prepare('SELECT 1 FROM flash_pictures WHERE user = ? AND card = ?').bind(user.id, card).first())) throw new Refused(507, 'full');
  return {};
}
