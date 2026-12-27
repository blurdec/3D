-- Everything small that is kept beside rounds: goals, birthdays, letters that were read, and whatever comes later.
-- The newer of two values stays. `seq` counts up for each person, so a browser can ask for what it has not seen.
CREATE TABLE things (
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(name) <= 64),
  value TEXT NOT NULL CHECK (length(value) <= 4000),
  at INTEGER NOT NULL,
  seq INTEGER NOT NULL,
  PRIMARY KEY (user, name)
) WITHOUT ROWID;
CREATE INDEX things_seq ON things (user, seq);
