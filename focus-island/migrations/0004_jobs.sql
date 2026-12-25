-- What each round was spent on: the name of one of the small things, without its "job:".
ALTER TABLE rounds ADD COLUMN job TEXT NOT NULL DEFAULT '';
