CREATE TABLE IF NOT EXISTS dex_weekly (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 story INTEGER NOT NULL DEFAULT 0 CHECK(story IN (0,1)),
 tiktok INTEGER NOT NULL DEFAULT 0 CHECK(tiktok IN (0,1)),
 version INTEGER NOT NULL DEFAULT 0,
 week TEXT NOT NULL DEFAULT '',
 prepared_day TEXT NOT NULL DEFAULT '',
 source_revision INTEGER NOT NULL DEFAULT -1,
 items TEXT NOT NULL DEFAULT '[]',
 skipped TEXT NOT NULL DEFAULT '[]',
 next_at INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,scope)
);
CREATE INDEX IF NOT EXISTS dex_weekly_due ON dex_weekly(enabled,next_at,user_id);
