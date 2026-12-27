-- Shell Club. Only adds tables: what people have already stays where it is.
-- Every shell, thing and badge the club ever gave, one line each. Lines are never changed.
-- The unique key is what keeps two tabs, two devices or a second try from being paid twice.
CREATE TABLE club_pays (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  -- The day in Bangkok it belongs to.
  day TEXT NOT NULL,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- 'day', 'week', 'sea', 'pal', 'once', 'fest', 'code' or 'mail', then which one, and which part of that.
  source TEXT NOT NULL,
  ref TEXT NOT NULL,
  key TEXT NOT NULL,
  shells INTEGER NOT NULL CHECK (shells >= 0),
  goods TEXT NOT NULL DEFAULT '[]',
  badge TEXT NOT NULL DEFAULT '',
  UNIQUE (user, source, ref, key)
);
CREATE INDEX club_pays_day ON club_pays (user, day);
CREATE INDEX club_pays_ref ON club_pays (source, ref);
CREATE TABLE club_codes (
  code TEXT PRIMARY KEY,
  -- Codes that were made together. How often one account may use them counts for all of them.
  lot TEXT NOT NULL,
  name TEXT NOT NULL,
  shells INTEGER NOT NULL CHECK (shells >= 0),
  goods TEXT NOT NULL DEFAULT '[]',
  badge TEXT NOT NULL DEFAULT '',
  starts INTEGER NOT NULL,
  ends INTEGER NOT NULL CHECK (ends > starts),
  -- How often it can be used by everyone together, how often that has happened, and how often by one account.
  most INTEGER NOT NULL CHECK (most > 0),
  used INTEGER NOT NULL DEFAULT 0 CHECK (used <= most),
  each_ INTEGER NOT NULL DEFAULT 1 CHECK (each_ > 0),
  -- Who it is for: 'all', 'ids', 'new', 'old', 'beta' or 'group', with two numbers that say more.
  kind TEXT NOT NULL,
  a INTEGER NOT NULL DEFAULT 0,
  b INTEGER NOT NULL DEFAULT 0,
  off INTEGER NOT NULL DEFAULT 0,
  made INTEGER NOT NULL,
  giver TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX club_codes_lot ON club_codes (lot);
CREATE INDEX club_codes_made ON club_codes (made);
CREATE TABLE club_mail (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  -- The same in English, or nothing.
  title_en TEXT NOT NULL DEFAULT '',
  text_en TEXT NOT NULL DEFAULT '',
  art TEXT NOT NULL,
  shells INTEGER NOT NULL CHECK (shells >= 0),
  goods TEXT NOT NULL DEFAULT '[]',
  badge TEXT NOT NULL DEFAULT '',
  -- It can be read from `starts` on, and taken until `ends`.
  starts INTEGER NOT NULL,
  ends INTEGER NOT NULL CHECK (ends > starts),
  kind TEXT NOT NULL,
  a INTEGER NOT NULL DEFAULT 0,
  b INTEGER NOT NULL DEFAULT 0,
  off INTEGER NOT NULL DEFAULT 0,
  made INTEGER NOT NULL,
  giver TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX club_mail_starts ON club_mail (starts);
-- The accounts a letter or a code was made for, when they were chosen one by one.
CREATE TABLE club_to (
  ref TEXT NOT NULL,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  PRIMARY KEY (ref, user)
) WITHOUT ROWID;
CREATE INDEX club_to_user ON club_to (user);
CREATE TABLE club_read (
  mail TEXT NOT NULL,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (mail, user)
) WITHOUT ROWID;
CREATE INDEX club_read_user ON club_read (user);
-- What the board and the beach have for someone on a day or in a week. Drawn once, so asking again changes nothing.
CREATE TABLE club_days (
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (user, day)
) WITHOUT ROWID;
