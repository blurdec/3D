CREATE TABLE early_islander_launch (
  id INTEGER PRIMARY KEY CHECK (id=1),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL CHECK (ends_at>starts_at)
);
