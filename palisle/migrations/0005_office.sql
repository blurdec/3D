-- The office: who may work in it, what it changed on the site, a book of who did what, and errors that pages met.
-- '' is everybody. An 'editor' looks after notices, festivals and prices. An 'owner' also looks after people.
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT '';
-- One line. `rev` counts how often it was changed, so nobody overwrites what they have not seen.
CREATE TABLE site (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  value TEXT NOT NULL,
  rev INTEGER NOT NULL
);
-- `user` stays when that account is deleted, but then leads to nobody.
CREATE TABLE audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  user TEXT NOT NULL,
  what TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT ''
);
-- The same error in the same place is one line that counts. It never says who met it.
CREATE TABLE faults (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  place TEXT NOT NULL,
  browser TEXT NOT NULL,
  first INTEGER NOT NULL,
  last INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 1
) WITHOUT ROWID;
CREATE INDEX faults_last ON faults (last);
CREATE INDEX rounds_day ON rounds (day);
