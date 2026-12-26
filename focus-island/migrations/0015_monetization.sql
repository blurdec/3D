-- Additive. Existing inventory, wallets and saves are intentionally independent.
CREATE TABLE commerce_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  preview_enabled INTEGER NOT NULL DEFAULT 0 CHECK (preview_enabled IN (0, 1)),
  sales_requested INTEGER NOT NULL DEFAULT 0 CHECK (sales_requested IN (0, 1))
);
INSERT INTO commerce_settings (id) VALUES (1);
CREATE TABLE commerce_testers (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE commerce_products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('membership','outfit','furniture','theme','profile-frame','story','couple','badge')),
  tier TEXT CHECK (tier IN ('island-plus','supporter')),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  CHECK ((kind = 'membership') = (tier IS NOT NULL))
);
INSERT INTO commerce_products (id,name,kind,tier) VALUES
  ('island-plus','Island Plus','membership','island-plus'),
  ('supporter','Supporter','membership','supporter');
INSERT INTO commerce_products (id,name,kind) VALUES ('early-islander','Early Islander','badge');

CREATE TABLE commerce_prices (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES commerce_products(id),
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  minor_units INTEGER NOT NULL CHECK (minor_units >= 0),
  period_months INTEGER NOT NULL CHECK (period_months IN (0,1,3,12)),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1))
);
CREATE INDEX commerce_prices_product ON commerce_prices(product_id);

CREATE TABLE commerce_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  price_id TEXT NOT NULL REFERENCES commerce_prices(id),
  currency TEXT NOT NULL,
  minor_units INTEGER NOT NULL CHECK (minor_units >= 0),
  environment TEXT NOT NULL CHECK (environment IN ('sandbox','live')),
  state TEXT NOT NULL CHECK (state IN ('pending','paid','cancelled','refunded')),
  created_at INTEGER NOT NULL,
  UNIQUE(id,environment)
);
CREATE INDEX commerce_orders_user ON commerce_orders(user_id,created_at);
CREATE TABLE commerce_payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  environment TEXT NOT NULL CHECK (environment IN ('sandbox','live')),
  provider TEXT NOT NULL CHECK (provider IN ('sandbox','promptpay','gateway','apple','google')),
  external_id TEXT NOT NULL,
  currency TEXT NOT NULL,
  minor_units INTEGER NOT NULL CHECK (minor_units >= 0),
  state TEXT NOT NULL CHECK (state IN ('pending','paid','failed','refunded')),
  UNIQUE(provider,environment,external_id),
  CHECK ((provider = 'sandbox') <= (environment = 'sandbox')),
  FOREIGN KEY (order_id,environment) REFERENCES commerce_orders(id,environment)
);
CREATE TABLE commerce_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  price_id TEXT NOT NULL REFERENCES commerce_prices(id),
  environment TEXT NOT NULL CHECK (environment IN ('sandbox','live')),
  provider TEXT NOT NULL CHECK (provider IN ('sandbox','promptpay','gateway','apple','google')),
  external_id TEXT NOT NULL,
  period_start INTEGER NOT NULL,
  period_end INTEGER NOT NULL CHECK (period_end > period_start),
  renews INTEGER NOT NULL CHECK (renews IN (0,1)),
  state TEXT NOT NULL CHECK (state IN ('active','expired','cancelled','refunded')),
  UNIQUE(provider,environment,external_id),
  CHECK ((provider = 'sandbox') <= (environment = 'sandbox'))
);
CREATE INDEX commerce_subscriptions_user ON commerce_subscriptions(user_id,period_end);
CREATE TABLE commerce_entitlements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES commerce_products(id),
  source TEXT NOT NULL CHECK (source IN ('beta','award','purchase','subscription','gift')),
  source_id TEXT NOT NULL,
  starts_at INTEGER NOT NULL,
  ends_at INTEGER CHECK (ends_at > starts_at),
  revoked_at INTEGER,
  UNIQUE(user_id,product_id,source,source_id),
  CHECK (source <> 'purchase' OR ends_at IS NULL),
  CHECK (source NOT IN ('beta','subscription') OR ends_at IS NOT NULL)
);
CREATE INDEX commerce_entitlements_user ON commerce_entitlements(user_id,starts_at,ends_at);
CREATE TABLE commerce_offers (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('promo','gift','redeem','seasonal')),
  code_hash TEXT UNIQUE,
  product_id TEXT NOT NULL REFERENCES commerce_products(id),
  discount_bps INTEGER CHECK (discount_bps BETWEEN 1 AND 10000),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL CHECK (ends_at > starts_at),
  max_claims INTEGER CHECK (max_claims > 0),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  CHECK ((kind = 'seasonal') = (code_hash IS NULL)),
  CHECK ((kind IN ('promo','seasonal')) = (discount_bps IS NOT NULL))
);
CREATE TABLE commerce_claims (
  offer_id TEXT NOT NULL REFERENCES commerce_offers(id),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  claimed_at INTEGER NOT NULL,
  PRIMARY KEY(offer_id,user_id)
);
CREATE TABLE commerce_transactions (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES commerce_orders(id),
  subscription_id TEXT REFERENCES commerce_subscriptions(id),
  event TEXT NOT NULL CHECK (event IN ('created','paid','cancelled','renewed','expired','refunded','restored')),
  occurred_at INTEGER NOT NULL,
  provider_event_id TEXT UNIQUE
);
CREATE INDEX commerce_transactions_order ON commerce_transactions(order_id,occurred_at);
