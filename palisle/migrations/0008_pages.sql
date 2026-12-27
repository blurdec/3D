-- Pages the office writes: help articles now, news and plans later. A help article with the id of one in the file goes in its place.
-- `value` is the whole page. `rev` counts how often it was changed, so nobody overwrites what they have not seen.
CREATE TABLE pages (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  value TEXT NOT NULL,
  rev INTEGER NOT NULL DEFAULT 1,
  at INTEGER NOT NULL,
  PRIMARY KEY (kind, id)
) WITHOUT ROWID;
