-- What people tell us. Without a `user` it came from a guest, or from someone who did not want to say who they are.
CREATE TABLE feedback (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  user TEXT REFERENCES users (id) ON DELETE CASCADE,
  -- Fingerprint of a secret that stays in the browser it was sent from. Whoever has it may read the answers.
  ticket TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  -- 1 is the best and 5 the worst, as in the diary. 0 is not said.
  score INTEGER NOT NULL DEFAULT 0,
  page TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  -- About the device, only when the sender left it in.
  about TEXT NOT NULL DEFAULT '',
  step TEXT NOT NULL DEFAULT 'got',
  -- When we last answered or moved it on, and when the sender last looked.
  moved INTEGER NOT NULL DEFAULT 0,
  looked INTEGER NOT NULL DEFAULT 0,
  -- Who in the office looks after it.
  keeper TEXT NOT NULL DEFAULT ''
) WITHOUT ROWID;
CREATE INDEX feedback_user ON feedback (user, at);
CREATE INDEX feedback_ticket ON feedback (ticket);
CREATE INDEX feedback_step ON feedback (step, at);
CREATE INDEX feedback_at ON feedback (at);
-- What was said about it since. 'desk' is a note that only the office reads.
CREATE TABLE feedback_talk (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  feedback TEXT NOT NULL REFERENCES feedback (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('us', 'them', 'desk')),
  user TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL
);
CREATE INDEX feedback_talk_of ON feedback_talk (feedback, id);
CREATE TABLE feedback_pictures (
  feedback TEXT NOT NULL REFERENCES feedback (id) ON DELETE CASCADE,
  n INTEGER NOT NULL,
  type TEXT NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (feedback, n)
);
