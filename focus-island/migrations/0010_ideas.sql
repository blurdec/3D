-- The idea board. Anyone may read it. Writing and wanting takes an account, and each account counts once.
CREATE TABLE ideas (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- What it is about. 'team' is a note from us, which nobody votes on.
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  -- Does the writer want their name on it?
  named INTEGER NOT NULL DEFAULT 0,
  step TEXT NOT NULL DEFAULT 'open',
  -- When we last moved it on or answered.
  moved INTEGER NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  -- The idea it was put together with, because both ask for the same.
  same TEXT NOT NULL DEFAULT '',
  -- Counted by the triggers below, so a list never has to count.
  votes INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
CREATE INDEX ideas_top ON ideas (same, pinned, votes);
CREATE INDEX ideas_new ON ideas (same, pinned, at);
CREATE INDEX ideas_user ON ideas (user, at);
CREATE TABLE idea_votes (
  idea TEXT NOT NULL REFERENCES ideas (id) ON DELETE CASCADE,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (idea, user)
) WITHOUT ROWID;
CREATE INDEX idea_votes_user ON idea_votes (user);
CREATE TRIGGER idea_voted AFTER INSERT ON idea_votes BEGIN UPDATE ideas SET votes = votes + 1 WHERE id = NEW.idea; END;
CREATE TRIGGER idea_unvoted AFTER DELETE ON idea_votes BEGIN UPDATE ideas SET votes = votes - 1 WHERE id = OLD.idea; END;
-- What was put together with an idea that is gone stands on its own again.
CREATE TRIGGER idea_gone AFTER DELETE ON ideas BEGIN UPDATE ideas SET same = '' WHERE same = OLD.id; END;
-- Who wants to hear when something happens to it, and when they last looked.
CREATE TABLE idea_follows (
  idea TEXT NOT NULL REFERENCES ideas (id) ON DELETE CASCADE,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  seen INTEGER NOT NULL,
  PRIMARY KEY (idea, user)
) WITHOUT ROWID;
CREATE INDEX idea_follows_user ON idea_follows (user);
CREATE TABLE idea_words (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  idea TEXT NOT NULL REFERENCES ideas (id) ON DELETE CASCADE,
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  -- Written for the team, not as one of the players.
  team INTEGER NOT NULL DEFAULT 0,
  named INTEGER NOT NULL DEFAULT 0,
  text TEXT NOT NULL
);
CREATE INDEX idea_words_idea ON idea_words (idea, id);
CREATE INDEX idea_words_user ON idea_words (user, at);
