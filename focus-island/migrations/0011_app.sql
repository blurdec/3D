-- Rounds that end while the page may be closed: where to knock, and when. Nothing says whose round it is or what it was
-- about, and the row goes the moment it is used.
CREATE TABLE calls (
  -- Fingerprint of the address.
  id TEXT PRIMARY KEY,
  address TEXT NOT NULL,
  at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX calls_at ON calls (at);
-- What only the server knows. It makes these itself, and no call gives them out.
CREATE TABLE vault (name TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
-- Who wants to hear when there is an app. Each address once.
CREATE TABLE waiting (
  email TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  phone TEXT NOT NULL CHECK (phone IN ('ios', 'android', 'both')),
  -- Would they try it before it is finished?
  beta INTEGER NOT NULL DEFAULT 0,
  -- Fingerprint of a secret that stays in the browser. Whoever has it may take the name off again.
  ticket TEXT NOT NULL,
  user TEXT REFERENCES users (id) ON DELETE CASCADE
) WITHOUT ROWID;
CREATE INDEX waiting_ticket ON waiting (ticket);
CREATE INDEX waiting_user ON waiting (user);
CREATE INDEX waiting_at ON waiting (at);
