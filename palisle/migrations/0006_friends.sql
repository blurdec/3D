-- Friends, visits and the post. Someone is part of it only after they opened it themselves, and nothing is shown until they say so.
CREATE TABLE hosts (
  user TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  -- What a friend types to ask. A new one makes the old one useless.
  code TEXT NOT NULL UNIQUE,
  -- Who may visit the island: 0 nobody, 1 friends, 2 everyone who has the code.
  island INTEGER NOT NULL DEFAULT 0,
  -- May friends see the minutes of these days, and what this person is doing right now?
  stats INTEGER NOT NULL DEFAULT 0,
  status INTEGER NOT NULL DEFAULT 0,
  -- When they last read their guestbook.
  looked INTEGER NOT NULL DEFAULT 0,
  -- The office stopped them from writing to others.
  muted INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
-- What one person wants with another: 'friend' or 'block'. Two are friends once both want it, so a request is one line without its answer.
CREATE TABLE bonds (
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  other TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  stance TEXT NOT NULL CHECK (stance IN ('friend', 'block')),
  at INTEGER NOT NULL,
  PRIMARY KEY (user, other)
) WITHOUT ROWID;
CREATE INDEX bonds_other ON bonds (other, stance);
CREATE TABLE likes (
  host TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (host, user)
) WITHOUT ROWID;
CREATE INDEX likes_user ON likes (user);
-- The guestbook of each island.
CREATE TABLE notes (
  id TEXT PRIMARY KEY,
  host TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX notes_host ON notes (host, at);
CREATE INDEX notes_user ON notes (user, at);
-- Postcards, some with a gift tied to them. A gift is paid for when it is sent and can be taken once.
CREATE TABLE post (
  id TEXT PRIMARY KEY,
  host TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  art TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  good TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL,
  opened INTEGER NOT NULL DEFAULT 0,
  taken INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
CREATE INDEX post_host ON post (host, at);
CREATE INDEX post_user ON post (user, at);
-- What someone asked the office to look at. The words are copied by the server, so they are still here when the original is gone.
CREATE TABLE reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  about TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- 'name', 'isle', 'note' or 'post', and which one.
  kind TEXT NOT NULL,
  ref TEXT NOT NULL DEFAULT '',
  why TEXT NOT NULL,
  text TEXT NOT NULL,
  UNIQUE (user, about, kind, ref)
);
CREATE INDEX reports_about ON reports (about);
