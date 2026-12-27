import { launchWindow } from './early-islander';
import { bodyOf, DAY, hash, Refused, whole, type User } from './http';

const KINDS = ['membership', 'outfit', 'furniture', 'theme', 'profile-frame', 'story', 'couple', 'badge'];
const TIERS = ['island-plus', 'supporter'];
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const id = (value: unknown): string => {
  if (typeof value !== 'string' || !SLUG.test(value)) throw new Refused(400, 'id');
  return value;
};
const flag = (value: unknown): number => {
  if (typeof value !== 'boolean') throw new Refused(400, 'flag');
  return Number(value);
};
const integer = (value: unknown, min: number, max: number): number => {
  if (!whole(value, min, max)) throw new Refused(400, 'number');
  return value as number;
};
const select = (value: unknown, choices: readonly string[]): string => {
  if (typeof value !== 'string' || !choices.includes(value)) throw new Refused(400, 'choice');
  return value;
};
const codeOf = (value: unknown): string => {
  if (typeof value !== 'string' || !/^[A-Z0-9-]{12,64}$/.test(value)) throw new Refused(400, 'code');
  return value;
};
const settings = (db: D1Database) => db.prepare('SELECT preview_enabled, sales_requested FROM commerce_settings WHERE id = 1').first<{ preview_enabled: number; sales_requested: number }>();
export async function previewAccess(db: D1Database, user: User): Promise<void> {
  if (user.role === 'owner') return;
  if (!(await settings(db))?.preview_enabled ||
      !(await db.prepare('SELECT 1 FROM commerce_testers WHERE user_id = ?').bind(user.id).first())) throw new Refused(404, 'path');
}
async function productOf(db: D1Database, productId: string) {
  const product = await db.prepare('SELECT id, kind FROM commerce_products WHERE id = ?').bind(productId).first<{ id: string; kind: string }>();
  if (!product) throw new Refused(404, 'product');
  return product;
}

