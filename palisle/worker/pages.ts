/* Pages the office writes. Everyone may read them, and those who look after the site may change them. */
import { readArticle, ROOM, type Article, type Kept } from '../src/help';
import { readStop, readUpdate, type Stop, type Update } from '../src/road';
import { readMark, readMoved, readPost, readTuned, type Mark, type Moved, type Tuned } from '../web/kept';
import type { Post } from '../web/parts';
import { json, Refused, type Loose, type User } from './http';

/** How each kind is checked, for whoever sends it. */
type Page = Article | Stop | Update | Post | Tuned | Moved | Mark;
const KINDS: Record<'help' | 'road' | 'news' | 'blog' | 'seo' | 'move' | 'mark', (v: unknown) => Page | undefined> = { help: readArticle, road: readStop, news: readUpdate, blog: readPost, seo: readTuned, move: readMoved, mark: readMark };
/** What the game asks for itself. The rest is only for the public pages, which the Worker writes. */
const GIVEN: readonly string[] = ['help', 'road', 'news'];
type Kind = keyof typeof KINDS;
const isKind = (v: unknown): v is Kind => typeof v === 'string' && Object.hasOwn(KINDS, v);

export async function pagesOf(db: D1Database, kind: unknown): Promise<Kept<Page>[]> {
  if (!isKind(kind)) throw new Refused(404, 'kind');
  const { results } = await db.prepare('SELECT value, rev, at FROM pages WHERE kind = ? ORDER BY at, id LIMIT ?').bind(kind, ROOM.most).all<{ value: string; rev: number; at: number }>();
  return results.flatMap((r) => { const page = KINDS[kind](JSON.parse(r.value)); return page ? [{ rev: r.rev, at: r.at, page }] : []; });
}
/** Everything at once, for the public pages. */
export async function every(db: D1Database): Promise<Record<string, Page[]>> {
  const { results } = await db.prepare('SELECT kind, value FROM pages ORDER BY at, id LIMIT 800').all<{ kind: string; value: string }>(), out: Record<string, Page[]> = {};
  for (const r of results) { const page = isKind(r.kind) ? KINDS[r.kind](JSON.parse(r.value)) : undefined; if (page) (out[r.kind] ??= []).push(page); }
  return out;
}
/** For every visitor. Of what is hidden only the name goes along, so the one in the file stays away too. */
export async function pages(db: D1Database, kind: string): Promise<Response> {
  if (!GIVEN.includes(kind)) throw new Refused(404, 'kind');
  const all = (await pagesOf(db, kind)).map(({ page }) => page), r = json({ pages: all.filter((p) => !p.off), off: all.filter((p) => p.off).map((p) => p.id) }); r.headers.set('Cache-Control', 'public, max-age=60');
  return r;
}

/** Keeps a page, or with `page: null` takes away what the office wrote. `rev` is the one that was read, 0 for a new one. */
export async function write(db: D1Database, user: User, b: Loose, now: number): Promise<unknown> {
  const { kind, id, rev } = b;
  if (!isKind(kind)) throw new Refused(404, 'kind');
  if (typeof id !== 'string' || typeof rev !== 'number' || !Number.isInteger(rev) || rev < 0) throw new Refused(400, 'id');
  const page = b.page === null ? null : KINDS[kind](b.page);
  if (page === undefined || (page && page.id !== id)) throw new Refused(400, 'page');
  const title = !page ? '' : 'th' in page ? page.th.title : 'to' in page ? `${page.from} ไป ${page.to}` : 'google' in page ? '' : page.path, value = JSON.stringify(page);
  const [done] = await db.batch([
    !page ? db.prepare('DELETE FROM pages WHERE kind = ? AND id = ? AND rev = ?').bind(kind, id, rev)
      : rev ? db.prepare('UPDATE pages SET value = ?, at = ?, rev = rev + 1 WHERE kind = ? AND id = ? AND rev = ?').bind(value, now, kind, id, rev)
        : db.prepare('INSERT INTO pages (kind, id, value, at) SELECT ?1, ?2, ?3, ?4 WHERE (SELECT COUNT(*) FROM pages WHERE kind = ?1) < ?5 ON CONFLICT DO NOTHING').bind(kind, id, value, now, ROOM.most),
    db.prepare("INSERT INTO audit (at, user, what, detail) SELECT ?, ?, 'page', ? WHERE changes() = 1").bind(now, user.id, JSON.stringify([kind, id, page ? (page.off ? 'hide' : 'write') : 'drop', title])),
  ]);
  if (!done!.meta.changes) throw new Refused(409, 'changed');
  return { pages: await pagesOf(db, kind) };
}
