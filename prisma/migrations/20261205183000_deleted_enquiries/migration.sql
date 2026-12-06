ALTER TABLE follow_ups ADD COLUMN deletedAt DATETIME(3) NULL;
CREATE INDEX follow_ups_deletedAt_idx ON follow_ups(deletedAt);
