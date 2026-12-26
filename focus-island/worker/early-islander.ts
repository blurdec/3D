import { Refused, type User } from './http';

const BANGKOK = 7 * 3_600_000;
export function launchWindow(day: unknown) {
  if (typeof day !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(day)) throw new Refused(400,'launch-date');
  const start = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(+start) || start.toISOString().slice(0,10) !== day) throw new Refused(400,'launch-date');
  const end = new Date(start);
  const date = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth()+2);
  const last = new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1,0)).getUTCDate();
  end.setUTCDate(Math.min(date,last));
  return { start: +start-BANGKOK, end: +end-BANGKOK };
}

export async function earlyBadge(db: D1Database, user: User): Promise<boolean> {
  const row = await db.prepare(`SELECT
    EXISTS(SELECT 1 FROM commerce_entitlements WHERE user_id=?1 AND product_id='early-islander'
      AND source='award' AND revoked_at IS NULL) AS awarded,
    EXISTS(SELECT 1 FROM early_islander_launch WHERE ?2>=starts_at AND ?2<ends_at AND starts_at<=?3) AS eligible`)
    .bind(user.id,user.created,Date.now()).first<{awarded:number;eligible:number}>();
  if (row?.awarded) return true;
  if (!row?.eligible) return false;
  await db.prepare(`INSERT OR IGNORE INTO commerce_entitlements
    (id,user_id,product_id,source,source_id,starts_at)
    VALUES (?1,?2,'early-islander','award','early-islander',?3)`)
    .bind('early-islander:'+user.id,user.id,Date.now()).run();
  return true;
}
