CREATE TABLE IF NOT EXISTS woo_report_preferences (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 connection_version INTEGER NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 generation INTEGER NOT NULL DEFAULT 1,
 next_at INTEGER NOT NULL DEFAULT 0,
 last_attempt_at TEXT NOT NULL DEFAULT '',
 last_success_at TEXT NOT NULL DEFAULT '',
 last_result TEXT NOT NULL DEFAULT '',
 report_json TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(user_id,scope)
);
CREATE INDEX IF NOT EXISTS woo_reports_due ON woo_report_preferences(enabled,next_at,user_id);
