-- Dedicated opt-out-only key, anchored to the original reviewed source.
ALTER TABLE mail_migration_state ADD COLUMN bridge_key TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_migration_state ADD COLUMN bridge_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE mail_migration_state ADD COLUMN bridge_checked_at TEXT NOT NULL DEFAULT '';
