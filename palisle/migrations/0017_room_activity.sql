ALTER TABLE circles ADD COLUMN focus_changed_at INTEGER NOT NULL DEFAULT 0;
CREATE TABLE room_rounds (
  circle TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  ends_at INTEGER NOT NULL, starts_at INTEGER NOT NULL, stopped_at INTEGER,
  PRIMARY KEY(circle, ends_at)
);
CREATE TRIGGER log_room_round AFTER UPDATE OF focus_until ON circles
WHEN NEW.focus_until > OLD.focus_until AND NEW.focus_changed_at > 0
BEGIN
  INSERT INTO room_rounds(circle, starts_at, ends_at) VALUES(NEW.id, NEW.focus_changed_at, NEW.focus_until);
  DELETE FROM room_rounds WHERE circle=NEW.id AND ends_at NOT IN
    (SELECT ends_at FROM room_rounds WHERE circle=NEW.id ORDER BY ends_at DESC LIMIT 30);
END;
CREATE TRIGGER stop_room_round AFTER UPDATE OF focus_until ON circles
WHEN NEW.focus_until = 0 AND OLD.focus_until > NEW.focus_changed_at
BEGIN
  UPDATE room_rounds SET stopped_at=NEW.focus_changed_at WHERE circle=NEW.id AND ends_at=OLD.focus_until;
END;
CREATE TABLE room_reactions (
  circle TEXT NOT NULL, mate TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('wave','heart','clap')),
  at INTEGER NOT NULL,
  PRIMARY KEY(circle,mate),
  FOREIGN KEY(circle,mate) REFERENCES members(circle,mate) ON DELETE CASCADE
);
