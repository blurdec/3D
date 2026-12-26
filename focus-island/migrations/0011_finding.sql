-- Finding friends by a name. All of it is new and optional: nobody can be found this way until they say so themselves.
ALTER TABLE hosts ADD COLUMN handle TEXT;
-- May someone who knows the handle or the name of the island find this person?
ALTER TABLE hosts ADD COLUMN find INTEGER NOT NULL DEFAULT 0;
-- Do they take new requests at all?
ALTER TABLE hosts ADD COLUMN asks INTEGER NOT NULL DEFAULT 1;
CREATE UNIQUE INDEX hosts_handle ON hosts (handle);
CREATE INDEX things_town ON things (value COLLATE NOCASE) WHERE name = 'town:name';
