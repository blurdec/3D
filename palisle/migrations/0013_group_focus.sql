-- One current countdown per group. Old groups have no countdown until their leader starts one.
ALTER TABLE circles ADD COLUMN focus_until INTEGER NOT NULL DEFAULT 0;
