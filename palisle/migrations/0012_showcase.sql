-- Islands on the page of islands to visit (/islands). Only for those who ask for it, and only while their card has a link.
ALTER TABLE users ADD COLUMN shown INTEGER NOT NULL DEFAULT 0;
CREATE INDEX users_shown ON users (island_rounds DESC) WHERE shown = 1;
