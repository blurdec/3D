-- People, how they sign in, where they are signed in, and every focus round they finished.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  created INTEGER NOT NULL,
  name TEXT NOT NULL,
  card TEXT NOT NULL DEFAULT '{}',
  -- Subjects and settings. `saved` counts how often they were changed.
  prefs TEXT NOT NULL DEFAULT '{}',
  saved INTEGER NOT NULL DEFAULT 0,
  -- The island with the most rounds on it. `rev` counts how often it was replaced.
  island TEXT,
  island_rounds INTEGER NOT NULL DEFAULT -1,
  rev INTEGER NOT NULL DEFAULT 0,
  -- The random end of the public link. Empty while the card is private.
  slug TEXT UNIQUE
);
CREATE TABLE identities (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  PRIMARY KEY (provider, subject)
) WITHOUT ROWID;
CREATE INDEX identities_user ON identities (user);
-- Only a hash of each session token is kept.
CREATE TABLE sessions (
  hash TEXT PRIMARY KEY,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX sessions_user ON sessions (user);
CREATE TABLE rounds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  -- The local date where the round was done.
  day TEXT NOT NULL,
  min INTEGER NOT NULL,
  sub TEXT NOT NULL DEFAULT '',
  vague INTEGER NOT NULL DEFAULT 0,
  UNIQUE (user, at)
);
CREATE INDEX rounds_user ON rounds (user, id);