export async function premiumOffice(request: Request, db: D1Database, call: string, user: User): Promise<unknown> {
  if (user.role !== 'owner') throw new Refused(403, 'role');
  if (call === 'GET /office/premium') {
    const queries = [
      'SELECT * FROM commerce_products ORDER BY kind,id',
      'SELECT * FROM commerce_prices ORDER BY product_id,period_months,id',
      'SELECT user_id FROM commerce_testers ORDER BY user_id',
      'SELECT id,kind,product_id,discount_bps,starts_at,ends_at,max_claims,enabled FROM commerce_offers ORDER BY starts_at DESC LIMIT 100',
      'SELECT * FROM commerce_entitlements ORDER BY starts_at DESC LIMIT 100',
      'SELECT * FROM commerce_orders ORDER BY created_at DESC LIMIT 100',
      'SELECT * FROM commerce_payments ORDER BY rowid DESC LIMIT 100',
      'SELECT * FROM commerce_subscriptions ORDER BY period_start DESC LIMIT 100',
      'SELECT * FROM commerce_transactions ORDER BY occurred_at DESC LIMIT 100',
    ];
    const rows = await db.batch(queries.map(sql => db.prepare(sql)));
    const keys = ['products','prices','testers','offers','entitlements','orders','payments','subscriptions','history'];
    return { ...Object.fromEntries(keys.map((key, i) => [key, rows[i]?.results])), ...await settings(db), launch: await db.prepare('SELECT starts_at,ends_at FROM early_islander_launch WHERE id=1').first(), live: false };
  }
  if (call !== 'POST /office/premium') throw new Refused(404, 'path');
  const b = await bodyOf(request);
  const now = Date.now();
  let statement: D1PreparedStatement;
  let target = 'settings';
  switch (b.action) {
    case 'settings':
      statement = db.prepare('UPDATE commerce_settings SET preview_enabled=?, sales_requested=? WHERE id=1')
        .bind(flag(b.preview), flag(b.salesRequested));
      break;
    case 'launch': {
      const window = launchWindow(b.day);
      const current = await db.prepare('SELECT starts_at FROM early_islander_launch WHERE id=1').first<{starts_at:number}>();
      if (current && current.starts_at <= now) throw new Refused(409,'launch-started');
      statement = db.prepare(`INSERT INTO early_islander_launch VALUES (1,?,?) ON CONFLICT(id) DO UPDATE SET
        starts_at=excluded.starts_at,ends_at=excluded.ends_at WHERE early_islander_launch.starts_at>?`)
        .bind(window.start,window.end,now);
      break;
    }
    case 'tester':
      target = id(b.user);
      if (!(await db.prepare('SELECT 1 FROM users WHERE id=?').bind(target).first())) throw new Refused(404, 'user');
      statement = flag(b.enabled)
        ? db.prepare('INSERT OR IGNORE INTO commerce_testers VALUES (?)').bind(target)
        : db.prepare('DELETE FROM commerce_testers WHERE user_id=?').bind(target);
      break;
    case 'product': {
      target = id(b.id);
      const kind = select(b.kind, KINDS);
      const tier = kind === 'membership' ? select(b.tier, TIERS) : null;
      if (typeof b.name !== 'string' || !b.name.trim() || b.name.length > 100) throw new Refused(400, 'name');
      const old = await db.prepare('SELECT kind,tier FROM commerce_products WHERE id=?').bind(target).first<{ kind: string; tier: string | null }>();
      if (old && (old.kind !== kind || old.tier !== tier)) throw new Refused(409, 'product-type');
      statement = db.prepare(`INSERT INTO commerce_products VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE
        SET name=excluded.name, enabled=excluded.enabled
        WHERE commerce_products.kind=excluded.kind AND commerce_products.tier IS excluded.tier`).bind(target, b.name.trim(), kind, tier, flag(b.enabled));
      break;
    }
    case 'price': {
      target = id(b.id);
      const product = await productOf(db, id(b.product));
      const period = integer(b.period, 0, 12);
      if (!(product.kind === 'membership' ? [1,3,12] : [0]).includes(period) || product.kind === 'badge') throw new Refused(400, 'period');
      const amount = integer(b.amount, 1, 10_000_000);
      const old = await db.prepare('SELECT * FROM commerce_prices WHERE id=?').bind(target)
        .first<{ product_id: string; minor_units: number; period_months: number; currency: string }>();
      if (old && (old.product_id !== product.id || old.minor_units !== amount || old.period_months !== period || old.currency !== 'THB'))
        throw new Refused(409, 'new-price-id-required');
      statement = db.prepare(`INSERT INTO commerce_prices VALUES (?,?,'THB',?,?,?) ON CONFLICT(id) DO UPDATE
        SET enabled=excluded.enabled
        WHERE commerce_prices.product_id=excluded.product_id AND commerce_prices.minor_units=excluded.minor_units
          AND commerce_prices.period_months=excluded.period_months AND commerce_prices.currency=excluded.currency`).bind(target, product.id, amount, period, flag(b.enabled));
      break;
    }
    case 'offer': {
      target = id(b.id);
      const product = await productOf(db, id(b.product));
      const kind = select(b.kind, ['promo','gift','redeem','seasonal']);
      const discount = kind === 'promo' || kind === 'seasonal' ? integer(b.discount, 1, 10000) : null;
      const start = integer(b.start, 0, 8_000_000_000_000);
      const end = integer(b.end, start + 1, 8_000_000_000_000);
      const max = b.max == null ? null : integer(b.max, 1, 100_000);
      const code = kind === 'seasonal' ? null : await hash(codeOf(b.code));
      if (code && await db.prepare('SELECT 1 FROM commerce_offers WHERE code_hash=? AND id<>?').bind(code,target).first())
        throw new Refused(409, 'code-used');
      statement = db.prepare(`INSERT INTO commerce_offers VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled
        WHERE commerce_offers.kind=excluded.kind AND commerce_offers.code_hash IS excluded.code_hash
          AND commerce_offers.product_id=excluded.product_id AND commerce_offers.discount_bps IS excluded.discount_bps
          AND commerce_offers.starts_at=excluded.starts_at AND commerce_offers.ends_at=excluded.ends_at
          AND commerce_offers.max_claims IS excluded.max_claims`).bind(target,kind,code,product.id,discount,start,end,max,flag(b.enabled));
      break;
    }
    case 'grant': {
      target = id(b.id);
      const product = await productOf(db, id(b.product));
      const recipient = id(b.user);
      const days = integer(b.days,1,365);
      const starts = now, ends = now + days * DAY;
      const award = product.id === 'early-islander' && b.award === true;
      if (!(await db.prepare('SELECT 1 FROM users WHERE id=?').bind(recipient).first())) throw new Refused(404,'user');
      if (!award && !(await db.prepare(`SELECT 1 FROM users u LEFT JOIN commerce_testers t ON t.user_id=u.id
        WHERE u.id=? AND (t.user_id IS NOT NULL OR u.role='owner')`).bind(recipient).first())) throw new Refused(403, 'tester');
      statement = db.prepare(`INSERT OR IGNORE INTO commerce_entitlements
        (id,user_id,product_id,source,source_id,starts_at,ends_at) VALUES (?,?,?,?,?,?,?)`)
        .bind(target,recipient,product.id,award ? 'award' : 'beta',award ? product.id : target,starts,award ? null : ends);
      break;
    }
    case 'revoke':
      target = id(b.id);
      statement = db.prepare("UPDATE commerce_entitlements SET revoked_at=? WHERE id=? AND source='beta' AND revoked_at IS NULL").bind(now,target);
      break;
    default: throw new Refused(400,'action');
  }
  const [result] = await db.batch([
    statement,
    db.prepare('INSERT INTO audit (at,user,what,detail) VALUES (?,?,?,?)')
      .bind(now,user.id,'premium',JSON.stringify({ action: b.action, target })),
  ]);
  if (['price','product','offer'].includes(String(b.action)) && !result?.meta.changes) throw new Refused(409,'immutable-record');
  return { changed: result?.meta.changes ?? 0, live: false };
}

