-- So people can see where they are signed in, and end it: when it began, when it was last used, and the kind of device.
ALTER TABLE sessions ADD COLUMN made INTEGER NOT NULL DEFAULT 0;
ALTER TABLE sessions ADD COLUMN seen INTEGER NOT NULL DEFAULT 0;
ALTER TABLE sessions ADD COLUMN kind TEXT NOT NULL DEFAULT '';
