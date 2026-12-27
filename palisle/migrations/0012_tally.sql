-- How often things happened on a day, for everyone together. Nothing here says who.
CREATE TABLE tally (
  day TEXT NOT NULL,
  name TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, name)
) WITHOUT ROWID;

-- How each part of the site answered when it was tried, for each day.
CREATE TABLE health (
  day TEXT NOT NULL,
  part TEXT NOT NULL,
  ok INTEGER NOT NULL DEFAULT 0,
  slow INTEGER NOT NULL DEFAULT 0,
  bad INTEGER NOT NULL DEFAULT 0,
  -- The last try: when, and how it went (ok, slow or bad).
  at INTEGER NOT NULL,
  last TEXT NOT NULL,
  PRIMARY KEY (day, part)
) WITHOUT ROWID;

-- What we wrote about something that went wrong.
CREATE TABLE incidents (
  id TEXT PRIMARY KEY,
  part TEXT NOT NULL,
  began INTEGER NOT NULL,
  ended INTEGER,
  value TEXT NOT NULL
) WITHOUT ROWID;
