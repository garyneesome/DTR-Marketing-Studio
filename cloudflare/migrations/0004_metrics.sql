CREATE TABLE IF NOT EXISTS buffer_metrics_settings (
 user_id INTEGER PRIMARY KEY REFERENCES studio_users(id),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 last_day TEXT NOT NULL DEFAULT '',
 last_checked TEXT NOT NULL DEFAULT '',
 checked_count INTEGER NOT NULL DEFAULT 0,
 outcome TEXT NOT NULL DEFAULT ''
);
