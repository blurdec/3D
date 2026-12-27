ALTER TABLE members ADD COLUMN ready_until INTEGER NOT NULL DEFAULT 0;
CREATE TRIGGER clear_group_ready AFTER UPDATE OF focus_until ON circles
WHEN NEW.focus_until > 0
BEGIN
  UPDATE members SET ready_until = 0 WHERE circle = NEW.id;
END;
