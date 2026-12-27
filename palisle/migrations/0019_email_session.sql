ALTER TABLE sessions ADD COLUMN managed_email INTEGER NOT NULL DEFAULT 0 CHECK (managed_email IN (0,1));
