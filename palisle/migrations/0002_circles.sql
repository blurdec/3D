-- People who read together. A mate is either an account or, for someone without one, a browser holding a pass.
CREATE TABLE mates (
  id TEXT PRIMARY KEY,
  user TEXT UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  -- Only a hash of the pass is kept.
  pass TEXT UNIQUE,
  name TEXT NOT NULL,
  species TEXT NOT NULL,
  seen INTEGER NOT NULL,
  -- What they are doing: 'off', 'focus' or 'rest', since when, and until when unless they stop it first.
  doing TEXT NOT NULL DEFAULT 'off',
  since INTEGER NOT NULL DEFAULT 0,
  until INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX mates_seen ON mates (seen);
-- Minutes of focus on a local date. Only the last weeks are kept.
CREATE TABLE mate_days (
  mate TEXT NOT NULL REFERENCES mates (id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  min INTEGER NOT NULL,
  PRIMARY KEY (mate, day)
) WITHOUT ROWID;
CREATE TABLE circles (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  goal INTEGER NOT NULL,
  created INTEGER NOT NULL
);
-- Whoever has been in a circle longest looks after it, so it is never without someone who can.
CREATE TABLE members (
  circle TEXT NOT NULL REFERENCES circles (id) ON DELETE CASCADE,
  mate TEXT NOT NULL REFERENCES mates (id) ON DELETE CASCADE,
  joined INTEGER NOT NULL,
  PRIMARY KEY (circle, mate)
) WITHOUT ROWID;
CREATE INDEX members_mate ON members (mate, circle);
-- A cheer, at most one a day from each to each.
CREATE TABLE cheers (
  mate TEXT NOT NULL REFERENCES mates (id) ON DELETE CASCADE,
  sender TEXT NOT NULL REFERENCES mates (id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (mate, sender, day)
) WITHOUT ROWID;
CREATE INDEX cheers_sender ON cheers (sender, day);