export async function premiumPreview(db: D1Database, user: User) {
  await previewAccess(db,user);
  const now = Date.now();
  const [catalog, access] = await db.batch([
    db.prepare(`SELECT p.id,p.name,p.kind,p.tier,r.id AS price_id,r.currency,r.minor_units,r.period_months
      FROM commerce_products p LEFT JOIN commerce_prices r ON p.id=r.product_id AND r.enabled=1
      WHERE p.enabled=1 ORDER BY p.kind,p.id,r.period_months`),
    db.prepare(`SELECT e.product_id,e.source,e.ends_at,p.tier FROM commerce_entitlements e JOIN commerce_products p ON p.id=e.product_id
      WHERE e.user_id=? AND e.starts_at<=? AND (e.ends_at IS NULL OR e.ends_at>?) AND e.revoked_at IS NULL`).bind(user.id,now,now),
  ]);
  const entitlements = (access?.results ?? []) as { product_id: string; source: string; tier: string | null; ends_at: number | null }[];
  const tier = TIERS.slice().reverse().find(t => entitlements.some(e => e.tier===t && e.source!=='beta')) ?? 'free';
  const betaTier = TIERS.slice().reverse().find(t => entitlements.some(e => e.tier===t && e.source==='beta')) ?? null;
  return { catalog: catalog?.results ?? [], entitlements, tier, betaTier, live: false };
}

function due(now: number, months: number): number {
  const d = new Date(now);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const max = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth()+1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day,max));
  return d.getTime();
}

