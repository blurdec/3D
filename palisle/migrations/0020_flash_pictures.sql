-- The pictures on flashcards, so that they show on every device of the account. Made small in the browser, and never changed.
CREATE TABLE flash_pictures (
  user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  card TEXT NOT NULL CHECK (length(card) = 9),
  size INTEGER NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (user, card)
);
-- How much room is used is added up without reading the pictures.
CREATE INDEX flash_pictures_size ON flash_pictures (user, size);