export async function premiumSandbox(request: Request, db: D1Database, user: User) {
  await previewAccess(db,user);
  const b = await bodyOf(request);
  const now = Date.now();
  if (b.action === 'restore') return premiumPreview(db,user);
  if (b.action === 'redeem') {
    const code = await hash(codeOf(b.code));
    const offer = await db.prepare(`SELECT o.id,o.product_id FROM commerce_offers o JOIN commerce_products p ON p.id=o.product_id
      WHERE o.code_hash=? AND o.kind IN ('gift','redeem') AND o.enabled=1 AND p.enabled=1 AND o.starts_at<=? AND o.ends_at>?`)
      .bind(code,now,now).first<{ id: string; product_id: string }>();
    if (!offer) throw new Refused(404,'offer');
    const grantId = 'code-' + await hash(offer.id + ':' + user.id);
    const [result] = await db.batch([
      db.prepare(`INSERT OR IGNORE INTO commerce_claims SELECT id,?,? FROM commerce_offers
        WHERE id=? AND enabled=1 AND starts_at<=? AND ends_at>? AND
        (max_claims IS NULL OR (SELECT count(*) FROM commerce_claims WHERE offer_id=commerce_offers.id)<max_claims)`)
        .bind(user.id,now,offer.id,now,now),
      db.prepare(`INSERT OR IGNORE INTO commerce_entitlements SELECT ?,?,?,'beta',?,?,?,NULL
        WHERE EXISTS (SELECT 1 FROM commerce_claims WHERE offer_id=? AND user_id=?)`)
        .bind(grantId,user.id,offer.product_id,grantId,now,now+30*DAY,offer.id,user.id),
    ]);
    if (!result?.meta.changes && !(await db.prepare('SELECT 1 FROM commerce_claims WHERE offer_id=? AND user_id=?').bind(offer.id,user.id).first()))
      throw new Refused(409,'offer-limit');
    return { live: false };
  }
  const order = 'sandbox-' + await hash(user.id + ':' + id(b.id));
  if (b.action === 'refund' || b.action === 'cancel') {
    const row = await db.prepare(`SELECT o.id,t.subscription_id FROM commerce_orders o
      JOIN commerce_transactions t ON t.order_id=o.id AND t.event IN ('paid','renewed')
      WHERE o.id=? AND o.user_id=? AND o.environment='sandbox' AND o.state='paid'`).bind(order,user.id)
      .first<{ id: string; subscription_id: string | null }>();
    if (!row) throw new Refused(404,'order');
    if (b.action === 'cancel') {
      if (!row.subscription_id) throw new Refused(409,'one-off');
      await db.batch([
        db.prepare(`INSERT OR IGNORE INTO commerce_transactions SELECT ?, ?, id, 'cancelled', ?, NULL
          FROM commerce_subscriptions WHERE id=? AND environment='sandbox' AND state='active'`)
          .bind(order+'-cancel',order,now,row.subscription_id),
        db.prepare("UPDATE commerce_subscriptions SET renews=0,state='cancelled' WHERE id=? AND environment='sandbox' AND state='active'").bind(row.subscription_id),
      ]);
    } else {
      await db.batch([
        db.prepare("UPDATE commerce_orders SET state='refunded' WHERE id=? AND environment='sandbox'").bind(order),
        db.prepare("UPDATE commerce_payments SET state='refunded' WHERE order_id=? AND environment='sandbox'").bind(order),
        db.prepare("UPDATE commerce_subscriptions SET renews=0,state='refunded' WHERE id=? AND environment='sandbox'").bind(row.subscription_id),
        db.prepare("UPDATE commerce_entitlements SET revoked_at=? WHERE source='beta' AND source_id=? AND revoked_at IS NULL").bind(now,order),
        db.prepare("INSERT OR IGNORE INTO commerce_transactions VALUES (?, ?, ?, 'refunded', ?, NULL)").bind(order+'-refund',order,row.subscription_id,now),
      ]);
    }
    return { order, live: false };
  }
  if (b.action !== 'simulate' && b.action !== 'renew') throw new Refused(400,'action');
  const parent = b.action === 'renew' ? 'sandbox-' + await hash(user.id + ':' + id(b.subscription)) : null;
  const renewing = parent ? await db.prepare(`SELECT id,price_id,period_end,state,renews FROM commerce_subscriptions
    WHERE id=? AND user_id=? AND environment='sandbox'`).bind(parent,user.id)
    .first<{id:string;price_id:string;period_end:number;state:string;renews:number}>() : null;
  if (parent && !renewing) throw new Refused(404,'subscription');
  const priceId = renewing?.price_id ?? id(b.price);
  const existing = () => db.prepare(`SELECT o.price_id,t.subscription_id,t.event FROM commerce_orders o
    JOIN commerce_transactions t ON t.order_id=o.id AND t.event IN ('paid','renewed')
    WHERE o.id=? AND o.user_id=?`).bind(order,user.id)
    .first<{price_id:string;subscription_id:string|null;event:string}>();
  const same = (old: NonNullable<Awaited<ReturnType<typeof existing>>>): boolean => old.price_id === priceId
    && (parent ? old.event === 'renewed' && old.subscription_id === parent : old.event === 'paid');
  const old = await existing();
  if (old) {
    if (!same(old)) throw new Refused(409,'order-key');
    return { order, live: false };
  }
  if (renewing && (renewing.state !== 'active' || !renewing.renews)) throw new Refused(409,'renewal-disabled');
  const price = await db.prepare(`SELECT r.* FROM commerce_prices r JOIN commerce_products p ON r.product_id=p.id
    WHERE r.id=? AND r.enabled=1 AND p.enabled=1`).bind(priceId)
    .first<{product_id:string;currency:string;minor_units:number;period_months:number}>();
  if (!price) throw new Refused(404,'price');
  const start = renewing ? Math.max(now,renewing.period_end) : now;
  const end = price.period_months ? due(start,price.period_months) : now + 30 * DAY;
  const subscription = renewing?.id ?? (price.period_months ? order : null);
  const orderValues = [order,user.id,priceId,price.currency,price.minor_units,now];
  const makeOrder = renewing
    ? db.prepare(`INSERT INTO commerce_orders SELECT ?,?,?,?,?,'sandbox','paid',? FROM commerce_subscriptions
        WHERE id=? AND period_end=? AND state='active' AND renews=1 AND environment='sandbox'`)
        .bind(...orderValues,renewing.id,renewing.period_end)
    : db.prepare("INSERT INTO commerce_orders VALUES (?,?,?,?,?,'sandbox','paid',?)").bind(...orderValues);
  const work = [
    makeOrder,
    db.prepare("INSERT INTO commerce_payments VALUES (?,?,'sandbox','sandbox',?,?,?,'paid')")
      .bind(order,order,order,price.currency,price.minor_units),
  ];
  if (renewing) {
    work.push(db.prepare('UPDATE commerce_subscriptions SET period_start=?,period_end=? WHERE id=?').bind(start,end,renewing.id));
  } else if (subscription) {
    work.push(db.prepare("INSERT INTO commerce_subscriptions VALUES (?,?,?,'sandbox','sandbox',?,?,?,1,'active')")
      .bind(order,user.id,priceId,order,start,end));
  }
  work.push(
    db.prepare("INSERT INTO commerce_entitlements VALUES (?,?,?,'beta',?,?,?,NULL)").bind(order,user.id,price.product_id,order,start,end),
    db.prepare("INSERT INTO commerce_transactions VALUES (?,?,?,?,?,NULL)").bind(order+'-paid',order,subscription,renewing ? 'renewed' : 'paid',now),
  );
  try {
    await db.batch(work);
  } catch (error) {
    // The same browser retry may win the race before this batch.
    const retry = await existing();
    if (!retry) {
      if (renewing && /constraint/i.test(String(error))) throw new Refused(409,'renewal-conflict');
      throw error;
    }
    if (!same(retry)) throw new Refused(409,'order-key');
  }
  return { order, live: false };
}
